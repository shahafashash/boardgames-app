import { expect, test, type Page } from "./app.ts";

async function join(page: Page, name: string) {
  await page.goto("/");
  const newHere = page.getByRole("button", { name: "New here" });
  await expect(newHere.or(page.getByText("Nobody has joined yet. You're the first."))).toBeVisible();
  if (await newHere.isVisible()) await newHere.tap();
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

/** Adds through the API, with this page's sign-in. */
const addGame = (page: Page, name: string, expansions: string[] = []) =>
  page.request.post("/api/games", { data: { name, minPlayers: 2, maxPlayers: 4, expansions } });

test("a Game put on the table shows on every phone and laptop, and survives losing the laptop", async ({ page, browser, baseURL, contextOptions, laptop }) => {
  const problems: string[] = [];
  const watch = (one: Page) => one.on("pageerror", (error) => problems.push(error.message));
  watch(page);
  await join(page, "Maya");
  await addGame(page, "Root", ["The Riverfolk Expansion"]);
  await addGame(page, "Cascadia");

  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const theirs = await friend.newPage();
  watch(theirs);
  await join(theirs, "Dan");
  const wide = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, hasTouch: true });
  const desk = await wide.newPage();
  watch(desk);
  await join(desk, "Sam");

  const ribbon = theirs.getByRole("complementary", { name: /^On the table/ });
  const dock = desk.getByRole("complementary", { name: /^On the table/ });

  await test.step("nothing is shown while the table is empty", async () => {
    await expect(theirs.getByRole("link", { name: /Root/ })).toBeVisible();
    await expect(ribbon).toBeHidden();
    await expect(dock).toBeHidden();
  });

  await test.step("from a Game's ⋯ menu, with its Expansions ticked, every screen follows without reloading", async () => {
    await page.reload();
    await page.getByRole("button", { name: "More for Root" }).tap();
    await page.getByRole("button", { name: /^Put on the table/ }).tap();
    const confirm = page.getByRole("dialog", { name: "Put Root on the table?" });
    await expect(confirm).toContainText("Everyone at the table will see it.");
    await confirm.getByLabel("Riverfolk").tap();
    await confirm.getByRole("button", { name: "Put it on the table" }).tap();
    await expect(confirm).toBeHidden();
    await expect(ribbon).toContainText("Just put on the table");
    await expect(ribbon).toContainText("Root · Riverfolk");
    await expect(ribbon.getByRole("link", { name: "Add its Rulebook" })).toBeVisible();
    await expect(dock).toContainText("Root has no Rulebook yet, so it can't be asked about.");
    await expect(theirs.getByRole("listitem").filter({ hasText: "Root" }).getByLabel("On the table", { exact: true })).toBeVisible();
  });

  await test.step("the dock collapses to a slim bar, and stays so on this laptop", async () => {
    await desk.getByRole("button", { name: "Collapse the panel" }).click();
    await desk.reload();
    await expect(desk.getByRole("button", { name: "Open the panel", exact: true })).toBeVisible();
    await desk.getByRole("button", { name: "Open the panel", exact: true }).click();
    await expect(desk.getByRole("button", { name: "Collapse the panel" })).toBeVisible();
  });

  await test.step("on the Game already there, the badge changes only the Expansions", async () => {
    await theirs.getByRole("link", { name: /^Root/ }).first().tap();
    await theirs.getByRole("button", { name: "On the table with Riverfolk. Change Expansions in play" }).tap();
    const sheet = theirs.getByRole("dialog", { name: "Root is on the table" });
    await sheet.getByLabel("Riverfolk").tap();
    await sheet.getByRole("button", { name: "Save for everyone" }).tap();
    await expect(sheet).toBeHidden();
    await expect(ribbon).not.toContainText("Riverfolk");
    await expect(dock).not.toContainText("Riverfolk");
  });

  await test.step("another Game's page names what it replaces", async () => {
    await page.getByRole("link", { name: "Cascadia" }).tap();
    await page.getByRole("button", { name: "Put on the table" }).tap();
    const confirm = page.getByRole("dialog", { name: "Put Cascadia on the table?" });
    await expect(confirm).toContainText("Replaces Root for everyone at the table.");
    await expect(confirm).toContainText("The Library has no Expansions for Cascadia.");
    await confirm.getByRole("button", { name: "Put it on the table" }).tap();
    await expect(ribbon).toContainText("Cascadia");
    await expect(dock).toContainText("Cascadia");
  });

  await test.step("without the laptop the page stays readable, and it reconnects by itself", async () => {
    const banner = theirs.getByRole("status").filter({ hasText: "Can't reach the laptop" });
    await laptop.stop();
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(theirs.getByRole("heading", { name: "Root" })).toBeVisible();
    await expect(ribbon).toContainText("Cascadia");
    await expect(theirs.getByRole("button", { name: "Put on the table" })).toHaveAttribute("aria-disabled", "true");
    await laptop.start();
    await expect(banner).toBeHidden({ timeout: 15_000 });
    // It listens again: what changes now reaches it, and leaves it.
    await theirs.getByRole("button", { name: "Put on the table" }).tap();
    await theirs.getByRole("dialog").getByRole("button", { name: "Put it on the table" }).tap();
    await expect(dock).toContainText("Root", { timeout: 15_000 });
  });

  await test.step("removing the Game on the table says so, and clears it for everyone", async () => {
    await theirs.getByRole("tab", { name: "About" }).tap();
    await theirs.getByRole("button", { name: "Remove from the Library" }).tap();
    const sheet = theirs.getByRole("dialog", { name: "Remove Root?" });
    await expect(sheet).toContainText("Its place on the table, which is cleared for everyone");
    await sheet.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(theirs.getByRole("status").filter({ hasText: "Root is no longer in the Library" })).toBeVisible();
    await expect(ribbon).toBeHidden();
    await expect(dock).toBeHidden();
  });

  await friend.close();
  await wide.close();
  expect(problems).toEqual([]);
});
