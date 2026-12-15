import { expect, test, type Page } from "./app.ts";

async function typePin(page: Page, pin: string) {
  for (const [typed, digit] of [...pin].entries()) {
    await page.getByRole("button", { name: digit, exact: true }).tap();
    if (typed < 3) await expect(page.getByRole("img", { name: `${typed + 1} of 4 digits` })).toBeVisible();
  }
}

async function join(page: Page, name: string, pin: string) {
  const response = await page.request.post("/api/members", { data: { name, pin } });
  expect(response.status()).toBe(201);
}

/** The phone's cookie ends with the sign-in; here it is taken away at once. */
const signInRunsOut = (page: Page) => page.context().clearCookies();

test("an evening of signing in: a sign-in ends, a PIN is forgotten and reset", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await join(page, "Noa", "2222");
  await join(page, "Maya", "4711");
  await page.clock.install();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "No Games yet" })).toBeVisible();

  await test.step("8 hours on, a sheet asks for the PIN and what was being typed is kept", async () => {
    // No screen takes a Question yet, so the test types one into a field of its own.
    await page.evaluate(() => {
      const field = document.createElement("textarea");
      field.setAttribute("aria-label", "Ask");
      field.dataset.question = "";
      document.querySelector("main")!.append(field);
    });
    await page.getByLabel("Ask").fill("Who rules a clearing on a tie?");
    await signInRunsOut(page);
    await page.clock.fastForward("08:00:05");

    const sheet = page.getByRole("dialog", { name: "Still playing, Maya?" });
    await expect(sheet).toContainText("The Question you were typing is kept: “Who rules a clearing on a tie?”");
    await typePin(page, "0000");
    await expect(sheet.getByText("That isn't Maya's PIN. Try again.")).toBeVisible();
    await typePin(page, "4711");

    await expect(sheet).toBeHidden();
    await expect(page.getByLabel("Ask")).toHaveValue("Who rules a clearing on a tie?");
  });

  await test.step("coming back to a sleeping phone asks too, and someone else can take it", async () => {
    await signInRunsOut(page);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.getByRole("button", { name: "Not Maya? Choose another name" }).tap();
    await page.getByRole("button", { name: "Noa" }).tap();
    await typePin(page, "2222");

    await expect(page.getByRole("status")).toContainText("Signed in as Noa");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByLabel("Ask")).toHaveCount(0);
  });

  await test.step("Settings holds the look, which this device keeps", async () => {
    await page.getByRole("button", { name: "Settings (signed in as Noa)" }).tap();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await expect(settings).toContainText(/Signed in on this laptop until \d\d:\d\d/);
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme);

    await settings.getByText("Candlelit").tap();
    expect(await theme()).toBe("candlelit");
    await page.reload();
    expect(await theme()).toBe("candlelit");

    await page.getByRole("button", { name: "Settings (signed in as Noa)" }).tap();
    await settings.getByText("Like this laptop").tap();
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(theme).toBeUndefined();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(theme).toBe("candlelit");
    await settings.getByText("Vellum").tap();
    expect(await theme()).toBeUndefined();
  });

  await test.step("from Settings on the laptop, a PIN is reset after being asked", async () => {
    // The browser reaches the app by the laptop's own network address, so it is the laptop.
    await page.getByRole("link", { name: "Members & PINs" }).tap();
    await page.getByRole("button", { name: "Reset PIN for Maya" }).tap();
    const sheet = page.getByRole("dialog", { name: "Reset Maya's PIN?" });
    await expect(sheet).toContainText("so tell Maya now");
    await sheet.getByRole("button", { name: "Reset Maya's PIN" }).tap();

    await expect(page.getByRole("status")).toContainText("Maya's PIN is reset");
    await expect(page.getByText("Chooses a new PIN at next sign-in")).toBeVisible();
  });

  await test.step("after signing out, the Member chooses a new PIN", async () => {
    await page.getByRole("link", { name: "Library" }).first().tap();
    await page.getByRole("button", { name: "Settings (signed in as Noa)" }).tap();
    await page.getByRole("button", { name: "Sign out" }).tap();
    await page.getByRole("button", { name: "Maya" }).tap();
    await expect(page.getByText("The Host reset your PIN")).toBeVisible();
    await typePin(page, "1357");
    await expect(page.getByText("Type it once more", { exact: true })).toBeVisible();
    await typePin(page, "1357");

    await expect(page.getByRole("status")).toContainText("Signed in as Maya");
  });

  await test.step("from the third wrong PIN, the way out is offered", async () => {
    await signInRunsOut(page);
    await page.reload();
    await page.getByRole("button", { name: "Noa" }).tap();
    for (const attempt of [1, 2, 3, 4]) {
      await typePin(page, "0000");
      await expect(page.getByRole("img", { name: "0 of 4 digits" })).toBeVisible();
      await expect(page.getByText(attempt < 3 ? "Try again." : "Take your time.")).toBeVisible();
      await expect(page.getByText("Ask the Host to reset it on the laptop.")).toBeVisible({ visible: attempt >= 3 });
    }
    await typePin(page, "2222");
    await expect(page.getByRole("status")).toContainText("Signed in as Noa");
  });

  expect(problems).toEqual([]);
});
