import { doclingJson, numbered, pdf } from "../api/rulebook.ts";
import { expect, test, type Page } from "./app.ts";

/** Joins and fills the Library over the API, as other phones would have. */
async function library(page: Page) {
  await page.goto("/");
  const post = async (path: string, data: unknown, headers?: Record<string, string>) => {
    const sent = await page.request.post(path, { data: data as object, headers });
    expect(sent.ok()).toBe(true);
    return sent.json();
  };
  await post("/api/members", { name: "Maya", pin: "4711" });
  const add = async (game: object) => (await post("/api/games", game)).game.id as number;
  await add({ name: "Azul", minPlayers: 2, maxPlayers: 4, time: { min: 30, max: 45 }, weight: 1.8, modes: ["competitive"] });
  await add({ name: "Gloomhaven", minPlayers: 1, maxPlayers: 4, time: { min: 90, max: 150 }, weight: 3.9, modes: ["coop", "solo"] });
  await add({ name: "Mystery", minPlayers: 3, maxPlayers: 10 });
  const root = await add({ name: "Root", minPlayers: 2, maxPlayers: 4, time: { min: 60, max: 90 }, weight: 2.8, modes: ["competitive"] });
  await post("/api/expansions", { gameId: root, name: "Root: The Riverfolk Expansion", maxPlayers: 6 });
  await post(`/api/rulebooks?game=${root}&name=Law.pdf`, Buffer.from(pdf({ pages: 3, document: doclingJson(numbered) })), { "content-type": "application/pdf" });
  await page.goto("/library");
}

// A tap while the sheet is still sliding up would miss.
const settled = (page: Page) => expect(page.getByRole("dialog").locator("> div")).toHaveCSS("transform", "none");

