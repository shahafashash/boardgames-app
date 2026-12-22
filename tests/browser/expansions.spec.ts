import { mkdirSync } from "node:fs";
import { lanterns, setUpList } from "../api/made-up-list.ts";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test, type Page } from "./app.ts";

async function join(page: Page, name: string) {
  await page.goto("/");
  await expect(page.getByText("Nobody has joined yet. You're the first.")).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  const choose = page.getByRole("button", { name: "Choose a PIN" });
  if (await choose.isVisible()) await choose.tap();
  for (const twice of [1, 2]) {
    if (twice === 2) await expect(page.getByText("Type it once more", { exact: true })).toBeVisible();
    for (const [typed, digit] of [..."4711"].entries()) {
      await page.getByRole("button", { name: digit, exact: true }).tap();
      if (typed < 3) await expect(page.getByRole("img", { name: `${typed + 1} of 4 digits` })).toBeVisible();
    }
  }
  await expect(page.getByRole("status").filter({ hasText: `You've joined, ${name}` })).toBeVisible();
}

test("a Member ticks Expansions, says what one changes, and removes it", async ({ page, baseURL, dataDir }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await setUpList(dataDir, [lanterns]);
  await join(page, "Maya");
  const row = (name: string) => page.getByRole("link", { name: new RegExp(name) });
  // A tap while the sheet is still sliding up would miss.
  const settled = () => expect(page.getByRole("dialog").last().locator("> div")).toHaveCSS("transform", "none");

  await test.step("adding a Game offers the list's Expansion names, and typing one", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await page.getByRole("textbox", { name: "Name of the Game" }).fill("lant");
    await page.getByRole("button", { name: /Lantern Vale/ }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("heading", { name: "Which Expansions?" })).toBeVisible();
    await expect(page.getByRole("button", { name: "None" })).toBeVisible();
    await page.getByRole("checkbox", { name: /The Long Night/ }).tap();
    await page.getByRole("button", { name: "Not in the list? Type its name" }).tap();
    await page.getByLabel("Expansion name").fill("Harvest");
    await page.getByRole("button", { name: "Add", exact: true }).tap();
    await expect(page.getByRole("checkbox", { name: /Harvest/ })).toBeChecked();
    await page.getByRole("button", { name: "Add a Game" }).tap();
    await page.getByRole("button", { name: "Not now" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "Lantern Vale is in the Library" })).toBeVisible();
  });

  await test.step("its page lists them as changing nothing", async () => {
    await page.getByRole("link", { name: /Lantern Vale/ }).tap();
    await page.getByRole("tab", { name: "About" }).tap();
    await expect(row("The Long Night")).toContainText("changes nothing");
    await expect(row("Harvest")).toContainText("changes nothing");
  });

  await test.step("adding one is two steps, starting at no change", async () => {
    await page.getByRole("link", { name: /Add an Expansion/ }).tap();
    await expect(page.getByRole("radio", { name: /The Long Night.*in the Library/ })).toBeDisabled();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "Tap an Expansion in the list, or type its name." })).toBeVisible();
    await page.getByRole("radio", { name: /Ferryman's Toll/ }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("heading", { name: "What does it change?" })).toBeVisible();
    await expect(page.getByRole("button", { name: /no change/ })).toHaveCount(3);
    await expect(page.getByRole("button", { name: /^Weight/ })).toHaveCount(0);
    await page.getByRole("button", { name: /^Players/ }).tap();
    await page.getByLabel("Most players").fill("6");
    await page.getByRole("button", { name: /^Best with/ }).tap();
    await page.getByLabel("Best with").fill("5");
    await page.getByRole("button", { name: "Competitive" }).tap();
    await page.getByRole("button", { name: "Add it" }).tap();

    await expect(page.getByRole("status").filter({ hasText: "Ferryman's Toll is in the Library" })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "1–4 (1–6 with Ferryman's Toll), best 2 (5 with Ferryman's Toll)" })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "also Competitive with Ferryman's Toll" })).toBeVisible();
    await expect(row("Ferryman's Toll")).toContainText("up to 6 players · best 5 · adds Competitive");
  });

  await test.step("Edit details changes it", async () => {
    await row("Ferryman's Toll").tap();
    await expect(page.getByLabel("Most players")).toHaveValue("6");
    await page.getByRole("button", { name: /^Time/ }).tap();
    await page.getByLabel("Time in minutes").fill("90-120");
    await page.getByRole("button", { name: "Save" }).tap();
    await expect(page.getByRole("definition").filter({ hasText: "30–90 min (90–120 min with Ferryman's Toll)" })).toBeVisible();
  });

  await test.step("removing it is at the bottom of Edit details, and Escape only closes the question", async () => {
    await row("Ferryman's Toll").tap();
    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await settled();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Remove for everyone" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();

    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await settled();
    await page.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "Ferryman's Toll is no longer in the Library" })).toBeVisible();
    await expect(row("Ferryman's Toll")).toHaveCount(0);
    await expect(page.getByRole("definition").filter({ hasText: "1–4 (best 2)" })).toBeVisible();
  });

  await test.step("removing the Game names its Expansions", async () => {
    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await settled();
    await expect(page.getByRole("listitem").filter({ hasText: "The Expansion Harvest" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "The Expansion Lantern Vale: The Long Night" })).toBeVisible();
    await page.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(page.getByRole("heading", { name: "No Games yet" })).toBeVisible();
  });

  expect(problems).toEqual([]);
});

