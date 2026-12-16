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
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${shots}/${name}-${device}-${look}.png` });
    }
    await page.evaluate(() => delete document.documentElement.dataset.theme);
  }
}

test("a ranked Vote that ties, on two phones, is settled by the Wheel", async ({ page, browser, baseURL, contextOptions }) => {
  test.setTimeout(300_000);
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

  for (const name of ["Root", "Cascadia", "Slay the Spire", "Wingspan"]) await addGame(page, name);
  const flow = (one: Page) => one.getByRole("dialog", { name: "Pick" });
  await theirs.getByRole("link", { name: "Pick" }).tap();
  await desk.getByRole("link", { name: "Pick" }).click();
  await page.getByRole("link", { name: "Pick" }).tap();
  await page.reload();

  await page.getByRole("button", { name: "Start a Pick" }).tap();
  await page.getByRole("button", { name: "Next" }).tap();
  await page.getByRole("button", { name: "Show 4 Games" }).tap();
  await theirs.getByRole("button", { name: "Join the Pick" }).tap();
  await desk.getByRole("button", { name: "Join the Pick" }).click();
  for (const name of ["Root", "Slay the Spire", "Wingspan", "Cascadia"]) await flow(page).getByRole("button", { name: new RegExp(`^${name}`) }).tap();
  await expect(flow(theirs)).toContainText("4 of 6 nominated");
  await page.getByRole("button", { name: "Next · choose the way" }).tap();
  await page.getByRole("radio", { name: /Ranked Vote/ }).tap();
  await shot("1-way", [page, "iphone"]);
  await page.getByRole("button", { name: "Start the Vote" }).tap();

  /** Taps the Games in order of preference, on this phone. */
  const rank = async (one: Page, ...names: string[]) => {
    for (const name of names) await flow(one).getByRole("button", { name, exact: true }).tap();
  };

  await test.step("a ballot is tapped in order, and a tap takes one out again", async () => {
    await expect(flow(theirs).getByRole("heading", { name: "Your top 3" })).toBeVisible();
    await rank(page, "Cascadia");
    await flow(page).getByRole("button", { name: "Cascadia, your 1st choice" }).tap();
    await rank(page, "Root", "Slay the Spire");
    await expect(flow(page).getByRole("button", { name: "Lock my vote" })).toBeDisabled();
    await rank(page, "Wingspan");
    await expect(flow(page).getByRole("button", { name: "Root, your 1st choice" })).toBeVisible();
    await shot("2-ranked", [page, "iphone"], [desk, "laptop"]);
  });

  await test.step("phones hear only how many have locked", async () => {
    await rank(theirs, "Slay the Spire", "Root", "Wingspan");
    await theirs.getByRole("button", { name: "Lock my vote" }).tap();
    await expect(flow(theirs).getByRole("heading", { name: "Vote locked" })).toBeVisible();
    await expect(flow(page)).toContainText("1 of 4 have locked their vote");
    await shot("3-waiting", [theirs, "iphone-other"]);
    await page.getByRole("button", { name: "Lock my vote" }).tap();
    await expect(flow(theirs)).toContainText("2 of 4 have locked their vote");
    await expect(flow(theirs).getByRole("button", { name: "Show results to everyone" })).toHaveCount(0);
    await shot("4-locked", [page, "iphone"]);
    // Its own ballot is still on the phone after a reload.
    await theirs.reload();
    await theirs.getByRole("button", { name: "Join the Pick" }).tap();
    await expect(flow(theirs).getByRole("list", { name: "Your ballot" }).getByRole("listitem")).toContainText(["Slay the Spire", "Root", "Wingspan"]);
  });

  await test.step("the starter shows the results everywhere, and the tie is named", async () => {
    await page.getByRole("button", { name: "Show results to everyone" }).tap();
    for (const one of [page, theirs, desk]) {
      await expect(flow(one)).toContainText("Root and Slay the Spire tie on 5.");
      await expect(flow(one).getByRole("listitem", { name: "Wingspan: 2 points" })).toBeVisible();
    }
    await flow(theirs).getByText("See every ballot").tap();
    await expect(flow(theirs).getByRole("row", { name: /^Dan/ })).toContainText("Slay the SpireRootWingspan");
    await shot("5-tie", [page, "iphone"], [theirs, "iphone-other"], [desk, "laptop"]);
    await flow(theirs).getByRole("row", { name: /^Maya/ }).evaluate((row) => row.scrollIntoView({ block: "center" }));
    await shot("5-ballots", [theirs, "iphone-other"]);
  });

  await test.step("the Wheel turns between the two, and the winner goes on the table", async () => {
    await page.getByRole("button", { name: "Spin for the tie" }).tap();
    for (const one of [theirs, desk]) await expect(flow(one).getByRole("img", { name: /^The Wheel with (Root, Slay the Spire|Slay the Spire, Root)$/ })).toBeVisible();
    await shot("6-spin", [theirs, "iphone-other"]);
    const see = flow(page).getByRole("button", { name: /^See (Root|Slay the Spire)$/ });
    await expect(see).toBeEnabled({ timeout: 30_000 });
    const name = (await see.innerText()).replace("See ", "").trim();
    await see.tap();
    await expect(flow(page)).toContainText("won the tie on the Wheel · 5 points");
    await shot("7-winner", [page, "iphone"]);
    await expect(desk.getByRole("button", { name: `See ${name}` })).toBeEnabled({ timeout: 30_000 });
  });

  await test.step("an unranked Vote with one winner, read later from the Pick tab", async () => {
    await theirs.getByRole("button", { name: /^Close this screen/ }).tap().catch(() => {});
    await page.getByRole("button", { name: /^Close this screen/ }).tap();
    await page.getByRole("button", { name: "Start a Pick" }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "Show 4 Games" }).tap();
    for (const name of ["Root", "Cascadia", "Wingspan"]) await flow(page).getByRole("button", { name: new RegExp(`^${name}`) }).tap();
    await page.getByRole("button", { name: "Next · choose the way" }).tap();
    await page.getByRole("radio", { name: /^Vote/ }).tap();
    await page.getByRole("button", { name: "Start the Vote" }).tap();
    await flow(page).getByRole("radio", { name: /Cascadia/ }).tap();
    await shot("8-unranked", [page, "iphone"]);
    await page.getByRole("button", { name: "Lock my vote" }).tap();
    await page.getByRole("button", { name: "Show results to everyone" }).tap();
    await expect(flow(page).getByRole("listitem", { name: "Cascadia: 1 vote" })).toBeVisible();
    await shot("9-results", [page, "iphone"]);
    await page.getByRole("button", { name: "See Cascadia" }).tap();
    await expect(flow(page)).toContainText("won the Vote · 1 vote");
    await theirs.getByRole("button", { name: "See the results" }).tap();
    await expect(flow(theirs).getByRole("listitem", { name: "Cascadia: 1 vote" })).toBeVisible();
    await shot("10-later", [theirs, "iphone-other"]);
  });

  await friend.close();
  await wide.close();
  expect(problems).toEqual([]);
});
