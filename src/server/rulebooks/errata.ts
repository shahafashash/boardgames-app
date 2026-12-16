// Cutting an Errata / FAQ document: one Rule a note (#10), under the heading it is printed under. A
// note starts at a clause number, a page, a question or a term; anything else carries it on.
import type { Cut, CutNode, CutRule } from "./cut.ts";
import { BACK_MATTER, CONTENTS, NOISE, place } from "./cut.ts";
import type { Line } from "./docling.ts";

const STARTS = /^((?:\d{1,3}|[A-Z])(?:\.\d{1,3}){1,2}\s|(?:pages?|pp?\.)\s*\d|Q\d*[.:]|\p{Lu}[^.?!:]{0,44}(?::|\s[-–—]\s)|\p{Lu}[^.?!]{6,120}\?)/u;
/** A note's name: up to a full stop, colon, dash or question mark, but not the stop of "p. 3". */
const NAME = /^(.{1,60}?)(?<!\b[Pp]{1,2})(?:[.:](?=\s)|(?=\s[-–—]\s)|(?<=\?)(?=\s))/s;
const TITLE_MAX = 60;

function split(line: string) {
  const name = NAME.exec(line);
  if (name) return { title: name[1]!, rest: line.slice(name[0].length).replace(/^\s*[-–—]?\s*/, "") };
  if (line.length <= TITLE_MAX) return { title: line, rest: "" };
  return { title: `${line.split(/\s+/).slice(0, 6).join(" ")}…`, rest: line };
}

export function cutErrata(lines: Line[]): Cut {
  const rules: CutRule[] = [];
  const texts: string[][] = [];
  const outline: CutNode[] = [];
  let section: CutNode | null = null;
  let note: CutRule | null = null;
  /** Under a heading such as "Credits", nothing is a note. */
  let dropping = false;

  for (const line of lines) {
    if (line.kind === "heading") {
      note = null;
      dropping = BACK_MATTER.test(line.text) || CONTENTS.test(line.text);
      section = { number: null, title: line.text, page: line.area?.page ?? 1, rule: null, children: [] };
      continue;
    }
    if (dropping || (line.kind !== "table" && NOISE.test(line.text))) continue;
    if (note && (line.kind === "table" || !STARTS.test(line.text))) {
      texts.at(-1)!.push(line.text);
      place(note, line.area);
      continue;
    }
    // A heading over plain words names them; a note that starts itself has a name of its own.
    const headed = section && !STARTS.test(line.text);
    const { title, rest } = headed ? { title: section!.title, rest: line.text } : split(line.text);
    const path = section && !headed ? [{ number: null, title: section.title }] : [];
    const page = line.area?.page ?? 1;
    note = { number: null, title, path, page, pages: [], text: "", subs: [], areas: [] };
    place(note, line.area);
    rules.push(note);
    texts.push(rest ? [rest] : []);
    if (section && !outline.includes(section)) outline.push(section);
    if (headed) section!.rule = rules.length - 1;
    else (section?.children ?? outline).push({ number: null, title, page, rule: rules.length - 1, children: [] });
  }
  return { rules: rules.map((rule, i) => ({ ...rule, page: rule.pages[0] ?? rule.page, text: texts[i]!.join("\n") })), outline, complete: true };
}
