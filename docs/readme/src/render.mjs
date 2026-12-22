// Renders the README's art from the HTML beside this file into docs/readme/*.webp.
// Uses the project's own Playwright, sharp and Alegreya fonts:
//   npx playwright install chromium   (once)
//   node docs/readme/src/render.mjs
// NODE_MODULES=<path> uses another checkout's node_modules.
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "..");
const modules = process.env.NODE_MODULES ?? resolve(here, "../../../node_modules");
const require = createRequire(join(modules, "noop.js"));
const { chromium } = require("playwright");
const sharp = require("sharp");

const fonts = [
  ["Alegreya", "alegreya", 400, "normal"],
  ["Alegreya", "alegreya", 400, "italic"],
  ["Alegreya", "alegreya", 700, "normal"],
  ["Alegreya Sans", "alegreya-sans", 500, "normal"],
  ["Alegreya SC", "alegreya-sc", 700, "normal"],
  ["Alegreya SC", "alegreya-sc", 800, "normal"],
]
  .map(([family, pkg, weight, style]) => {
    const file = pathToFileURL(join(modules, `@fontsource/${pkg}/files/${pkg}-latin-${weight}-${style}.woff2`));
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url("${file}") format("woff2");}`;
  })
  .join("\n");

const themes = ["vellum", "candlelit"];
const jobs = themes.flatMap((theme) => [
  ["hero", "hero.html", {}],
  ["pick", "pair.html", { a: "phone-library", b: "phone-wheel", cropB: 122 }],
  ["questions", "pair.html", { a: "phone-search", b: "phone-answer" }],
  ["learn", "pair.html", { a: "phone-sketch", b: "phone-tutorial-step", cropB: 128 }],
  ["looks", "looks.html", {}],
].map(([name, page, params]) => ({ name: `${name}-${theme}`, page, params: { theme, ...params } })));

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 880, height: 600 } });
for (const job of jobs) {
  const url = pathToFileURL(join(here, job.page));
  url.search = new URLSearchParams(Object.entries(job.params).map(([k, v]) => [k, String(v)])).toString();
  await page.goto(url.href);
  await page.addStyleTag({ content: fonts });
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load()));
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  const png = await page.locator(".card").screenshot({ omitBackground: true });
  await sharp(png).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(join(out, `${job.name}.webp`));
  console.log(job.name);
}
await browser.close();
