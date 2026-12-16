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
const addGame = (page: Page, name: string, details: object = {}) => page.request.post("/api/games", { data: { name, minPlayers: 2, maxPlayers: 4, ...details } });

/** Screenshots for looking at, when asked: PICK_SHOTS=<folder>. */
const shots = process.env.PICK_SHOTS;
async function shot(name: string, ...pages: [Page, string][]) {
  if (!shots) return;
  for (const [page, device] of pages) {
    for (const look of ["vellum", "candlelit"]) {
      await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), look);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${shots}/${name}-${device}-${look}.png` });
    }
    await page.evaluate(() => delete document.documentElement.dataset.theme);
  }
}

test("a Pick with the Wheel, live on two phones and a laptop, ends with the winner on the table", async ({ page, browser, baseURL, contextOptions }) => {
  // Three screens, two Picks and a spin.
  test.setTimeout(120_000);
  const problems: string[] = [];
  const watch = (one: Page) => one.on("pageerror", (error) => problems.push(error.message));
  watch(page);
  await join(page, "Maya");

  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const theirs = await friend.newPage();
  watch(theirs);
  await join(theirs, "Dan");
  const wide = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, hasTouch: true });
  const desk = await wide.newPage();
  watch(desk);
  await join(desk, "Sam");

  await test.step("an empty Library has nothing to pick from", async () => {
    await page.getByRole("link", { name: "Pick" }).tap();
    await expect(page.getByRole("heading", { name: "Nothing to pick from" })).toBeVisible();
  });

  await addGame(page, "Root", { weight: 3.8, time: { min: 60, max: 90 }, modes: ["competitive"], expansions: ["The Riverfolk Expansion"] });
  await addGame(page, "Cascadia", { weight: 1.8, time: { min: 30, max: 45 }, modes: ["competitive", "solo"] });
  await addGame(page, "Slay the Spire", { maxPlayers: 4, weight: 2.9, modes: ["coop"] });
  await addGame(page, "Spirit Island", { weight: 4, modes: ["coop"] });
  await addGame(page, "Codenames", { minPlayers: 4, maxPlayers: 8, weight: 1.3 });
  await addGame(page, "Hive", { maxPlayers: 2 });

  const card = (one: Page) => one.getByRole("heading", { name: "Maya started a Pick" });
  const flow = (one: Page) => one.getByRole("dialog", { name: "Pick" });

  await theirs.getByRole("link", { name: "Pick" }).tap();
  await desk.getByRole("link", { name: "Pick" }).click();
  await page.reload();

  await test.step("saying how many are playing opens it on every phone", async () => {
    await expect(page.getByRole("heading", { name: "What shall we play?" })).toBeVisible();
    await shot("1-idle", [page, "iphone"], [desk, "laptop"]);
    await page.getByRole("button", { name: "Start a Pick" }).tap();
    await expect(flow(page)).toContainText("5 of 6 Games play 4");
    await shot("2-players", [page, "iphone"]);
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(flow(page).getByRole("heading", { name: "Anything else?" })).toBeVisible();
    await expect(card(theirs)).toBeVisible();
    await expect(card(desk)).toBeVisible();
    await theirs.getByRole("button", { name: "Join the Pick" }).tap();
    await desk.getByRole("button", { name: "Join the Pick" }).click();
    await expect(flow(theirs)).toContainText("Maya is choosing.");
  });

  await test.step("the starter's filters show on the others, and name what they leave out", async () => {
    await flow(page).getByRole("group", { name: "Weight" }).getByRole("button", { name: "Heavy" }).tap();
    await expect(flow(theirs)).toContainText("Left out: Cascadia (too light), Codenames (too light), Hive (not for 4), Slay the Spire (too light).");
    await expect(flow(theirs).getByRole("button", { name: "Heavy" })).toBeDisabled();
    await expect(flow(theirs).getByRole("button", { name: /^Show/ })).toBeHidden();
    await shot("3-filters", [page, "iphone"], [theirs, "iphone-other"]);
    await flow(page).getByRole("group", { name: "Weight" }).getByRole("button", { name: "Any" }).tap();
    await page.getByRole("button", { name: "Show 5 Games" }).tap();
  });

  const games = (one: Page) => flow(one).getByRole("list", { name: "Games to nominate" });
  const row = (one: Page, name: string) => games(one).getByRole("button", { name: new RegExp(`^${name}`) });

  await test.step("nominations arrive live with their names, and only your own comes back out", async () => {
    await expect(flow(theirs).getByRole("heading", { name: "Nominate Games" })).toBeVisible();
    await expect(flow(page).getByRole("button", { name: /Let the app suggest/ })).toBeVisible();
    await row(theirs, "Root").tap();
    await expect(row(page, "Root")).toContainText("Dan");
    await expect(row(theirs, "Root")).toContainText("You");
    await row(page, "Cascadia").tap();
    await row(page, "Slay the Spire").tap();
    await expect(row(desk, "Slay the Spire")).toContainText("Maya");
    await expect(flow(desk)).toContainText("3 of 6 nominated");
    await expect(row(page, "Root")).toHaveAttribute("aria-disabled", "true");
    await row(theirs, "Spirit Island").tap();
    await expect(row(page, "Spirit Island")).toContainText("Dan");
    await row(theirs, "Spirit Island").tap();
    await expect(flow(page)).toContainText("3 of 6 nominated");
    await shot("4-shortlist", [page, "iphone"], [theirs, "iphone-other"], [desk, "laptop"]);
  });

  await test.step("leaving the screen keeps the Pick open", async () => {
    await theirs.getByRole("button", { name: /^Close this screen/ }).tap();
    await expect(card(theirs)).toBeVisible();
    await expect(theirs.getByText("3 nominated")).toBeVisible();
    await shot("5-join", [theirs, "iphone-other"], [desk, "laptop"]);
  });

  await test.step("a shortlisted Game can't be removed, and the app says why", async () => {
    await theirs.getByRole("link", { name: "Library" }).tap();
    await theirs.getByRole("link", { name: /^Cascadia/ }).first().tap();
    await theirs.getByRole("tab", { name: "About" }).tap();
    await theirs.getByRole("button", { name: "Remove from the Library" }).tap();
    const sheet = theirs.getByRole("dialog", { name: "Remove Cascadia?" });
    await sheet.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(sheet.getByRole("alert")).toHaveText("Cascadia is shortlisted in the open Pick. Remove it once the Pick ends.");
    await sheet.getByRole("button", { name: "Cancel" }).tap();
    await theirs.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: "Library" }).tap();
    await theirs.getByRole("button", { name: "More for Codenames" }).tap();
    await theirs.getByRole("button", { name: "Nominate for a Pick" }).tap();
    await expect(row(page, "Codenames")).toContainText("Dan");
    await theirs.getByRole("link", { name: "Pick" }).tap();
    await theirs.getByRole("button", { name: "Join the Pick" }).tap();
    await row(theirs, "Codenames").tap();
    await expect(flow(page)).toContainText("3 of 6 nominated");
  });

  await test.step("the starter chooses the way", async () => {
    await page.getByRole("button", { name: "Next · choose the way" }).tap();
    await expect(flow(theirs)).toContainText("Maya is choosing the way.");
    await shot("6-way", [page, "iphone"]);
    await page.getByRole("button", { name: "Start the Wheel" }).tap();
  });

  await test.step("every phone plays the same spin, and the winner goes on the table", async () => {
    await expect(flow(theirs)).toContainText("Maya spins. Every phone sees the same spin.");
    await expect(flow(theirs).getByRole("button", { name: "Spin" })).toBeHidden();
    await shot("7-wheel", [page, "iphone"], [desk, "laptop"]);
    await page.getByRole("button", { name: "Spin" }).tap();
    const see = flow(page).getByRole("button", { name: /^See / });
    await expect(see).toBeEnabled({ timeout: 15_000 });
    const winner = (await see.innerText()).replace(/^See /i, "");
    const name = (await flow(page).getByRole("status").innerText()).trim();
    expect(winner.toLowerCase()).toContain(name.toLowerCase());
    for (const other of [theirs, desk]) await expect(flow(other).getByRole("status")).toHaveText(name, { timeout: 15_000 });
    await shot("8-spun", [page, "iphone"]);
    await see.tap();
    await expect(flow(page).getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(flow(page)).toContainText("Now on the table");
    await flow(desk).getByRole("button", { name: /^See / }).click();
    await shot("9-winner", [page, "iphone"], [desk, "laptop"]);
    await flow(page).getByRole("button", { name: `Open ${name}` }).tap();
    await expect(page.getByRole("heading", { name, exact: true }).first()).toBeVisible();
    await expect(page.getByRole("complementary", { name: /^On the table/ })).toContainText(name);
    await theirs.getByRole("button", { name: /^Close this screen/ }).tap();
    await expect(theirs.getByRole("region", { name: "Tonight's last Pick" })).toContainText(`${name} won`);
    await shot("10-last", [theirs, "iphone-other"]);
  });

  await test.step("the app suggests, and the starter closes a Pick with nothing chosen", async () => {
    await theirs.getByRole("button", { name: "Start a Pick" }).tap();
    await theirs.getByRole("button", { name: "Next" }).tap();
    await theirs.getByRole("button", { name: "Show 5 Games" }).tap();
    await theirs.getByRole("button", { name: /Let the app suggest/ }).tap();
    await expect(flow(theirs)).toContainText("4 of 6 nominated");
    await shot("11-suggested", [theirs, "iphone-other"]);
    // Elsewhere in the app, news of it arrives.
    await expect(page.getByRole("status").filter({ hasText: "Dan started a Pick" })).toBeVisible();
    await theirs.getByRole("button", { name: "Close the Pick without a result" }).tap();
    await theirs.getByRole("button", { name: "Close for everyone" }).tap();
    await expect(flow(theirs)).toContainText("Dan closed the Pick. Nothing was chosen.");
    await expect(page.getByRole("status").filter({ hasText: "Dan closed the Pick. Nothing was chosen." })).toBeVisible();
    await shot("12-closed", [theirs, "iphone-other"]);
  });

  await friend.close();
  await wide.close();
  expect(problems).toEqual([]);
});
