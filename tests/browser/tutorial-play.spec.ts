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

const lesson = (title: string, kind: string, rules: number[]) => ({ title, teaches: `Do ${title}.`, kind, rules });
const plan = {
  goal: "Keep your burrow while the badgers come for your acorns.",
  lessons: [lesson("The aim", "overview", [8]), lesson("Setting up the burrows", "setup", [1, 2]), lesson("Your turn", "turn", [3, 4, 5]), lesson("The badgers' turn", "turn", [6, 7]), lesson("Winning the game", "end", [9, 10])],
};
const written = {
  steps: [{ say: "Deal three burrows to every mole.", cites: [1] }, { say: "Take two acorns from the pile.", cites: [2] }],
  try_it: "Everyone say how many burrows you hold.",
  check: { question: "How many burrows does each mole start with?", choices: ["Two", "Three", "Four"], answer: "Three", why: "Every mole is dealt three.", cites: [1] },
  not_covered: "",
};
const round = { title: "A round in the burrow", steps: [{ label: "Dig a burrow", rule: 1 }, { label: "Pay an acorn", rule: 2 }, { label: "Badgers move", rule: 4 }, { label: "Badgers bite", rule: 5 }], ends_when: "one burrow is left" };

test.use({
  model: {
    write: async (body: ChatBody) => {
      const shape = body.format.properties;
      return shape.lessons ? plan : shape.check ? written : round;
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

/** A Member joins through the API with this page's own sign-in. */
const join = (page: Page, name: string) =>
  page.evaluate(async (name) => void (await fetch("/api/members", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, pin: "4711" }) })), name);

async function setUp(page: Page) {
  await page.goto("/");
  await join(page, "Maya");
  return page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    return game.id as number;
  }, rulebook(law));
}

const round_ = (page: Page) => page.getByRole("dialog", { name: "Tutorial", exact: true });
const check_ = (page: Page) => page.getByRole("dialog", { name: "Quick check before moving on" });

