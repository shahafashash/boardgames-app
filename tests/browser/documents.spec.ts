import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { heading, item, pdf, rulebook } from "../api/rulebook.ts";
import { expect, test, type Page } from "./app.ts";

async function join(page: Page, name: string) {
  await page.goto("/");
  await expect(page.getByText("Nobody has joined yet. You're the first.")).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Choose a PIN" }).tap();
  for (const twice of [1, 2]) {
    if (twice === 2) await expect(page.getByText("Type it once more", { exact: true })).toBeVisible();
    for (const [typed, digit] of [..."4711"].entries()) {
      await page.getByRole("button", { name: digit, exact: true }).tap();
      if (typed < 3) await expect(page.getByRole("img", { name: `${typed + 1} of 4 digits` })).toBeVisible();
    }
  }
  await expect(page.getByRole("status").filter({ hasText: `You've joined, ${name}` })).toBeVisible();
}

// A made-up Game's Law, its errata: no real Rulebook's text.
const law = [
  heading("1. Key Actions"),
  heading("1.1 Making Things"),
  item("1.1.1 Craft. A player may craft once each turn."),
  item("I Cost. Pay the cost first."),
  item("II Order. Then take the card."),
  item("1.1.2 Move. A warrior moves along a path, as in 1.1.1.II."),
  heading("2. Marquise"),
  heading("2.1 Faction Rules and Abilities"),
  item("2.1.1 Keep. Only the Marquise may build there, ignoring 1.1.1 entirely."),
];
const errata = [heading("Corrections"), item("1.1.1 Craft. A player may craft twice each turn.")];
const file = (name: string, content: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(content) });

test("a Game's documents are marked, linked, replaced and removed, and a bad file says what to do", async ({ page, dataDir }) => {
  if (process.env.SHOTS) test.setTimeout(180_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await join(page, "Maya");
  await page.getByRole("link", { name: "Add a Game" }).tap();
  await page.getByLabel("Name").fill("Root");
  await page.getByLabel("Fewest players").fill("2");
  await page.getByLabel("Most players").fill("4");
  await page.getByRole("button", { name: "Next" }).tap();
  await page.getByRole("button", { name: "None" }).tap();

  await test.step("each document is marked, and a locked one says what to do", async () => {
    await page.getByLabel("Choose the Rulebook PDF").setInputFiles([file("The Law.pdf", rulebook(law, { pages: 3 })), file("Root errata.pdf", rulebook(errata)), file("Learn.pdf", pdf({ error: "locked" }))]);
    await expect(page.getByRole("combobox", { name: "Root errata.pdf is marked" })).toHaveValue("errata");
    await expect(page.getByRole("combobox", { name: "Learn.pdf is marked" })).toHaveValue("learn-to-play");
    await shot(page, "documents");
    await page.getByRole("button", { name: "Read them" }).tap();
    await expect(page.getByRole("heading", { name: "It's locked with a password" })).toBeVisible();
    await shot(page, "locked");
    await page.getByRole("button", { name: "Leave it out" }).tap();
    await expect(page.getByRole("heading", { name: "Reading the Rulebook" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).tap();
  });

  await test.step("the Rules switch between the documents", async () => {
    const contents = page.getByRole("region", { name: "Contents" });
    await contents.getByRole("tab", { name: /Root errata/ }).tap();
    await expect(contents).toContainText("Corrections");
    await contents.getByRole("tab", { name: /The Law/ }).tap();
    await contents.getByRole("button", { name: /1 Key Actions/ }).tap();
    await contents.getByRole("button", { name: /1\.1 Making Things/ }).tap();
    await shot(page, "contents");
    await contents.getByRole("link", { name: /1\.1\.2 Move/ }).tap();
  });

  await test.step("a reference opens its clause, which errata wins over and a faction changes", async () => {
    await page.getByRole("article").getByRole("link", { name: "1.1.1.II" }).tap();
    await expect(page.getByRole("heading", { name: "1.1.1 Craft" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Sub-clauses" }).locator("[aria-current]")).toContainText("Then take the card.");
    await expect(page.getByRole("complementary", { name: "Corrected by Root errata" })).toContainText("twice each turn");
    await expect(page.getByRole("region", { name: "Changed by" })).toContainText("2.1.1 Keep");
    await shot(page, "rule-corrected");
    await page.getByRole("region", { name: "Changed by" }).getByRole("link").tap();
    await expect(page.getByRole("region", { name: "Changes the general Rule" })).toContainText("1.1.1 Craft");
    await shot(page, "rule-faction");
    await page.getByRole("region", { name: "Changes the general Rule" }).getByRole("link").tap();
    await page.getByRole("complementary", { name: "Corrected by Root errata" }).getByRole("link").tap();
    await expect(page.getByRole("region", { name: "Corrects, and wins over" })).toContainText("1.1.1 Craft");
    await shot(page, "rule-note");
    await page.getByRole("link", { name: "Root" }).first().tap();
  });

  await test.step("from About one is replaced, and another removed", async () => {
    await page.getByRole("tab", { name: "About" }).tap();
    await shot(page, "about");
    await page.getByRole("link", { name: "Replace The Law" }).tap();
    await page.getByLabel("Choose the new PDF").setInputFiles(file("The Law v2.pdf", rulebook(law, { pages: 4, unread: [3, 4] } as never)));
    await shot(page, "replace");
    await page.getByRole("button", { name: "Read it" }).tap();
    await page.getByRole("button", { name: "Done" }).tap();
    await page.getByRole("tab", { name: "About" }).tap();
    await expect(page.getByText("Read, except pages 3 and 4. Questions about them may go unanswered.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Replace The Law v2" })).toBeVisible();
    await shot(page, "about-unread");
    await page.getByRole("button", { name: "Remove Root errata" }).tap();
    await shot(page, "remove");
    await page.getByRole("button", { name: "Remove for everyone" }).tap();
    await expect(page.getByRole("button", { name: "Remove Root errata" })).toHaveCount(0);
  });

  await test.step("a file that isn't a PDF says so", async () => {
    await page.getByRole("link", { name: "Add a document" }).tap();
    await page.getByLabel("Add another PDF").setInputFiles(file("law.jpg", "a photo"));
    await page.getByRole("button", { name: "Read them" }).tap();
    await expect(page.getByRole("heading", { name: "That isn't a PDF" })).toBeVisible();
    await expect(page.getByText("This one is a photo (.jpg).")).toBeVisible();
    await shot(page, "not-a-pdf");
    await page.getByRole("button", { name: "Choose a PDF" }).tap();
    await expect(page.getByLabel("Add another PDF")).toBeAttached();
  });

  expect(problems).toEqual([]);
});

async function shot(page: Page, name: string) {
  const to = process.env.SHOTS;
  if (!to) return;
  const phone = page.viewportSize()!;
  await page.waitForTimeout(700);
  for (const look of ["vellum", "candlelit"]) {
    for (const [device, size] of [["phone", phone], ["laptop", { width: 1280, height: 800 }]] as const) {
      await page.setViewportSize(size);
      await page.evaluate((value) => {
        localStorage.setItem("look", value);
        (window as unknown as { applyLook: () => void }).applyLook();
      }, look);
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${to}/${name}-${device}-${look}.png` });
    }
  }
  await page.setViewportSize(phone);
  await page.evaluate(() => {
    localStorage.removeItem("look");
    (window as unknown as { applyLook: () => void }).applyLook();
  });
}
