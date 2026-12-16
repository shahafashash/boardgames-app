// Stands in for tools/convert.py at its process boundary: `node docling.mjs IN.pdf OUT.json PAGES_DIR`.
// The "PDF" a test uploads is "%PDF" and then, in JSON, what Docling should make of it:
//   { pages, document, error, hold, unread }   `hold` is a file to wait for before finishing.
// Pages with nothing on them are reported blank, unless named in `unread`.
// Never imported by the app.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const [pdf, out, pagesDir] = process.argv.slice(2);
const script = JSON.parse(readFileSync(pdf, "utf8").replace(/^%PDF[^\n]*\n/, ""));
const say = (message) => process.stdout.write(JSON.stringify(message) + "\n");

if (script.error) {
  say({ error: script.error });
  process.exit(2);
}
say({ pages: script.pages ?? 1 });
// Each "page image" is a blank sheet a browser can show, with its number after the picture's end.
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
};
const [width, height] = [600, 800];
const size = Buffer.alloc(13);
size.writeUInt32BE(width, 0);
size.writeUInt32BE(height, 4);
size.set([8, 0], 8); // Eight bits of grey.
const sheet = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", size),
  chunk("IDAT", deflateSync(Buffer.from(Array.from({ length: height }, () => [0, ...Array(width).fill(232)]).flat()))),
  chunk("IEND", Buffer.alloc(0)),
]);
mkdirSync(pagesDir, { recursive: true });
const last = Math.max(script.pages ?? 1, ...Object.keys(script.document?.pages ?? {}).map(Number));
for (let page = 1; page <= last; page++) writeFileSync(`${pagesDir}/${page}.webp`, Buffer.concat([sheet, Buffer.from(`page ${page}`)]));
while (script.hold && !existsSync(script.hold)) await new Promise((resolve) => setTimeout(resolve, 20));
const printed = new Set(Object.keys(script.document?.pages ?? {}).map(Number));
const blank = Array.from({ length: script.pages ?? 1 }, (_, i) => i + 1).filter((page) => !printed.has(page) && !script.unread?.includes(page));
say({ blank });
writeFileSync(out, JSON.stringify(script.document));
