// Stands in for python/docling_extract.py in the behaviour tests, with the same contract:
//   node fake-docling.mjs OUT_DIR PDF   →   OUT_DIR/doc.json and OUT_DIR/page-N.png, exit 0
// The "PDF" a test uploads is made by test/docling.ts: a PDF header line followed by
// the Docling JSON it should turn into, or a `{ "fail": "…" }` to make Docling fail.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [outDir, pdf] = process.argv.slice(2);
const raw = readFileSync(pdf, "utf8");
const fixture = JSON.parse(raw.slice(raw.indexOf("\n") + 1));
if (fixture.fail) {
  process.stderr.write(fixture.fail + "\n");
  process.exit(1);
}
const doc = fixture.document;
mkdirSync(outDir, { recursive: true });
for (const pageNo of Object.keys(doc.pages)) {
  writeFileSync(join(outDir, `page-${pageNo}.png`), `PNG ${doc.name} page ${pageNo}`);
}
writeFileSync(join(outDir, "doc.json"), JSON.stringify(doc));
process.stdout.write(JSON.stringify({ status: "success", pages: Object.keys(doc.pages).length }) + "\n");
