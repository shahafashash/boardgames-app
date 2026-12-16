import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { lanterns, setUpList } from "../api/made-up-list.ts";
import { heading, para, rulebook } from "../api/rulebook.ts";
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

// A made-up Game's booklet: no real Rulebook's text.
const booklet = [
  heading("Setup", { height: 27 }),
  para("Every player takes one acorn from the pile before anybody moves."),
  heading("Forest", { height: 21 }),
  para("Shuffle the forest cards and set them face down."),
  heading("Digging Example", { height: 13 }),
  para("Pip digs twice."),
  heading("Turns", { height: 27 }),
  para("Play goes clockwise around the table."),
];

test("a Game not in the list starts from its Rulebook, whose outline is checked before its Rules open", async ({ page, dataDir }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const gate = joinPath(mkdtempSync(joinPath(tmpdir(), "gamenight-gate-")), "go");
  await setUpList(dataDir, [lanterns]);
  await join(page, "Maya");

  await test.step("the Rulebook is read while the details are typed", async () => {
    await page.getByRole("link", { name: "Add a Game" }).tap();
    await page.getByRole("textbox", { name: "Name of the Game" }).fill("Twisted Cryptids");
    await page.getByRole("button", { name: "Start from the Rulebook" }).tap();
    await expect(page.getByRole("heading", { name: "Give it the Rulebook" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("alert").filter({ hasText: "Choose a PDF first." })).toBeVisible();
    await page.getByLabel("Choose the Rulebook PDF").setInputFiles({ name: "Booklet.pdf", mimeType: "application/pdf", buffer: Buffer.from(rulebook(booklet, { hold: gate })) });
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByLabel("Name")).toHaveValue("Twisted Cryptids");
    await page.getByLabel("Fewest players").fill("2");
    await page.getByLabel("Most players").fill("5");
    await page.getByRole("button", { name: "Next" }).tap();
    await expect(page.getByRole("heading", { name: "Which Expansions?" })).toBeVisible();
    await page.getByRole("button", { name: "None" }).tap();
    await expect(page.getByRole("status", { name: "Reading Booklet" })).toBeVisible();
    writeFileSync(gate, "");
  });

  await test.step("its headings can be moved, and leaving and returning keeps the check waiting", async () => {
    await page.getByRole("button", { name: "Check the outline" }).tap();
    await expect(page.getByRole("heading", { name: "Check the outline" })).toBeVisible();
    await shot(page, "outline");
    const headings = page.getByRole("list", { name: "Headings" });
    await expect(headings).toContainText("joins the Rule above");
    await page.getByRole("button", { name: "Move “Turns” in a level" }).tap();
    await expect(headings.getByRole("listitem", { name: "Turns, level 2" })).toBeVisible();
    await page.getByRole("button", { name: "Check it later" }).tap();
    await expect(page.getByRole("region", { name: "Contents" })).toHaveCount(0);
    await page.getByRole("link", { name: "Check the outline" }).tap();
    await expect(headings.getByRole("listitem", { name: "Turns, level 2" })).toBeVisible();
  });

  await test.step("saving opens the Rules by the checked outline", async () => {
    await page.getByRole("button", { name: "Save the outline" }).tap();
    const contents = page.getByRole("region", { name: "Contents" });
    await contents.getByRole("button", { name: /Setup/ }).tap();
    await expect(contents.getByRole("link", { name: /Turns/ })).toBeVisible();
    await contents.getByRole("link", { name: /Turns/ }).tap();
    await expect(page.getByRole("article")).toContainText("Setup");
    await expect(page.getByRole("article")).toContainText("Play goes clockwise");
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
