import { lanterns, setUpList } from "../api/made-up-list.ts";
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
