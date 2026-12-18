import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { ChatBody } from "../fakes/ollama.ts";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [
  heading("1. The Burrow"),
  item("1.1 Rulers. Whoever has the most moles in a burrow rules it; a tie means nobody rules it."),
  item("1.2 Digging. Dig once a turn, under your own burrows."),
  item("1.3 Acorns. An acorn pays for one dig and no more."),
];

const base = { quote: "", verdict: "", caption: "", answer: "", coverage: "full", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } };
const gap = { ...base, coverage: "gap", answerable: false, answer: "Nothing says what happens to a mole that falls off the board." };

/** What the model writes for each Question, picked by its first word. */
const written: Record<string, object> = {
  depends: { ...base, verdict: "Depends", answer: "It turns on one optional rule:", cases: [{ when: "Without the Last Stand", then: "The game ends at once." }, { when: "With the Last Stand", then: "The others may keep digging." }] },
  steps: { ...base, verdict: "Four steps", answer: "A mole that is tired goes through these, in order:", body: "steps", steps: ["Lose a point for each acorn.", "Discard the pile.", "Pick a new leader.", "End the turn."] },
  sum: { ...base, verdict: "6 per dig, 12 total", answer: "Strength is added first, then it doubles.", body: "sum", sum: [{ line: "1 acorn + 2 strength", value: "3" }, { line: "x 2 for a deep burrow", value: "6 per dig" }, { line: "x 2 digs", value: "12 total" }, { line: "Then take one acorn back", value: "" }] },
  table: { ...base, verdict: "Ironclad or Silent", answer: "The Rulebook ranks the clans for a first game:", body: "table", table: { cols: ["Clan", "For a first game"], rows: [["The Ironclad", "Easiest"], ["The Silent", "Easiest"], ["The Defect", "Harder"]] } },
  sides: { ...base, verdict: "What the Expansion says", answer: "With the Expansion in play its Rule replaces the base game's.", body: "base_vs_expansion", sides: { base: { text: "A tie means nobody rules it.", cited: 1 }, expansion: { text: "A tie goes to the mole with the oldest burrow.", cited: 2 } } },
  flowchart: { ...base, caption: "A turn, step by step", answer: "Dig, then fill, then repeat until the acorns run out.", visual: { kind: "flowchart", brief: "the order of a turn" } },
  term: { ...base, caption: "Burrow", answer: "A burrow is where moles live. Whoever has the most moles in it rules it." },
  gap,
  outside: { ...gap, coverage: "outside", answer: "The Rulebook explains how a burrow is dug, not how to win.", suggestion: "Dig early and keep your acorns. This is general knowledge, not your Rulebook, and may be wrong." },
  part: { ...gap, coverage: "part", answer: "Digging is once a turn, but how many moles may dig is not said.", suggestion: "Agree on how many moles may dig." },
  back: { ...base, answer: "It depends on which you mean.", ask_back: "Is it in a battle?" },
  reply: { ...base, quote: "Dig once a turn, under your own burrows.", verdict: "Yes", answer: "In a battle you dig once a turn too.", ask_back: "And in what battle?" },
};

test.use({
  model: {
    write: (body: ChatBody) => {
      // The Sketch under the "flowchart" answer is its own call.
      if (body.format.properties.phases) return { title: "A turn", phases: [{ name: "Dig", steps: [{ label: "Dig once" }, { label: "Fill the tunnel" }] }], repeats: "Dig" };
      const asked = /(?:^|\n)(?:Follow-up Question|Question|The Member's reply): (\w+)/.exec(body.messages.at(-1)!.content)![1]!;
      return written[asked]!;
    },
  },
});

async function setUp(page: Page) {
  await page.goto("/");
  await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    const { expansion } = await (await post("/api/expansions", JSON.stringify({ gameId: game.id, name: "Riverfolk" }))).json();
    await post("/api/now-playing", JSON.stringify({ gameId: game.id, expansions: [expansion.id] }));
  }, rulebook(law));
}

/** Set SHOTS to a folder to keep a picture of each answer, in both looks. */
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

const cases: [word: string, headline: string, check: (chat: ReturnType<Page["getByRole"]>) => Promise<void>][] = [
  ["depends", "Depends.", async (c) => expect(c.getByRole("list", { name: "The cases" }).getByRole("listitem")).toHaveCount(2)],
  ["steps", "Four steps.", async (c) => expect(c.getByRole("listitem").filter({ hasText: "Pick a new leader." })).toBeVisible()],
  ["sum", "6 per dig, 12 total.", async (c) => expect(c.getByText("= 12 total")).toBeVisible()],
  ["table", "Ironclad or Silent.", async (c) => expect(c.getByRole("columnheader", { name: "For a first game" })).toBeVisible()],
  ["sides", "What the Expansion says.", async (c) => expect(c.getByText("Expansion · applies now")).toBeVisible()],
  ["flowchart", "A turn, step by step", async (c) => expect(c.getByText("No ruling").last()).toBeVisible()],
  ["term", "Burrow", async (c) => expect(c.getByText("A term explained")).toBeVisible()],
  ["gap", "Not in the Rulebook", async (c) => expect(c.getByText("Agree on a ruling as a table before it comes up.")).toBeVisible()],
  ["outside", "Not in the Rulebook", async (c) => expect(c.getByText("Not from the Rulebook")).toBeVisible()],
  ["part", "Not in the Rulebook", async (c) => expect(c.getByText("Only part of it is covered")).toBeVisible()],
  ["back", "A question back", async (c) => expect(c.getByText("Answer Maya and the ruling follows")).toBeVisible()],
];

test("every kind of answer, on a phone", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await setUp(page);
  await page.goto("/library");
  await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
  const sheet = page.getByRole("dialog", { name: "Root's Chat" });
  const field = sheet.getByRole("textbox", { name: "Ask a Question" });

  async function ask(text: string) {
    await field.fill(text);
    await sheet.getByRole("button", { name: "Ask", exact: true }).tap();
  }

  for (const [word, headline, check] of cases) {
    await test.step(word, async () => {
      await ask(`${word} please`);
      const answer = sheet.getByRole("article").last();
      await expect(answer.getByRole("heading", { name: headline })).toBeVisible();
      await check(answer);
      await shot(page, `phone-${word}`);
    });
  }

  await test.step("a reply continues from the question back, and may not be asked back again", async () => {
    await ask("reply in a battle");
    const answer = sheet.getByRole("article").last();
    await expect(answer.getByRole("heading", { name: "Yes." })).toBeVisible();
    await expect(answer.getByText("And in what battle?")).toHaveCount(0);
    await shot(page, "phone-reply");
  });

  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the forms and the marks in the dock", async ({ page }) => {
    await setUp(page);
    await page.goto("/library");
    const dock = page.getByRole("complementary", { name: "On the table: Root" });
    const field = dock.getByRole("textbox", { name: "Ask a Question" });
    for (const word of ["table", "sides", "flowchart", "part"]) {
      await field.fill(`${word} please`);
      await field.press("Enter");
      await expect(dock.getByRole("article").last().getByRole("heading")).toBeVisible();
      await shot(page, `laptop-${word}`);
    }
  });
});
