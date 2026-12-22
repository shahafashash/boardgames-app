// The real command, start to Ctrl+C, and the laptop's page it opens. Needs `next build` first.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { fakeOllama } from "../fakes/ollama.ts";
import { freePort } from "../fakes/ports.ts";
import { fakeTools, running } from "../fakes/tools.ts";

/** What a phone's camera reads from each code on the screen. */
async function scan(page: Page) {
  const found = [];
  for (const figure of await page.getByRole("figure").all()) {
    await expect(figure).toHaveCSS("opacity", "1");
    const { data, width, height } = PNG.sync.read(await figure.locator("svg").screenshot());
    found.push(jsQR(new Uint8ClampedArray(data), width, height)?.data);
  }
  return found;
}

const shots = process.env.SHOTS;
async function shoot(page: Page, name: string) {
  if (!shots) return;
  const desktop = page.viewportSize()!;
  for (const look of ["vellum", "candlelit"]) {
    await page.evaluate((l) => (document.documentElement.dataset.theme = l === "candlelit" ? "candlelit" : ""), look);
    for (const [size, viewport] of [["laptop", { width: 1280, height: 800 }], ["iphone", desktop]] as const) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(shots, `${name}-${size}-${look}.png`), fullPage: size === "iphone" });
    }
  }
  await page.setViewportSize(desktop);
  await page.evaluate(() => delete document.documentElement.dataset.theme);
}

test("gamenight opens a page of codes to scan, and Ctrl+C stops everything", async ({ page }) => {
  test.setTimeout(120_000);
  const dataDir = await mkdtemp(join(tmpdir(), "gamenight-command-"));
  const model = await fakeOllama();
  const tools = await fakeTools();
  const port = await freePort();
  const env = { ...process.env, ...tools.env, OLLAMA_HOST: model.url, GAMENIGHT_DATA_DIR: dataDir, GAMENIGHT_PORT: String(port), GAMENIGHT_NAME: "testnight" };
  const command = spawn(process.execPath, ["bin/gamenight.js"], { env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  command.stdout.on("data", (chunk) => (output += chunk));
  command.stderr.on("data", (chunk) => (output += chunk));
  const exited = new Promise<number | null>((resolve) => command.once("exit", resolve));

  try {
    await expect.poll(() => output, { timeout: 30_000 }).toContain("Press Ctrl+C to end the night.");
    const address = [networkInterfaces().en0].flat().find((a) => a?.family === "IPv4")!.address;
    await expect.poll(async () => (await tools.runs("open"))[0]?.args, { timeout: 15_000 }).toBe(`http://localhost:${port}/laptop`);

    await page.goto(`http://localhost:${port}/laptop`);
    await expect(page.getByRole("heading", { name: "Scan to join" })).toBeVisible();
    await expect(page.getByText("Plug the laptop in and leave the lid open.")).toBeVisible();
    expect(await scan(page)).toEqual([`http://${address}:${port}`, `http://testnight.local:${port}`]);
    await expect(page.locator("figcaption")).toHaveText(["Scan this one", "If that one won't open"]);
    await shoot(page, "join");

    // The number code works from the address a phone would use.
    await page.goto(`http://${address}:${port}/laptop`);
    // A tap, as on a phone: WebKit's emulated mouse misses once the page has scrolled.
    await page.getByRole("link", { name: "Use Game Night on this laptop" }).tap();
    await expect(page.getByLabel("Your name")).toBeVisible();

    // The codes follow the laptop to a new Wi-Fi address while the page is open.
    await page.goto(`http://localhost:${port}/laptop`);
    const moved = { app: "game-night", name: `http://testnight.local:${port}`, number: `http://10.0.0.7:${port}` };
    await page.route("**/api/join-codes", (route) => route.fulfill({ json: moved }));
    await expect(page.getByRole("figure").first()).toContainText("10.0.0.7", { timeout: 10_000 });
    expect(await scan(page)).toEqual([moved.number, moved.name]);
    await page.unroute("**/api/join-codes");

    // Another device (stood in for, as a test can't be one) is told the page is the laptop's.
    await page.route("**/api/join-codes", (route) => route.fulfill({ status: 403, json: {} }));
    await page.goto(`http://localhost:${port}/laptop`);
    await expect(page.getByRole("heading", { name: "This page is for the laptop" })).toBeVisible();
    await expect(page.getByRole("figure")).toHaveCount(0);
    await shoot(page, "another-device");

    await page.route("**/api/join-codes", (route) => route.fulfill({ json: { app: "game-night", name: null, number: null } }));
    await page.reload();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("The laptop isn't on Wi-Fi.");
    await shoot(page, "no-wifi");
    await page.unroute("**/api/join-codes");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Scan to join" })).toBeVisible();

    const children = [...(await tools.runs("caffeinate")), ...(await tools.runs("dns-sd"))].map((r) => r.pid);
    expect(children.map(running)).toEqual([true, true]);
    command.kill("SIGINT");
    command.kill("SIGINT");
    expect(await exited).toBe(0);
    expect(output).toContain("Stopped. The model's memory is free.");
    expect(children.map(running)).toEqual([false, false]);
    expect([...model.loaded.keys()]).toEqual([]);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Game Night has stopped", { timeout: 10_000 });
    await shoot(page, "stopped");
  } finally {
    // Ctrl+C even when the test failed, so the command takes its own programs with it.
    command.kill("SIGINT");
    await exited;
    await model.close();
    await tools.remove();
    await rm(dataDir, { recursive: true, force: true });
  }
});
