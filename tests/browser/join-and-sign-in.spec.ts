import { expect, test, type Page } from "./app.ts";

async function typePin(page: Page, pin: string) {
  for (const [typed, digit] of [...pin].entries()) {
    await page.getByRole("button", { name: digit, exact: true }).tap();
    if (typed < 3) await expect(page.getByRole("img", { name: `${typed + 1} of 4 digits` })).toBeVisible();
  }
}

test("a group joins, and comes back with name and PIN", async ({ page, browser, baseURL, contextOptions }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));

  await test.step("the first person is told nobody has joined, and joins", async () => {
    await page.goto("/");
    await expect(page.getByText("Nobody has joined yet. You're the first.")).toBeVisible();
    await page.getByLabel("Your name").fill("Maya");
    await page.getByRole("button", { name: "Choose a PIN" }).tap();
    await expect(page.getByText("Maya, choose a 4-digit PIN")).toBeVisible();
    await typePin(page, "4711");
    await expect(page.getByText("Type it once more", { exact: true })).toBeVisible();
    await typePin(page, "4711");

    await expect(page.getByRole("status")).toContainText("You've joined, Maya");
    await expect(page.getByRole("heading", { name: "No Games yet" })).toBeVisible();
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(false);
  });

  await test.step("the three tabs are there", async () => {
    const tabs = page.getByRole("navigation", { name: "Tabs" });
    await tabs.getByRole("link", { name: "Pick" }).tap();
    await expect(page.getByRole("heading", { name: "Nothing to pick from" })).toBeVisible();
    await tabs.getByRole("link", { name: "Chats" }).tap();
    await expect(page.getByRole("heading", { name: "No Chats yet" })).toBeVisible();
    await tabs.getByRole("link", { name: "Library" }).tap();
    await expect(page.getByRole("heading", { name: "No Games yet" })).toBeVisible();
  });

  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const theirs = await friend.newPage();
  theirs.on("pageerror", (error) => problems.push(error.message));

  await test.step("a friend joins through New here, told of a taken name and of PINs that differ", async () => {
    await theirs.goto("/");
    await theirs.getByRole("button", { name: "New here" }).tap();
    await theirs.getByLabel("Your name").fill("maya");
    await typePin(theirs, "1234");
    await expect(theirs.getByRole("alert").filter({ hasText: "There's already a Maya. Add a letter, like Maya K." })).toBeVisible();

    await theirs.getByLabel("Your name").fill("Dan");
    await expect(theirs.getByRole("img", { name: "0 of 4 digits" })).toBeVisible();
    await typePin(theirs, "1234");
    await expect(theirs.getByText("Type it once more", { exact: true })).toBeVisible();
    await typePin(theirs, "1235");
    await expect(theirs.getByText("Those two didn't match. Choose your PIN again.")).toBeVisible();
    await typePin(theirs, "1234");
    await expect(theirs.getByText("Type it once more", { exact: true })).toBeVisible();
    await typePin(theirs, "1234");
    await expect(theirs.getByRole("status")).toContainText("You've joined, Dan");
  });

  await test.step("tapping a name and typing the fourth digit signs in", async () => {
    await friend.clearCookies();
    await theirs.reload();
    await theirs.getByRole("button", { name: "Maya" }).tap();
    await typePin(theirs, "0000");
    await expect(theirs.getByText("That isn't Maya's PIN. Try again.")).toBeVisible();
    await expect(theirs.getByRole("img", { name: "0 of 4 digits" })).toBeVisible();
    await typePin(theirs, "4711");

    await expect(theirs.getByRole("status")).toContainText(/Signed in as Maya until \d\d:\d\d/);
    await expect(theirs.getByRole("heading", { name: "No Games yet" })).toBeVisible();
    await theirs.reload();
    await expect(theirs.getByRole("heading", { name: "No Games yet" })).toBeVisible();
  });

  await friend.close();
  expect(problems).toEqual([]);
});
