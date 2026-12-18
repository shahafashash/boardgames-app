import { mkdirSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { heading, item, rulebook } from "../api/rulebook.ts";
import { expect, test } from "./app.ts";

// A made-up Game's Law: no real Rulebook's text.
const law = (rulers: string) => rulebook([heading("1. The Burrow"), item(`1.1 Rulers. ${rulers}`), item("1.2 Digging. Dig once a turn, under your own burrows.")]);
const first = law("Whoever has the most moles in a burrow rules it; a tie means nobody rules it.");
const second = law("Whoever has the most moles in a burrow rules it; on a tie the oldest mole does.");

test.use({
  model: {
    write: () => ({ quote: "", verdict: "No one", answer: "A tie leaves the burrow without a ruler.", coverage: "full", body: "text", cited: [1], answerable: true, ask_back: "", suggestion: "", visual: { kind: "none", brief: "" } }),
  },
});

const tie = "Who rules a burrow when moles are tied?";

async function setUp(page: Page) {
  await page.goto("/");
  return page.evaluate(async (pdf) => {
    const post = (path: string, body: string, type = "application/json") => fetch(path, { method: "POST", headers: { "content-type": type }, body });
    await post("/api/members", JSON.stringify({ name: "Maya", pin: "4711" }));
    const root = (await (await post("/api/games", JSON.stringify({ name: "Root", minPlayers: 2, maxPlayers: 4 }))).json()).game.id as number;
    await post(`/api/rulebooks?game=${root}&name=Law.pdf`, pdf, "application/pdf");
    await post("/api/now-playing", JSON.stringify({ gameId: root }));
    return root;
  }, first);
}

/** Puts a newer Law in the old one's place. */
const replace = (page: Page, root: number) =>
  page.evaluate(
    async ({ root, pdf }) => {
      const [old] = (await (await fetch(`/api/rulebooks?game=${root}`)).json()).documents;
      await fetch(`/api/rulebooks?game=${root}&name=Law.pdf&replaces=${old.id}`, { method: "POST", headers: { "content-type": "application/pdf" }, body: pdf });
    },
    { root, pdf: second },
  );

/** Set SHOTS to a folder to keep a picture of each state, in both looks. */
async function shot(page: Page, name: string) {
  const folder = process.env.SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.waitForTimeout(900);
  for (const look of ["vellum", "candlelit"]) {
    await page.evaluate((look) => (look === "candlelit" ? (document.documentElement.dataset.theme = "candlelit") : delete document.documentElement.dataset.theme), look);
    await page.screenshot({ path: `${folder}/${name}-${look}.png` });
  }
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

test("an earlier answer is offered, flagged and marked out of date, on a phone", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const root = await setUp(page);
  await page.goto("/library");
  const sheet = page.getByRole("dialog", { name: "Root's Chat" });
  const field = sheet.getByRole("textbox", { name: "Ask a Question" });
  const panel = sheet.getByRole("group", { name: "Asked before" });
  const send = () => sheet.getByRole("button", { name: "Ask", exact: true }).dispatchEvent("click");

  await test.step("typing the same Question offers the answer it got, with who asked and when", async () => {
    await page.getByRole("complementary", { name: "On the table: Root" }).getByRole("button", { name: "Ask" }).tap();
    await field.fill(tie);
    await send();
    await expect(sheet.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(panel).toHaveCount(0);
    await field.fill("who rules a burrow when moles are tied");
    await expect(panel).toContainText("Asked before · same Question");
    await expect(panel).toContainText(/Maya · \d\d:\d\d/);
    await expect(panel).toContainText("A tie leaves the burrow without a ruler.");
    await expect(panel).toContainText("Same Game, same Expansions in play");
    await expect(sheet.getByText("Following up on")).toHaveCount(0);
    await shot(page, "phone-asked");
    await panel.getByRole("button", { name: "Open that answer" }).dispatchEvent("click");
    await expect(panel).toHaveCount(0);
    await expect(field).toHaveValue("");
    await expect(sheet.getByRole("article")).toHaveCount(1);
  });

  await test.step("or it is asked anyway", async () => {
    await field.fill(tie);
    await panel.getByRole("button", { name: "Ask anyway · ~30 s" }).dispatchEvent("click");
    await expect(sheet.getByRole("article")).toHaveCount(2);
    await expect(sheet.getByRole("heading", { name: "No one." })).toHaveCount(2);
    // The same Question over again follows nothing.
    await expect(sheet.getByText(/following up on/)).toHaveCount(0);
  });

  await test.step("an answer is flagged as wrong, stays with its warning, and is not offered", async () => {
    const [one, two] = [sheet.getByRole("article").nth(0), sheet.getByRole("article").nth(1)];
    for (const article of [one, two]) await article.getByRole("button", { name: "Flag as wrong" }).dispatchEvent("click");
    await expect(two.getByText("Flagged by Maya · it may be wrong")).toBeVisible();
    await expect(two.getByRole("heading", { name: "No one." })).toBeVisible();
    await field.fill(tie);
    await page.waitForTimeout(900);
    await expect(panel).toHaveCount(0);
    await field.fill("");
    await shot(page, "phone-flagged");
    await two.getByRole("button", { name: "Flagged as wrong" }).dispatchEvent("click");
    await expect(two.getByText("Flagged by Maya")).toHaveCount(0);
  });

  await test.step("Rule search has them under Asked before", async () => {
    await sheet.getByRole("button", { name: "Close the Chat" }).dispatchEvent("click");
    await page.goto("/library");
    await page.getByRole("link", { name: /Root/ }).first().tap();
    await page.getByRole("tab", { name: "Rules" }).tap();
    await page.getByRole("textbox", { name: "Look up a Rule" }).fill(tie);
    const before = page.getByRole("region", { name: "Asked before" });
    await expect(before).toContainText("No one");
    await before.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await shot(page, "phone-search");
    await before.getByRole("button").first().dispatchEvent("click");
    await expect(sheet.getByRole("article")).toHaveCount(2);
  });

  await test.step("a changed document marks the answers that cite the changed Rule, to ask again", async () => {
    await replace(page, root);
    await expect(sheet.getByText("May be out of date")).toHaveCount(2);
    await sheet.getByRole("article").nth(1).getByText("May be out of date").scrollIntoViewIfNeeded();
    await shot(page, "phone-outdated");
    await sheet.getByRole("article").nth(1).getByRole("button", { name: "Ask again" }).dispatchEvent("click");
    await expect(sheet.getByRole("article")).toHaveCount(3);
    const latest = sheet.getByRole("article").nth(2);
    await expect(latest.getByRole("heading", { name: "No one." })).toBeVisible();
    await expect(latest.getByText("May be out of date")).toHaveCount(0);
    await expect(latest.getByText(/following up on/)).toHaveCount(0);
  });

  await test.step("the lists of Chats carry the marks", async () => {
    await sheet.getByRole("article").nth(2).getByRole("button", { name: "Flag as wrong" }).dispatchEvent("click");
    await expect(sheet.getByRole("article").nth(2).getByText("Flagged by Maya")).toBeVisible();
    await page.goto("/chats");
    await expect(page.getByRole("region", { name: "Tonight" }).getByRole("img", { name: "Flagged as wrong" })).toBeVisible();
    await shot(page, "phone-chats-marks");
  });

  expect(problems).toEqual([]);
});

test.describe("on a laptop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the suggestion is over the dock's field, and the Host downloads what is flagged", async ({ page }) => {
    await setUp(page);
    await page.goto("/library");
    const dock = page.getByRole("complementary", { name: "On the table: Root" });
    const field = dock.getByRole("textbox", { name: "Ask a Question" });
    await field.fill(tie);
    await dock.getByRole("button", { name: "Ask", exact: true }).dispatchEvent("click");
    await expect(dock.getByRole("heading", { name: "No one." })).toBeVisible();
    await field.fill(tie);
    await expect(dock.getByRole("group", { name: "Asked before" })).toBeVisible();
    await shot(page, "laptop-asked");
    await field.fill("");
    await dock.getByRole("button", { name: "Flag as wrong" }).dispatchEvent("click");
    await expect(dock.getByText("Flagged by Maya · it may be wrong")).toBeVisible();
    await shot(page, "laptop-flagged");

    await page.getByRole("button", { name: /^Settings/ }).first().click();
    const link = page.getByRole("dialog", { name: "Settings" }).getByRole("link", { name: /Flagged answers/ });
    await expect(link).toBeVisible();
    await shot(page, "laptop-settings");
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe("flagged-answers.md");
    expect(readFileSync(await download.path(), "utf8")).toContain(`| F01 | table |  | ${tie} |`);
  });
});