test("a Tutorial played on two phones, led by one, with a restart in the middle", async ({ page, browser, baseURL, contextOptions, laptop }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const id = await setUp(page);
  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const dan = await friend.newPage();
  dan.on("pageerror", (error) => problems.push(error.message));
  await dan.goto("/");
  await join(dan, "Dan");
  await dan.goto("/library");

  await page.goto(`/library/${id}?tab=learn`);
  await expect(page.getByRole("heading", { name: "Learn it by playing" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Start at the table" })).toBeVisible();
  await shot(page, "phone-landing");

  await test.step("the leader starts it and it opens on the other phone", async () => {
    await page.getByRole("button", { name: "Start at the table" }).tap();
    for (const one of [page, dan]) {
      await expect(round_(one).getByRole("heading", { name: "Setting up the burrows" })).toBeVisible();
      await expect(round_(one)).toContainText("Led by Maya · live on 2 phones");
    }
    await expect(round_(page).getByRole("button", { name: /^On to Your turn/ })).toBeVisible();
    await expect(round_(dan).getByRole("button", { name: /^On to/ })).toHaveCount(0);
    await expect(round_(dan)).toContainText("Maya moves the table on");
    await shot(page, "phone-leader-step");
    await shot(dan, "phone-follower-step");
  });

  await test.step("ticks show who has done each step, and survive the laptop restarting", async () => {
    await round_(dan).getByRole("checkbox", { name: "I've done step 1" }).tap();
    await expect(round_(page)).toContainText("1 of 2");
    await round_(page).getByRole("checkbox", { name: "I've done step 1" }).tap();
    await expect(round_(dan)).toContainText("everyone");
    await laptop.stop();
    await laptop.start();
    await expect(round_(dan).getByRole("checkbox", { name: "I've done step 1" })).toBeChecked();
    await expect(round_(page).getByRole("checkbox", { name: "I've done step 2" })).not.toBeChecked();
    await expect(round_(page)).toContainText("everyone");
  });

  await test.step("any Member flags a step, and the others see who did", async () => {
    await round_(dan).getByRole("button", { name: "Flag as wrong" }).last().tap();
    await expect(round_(dan).getByRole("button", { name: "Flagged as wrong" })).toBeVisible();
    await expect(round_(page)).toContainText("Flagged as wrong by Dan");
  });

  await test.step("a phone that stepped out rejoins from the card above the ribbon", async () => {
    await round_(dan).getByRole("button", { name: /^Leave the Tutorial/ }).tap();
    await expect(round_(dan)).toHaveCount(0);
    const card = dan.getByRole("button", { name: "Rejoin Root's Tutorial" });
    await expect(card).toContainText("Lesson 1 of 3: Setting up the burrows");
    await shot(dan, "phone-rejoin-card");
    await card.tap();
    await expect(round_(dan).getByRole("heading", { name: "Setting up the burrows" })).toBeVisible();
  });

  await test.step("the leader moves on with a step unticked; a check comes between lessons", async () => {
    await round_(page).getByRole("button", { name: /^On to Your turn/ }).tap();
    for (const one of [page, dan]) await expect(check_(one)).toContainText("How many burrows does each mole start with?");
    await expect(check_(dan).getByRole("button", { name: /^On to/ })).toHaveCount(0);
    await check_(dan).getByRole("radio", { name: "Three" }).tap();
    await expect(check_(dan)).toContainText("Every mole is dealt three.");
    await shot(dan, "phone-check");
    await check_(page).getByRole("button", { name: /^On to Your turn/ }).tap();
    for (const one of [page, dan]) await expect(round_(one).getByRole("heading", { name: "Your turn" })).toBeVisible();
    await expect(check_(dan)).toHaveCount(0);
  });

  await test.step("the round's map shows where the table is, and a box is read", async () => {
    await round_(dan).getByRole("button", { name: "The round at a glance" }).tap();
    await expect(round_(dan).getByRole("listitem").filter({ hasText: "The table is here" })).toContainText("Your turn");
    await shot(dan, "phone-map");
    await round_(dan).getByRole("button", { name: /^Read the Rule: Dig a burrow/ }).tap();
    await expect(dan.getByRole("link", { name: "Open the Rule" })).toBeVisible();
    await shot(dan, "phone-rule");
  });

  await test.step("the leader finishes the round and the Learn tab says so", async () => {
    await dan.keyboard.press("Escape");
    for (const label of [/^On to Your turn|^On to The badgers' turn/, /^On to The badgers' turn|^On to Winning/]) {
      await round_(page).getByRole("button", { name: label }).tap();
      await check_(page).getByRole("button", { name: /^On to|^Finish/ }).tap();
    }
    await expect(round_(page)).toHaveCount(0);
    await expect(round_(dan)).toHaveCount(0);
    await expect(page.getByText(/^First round played on \w+, led by Maya\./)).toBeVisible();
    await shot(page, "phone-played");
    await page.getByRole("button", { name: "Play the first round again" }).tap();
    await expect(round_(page).getByRole("heading", { name: "Setting up the burrows" })).toBeVisible();
    await expect(round_(page).getByRole("checkbox", { name: "I've done step 1" })).not.toBeChecked();
    await expect(round_(dan).getByRole("heading", { name: "Setting up the burrows" })).toBeVisible();
    // The flag stays for the next group.
    await expect(round_(dan).getByRole("button", { name: "Flagged as wrong" })).toBeVisible();
  });
  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

  test("the round on a wide screen, in both looks", async ({ page }) => {
    test.setTimeout(180_000);
    const id = await setUp(page);
    await page.goto(`/library/${id}?tab=learn`);
    await expect(page.getByRole("heading", { name: "Learn it by playing" })).toBeVisible({ timeout: 60_000 });
    await shot(page, "laptop-landing");
    await page.getByRole("button", { name: "Start at the table" }).click();
    await expect(round_(page).getByRole("heading", { name: "Setting up the burrows" })).toBeVisible();
    await round_(page).getByRole("checkbox", { name: "I've done step 1" }).click();
    await shot(page, "laptop-step");
    await round_(page).getByRole("button", { name: "The round at a glance" }).click();
    await shot(page, "laptop-map");
    await round_(page).getByRole("button", { name: "The round at a glance" }).click();
    await round_(page).getByRole("button", { name: /^On to Your turn/ }).click();
    await expect(check_(page)).toBeVisible();
    await shot(page, "laptop-check");
    await check_(page).getByRole("button", { name: /^On to Your turn/ }).click();
    await round_(page).getByRole("button", { name: /^Leave the Tutorial/ }).click();
    await expect(page.getByRole("button", { name: "Rejoin Root's Tutorial" })).toBeVisible();
    await shot(page, "laptop-rejoin");
  });
});
