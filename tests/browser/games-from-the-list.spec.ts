import { lanterns, setUpList } from "../api/made-up-list.ts";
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

test("a Member adds a Game from the list", async ({ page, baseURL, dataDir }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  // Set up while the app runs: it is used at once.
  await setUpList(dataDir, [
    lanterns,
    { id: 102, name: "Lantern Keep", year: 2001, players: [2, 2], time: [20, 20], weight: 1.5, ratings: 5 },
  ]);
  await join(page, "Maya");
  await page.getByRole("link", { name: "Add a Game" }).tap();
  const box = page.getByRole("textbox", { name: "Name of the Game" });
  const row = page.getByRole("button", { name: /Lantern Vale/ });

  await test.step("a few letters find it, with its year, players, time and weight", async () => {
    await expect(page.getByText("2 Games, from BoardGameGeek's list.")).toBeVisible();
    await box.fill("lant");
    await expect(row).toHaveText(/2019 · 1–4 players · 30–90 min · weight 2\.9/);
  });

  await test.step("picking it fills in its details, marked as from the list and all editable", async () => {
    await row.tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByText("from the list", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveValue("Lantern Vale");
    await expect(page.getByLabel("Fewest players")).toHaveValue("1");
    await expect(page.getByLabel("Most players")).toHaveValue("4");
    await expect(page.getByLabel("Best with")).toHaveValue("2");
    await expect(page.getByLabel("Time in minutes")).toHaveValue("30–90");
    await expect(page.getByLabel("Weight")).toHaveValue("2.94");
    await expect(page.getByRole("button", { name: "Co-op" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Competitive" })).toHaveAttribute("aria-pressed", "false");

    await page.getByLabel("Most players").fill("5");
    await page.getByRole("button", { name: "Back" }).tap();
    await expect(box).toHaveValue("lant");
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByLabel("Most players")).toHaveValue("5");
    await page.getByRole("button", { name: "Competitive" }).tap();
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "Add a Game" }).tap();
    await page.getByRole("button", { name: "Not now" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "Lantern Vale is in the Library" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Lantern Vale.*1–5 pl · 30–90 min · 2\.9/ })).toBeVisible();
  });

  await test.step("the list marks it, and a Game not in it leads on to typing its details", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await box.fill("lantern");
    await expect(row).toBeDisabled();
    await expect(row).toContainText("In the Library");
    await expect(page.getByRole("button", { name: /Lantern Keep/ })).toBeEnabled();

    await box.fill("Twisted Cryptids");
    await expect(page.getByText("No Game called “Twisted Cryptids” in the list.")).toBeVisible();
    await page.getByRole("button", { name: "Type its details" }).tap();
    await expect(page.getByLabel("Name")).toHaveValue("Twisted Cryptids");
    await page.getByLabel("Fewest players").fill("2");
    await page.getByLabel("Most players").fill("5");
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "None" }).tap();
    await page.getByRole("button", { name: "Not now" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "Twisted Cryptids is in the Library" })).toBeVisible();
  });

  expect(problems).toEqual([]);
});
