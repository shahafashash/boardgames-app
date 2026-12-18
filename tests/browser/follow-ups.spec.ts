import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [heading("1. The Burrow"), item("1.1 Rulers. Whoever has the most moles in a burrow rules it; a tie means nobody rules it."), item("1.2 Digging. Dig once a turn, under your own burrows.")];

test.use({
  model: {
    write: () => ({ quote: "", verdict: "No one", answer: "A tie leaves the burrow without a ruler.", coverage: "full", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } }),
  },
});

/** Two Games with Rulebooks, Root on the table, and an Expansion to bring in later. */
async function setUp(page: Page) {
  await page.goto("/");
  return page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const made = async (name: string) => (await (await post("/api/games", JSON.stringify({ name, minPlayers: 2, maxPlayers: 4 }))).json()).game.id as number;
    const [root, wingspan] = [await made("Root"), await made("Wingspan")];
    for (const id of [root, wingspan]) await post(`/api/rulebooks?game=${id}&name=Law.pdf`, pdf, "application/pdf");
    const river = (await (await post("/api/expansions", JSON.stringify({ gameId: root, name: "Riverfolk" }))).json()).expansion.id as number;
    await post("/api/now-playing", JSON.stringify({ gameId: root }));
    return { root, wingspan, river };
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

const questions = ["Who rules a burrow when moles are tied?", "and if there are three of them?", "How often may I dig?", "and under whose burrows?", "How many moles rule it at most?", "and a tie again?"];

async function ask(chat: ReturnType<Page["getByRole"]>, text: string) {
  await chat.getByRole("textbox", { name: "Ask a Question" }).fill(text);
  await chat.getByRole("button", { name: "Ask", exact: true }).dispatchEvent("click");
  await expect(chat.getByText(`“${text}”`)).toBeVisible();
}

test("follow-ups, other Chats, a long Chat folded, and the Chats tab, on a phone", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const { river } = await setUp(page);
  await page.goto("/library");
  const sheet = page.getByRole("dialog", { name: "Root's Chat" });

  await test.step("an answer can be followed up on, and the chip can be put away", async () => {
    await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
    await expect(sheet.getByText("Following up on")).toHaveCount(0);
    await ask(sheet, questions[0]!);
    await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(sheet.getByText(/Following up on/)).toContainText(questions[0]!);
    await expect(sheet.getByRole("textbox", { name: "Ask a Question" })).toHaveAttribute("placeholder", "Ask a follow-up…");
    await shot(page, "phone-chip");
    await ask(sheet, questions[1]!);
    await expect(sheet.getByRole("article").nth(1).getByText(/following up on/)).toBeVisible();
    await expect(sheet.getByRole("article")).toHaveCount(2);
    await expect(sheet.getByText(/Following up on/)).toContainText(questions[1]!);
    await expect(sheet.getByRole("button", { name: "Ask as a new topic instead" })).toBeVisible();
    await sheet.getByRole("button", { name: "Ask as a new topic instead" }).dispatchEvent("click");
    await expect(sheet.getByText(/Following up on/)).toHaveCount(0);
    await ask(sheet, questions[2]!);
    await expect(sheet.getByRole("article").nth(2).getByText(/following up on/)).toHaveCount(0);
    await expect(sheet.getByText(/Following up on/)).toContainText(questions[2]!);
  });

  await test.step("a divider marks where the Expansions in play changed", async () => {
    await page.evaluate(async (river) => {
      await fetch("/api/now-playing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameId: (await (await fetch("/api/games")).json()).games.find((g: { name: string }) => g.name === "Root").id, expansions: [river] }) });
    }, river);
    await ask(sheet, questions[3]!);
    await expect(sheet.getByRole("separator", { name: /Riverfolk joined the table/ })).toBeVisible();
  });

  await test.step("a long Chat folds its older answers to a line each, opened by a tap", async () => {
    await ask(sheet, questions[4]!);
    const folded = sheet.getByRole("region", { name: "Earlier answers" });
    await expect(folded.getByRole("button")).toHaveCount(3);
    await expect(sheet.getByText("Earlier in this Chat · 3 answers")).toBeVisible();
    // The index is for wide screens.
    await expect(sheet.getByRole("navigation", { name: "Index of answers" })).toBeHidden();
    await shot(page, "phone-folded");
    await folded.getByRole("button", { name: new RegExp(questions[0]!.replace("?", "\\?")) }).dispatchEvent("click");
    await expect(folded.getByRole("button")).toHaveCount(2);
    await expect(sheet.getByRole("article")).toHaveCount(3);
  });

  await test.step("a Question naming another Game asks where to ask it", async () => {
    const field = sheet.getByRole("textbox", { name: "Ask a Question" });
    await field.fill("How many eggs in Wingspan?");
    const nudge = sheet.getByRole("group", { name: "This names another Game" });
    await expect(nudge).toContainText("Root's Rulebooks can't answer for Wingspan");
    await shot(page, "phone-nudge");
    await nudge.getByRole("button", { name: "Ask here anyway" }).dispatchEvent("click");
    await expect(sheet.getByText("“How many eggs in Wingspan?”")).toBeVisible();
    await expect(nudge).toHaveCount(0);
    await field.fill("Wingspan: how many eggs?");
    await sheet.getByRole("group", { name: "This names another Game" }).getByRole("button", { name: /Ask in Wingspan/ }).dispatchEvent("click");
    await expect(sheet.getByRole("dialog", { name: "Wingspan's Chat" }).or(page.getByRole("dialog", { name: "Wingspan's Chat" })).getByText("“Wingspan: how many eggs?”")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Wingspan's Chat" }).getByRole("heading", { level: 2 })).toHaveText(/Chat/);
  });

  await test.step("the + starts another Chat, which is saved with its first Question", async () => {
    await page.getByRole("dialog", { name: "Wingspan's Chat" }).getByRole("button", { name: "Close the Chat" }).dispatchEvent("click");
    await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
    await sheet.getByRole("button", { name: "New Chat" }).dispatchEvent("click");
    await expect(sheet.getByRole("heading", { name: "A new Chat" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "New Chat" })).toHaveCount(0);
    await expect(sheet.getByText("Following up on")).toHaveCount(0);
    await ask(sheet, questions[5]!);
    await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(sheet.getByRole("article")).toHaveCount(1);
    await sheet.getByRole("button", { name: "Close the Chat" }).dispatchEvent("click");
    await page.goto("/library");
    await page.getByRole("link", { name: /Root/ }).first().tap();
    const list = page.getByRole("list", { name: "Chats" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "New Chat" })).toBeVisible();
    await shot(page, "phone-asksection");
    // An older Chat takes the next Question into itself.
    await list.getByRole("listitem").nth(1).getByRole("button").tap();
    // Six Questions: the latest two open, and the divider kept among the folded.
    await expect(sheet.getByRole("article")).toHaveCount(2);
    await expect(sheet.getByRole("region", { name: "Earlier answers" }).getByRole("button")).toHaveCount(4);
    await expect(sheet.getByRole("separator", { name: /Riverfolk joined/ })).toBeVisible();
    await sheet.getByRole("button", { name: "Close the Chat" }).dispatchEvent("click");
  });

  await test.step("the Chats tab lists every Chat, tonight's first, to search and narrow by Game", async () => {
    await page.getByRole("navigation").getByRole("link", { name: "Chats" }).tap();
    const tonight = page.getByRole("region", { name: "Tonight" });
    await expect(tonight.getByRole("listitem")).toHaveCount(3);
    await expect(tonight.getByRole("listitem").first()).toContainText("No one");
    await shot(page, "phone-chats");
    await page.getByRole("group", { name: "Show Chats for" }).getByRole("button", { name: "Wingspan" }).tap();
    await expect(tonight.getByRole("listitem")).toHaveCount(1);
    await page.getByRole("group", { name: "Show Chats for" }).getByRole("button", { name: "Every Game" }).tap();
    await page.getByRole("searchbox", { name: "Search every Chat" }).fill("eggs");
    await expect(tonight.getByRole("listitem")).toHaveCount(2);
    await page.getByRole("searchbox", { name: "Search every Chat" }).fill("zzz");
    await expect(page.getByText("No Chat says that.")).toBeVisible();
    await page.getByRole("searchbox", { name: "Search every Chat" }).fill("");
    await tonight.getByRole("listitem").nth(2).getByRole("button").tap();
    await expect(page.getByRole("dialog").getByRole("heading", { level: 2 })).toBeVisible();
  });

  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("a long Chat has an index in the margin", async ({ page }) => {
    await setUp(page);
    await page.goto("/library");
    const dock = page.getByRole("complementary", { name: "On the table: Root" });
    for (const text of questions.slice(0, 5)) await ask(dock, text);
    const index = dock.getByRole("navigation", { name: "Index of answers" });
    await expect(index).toBeVisible();
    await expect(index.getByRole("listitem")).toHaveCount(5);
    await shot(page, "laptop-index");
    await expect(dock.getByRole("region", { name: "Earlier answers" }).getByRole("button")).toHaveCount(3);
    await index.getByRole("button", { name: new RegExp(questions[0]!.replace("?", "\\?")) }).dispatchEvent("click");
    await expect(dock.getByRole("region", { name: "Earlier answers" }).getByRole("button")).toHaveCount(2);
    await expect(dock.getByRole("article").first()).toBeInViewport();
    await dock.getByRole("button", { name: "New Chat" }).dispatchEvent("click");
    await expect(dock.getByRole("heading", { name: "A new Chat" })).toBeVisible();
    await expect(dock.getByRole("navigation", { name: "Index of answers" })).toHaveCount(0);
  });
});