/** Set SHOTS to a folder to keep a picture of each screen, in both looks. */
async function shot(page: Page, name: string) {
  const folder = process.env.SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.waitForTimeout(900);
  for (const look of ["vellum", "candlelit"]) {
    await page.evaluate((look) => (look === "candlelit" ? (document.documentElement.dataset.theme = "candlelit") : delete document.documentElement.dataset.theme), look);
    await page.screenshot({ path: `${folder}/${name}-${page.viewportSize()!.width}-${look}.png`, fullPage: true });
  }
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

const law = [heading("1. The Burrow"), item("1.1 Digging. Dig once a turn, under your own burrows.")];
const river = [heading("2. The River"), item("2.1 Dams. A dam stops a dig.")];

test("a document is marked as an Expansion's, when added and later, and kept when it goes", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto("/");
  const ids = await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
    const { expansion } = await (await post("/api/expansions", JSON.stringify({ gameId: game.id, name: "The Riverfolk Expansion" }))).json();
    return { game: game.id, expansion: expansion.id };
  }, rulebook(law));
  const settled = () => expect(page.getByRole("dialog").last().locator("> div")).toHaveCSS("transform", "none");

  await test.step("adding it, the Member says whose it is", async () => {
    await page.goto(`/library/${ids.game}/rulebook`);
    await page.locator('input[type="file"]').setInputFiles({ name: "River.pdf", mimeType: "application/pdf", buffer: Buffer.from(rulebook(river)) });
    await expect(page.getByLabel("River.pdf belongs to")).toHaveValue("");
    await page.getByLabel("River.pdf belongs to").selectOption("The Riverfolk Expansion");
    await shot(page, "add");
    await page.getByRole("button", { name: "Read them" }).tap();
    await page.getByRole("button", { name: "Done" }).tap();
    await page.getByRole("tab", { name: "About" }).tap();
    await expect(page.getByLabel("River belongs to")).toHaveValue(String(ids.expansion));
  });

  await test.step("About changes it", async () => {
    await page.getByLabel("Law belongs to").selectOption("The Riverfolk Expansion");
    await expect(page.getByLabel("Law belongs to")).toHaveValue(String(ids.expansion));
    await page.getByLabel("Law belongs to").selectOption("Base game");
    await expect(page.getByLabel("Law belongs to")).toHaveValue("");
    await shot(page, "about");
  });

  await test.step("removing the Expansion names its document, which stays", async () => {
    await page.getByRole("link", { name: /The Riverfolk Expansion changes nothing/ }).tap();
    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await settled();
    await expect(page.getByText("This document stays, as Root's own: River")).toBeVisible();
    await shot(page, "remove");
    await page.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(page.getByRole("button", { name: "Remove River", exact: true })).toBeVisible();
    await expect(page.getByLabel("River belongs to")).toHaveCount(0);
  });

  expect(problems).toEqual([]);
});

test.describe("on the laptop", () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

  test("the same screens at its width", async ({ page }) => {
    await page.goto("/");
    const game = await page.evaluate(async ([pdf, other]) => {
      const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
      await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
      const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
      const { expansion } = await (await post("/api/expansions", JSON.stringify({ gameId: game.id, name: "The Riverfolk Expansion" }))).json();
      await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf!, "application/pdf");
      await post(`/api/rulebooks?game=${game.id}&name=River.pdf&expansion=${expansion.id}`, other!, "application/pdf");
      return { id: game.id, expansion: expansion.id };
    }, [rulebook(law), rulebook(river)]);
    await page.goto(`/library/${game.id}?tab=about`);
    await expect(page.getByLabel("River belongs to")).toHaveValue(String(game.expansion));
    await shot(page, "about");
    await page.goto(`/library/${game.id}/expansions/${game.expansion}`);
    // WebKit sometimes reports the page itself at the button's point though a hit test finds the button: press it from the keyboard.
    await page.getByRole("button", { name: "Remove from the Library" }).press("Enter");
    await expect(page.getByText("This document stays, as Root's own: River")).toBeVisible();
    await shot(page, "remove");
    await page.goto(`/library/${game.id}/rulebook`);
    await page.locator('input[type="file"]').setInputFiles({ name: "More.pdf", mimeType: "application/pdf", buffer: Buffer.from(rulebook(river)) });
    await expect(page.getByLabel("More.pdf belongs to")).toBeVisible();
    await shot(page, "add");
  });
});
