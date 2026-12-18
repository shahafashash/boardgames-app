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
  item("2.3 Acorns. An acorn pays for one dig and no more."),
];

const question = "Who rules a burrow when moles are tied?";

/** The model waits here, so that the wait can be looked at. */
let release = () => {};
let held = new Promise<void>((resolve) => (release = resolve));

test.use({
  model: {
    write: () => ({
      quote: "a tie means nobody rules it",
      verdict: "No one",
      answer: "A tie for the most moles leaves the burrow without a ruler. Count again only when a mole moves in or out.",
      body: "text",
      cited: [1],
      answerable: true,
      ask_back: "",
      suggestion: "",
      visual: { kind: "none", brief: "" },
    }),
    halfway: () => held,
  },
});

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

test("ask from the ribbon, watch the answer come, open a citation and come back", async ({ page }) => {
  held = new Promise<void>((resolve) => (release = resolve));
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await setUp(page);
  await page.goto("/library");
  await expect(page.getByRole("img", { name: "Page 2" })).toHaveCount(0);

  const sheet = page.getByRole("dialog", { name: "Root's Chat" });
  const field = sheet.getByRole("textbox", { name: "Ask a Question" });

  await test.step("the Chat rises over the tabs", async () => {
    await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
    await expect(sheet.getByRole("heading", { name: "A new Chat" })).toBeVisible();
    await expect(sheet.getByText("A fresh page")).toBeVisible();
    await shot(page, "phone-fresh");
  });

  await test.step("an ended sign-in keeps the Question being typed", async () => {
    await field.fill(question);
    await page.context().clearCookies();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const ended = page.getByRole("dialog", { name: "Still playing, Maya?" });
    await expect(ended).toContainText(`The Question you were typing is kept: “${question}”`);
    for (const [typed, digit] of [..."4711"].entries()) {
      await ended.getByRole("button", { name: digit, exact: true }).tap();
      if (typed < 3) await expect(ended.getByRole("img", { name: `${typed + 1} of 4 digits` })).toBeVisible();
    }
    await expect(ended).toBeHidden();
    await expect(field).toHaveValue(question);
  });

  await test.step("the Rules found show first, then the answer as it is written", async () => {
    await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
    await expect(field).toHaveValue("");
    await expect(sheet.getByRole("region", { name: "Rules found · read ahead while it writes" }).getByRole("link", { name: /Rulers/ })).toBeVisible();
    await expect(sheet.getByText("Writing the answer")).toBeVisible();
    await expect(sheet.getByText(/A tie for the most/)).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "No one." })).toHaveCount(0);
    await shot(page, "phone-writing");
    release();
    await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(sheet.getByText("a tie means nobody rules it.")).toBeVisible();
    await shot(page, "phone-answer");
  });

  await test.step("a cited Rule opens, and leads back to the Chat", async () => {
    await sheet.getByRole("region", { name: "Cited" }).getByRole("link", { name: /Rulers/ }).tap();
    await expect(page.getByRole("heading", { name: "2.1 Rulers" })).toBeVisible();
    await expect(page.getByText("Cited in Maya's answer: No one")).toBeVisible();
    await expect(sheet).toHaveCount(0);
    await shot(page, "phone-cite");
    await page.getByRole("link", { name: "Back to the Chat" }).first().tap();
    await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
  });

  await test.step("closing it leaves the screen as it was; the Game's page lists the Chat", async () => {
    await sheet.getByRole("button", { name: "Close the Chat" }).tap();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/library$/);
    await page.getByRole("link", { name: /Root/ }).first().tap();
    await expect(page.getByRole("list", { name: "Chats" }).getByRole("button", { name: /No one/ })).toBeVisible();
    await shot(page, "phone-asksection");
    await page.getByRole("tab", { name: "Rules" }).tap();
    await expect(page.getByRole("region", { name: "Cited at this table tonight" }).getByRole("link", { name: /Rulers/ })).toBeVisible();
    await shot(page, "phone-rules");
    await page.getByRole("textbox", { name: "Look up a Rule" }).fill("acorn");
    await page.getByRole("button", { name: "Ask it as a Question" }).tap();
    await expect(field).toHaveValue("acorn");
  });

  await test.step("pulling the Chat down puts it away", async () => {
    await page.waitForTimeout(700); // Risen all the way.
    const header = (await sheet.getByRole("heading", { level: 2 }).boundingBox())!;
    const [x, y] = [header.x + 20, header.y + 10];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const dy of [30, 90, 180, 320]) await page.mouse.move(x, y + dy, { steps: 4 });
    await page.mouse.up();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Look up a Rule" })).toHaveValue("acorn");
  });

  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the Chat is in the dock beside the screen", async ({ page }) => {
    held = Promise.resolve();
    await setUp(page);
    await page.goto("/library");
    const dock = page.getByRole("complementary", { name: "On the table: Root" });
    await expect(dock.getByRole("heading", { name: "A new Chat" })).toBeVisible();
    await dock.getByRole("textbox", { name: "Ask a Question" }).fill(question);
    await dock.getByRole("textbox", { name: "Ask a Question" }).press("Enter");
    await expect(dock.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(dock.getByRole("textbox", { name: "Ask a Question" })).toHaveValue("");
    await shot(page, "laptop-answer");
    // Mouse clicks miss in this WebKit's desktop contexts.
    await dock.getByRole("region", { name: "Cited" }).getByRole("link", { name: /Rulers/ }).dispatchEvent("click");
    await expect(page.getByRole("heading", { name: "2.1 Rulers" })).toBeVisible();
    await expect(dock.getByRole("heading", { name: "No one." })).toBeVisible();
    await shot(page, "laptop-cite");
  });
});
