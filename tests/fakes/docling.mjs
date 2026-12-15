// Stands in for tools/convert.py at its process boundary: `node docling.mjs IN.pdf OUT.json`.
// The "PDF" a test uploads is "%PDF" and then, in JSON, what Docling should make of it:
//   { pages, document, error, hold }   `hold` is a file to wait for before finishing.
// Never imported by the app.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [pdf, out] = process.argv.slice(2);
const script = JSON.parse(readFileSync(pdf, "utf8").replace(/^%PDF[^\n]*\n/, ""));
const say = (message) => process.stdout.write(JSON.stringify(message) + "\n");

if (script.error) {
  say({ error: script.error });
  process.exit(2);
}
say({ pages: script.pages ?? 1 });
while (script.hold && !existsSync(script.hold)) await new Promise((resolve) => setTimeout(resolve, 20));
writeFileSync(out, JSON.stringify(script.document));
