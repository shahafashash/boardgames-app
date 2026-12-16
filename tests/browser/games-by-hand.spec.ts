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

test("a Game is added by hand, corrected and removed", async ({ page, browser, baseURL, contextOptions }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await join(page, "Maya");

  await test.step("the empty Library invites the first Game, and typing its details adds it", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "Type the Game's name." })).toBeVisible();
    await page.getByLabel("Name").fill("Root");
    await page.getByLabel("Fewest players").fill("2");
    await page.getByLabel("Most players").fill("4");
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "None" }).tap();
    await page.getByRole("button", { name: "Not now" }).tap();

    await expect(page.getByRole("status").filter({ hasText: "Root is in the Library" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Root.*2–4 pl · time not set · weight not set/ })).toBeVisible();
  });

  await test.step("a name already there is offered as that Game", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await page.getByLabel("Name").fill(" root ");
    await expect(page.getByText("Root is already in the Library.")).toBeVisible();
    await page.getByRole("link", { name: /Open Root/ }).tap();
  });

  await test.step("its page shows no Rulebook yet, and About the stat block", async () => {
    await expect(page.getByRole("heading", { name: "No Rulebook yet" })).toBeVisible();
    await page.getByRole("tab", { name: "Rules" }).tap();
    await expect(page.getByRole("heading", { name: "No Rules to browse yet" })).toBeVisible();
    await page.getByRole("tab", { name: "Learn" }).tap();
    await expect(page.getByRole("heading", { name: "No Tutorial yet" })).toBeVisible();
    await page.getByRole("tab", { name: "About" }).tap();
    await expect(page.getByRole("definition").filter({ hasText: "2–4 (best not set)" })).toBeVisible();
  });

  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const theirs = await friend.newPage();
  theirs.on("pageerror", (error) => problems.push(error.message));

  await test.step("when a friend changed it first, the newest version is shown", async () => {
    await page.getByRole("link", { name: /Edit details/ }).tap();
    await expect(page.getByLabel("Most players")).toHaveValue("4");

    await join(theirs, "Dan");
    await theirs.getByRole("link", { name: /Root/ }).tap();
    await theirs.getByRole("tab", { name: "About" }).tap();
    await theirs.getByRole("link", { name: /Edit details/ }).tap();
    await theirs.getByLabel("Most players").fill("6");
    await theirs.getByRole("button", { name: "Save" }).tap();
    await expect(theirs.getByRole("definition").filter({ hasText: "2–6" })).toBeVisible();

    await page.getByLabel("Most players").fill("5");
    await page.getByRole("button", { name: "Save" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "Dan just changed this too. Here's the newest version." })).toBeVisible();
    await expect(page.getByLabel("Most players")).toHaveValue("6");
    await page.getByLabel("Time in minutes").fill("60-90");
    await page.getByLabel("Weight").fill("3,81");
    await page.getByRole("button", { name: "Competitive" }).tap();
    await page.getByRole("button", { name: "Save" }).tap();
    await expect(page.getByRole("definition").filter({ hasText: "60–90 min" })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "3.81 / 5" })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "Competitive" })).toBeVisible();
  });

  // A tap while the sheet is still sliding up would miss.
  const askToRemove = async () => {
    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await expect(page.getByRole("dialog").locator("> div")).toHaveCSS("transform", "none");
  };

  await test.step("removing it asks first, then returns to the Library with a line that fades", async () => {
    await askToRemove();
    await page.getByRole("button", { name: "Cancel" }).tap();
    await expect(page.getByRole("dialog")).toBeHidden();
    await askToRemove();
    await page.getByRole("button", { name: "Remove for everyone" }).tap();

    const line = page.getByRole("status").filter({ hasText: "Root is no longer in the Library" });
    await expect(line).toBeVisible();
    await expect(page.getByRole("heading", { name: "No Games yet" })).toBeVisible();
    await expect(line).toBeHidden({ timeout: 8000 });
  });

  await friend.close();
  expect(problems).toEqual([]);
});

// Taps, at laptop size too: headless WebKit on macOS drops mouse clicks.
test("a laptop adds a Game and reads it from the table", async ({ browser, baseURL, contextOptions }) => {
  const laptop = await browser.newContext({ ...contextOptions, baseURL, viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, isMobile: false, deviceScaleFactor: 1 });
  const page = await laptop.newPage();
  await join(page, "Maya");

  await page.getByRole("link", { name: "Add a Game" }).tap();
  await page.getByLabel("Name").fill("Blood Rage");
  await page.getByLabel("Fewest players").fill("2");
  await page.getByLabel("Most players").fill("4");
  await page.getByLabel("Name").press("Enter");
  await page.getByRole("button", { name: "Add a Game" }).tap();
  await page.getByRole("button", { name: "Not now" }).tap();

  await expect(page.getByRole("cell", { name: "2–4" })).toBeVisible();
  await page.getByLabel("Search the Library").fill("catan");
  await expect(page.getByText("No Game called “catan” in the Library.")).toBeVisible();
  await page.getByLabel("Search the Library").fill("blood");
  await page.getByRole("cell", { name: "2–4" }).tap();
  await expect(page.getByRole("heading", { name: "Blood Rage" })).toBeVisible();
  await laptop.close();
});
