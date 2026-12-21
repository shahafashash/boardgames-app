import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { ChatBody } from "../fakes/ollama.ts";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [heading("1. The Burrow"), item("1.1 Rulers. Whoever has the most moles in a burrow rules it; a tie means nobody rules it."), item("1.2 Digging. Dig once a turn, under your own burrows.")];

const answer = { quote: "", verdict: "", caption: "", answer: "In order, as the Rules have it.", coverage: "full", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "" };

const flow = {
  title: "A turn in the burrow",
  phases: [
    { name: "Morning", steps: [{ label: "Wake the moles" }, { label: "Count the acorns" }] },
    { name: "Digging", steps: [{ label: "Dig under your burrow" }, { label: "Is the burrow tied?", decision: true, if_yes_go_to: "Morning" }] },
    { name: "Night", steps: [{ label: "Fill one tunnel" }] },
  ],
  repeats: "Digging",
  ends_when: "the acorns run out",
};
const grid = { title: "The two clans", columns: ["Clan", "Tied burrow", "Digs a turn"], rows: [["Moles", "Nobody rules", "One"], ["Badgers", "They rule it", "Two"]] };

const scene = {
  title: "The burrow at dusk",
  rows: [
    { name: "Hand", objects: [{ id: "deck", type: "pile", label: "Acorn pile", count: 12 }, { id: "hand", type: "card", label: "Your hand", count: 3 }, { id: "d", type: "die", label: "Dig die" }] },
    { name: "Burrow", objects: [{ id: "m", type: "warrior", label: "Moles", count: 4 }, { id: "c", type: "clearing", label: "Fox clearing" }, { id: "t", type: "gnome", label: "A thing the app doesn't know" }] },
  ],
  arrows: [{ from: "deck", to: "hand", label: "draw one" }, { from: "hand", to: "nowhere", label: "lost" }],
};
const anatomy = {
  title: "A clan board",
  parts: [
    { label: "Score track", region: "top", note: "Counts points" },
    { label: "Reserve", region: "left", note: "Moles not yet placed" },
    { label: "Dig slots", region: "center", note: "One mole digs a turn" },
    { label: "Cards held", region: "right", note: "Up to five" },
    { label: "Night marker", region: "bottom", note: "Moves each night" },
  ],
};

test.use({
  model: {
    write: (body: ChatBody) => {
      const said = body.messages.at(-1)!.content;
      const shape = body.format.properties;
      // A follow-up's message also holds the exchange before it: only its last line is the Question.
      const now = said.trim().split("\n").at(-1)!;
      if (shape.phases) return flow;
      if (shape.rows && shape.arrows) return scene;
      if (shape.parts) return anatomy;
      if (shape.columns) return said.includes("broken") ? "Sorry, no." : grid;
      if (/laid out/.test(now)) return { ...answer, verdict: "Nine things", visual: { kind: "scene", brief: "the burrow" } };
      if (/parts of/.test(now)) return { ...answer, caption: "A clan board", visual: { kind: "anatomy", brief: "the board" } };
      return /Compare|broken/.test(said)
        ? { ...answer, verdict: "Badgers", visual: { kind: "grid", brief: "the clans" } }
        : { ...answer, caption: "A turn, step by step", visual: { kind: "flowchart", brief: "a turn" } };
    },
  },
});

/** Set SHOTS to a folder to keep a picture of each, in both looks. */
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

async function setUp(page: Page) {
  await page.goto("/");
  await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    await post("/api/now-playing", JSON.stringify({ gameId: game.id, expansions: [] }));
  }, rulebook(law));
  await page.goto("/library");
}

test("a flowchart and a comparison, on a phone", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await setUp(page);
  await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
  const sheet = page.getByRole("dialog", { name: "Root's Chat" });
  const ask = async (text: string) => {
    await sheet.getByRole("textbox", { name: "Ask a Question" }).fill(text);
    await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
  };
  const last = sheet.getByRole("article").last();

  await ask("Draw me a turn");
  const chart = last.getByRole("img", { name: /^Flowchart\. A turn in the burrow\. Morning: Wake the moles/ });
  await expect(chart).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  await shot(page, "phone-flowchart");
  await last.getByRole("button", { name: "Full size" }).tap();
  const full = page.getByRole("dialog", { name: "Sketch" });
  await expect(full.getByRole("img")).toBeVisible();
  await shot(page, "phone-flowchart-full");
  await full.getByRole("button", { name: "Close" }).tap();
  await expect(full).toHaveCount(0);
  await expect(sheet).toBeVisible();

  await ask("Compare the clans");
  await expect(last.getByRole("img", { name: /^Comparison\. The two clans/ })).toBeVisible();
  await last.getByRole("button", { name: "Full size" }).scrollIntoViewIfNeeded();
  await shot(page, "phone-grid");

  await ask("How is the table laid out?");
  const table = last.getByRole("img", { name: /^Table scene\. The burrow at dusk\. Hand: Acorn pile \(12\), Your hand \(3\), Dig die\./ });
  await expect(table).toBeVisible();
  await expect(last.getByText("A thing the app doesn't know")).toBeVisible();
  await expect(table.getByText("Acorn pile").first()).toBeVisible();
  await expect(table.getByText("lost")).toHaveCount(0);
  await table.scrollIntoViewIfNeeded();
  await shot(page, "phone-scene");
  await last.getByRole("button", { name: "Full size" }).tap();
  await expect(page.getByRole("dialog", { name: "Sketch" }).getByRole("img")).toBeVisible();
  await shot(page, "phone-scene-full");
  await page.getByRole("dialog", { name: "Sketch" }).getByRole("button", { name: "Close" }).tap();

  await ask("What are the parts of a clan board?");
  const board = last.getByRole("img", { name: /^Component\. A clan board\. Score track, at the top: Counts points\./ });
  await expect(board).toBeVisible();
  await expect(board.getByText("Moles not yet placed")).toBeVisible();
  await board.scrollIntoViewIfNeeded();
  await shot(page, "phone-anatomy");

  await ask("broken clans");
  await expect(last.getByText("The Sketch didn't come out. The answer stands.")).toBeVisible();
  await expect(last.getByRole("heading", { name: "Badgers." })).toBeVisible();
  await last.getByText("The Sketch didn't come out.").scrollIntoViewIfNeeded();
  await shot(page, "phone-failed");
  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("a Sketch in the dock and full size", async ({ page }) => {
    await setUp(page);
    const dock = page.getByRole("complementary", { name: "On the table: Root" });
    const field = dock.getByRole("textbox", { name: "Ask a Question" });
    await field.fill("Draw me a turn");
    await field.press("Enter");
    const chart = dock.getByRole("img", { name: /^Flowchart/ });
    await expect(chart).toBeVisible();
    await chart.scrollIntoViewIfNeeded();
    await shot(page, "laptop-flowchart");
    // WebKit sometimes reports the page itself at the button's point though a hit test finds the button: press it from the keyboard.
    await dock.getByRole("button", { name: "Full size" }).press("Enter");
    await shot(page, "laptop-flowchart-full");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Sketch" })).toHaveCount(0);
  });
});
