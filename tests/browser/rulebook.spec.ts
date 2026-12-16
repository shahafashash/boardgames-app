import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { heading, item, para, rulebook, table } from "../api/rulebook.ts";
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

// A made-up Game's Law: no real Rulebook's text.
const law = [
  heading("1. Golden Rules"),
  item("Precedence. A card beats this book when they disagree.", { marker: "1.1" }),
  heading("2. The Burrow"),
  heading("2.1 Morning"),
  para("Each morning, every player takes one acorn from the shared pile and sets it beside their own burrow before anybody moves."),
  item("2.1.1 Acorns. An acorn pays for one dig, as told in 1.1."),
  item("I Hoarding. Keep at most five."),
  item("II Sharing. A gift costs nothing."),
  item("a Guests. They share too."),
  table([
    ["Players", "Acorns"],
    ["2", "12"],
    ["4", "20"],
  ]),
  item("2.1.2 Digging. Dig once a turn.", { page: 3 }),
];

test("a Rulebook is attached while adding a Game, read where every phone sees it, and browsed", async ({ page, browser, baseURL, contextOptions }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const gate = joinPath(mkdtempSync(joinPath(tmpdir(), "gamenight-gate-")), "go");
  await join(page, "Maya");

  await test.step("adding a Game leads to its Rulebook", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await page.getByLabel("Name").fill("Root");
    await page.getByLabel("Fewest players").fill("2");
    await page.getByLabel("Most players").fill("4");
    await page.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("button", { name: "None" }).tap();
    await page.getByRole("button", { name: "Read them" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "Choose a PDF first." })).toBeVisible();
    await page.getByLabel("Choose the Rulebook PDF").setInputFiles({ name: "Law of Root.pdf", mimeType: "application/pdf", buffer: Buffer.from(rulebook(law, { hold: gate, pages: 32 })) });
    await page.getByRole("button", { name: "Read them" }).tap();
    const progress = page.getByRole("status", { name: "Reading Law of Root" });
    await expect(progress).toContainText("about 3 min left");
    await expect(progress.getByRole("listitem")).toHaveText(["Reading the pages · 32 pages", "Finding the numbered clauses", "Cutting it into Rules"]);
  });

  const friend = await browser.newContext({ ...test.info().project.use, ...contextOptions, baseURL });
  const theirs = await friend.newPage();
  theirs.on("pageerror", (error) => problems.push(error.message));

  await test.step("another phone sees it being read, and the reading goes on when the first leaves", async () => {
    await join(theirs, "Dan");
    await theirs.getByRole("link", { name: /Root/ }).tap();
    await expect(theirs.getByRole("status", { name: "Reading Law of Root" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).tap();
    await expect(page.getByRole("status", { name: "Reading Law of Root" })).toBeVisible();
    writeFileSync(gate, "");
    await expect(theirs.getByRole("heading", { name: "The Rulebook is read" })).toBeVisible();
  });

  await test.step("the contents fold open by the book's outline", async () => {
    const contents = page.getByRole("region", { name: "Contents" });
    await expect(contents).toContainText("Golden Rules");
    await contents.getByRole("button", { name: /2 The Burrow/ }).tap();
    await contents.getByRole("button", { name: /2\.1 Morning/ }).tap();
    await expect(contents.getByRole("link", { name: /2\.1\.2 Digging p\.3/ })).toBeVisible();
    await contents.getByRole("link", { name: "Read 2.1 itself" }).tap();
    await expect(page.getByRole("heading", { name: "2.1 Morning" })).toBeVisible();
    await expect(page.getByRole("article")).toContainText("2 The Burrow");
  });

  await test.step("a Rule is its own screen, and the way back finds the contents as they were", async () => {
    await page.getByRole("link", { name: "Root" }).first().tap();
    await page.getByRole("region", { name: "Contents" }).getByRole("link", { name: /2\.1\.1 Acorns/ }).tap();
    const rule = page.getByRole("article");
    await expect(page.getByRole("heading", { name: "2.1.1 Acorns" })).toBeVisible();
    await expect(rule).toContainText("2 The Burrow › 2.1 Morning");
    await expect(rule).toContainText("Law of Root · page 2");
    await expect(rule.getByRole("cell", { name: "20" })).toBeVisible();
    await expect(rule.getByRole("list", { name: "Sub-clauses" }).getByRole("listitem")).toHaveText(["IHoarding. Keep at most five.", "IISharing. A gift costs nothing.", "aGuests. They share too."]);
    await page.getByRole("link", { name: "Root" }).first().tap();
    await expect(page.getByRole("region", { name: "Contents" }).getByRole("link", { name: /2\.1\.1 Acorns/ })).toBeVisible();
  });

  await test.step("under the Rule is its page, to step through and tap around the book", async () => {
    await page.getByRole("region", { name: "Contents" }).getByRole("link", { name: /2\.1\.1 Acorns/ }).tap();
    const printed = page.getByRole("region", { name: "Page 2" });
    await expect(printed.getByRole("img", { name: "Page 2 of Law of Root" })).toBeVisible();
    await expect.poll(() => printed.getByRole("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(printed.locator("[data-mark]")).toHaveCount(1);
    const order = page.getByRole("navigation", { name: "Rules in book order" });
    await order.getByRole("link", { name: /Digging/ }).tap();
    await expect(page.getByRole("heading", { name: "2.1.2 Digging" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Page 3" })).toBeVisible();
    await order.getByRole("link", { name: /Acorns/ }).tap();
    // Under the text on a phone, beside it on a laptop.
    const beside = async () => (await printed.boundingBox())!.x >= (await page.getByRole("article").boundingBox())!.x + (await page.getByRole("article").boundingBox())!.width;
    expect(await beside()).toBe(false);
    const phone = page.viewportSize()!;
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(beside).toBe(true);
    await page.setViewportSize(phone);
    await printed.getByRole("link", { name: "1.1 Precedence" }).tap();
    await expect(page.getByRole("heading", { name: "1.1 Precedence" })).toBeVisible();
  });

  await test.step("the page opens full size and zooms", async () => {
    await page.getByRole("button", { name: "Full size" }).tap();
    const large = page.getByRole("dialog", { name: "Page 2" });
    const image = large.getByRole("img", { name: "Page 2 of Law of Root" });
    const width = async () => (await image.boundingBox())!.width;
    await expect(image).toBeVisible();
    await expect(large.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    const fitted = await width();
    await large.getByRole("button", { name: "Zoom in" }).tap();
    await large.getByRole("button", { name: "Zoom in" }).tap();
    await expect.poll(width).toBeGreaterThan(fitted * 1.9);
    await large.getByRole("button", { name: "Close the page" }).tap();
    await expect(large).toBeHidden();
    await page.getByRole("link", { name: "Root" }).first().tap();
  });

  await test.step("About lists the document, and removing the Game says it goes too", async () => {
    await page.getByRole("tab", { name: "About" }).tap();
    await expect(page.getByText("Law of Root.pdf · 32 pages")).toBeVisible();
    await page.getByRole("button", { name: "Remove from the Library" }).tap();
    await expect(page.getByRole("dialog").getByText("Its Rulebook: Law of Root")).toBeVisible();
  });

  await friend.close();
  expect(problems).toEqual([]);
});
