import { heading, item, para, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = [
  heading("1. Golden Rules"),
  item("Precedence. A card beats this book when they disagree.", { marker: "1.1" }),
  heading("2. The Burrow"),
  heading("2.1 Morning"),
  item("2.1.1 Acorns. An acorn pays for one dig."),
  item("2.1.2 Digging. Dig once a turn, under your own burrows."),
  heading("Index", { page: 3 }),
  para("shelter, 2.1.2", { page: 3 }),
];

test("a word or a number finds the Rule, without leaving the Rules", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto("/");
  // Set up over the API, as this flow is about looking up.
  await page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const { game } = await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json();
    await post(`/api/rulebooks?game=${game.id}&name=Law.pdf`, pdf, "application/pdf");
  }, rulebook(law));
  await page.goto("/library");
  await page.getByRole("link", { name: /Root/ }).tap();
  await page.getByRole("tab", { name: "Rules" }).tap();

  const field = page.getByRole("textbox", { name: "Look up a Rule" });
  await expect(field).toHaveAttribute("placeholder", "Look up a word or a number");
  const contents = page.getByRole("region", { name: "Contents" });
  await expect(contents).toBeVisible();

  await test.step("results come while typing, and the field lifts to give them the screen", async () => {
    await field.tap();
    await field.pressSequentially("burro");
    await expect(page.getByRole("region", { name: "Rules" }).locator("mark").first()).toHaveText(/burrow/i);
    await expect(contents).toBeHidden();
    await expect.poll(async () => (await field.boundingBox())!.y).toBeLessThan(160);
  });

  await test.step("the book's index points at its Rule, and coming back finds the search", async () => {
    await field.fill("shelter");
    await page.getByRole("region", { name: "In the index" }).getByRole("link", { name: "shelter: 2.1.2 Digging" }).tap();
    await expect(page.getByRole("heading", { name: "2.1.2 Digging" })).toBeVisible();
    await page.getByRole("link", { name: "Root" }).first().tap();
    await expect(field).toHaveValue("shelter");
  });

  await test.step("a number finds the clause", async () => {
    await field.fill("2.1.1");
    await page.getByRole("region", { name: "Rules" }).getByRole("link", { name: /Acorns/ }).tap();
    await expect(page.getByRole("heading", { name: "2.1.1 Acorns" })).toBeVisible();
    await page.getByRole("link", { name: "Root" }).first().tap();
  });

  await test.step("with no Rule having every word, those with some are offered", async () => {
    await field.fill("acorn dragon");
    await expect(page.getByRole("status").filter({ hasText: "No Rule has all of" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Rules with some of the words" }).getByRole("link", { name: /Acorns/ })).toBeVisible();
    await field.fill("dragon");
    await expect(page.getByRole("status").filter({ hasText: "No Rule has “dragon”." })).toBeVisible();
    await page.getByRole("button", { name: "Clear" }).tap();
    await expect(contents).toBeVisible();
  });

  expect(problems).toEqual([]);
});
