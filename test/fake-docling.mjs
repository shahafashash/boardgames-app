// Stands in for python/docling_extract.py in the behaviour tests, with the same contract:
//   node fake-docling.mjs OUT_DIR PDF [OUT_DIR PDF ...]   →   each OUT_DIR/doc.json and
//   OUT_DIR/page-N.png, exit 0; stops with exit 1 at the first PDF it can't read
// The "PDF" a test uploads is made by test/docling.ts: a PDF header line followed by
// the Docling JSON it should turn into, or a `{ "fail": "…" }` to make Docling fail.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const [outDir, pdf] = [args[i], args[i + 1]];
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
  process.stdout.write(JSON.stringify({ pdf, status: "success", pages: Object.keys(doc.pages).length, ocr: false }) + "\n");
}