test("a Member narrows the Library on a phone", async ({ page }) => {
  // A long flow: every filter, one after the other.
  test.slow();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await library(page);
  const row = (name: string) => page.getByRole("listitem").getByRole("link", { name: new RegExp(name) });
  const chip = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
  const counted = (line: string) => expect(page.getByRole("status").filter({ hasText: line })).toBeVisible();

  await test.step("by name, with a message when nothing matches", async () => {
    await counted("4 Games, A to Z");
    await page.getByRole("searchbox").fill("catan");
    await expect(page.getByText("No Game called “catan” in the Library.")).toBeVisible();
    await page.getByRole("searchbox").fill("oo");
    await counted("2 of 4 Games");
    await page.getByRole("searchbox").fill("");
  });

  await test.step("a chip's drop-down applies at once, counting Expansions", async () => {
    await chip("Players").tap();
    await expect(page.getByText("Counts every Expansion we have.")).toBeVisible();
    await chip("5").tap();
    await counted("2 of 4 fit 5 players");
    await expect(page.getByText("Counts every Expansion we have.")).toBeHidden();
    await expect(row("Root")).toContainText("Needs Riverfolk");
    await expect(row("Root")).toContainText("Rulebook");
    await expect(row("Mystery")).not.toContainText("Needs");
  });

  await test.step("a detail that isn't set still matches, and is marked", async () => {
    await chip("Weight").tap();
    await chip("Medium").tap();
    await counted("2 of 4 fit 5 players, medium weight");
    await expect(row("Mystery")).toContainText("Weight not set");
  });

  await test.step("going to a Game and back keeps the filters", async () => {
    await row("Root").tap();
    await expect(page.getByRole("tab", { name: "About" })).toBeVisible();
    await page.getByRole("link", { name: "Library" }).first().tap();
    await counted("2 of 4 fit 5 players, medium weight");
  });

  await test.step("when nothing fits, loosening one brings Games back", async () => {
    await chip("Modes").tap();
    await chip("Co-op").tap();
    await chip("Solo").tap();
    await page.keyboard.press("Escape");
    await chip("5 players").tap();
    await chip("8").tap();
    await chip("Medium").tap();
    await chip("Heavy").tap();
    await chip("Co-op, Solo").tap();
    await chip("Solo").tap();
    await chip("All filters · 3").tap();
    await settled(page);
    await page.getByRole("button", { name: "Has a Rulebook" }).tap();
    await page.getByRole("button", { name: "Show 0 Games" }).tap();
    await expect(page.getByRole("heading", { name: "No Game fits all of these" })).toBeVisible();
    await expect(page.getByText("Nothing in the Library is heavy co-op for 8 players, with a Rulebook.")).toBeVisible();
    await expect(page.getByRole("button", { name: /With or without a Rulebook.*Mystery.*1 Game/ })).toBeVisible();
    await page.getByRole("button", { name: "Clear all filters" }).tap();
    await counted("4 Games, A to Z");

    await chip("Players").tap();
    await chip("8").tap();
    await chip("Modes").tap();
    await chip("Co-op").tap();
    await expect(page.getByRole("heading", { name: "No Game fits" })).toBeHidden();
    await counted("1 of 4 fit 8 players, co-op");
    await expect(row("Mystery")).toContainText("Modes not set");
  });

  await test.step("All filters waits for Show, and Clear empties it", async () => {
    await chip("All filters · 2").tap();
    await settled(page);
    await page.getByRole("button", { name: "Clear", exact: true }).tap();
    await page.getByRole("button", { name: "Under 30 min" }).tap();
    await counted("1 of 4 fit 8 players, co-op");
    await page.getByRole("button", { name: "Show 1 Game" }).tap();
    await counted("1 of 4 fit under 30 min");
    await chip("All filters · 1").tap();
    await settled(page);
    await expect(page.getByRole("button", { name: "Fewer players" })).toBeDisabled();
    await page.getByRole("button", { name: "More players" }).tap();
    await page.getByRole("button", { name: "More players" }).tap();
    await page.getByRole("button", { name: "More players" }).tap();
    await page.getByRole("button", { name: "Show 1 Game" }).tap();
    await counted("1 of 4 fit 3 players, under 30 min");
  });

  await test.step("the offer to loosen says what comes back", async () => {
    await chip("3 players").tap();
    await chip("Any number").tap();
    await chip("Weight").tap();
    await chip("Light").tap();
    await chip("Modes").tap();
    await chip("Co-op").tap();
    await page.keyboard.press("Escape");
    await chip("Under 30 min").tap();
    await chip("Any").tap();
    await expect(page.getByRole("heading", { name: "No Game fits" })).toBeHidden();
    await chip("Players").tap();
    await chip("1").tap();
    await expect(page.getByRole("heading", { name: "No Game fits all of these" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Any number of players.*Mystery.*1 Game/ })).toBeVisible();
    await page.getByRole("button", { name: /Any weight.*Gloomhaven.*1 Game/ }).tap();
    await expect(row("Gloomhaven")).toBeVisible();
    await counted("1 of 4 fit 1 player, co-op");
  });

  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  // Wide enough for the Modes column.
  test.use({ viewport: { width: 1600, height: 900 }, isMobile: false });

  test("the table sorts by its columns", async ({ page }) => {
    await library(page);
    const names = () => page.locator("tbody tr td:first-child a > span > span:first-child").allTextContents();
    const by = (title: string) => page.getByRole("columnheader", { name: title, exact: true }).getByRole("button").tap();

    await expect.poll(names).toEqual(["Azul", "Gloomhaven", "Mystery", "Root"]);
    await by("Game");
    await expect.poll(names).toEqual(["Root", "Mystery", "Gloomhaven", "Azul"]);
    await by("Players");
    await expect.poll(names).toEqual(["Gloomhaven", "Azul", "Root", "Mystery"]);
    await by("Weight");
    await expect.poll(names).toEqual(["Azul", "Root", "Gloomhaven", "Mystery"]);
    await by("Weight");
    // Not set stays last.
    await expect.poll(names).toEqual(["Gloomhaven", "Root", "Azul", "Mystery"]);
    await expect(page.getByRole("columnheader", { name: "Weight" })).toHaveAttribute("aria-sort", "descending");
    await by("Time");
    await expect.poll(names).toEqual(["Azul", "Root", "Gloomhaven", "Mystery"]);
    await by("Modes");
    await expect.poll(names).toEqual(["Gloomhaven", "Azul", "Root", "Mystery"]);
    await by("Rules");
    await expect.poll(names).toEqual(["Root", "Azul", "Gloomhaven", "Mystery"]);
    await expect(page.getByRole("cell", { name: "Has a Rulebook" })).toBeVisible();
  });
});
