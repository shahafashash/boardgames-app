import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { ChatBody } from "../fakes/ollama.ts";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [
  heading("1. Setup"),
  item("1.1 Burrows. Deal every mole three burrows and put the rest aside."),
  item("1.2 Acorns. Every mole takes two acorns from the middle pile."),
  heading("2. Player Turn"),
  item("2.1 Digging. Dig once a turn, under your own burrows only."),
  item("2.2 Paying. An acorn pays for one dig and no more than one."),
  item("2.3 Resting. A mole that does not dig takes an acorn."),
  heading("3. Enemy Turn"),
  item("3.1 Badgers. Each badger moves one space toward the nearest mole."),
  item("3.2 Biting. A badger beside a mole takes one acorn from it."),
  heading("4. Winning"),
  item("4.1 Last burrow. The game ends when one burrow is left standing."),
  item("4.2 A tie. Two last burrows that fall together share the win."),
  item("4.3 Empty board. With no burrows left standing, the badgers win."),
];

/** The first answer to each lesson is held until the flow lets it go; "broken" makes the lessons fail once. */
let release = () => {};
let held = new Promise<void>((resolve) => (release = resolve));
let broken = false;

const lesson = (title: string, kind: string, rules: number[]) => ({ title, teaches: `Do ${title}.`, kind, rules });
const plan = {
  goal: "Keep your burrow while the badgers come for your acorns.",
  lessons: [lesson("The aim", "overview", [8]), lesson("Setting up the burrows", "setup", [1, 2]), lesson("Your turn", "turn", [3, 4, 5]), lesson("The badgers' turn", "turn", [6, 7]), lesson("Winning the game", "end", [9, 10])],
};
const written = {
  steps: [{ say: "Do the first thing.", cites: [1] }, { say: "Do the second.", cites: [1] }],
  try_it: "Dig once.",
  check: { question: "How often?", choices: ["Twice", "Once", "Never"], answer: "Once", why: "The Rule says so.", cites: [1] },
  not_covered: "",
};
const round = { title: "A round in the burrow", steps: [{ label: "Dig a burrow", rule: 1 }, { label: "Pay an acorn", rule: 2 }, { label: "Badgers move", rule: 4 }, { label: "Badgers bite", rule: 5 }], ends_when: "one burrow is left" };

test.use({
  model: {
    write: async (body: ChatBody) => {
      const shape = body.format.properties;
      if (shape.lessons) return plan;
      if (shape.check) {
        await held;
        return broken ? "Sorry." : written;
      }
      // The round's Rules are numbered among the turn lessons' alone: 2.1, 2.2, 2.3, 3.1, 3.2.
      return round;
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
    await page.screenshot({ path: `${folder}/${name}-${look}.png`, fullPage: true });
  }
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

async function setUp(page: Page) {
  await page.goto("/");
  const id = await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    return game.id as number;
  }, rulebook(law));
  await page.goto(`/library/${id}?tab=learn`);
}

for (const [name, use] of [["a phone", {}], ["a laptop", { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false }]] as const) {
  test.describe(`on ${name}`, () => {
    test.use(use);

    test("watches a Tutorial being written, tries again after a failure and reads it", async ({ page }) => {
      held = new Promise<void>((resolve) => (release = resolve));
      broken = true;
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      const at = name === "a phone" ? "phone" : "laptop";
      await setUp(page);

      const writing = page.getByRole("status", { name: "Writing the Tutorial" });
      await expect(writing.getByText(/About \d+ min left; it pauses while a Question is answered\./)).toBeVisible();
      await expect(writing.getByRole("listitem").filter({ hasText: "Setting up the burrows" })).toBeVisible();
      await shot(page, `${at}-writing`);
      release();

      await expect(page.getByRole("heading", { name: "The Tutorial didn't get finished" })).toBeVisible();
      await shot(page, `${at}-failed`);
      broken = false;
      await page.getByRole("button", { name: "Try again" }).click();

      await expect(page.getByRole("heading", { name: "Learn it by playing" })).toBeVisible();
      await expect(page.getByText("Play the first round, phase by phase")).toBeVisible();
      await expect(page.getByRole("img", { name: /^Flowchart\. A round in the burrow\. Your turn: Dig a burrow/ })).toBeVisible();
      await shot(page, `${at}-ready`);

      await page.getByRole("tab", { name: "About" }).click();
      await page.getByRole("button", { name: "Remove from the Library" }).click();
      await expect(page.getByRole("dialog").getByText("Its Tutorial")).toBeVisible();
      expect(problems).toEqual([]);
    });
  });
}
