import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [
  heading("1. Golden Rules"),
  item("1.1 Precedence. A card beats this book when they disagree."),
  heading("2. The Burrow"),
  item("2.1 Rulers. Whoever has the most moles in a burrow rules it; a tie means nobody rules it."),
  item("2.2 Digging. Dig once a turn, under your own burrows."),
];

const question = "Who rules a burrow when moles are tied?";
const next = "What pays for a dig?";

/** The model waits here, so that the wait can be looked at. */
let release = () => {};
let held = new Promise<void>((resolve) => (release = resolve));
const hold = () => (held = new Promise<void>((resolve) => (release = resolve)));

const written = {
  quote: "a tie means nobody rules it",
  verdict: "No one",
  answer: "A tie for the most moles leaves the burrow without a ruler. Count again only when a mole moves in or out.",
  body: "text",
  cited: [1],
  answerable: true,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
};

test.use({ model: { write: async () => (await held, written), halfway: () => held } });

async function setUp(page: Page) {
  await page.goto("/");
  await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    await post("/api/now-playing", JSON.stringify({ gameId: game.id }));
  }, rulebook(law));
}

/** Set SHOTS to a folder to keep a picture of each state, in both looks. */
async function shot(page: Page, name: string) {
  const folder = process.env.SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.waitForTimeout(900);
  for (const look of ["vellum", "candlelit"]) {
    await page.evaluate((look) => (look === "candlelit" ? (document.documentElement.dataset.theme = "candlelit") : delete document.documentElement.dataset.theme), look);
    await page.screenshot({ path: `${folder}/${name}-${look}.png` });
  }
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

async function ask(page: Page, text: string) {
  const field = page.getByRole("textbox", { name: "Ask a Question" });
  await field.fill(text);
  await field.press("Enter");
}

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the first Question is waking, a second queues and can be cancelled, and Stop keeps what was written", async ({ page }) => {
    hold();
    await setUp(page);
    await page.goto("/library");
    const dock = page.getByRole("complementary", { name: "On the table: Root" });

    await test.step("the first Question says the model is waking, and can be stopped", async () => {
      await ask(page, question);
      await expect(dock.getByText("Waking the model").first()).toBeVisible();
      await expect(dock.getByRole("region", { name: "Read ahead while you wait" })).toBeVisible();
      await shot(page, "laptop-waking");
    });

    await test.step("a second Question waits its turn, and its asker can cancel it", async () => {
      await ask(page, next);
      const waiting = dock.getByRole("status").filter({ hasText: "Queued" });
      await expect(waiting).toHaveText("Queued · asks after Maya's answer");
      await shot(page, "laptop-queued");
      await dock.getByRole("button", { name: "Cancel" }).dispatchEvent("click");
      await expect(waiting).toHaveCount(0);
      await expect(dock.getByText(`“${next}”`)).toHaveCount(0);
    });

    await test.step("Stop ends the answer and keeps its words, and Ask again is offered", async () => {
      release();
      await expect(dock.getByText(/A tie for the most/)).toBeVisible();
      hold();
      await dock.getByRole("textbox", { name: "Ask a Question" }).fill("Can moles dig twice?");
      await dock.getByRole("textbox", { name: "Ask a Question" }).press("Enter");
      await expect(dock.getByRole("status").filter({ hasText: /Searching|Rules found|Writing/ })).toBeVisible();
      await expect(dock.getByRole("button", { name: "Stop" }).first()).toBeVisible();
      await shot(page, "laptop-writing");
      await dock.getByRole("button", { name: "Stop" }).first().dispatchEvent("click");
      await expect(dock.getByText("The answer stopped")).toBeVisible();
      await expect(dock.getByRole("button", { name: "Ask again" })).toBeVisible();
      await shot(page, "laptop-stopped");
      release();
    });
  });
});

test("on a phone: Stop keeps the Question, and Ask again asks it once more", async ({ page }) => {
  hold();
  await setUp(page);
  await page.goto("/library");
  const sheet = page.getByRole("dialog", { name: "Root's Chat" });
  await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
  await sheet.getByRole("textbox", { name: "Ask a Question" }).fill(question);
  await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
  await expect(sheet.getByText("Waking the model").first()).toBeVisible();
  await shot(page, "phone-waking");
  // A Chat of its own for a second Question, which waits; cancelled, that Chat is gone with it.
  await sheet.getByRole("button", { name: "New Chat" }).tap();
  await sheet.getByRole("textbox", { name: "Ask a Question" }).fill(next);
  await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
  await expect(sheet.getByRole("status").filter({ hasText: "Queued" })).toHaveText("Queued · asks after Maya's answer");
  await sheet.getByRole("button", { name: "Cancel" }).tap();
  await expect(sheet.getByText(`“${question}”`)).toBeVisible();
  await expect(sheet.getByText("This Chat isn't there any more.")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Stop" }).tap();
  await expect(sheet.getByText("The answer stopped")).toBeVisible();
  await shot(page, "phone-stopped");
  release();
  await sheet.getByRole("button", { name: "Ask again" }).tap();
  await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
});

test.describe("a model that has gone", () => {
  test.use({ model: { write: () => written, crash: () => true } });

  test("the Question is kept with the Rules found, and the laptop's page offers to start the model again", async ({ page, ollama }) => {
    ollama.canLoad(false);
    await setUp(page);
    await page.goto("/library");
    const sheet = page.getByRole("dialog", { name: "Root's Chat" });
    await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
    await sheet.getByRole("textbox", { name: "Ask a Question" }).fill(question);
    await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
    await expect(sheet.getByText("No answer came")).toBeVisible();
    await expect(sheet.getByText("Your Question is kept. Ask it again, or read the Rules it found.")).toBeVisible();
    await expect(sheet.getByRole("region", { name: "Rules found for it" })).toBeVisible();
    await expect(sheet.getByText("Still nothing the second time? Tell the Host")).toBeVisible();
    await shot(page, "phone-no-answer");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/laptop");
    await expect(page.getByRole("alert").filter({ hasText: "The model has stopped" })).toBeVisible();
    await shot(page, "laptop-model-stopped");
    await page.getByRole("button", { name: "Start the model again" }).dispatchEvent("click");
    await expect(page.getByText("It didn't start. Close other apps to free memory, then try again.")).toBeVisible();
    await shot(page, "laptop-model-wont-start");

    ollama.canLoad(true);
    await page.getByRole("button", { name: "Start the model again" }).dispatchEvent("click");
    await expect(page.getByText("The model has stopped")).toHaveCount(0);
  });
});
