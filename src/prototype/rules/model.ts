// PROTOTYPE — Rules model for "How are a Game's Rules browsed and searched?" (#81). Throwaway.
// Outlines are real (see outlines.ts: numbers, headings, pages, positions, the Law's index; never Rulebook text).
// A Rule's text here is a PARAPHRASE, and only for Rules the Host-verified Question test set
// (evals/question-test-set.md, branch task/question-test-set) explains; its row id is kept. Every other Rule shows
// placeholder lines, because the Rulebooks are copyrighted and this prototype never quotes them.
import { lawRows, ltpRows, stsRows, lawIndex } from "./outlines";

export type BookKey = "law" | "ltp" | "sts";
export type Rule = {
  key: string;
  book: BookKey;
  label: string; // "4.3.3" or "p.9"
  title: string;
  path: string[]; // ancestor titles, outermost first
  pathLabels: string[]; // ancestor numbers (Law) for "4 › 4.3"
  page: number;
  col: number;
  y: number;
  subs: { mark: string; title: string }[];
  example?: string; // "… Example" heading folded in (#14)
  text?: string; // paraphrase from the test set
  rows?: string[]; // test-set rows behind the paraphrase
  refs?: string[]; // Rule keys this Rule points to
};
export type Node = { key: string; label: string; title: string; page: number; rule?: Rule; children: Node[] };
export type Book = { key: BookKey; game: "root" | "sts"; name: string; short: string; numbered: boolean; pages: number; ruleCount: number; tree: Node[]; rules: Rule[] };

/* ── Paraphrases, keyed by Rule key ── */
const para: Record<string, { text: string; rows: string[]; refs?: string[] }> = {
  "law:2.5": { text: "Whoever has the most warriors and buildings in a clearing rules it. If that's tied, nobody rules it.", rows: ["R02", "K2"] },
  "law:2.1.1": { text: "A bird card can stand in for a card of any other suit. It doesn't work the other way round: when a bird is required, no other suit will do.", rows: ["R07"] },
  "law:3.1.1": { text: "If several players reach 30 points on the same turn, the one closest clockwise to the current player wins, counting the current player.", rows: ["R08"] },
  "law:3.3.1": { text: "Play a dominance card during your Daylight if you have at least 10 points. Remove your score marker: you stop scoring. You win if you rule 3 clearings of its suit at the start of your Birdsong (a bird card: 2 clearings in opposite corners).", rows: ["R09"] },
  "law:4.2.1": { text: "To move, you must rule the clearing you move from, the one you move to, or both.", rows: ["R01"] },
  "law:4.3.1": { text: "The defender may play an ambush card matching the clearing (birds match any clearing) to deal 2 hits. The attacker can foil it with a matching ambush card of their own: the foiled ambush is discarded without dealing its hits.", rows: ["R06"] },
  "law:4.3.3": { text: "Roll both dice. The attacker deals the higher roll as hits and the defender the lower. Rolled hits can't be more than your warriors in the battle's clearing.", rows: ["R04"] },
  "law:4.3.5": { text: "A defender with no warriors in the clearing is defenseless: the attacker deals an extra hit, and the defender's rolled hits are capped at 0.", rows: ["R05"], refs: ["law:4.3.3"] },
  "law:6.2.2": { text: "Only the Marquise can place pieces in the keep's clearing. Other players may still move in.", rows: ["R13"] },
  "law:6.5.3": { text: "Recruit can be taken only once per turn, even with extra actions.", rows: ["R14"] },
  "law:7.2.2": { text: "The Eyrie rule any clearing where they're tied for the most warriors and buildings, if they have at least one piece there.", rows: ["R02", "K2"], refs: ["law:2.5"] },
  "law:7.7": { text: "An Eyrie that can't carry out its Decree falls into turmoil, in four steps.", rows: ["R10"] },
  "law:7.7.1": { text: "Lose 1 point for each bird card on the Decree, Viziers included.", rows: ["R10"] },
  "law:7.7.2": { text: "Discard the Decree, except the Viziers.", rows: ["R10"] },
  "law:7.7.3": { text: "Replace your leader with a new one, and tuck the Viziers back under the Decree.", rows: ["R10"] },
  "law:7.7.4": { text: "End Daylight and go to Evening.", rows: ["R10"] },
  "law:8.2.4": { text: "When a base is removed, discard every supporter matching its clearing, birds included, and remove half the officers, rounded up. With no bases left, discard down to 5 supporters.", rows: ["R11"] },
  "law:8.2.6": { text: "Outrage triggers when warriors move into a sympathetic clearing, or when a sympathy token is removed.", rows: ["R12"] },
  "law:9.2.2": { text: "The Vagabond pawn isn't a warrior: it can't rule a clearing or stop anyone else ruling it.", rows: ["R03", "R12"], refs: ["law:2.5"] },
  "law:9.2.3": { text: "The Vagabond can move whoever rules the clearings he moves between.", rows: ["R01"], refs: ["law:4.2.1"] },
  "law:9.2.9": { text: "With an Allied faction, the Vagabond may move one of its warriors along with him, and in battle treat its warriors in the clearing as his own (not against that faction). He may take hits by removing them, but if more hits go to their warriors than to his items in a battle, they become Hostile. Each Aid to an Ally scores 2 points. Moving into a clearing with warriors of a Hostile faction costs an extra boot.", rows: ["R15", "R01"] },
  "ltp:5:Moving Around the Map": { text: "You must rule the clearing you move from, the one you move to, or both.", rows: ["R01"], refs: ["law:4.2.1"] },
  "ltp:9:Ambush Cards": { text: "When you're attacked, you may play an ambush card that matches the clearing; the attacker can foil it with one of their own.", rows: ["R06"], refs: ["law:4.3.1"] },
  "ltp:13:Turmoil": { text: "When the Eyrie can't carry out the Decree they fall into turmoil: lose points, discard the Decree but the Viziers, change leader, and end Daylight.", rows: ["R10"], refs: ["law:7.7"] },
  "ltp:19:Relationships": { text: "Points the reader to the Law of Root, 9.2.9, for the full rules on the Vagabond's relationships.", rows: ["R15"], refs: ["law:9.2.9"] },
  "ltp:21:Changing Your Victory Condition": { text: "With at least 10 points you may play a dominance card in Daylight and stop scoring; you then win by ruling clearings of its suit at the start of your Birdsong.", rows: ["R09"], refs: ["law:3.3.1"] },
  "ltp:22:Two Players": { text: "Gives the only playing time in the Rulebooks: 30–45 minutes for a two-player game.", rows: ["RU3"] },
  "sts:12:Start of Turn": { text: "Reset Energy to 3 and Block to 0, draw 5 cards, roll the die, then use start-of-turn abilities. If your draw pile runs out, shuffle your discard pile into a new one and keep drawing.", rows: ["S02", "K1"] },
  "sts:13:The Dead": { text: "When a player dies, the game ends at once in defeat.", rows: ["S11"] },
  "sts:14:Multi-hits": { text: "Every hit of a multi-hit is affected equally. One Vulnerable token comes off only after the whole multi-hit is done.", rows: ["S05"] },
  "sts:16:How are Orbs different from the video game?": { text: "Evoke any Orb and Channel into any empty slot. Orbs don't rotate, and every slot is the same.", rows: ["S12"] },
  "sts:17:Poison": { text: "Poison makes an enemy lose HP rather than take damage, so Block doesn't stop it.", rows: ["S03"] },
  "sts:17:Shivs": { text: "A Shiv isn't a card: each is its own 1-damage Attack, used whenever you could play a card. Strength, Vulnerable and Weak apply to each one.", rows: ["S04"] },
  "sts:18:FAQs & Random Rules": { text: "There's no maximum hand size. Tokens aren't removed at the end of the round. Summons don't flee when the enemy that summoned them dies.", rows: ["S01", "S08", "S10"] },
  "sts:8:Rewards": { text: "Hold up to 3 potions (2 at Ascension 4 or higher). When you're full, skip the new one, pass it to a player with room, or use or discard one of yours first.", rows: ["S09"] },
  "sts:4:Setup for Acts II & III": { text: "Every player heals to full HP at the start of Act II and later Acts.", rows: ["S13"] },
  "sts:20:Ascension": { text: "At Ascension 6 or higher you heal only 4 HP between Acts.", rows: ["S13"] },
  "sts:2:Your First Game": { text: "The Ironclad and the Silent are the easiest characters. The Defect is harder, and the Watcher the hardest.", rows: ["S14"] },
  "sts:23:The Last Stand": { text: "Optional: when a player dies fighting a Boss, the others may keep fighting. If anyone survives it counts as beating the Act, but you can't go on.", rows: ["S11"] },
  "sts:24:Vulnerable": { text: "Vulnerable doubles damage taken, after Strength is added. One token comes off when its holder is attacked.", rows: ["S05", "S06", "S08"] },
  "sts:24:Weak": { text: "One Weak token comes off when its holder attacks.", rows: ["S08"] },
  "sts:24:Weak vs Vulnerable": { text: "A Weak attacker hitting a Vulnerable target: neither applies. Then one token comes off each.", rows: ["S07"] },
  "sts:24:Scry X": { text: "Look at the top cards of your draw pile.", rows: ["SU1"] },
};

const withPara = (r: Rule): Rule => {
  const p = para[r.key];
  return p ? { ...r, text: p.text, rows: p.rows, refs: p.refs } : r;
};

/* ── The Law: numbered tree ── */
function buildLaw(): Book {
  const byId = new Map(lawRows.map((r) => [r[0], r]));
  const parentOf = (id: string) => id.split(".").slice(0, -1).join(".");
  const rules: Rule[] = [];
  const nodes = new Map<string, Node>();
  const top: Node[] = [];
  for (const [id, kind, title, page, col, y, isRule] of lawRows) {
    if (kind === "i" || kind === "a") {
      // fold sub-clauses into their clause (#15)
      let p = parentOf(id);
      while (p && byId.get(p)?.[1] !== "c") p = parentOf(p);
      const host = rules.find((r) => r.key === "law:" + p);
      if (host && kind === "i") host.subs.push({ mark: id.slice(p.length + 1), title });
      continue;
    }
    const anc: string[] = [];
    for (let p = parentOf(id); p; p = parentOf(p)) anc.unshift(p);
    const rule: Rule | undefined = isRule
      ? withPara({ key: "law:" + id, book: "law", label: id, title, path: anc.map((a) => byId.get(a)?.[2] ?? a), pathLabels: anc, page, col, y, subs: [] })
      : undefined;
    if (rule) rules.push(rule);
    const n: Node = { key: "law:" + id, label: id, title, page, rule, children: [] };
    nodes.set(id, n);
    const parent = nodes.get(parentOf(id));
    if (parent) parent.children.push(n);
    else top.push(n);
  }
  return { key: "law", game: "root", name: "The Law of Root", short: "Law of Root", numbered: true, pages: 32, ruleCount: rules.length, tree: top, rules };
}

/* ── Heading books: level tree, examples folded into the Rule before ── */
function buildHeads(key: BookKey, rows: typeof ltpRows, name: string, short: string, pages: number, ruleCount: number, game: Book["game"]): Book {
  const rules: Rule[] = [];
  const top: Node[] = [];
  const stack: { level: number; node: Node }[] = [];
  let last: Rule | undefined;
  for (const [level, title, page, col, y] of rows) {
    if (/Example$/.test(title) && last) {
      last.example = title;
      continue;
    }
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    const k = `${key}:${page}:${title}`;
    const rule = withPara({ key: k, book: key, label: `p.${page}`, title, path: stack.map((s) => s.node.title), pathLabels: [], page, col, y, subs: [] });
    rules.push(rule);
    last = rule;
    const n: Node = { key: k, label: `p.${page}`, title, page, rule, children: [] };
    if (stack.length) stack[stack.length - 1].node.children.push(n);
    else top.push(n);
    stack.push({ level, node: n });
  }
  return { key, game, name, short, numbered: false, pages, ruleCount, tree: top, rules };
}

export const law = buildLaw();
export const ltp = buildHeads("ltp", ltpRows, "Learning to Play", "Learning to Play", 24, 60, "root");
export const sts = buildHeads("sts", stsRows, "Slay the Spire Rulebook", "Rulebook", 24, 95, "sts");
export const books: Record<BookKey, Book> = { law, ltp, sts };
export const rootBooks = [ltp, law];

const all = new Map<string, Rule>([...law.rules, ...ltp.rules, ...sts.rules].map((r) => [r.key, r]));
export const rule = (key: string) => {
  const r = all.get(key);
  if (!r) throw new Error("no Rule " + key);
  return r;
};
/* A clause number, or a sub-clause like 4.3.5.II, to its Rule (#15: sub-clause refs open the clause). */
export function lawRule(ref: string): Rule | undefined {
  let id = ref.replace(/^Appendix /, "");
  while (id) {
    const r = all.get("law:" + id);
    if (r) return r;
    id = id.split(".").slice(0, -1).join(".");
  }
  return undefined;
}

export const pageRules = (book: BookKey, page: number) => books[book].rules.filter((r) => r.page === page).sort((a, b) => a.col - b.col || a.y - b.y);
export function neighbours(r: Rule) {
  const list = books[r.book].rules;
  const i = list.findIndex((x) => x.key === r.key);
  return { prev: list[i - 1], next: list[i + 1] };
}
/* Where a Rule sits on its printed page: from its heading down to the next heading in the same column. */
export function region(r: Rule) {
  const same = books[r.book].rules.filter((x) => x.page === r.page && x.col === r.col && x.y > r.y).map((x) => x.y);
  const lawNext = r.book === "law" ? lawRows.filter((x) => x[3] === r.page && x[4] === r.col && x[5] > r.y && (x[1] !== "i" && x[1] !== "a")).map((x) => x[5]) : [];
  const end = Math.min(0.94, ...same, ...lawNext);
  return { top: Math.max(0.04, r.y - 0.006), bottom: end - 0.004 };
}
/* Every heading and clause on a page, for drawing the stand-in page. */
export function pageMarks(book: BookKey, page: number) {
  if (book === "law") return lawRows.filter((x) => x[3] === page).map((x) => ({ label: x[0], title: x[2], col: x[4], y: x[5], kind: x[1] as string }));
  const rows = book === "ltp" ? ltpRows : stsRows;
  return rows.filter((x) => x[2] === page).map((x) => ({ label: "", title: x[1], col: x[3], y: x[4], kind: x[0] === 1 ? "s" : x[0] === 2 ? "h" : "c" }));
}
export const pagesWithRules = (book: BookKey) => [...new Set(books[book].rules.map((r) => r.page))].sort((a, b) => a - b);

/* ── Search ── */
export type Hit = { rule: Rule; via: "number" | "index" | "title" | "path" | "text"; term?: string; score: number };
const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
function matches(hay: string, q: string[]) {
  const h = words(hay).map(stem);
  return q.every((w) => h.some((x) => x.startsWith(stem(w))));
}
export function search(q: string, keys: BookKey[]): Hit[] {
  const qw = words(q);
  if (!qw.length) return [];
  const out = new Map<string, Hit>();
  const add = (h: Hit) => {
    const prev = out.get(h.rule.key);
    if (!prev || prev.score < h.score) out.set(h.rule.key, h);
  };
  if (/^\d+(\.\d+)*$/.test(q.trim()) && keys.includes("law")) {
    for (const r of law.rules) if (r.label === q.trim() || r.label.startsWith(q.trim() + ".")) add({ rule: r, via: "number", score: r.label === q.trim() ? 10 : 6 });
  }
  if (keys.includes("law"))
    for (const x of lawIndex) {
      const term = x.parent ? `${x.parent}, ${x.term}` : x.term;
      if (matches(term, qw)) for (const ref of x.refs) { const r = lawRule(ref); if (r) add({ rule: r, via: "index", term, score: 5 }); }
    }
  for (const k of keys)
    for (const r of books[k].rules) {
      if (matches(r.title + " " + r.subs.map((s) => s.title).join(" "), qw)) add({ rule: r, via: "title", score: 4 + (r.text ? 0.5 : 0) });
      else if (r.text && matches(r.text, qw)) add({ rule: r, via: "text", score: 3 });
      else if (matches(r.path.join(" ") + " " + r.title, qw)) add({ rule: r, via: "path", score: 1 });
    }
  return [...out.values()].sort((a, b) => b.score - a.score || (a.rule.book === b.rule.book ? 0 : a.rule.book === "law" ? -1 : 1));
}
export const queryWords = (q: string) => words(q);

/* Index terms that start with what's typed, for suggestions while typing. */
export function indexSuggest(q: string) {
  const w = q.trim().toLowerCase();
  if (!w) return [];
  return lawIndex
    .map((x) => ({ ...x, full: x.parent ? `${x.parent}, ${x.term}` : x.term }))
    .filter((x) => x.refs.length && x.full.toLowerCase().split(/[ ,]+/).some((t) => t.startsWith(w)))
    .slice(0, 6);
}

/* ── The table's history with these Rules (from the Chat content, rows R02–R06, R08, R14, RU3) ── */
export const citedTonight: { key: string; times: number; last: string }[] = [
  { key: "law:2.5", times: 3, last: "Who rules a clearing when two players are tied?" },
  { key: "law:4.3.3", times: 3, last: "and if they have no warriors there at all?" },
  { key: "law:7.2.2", times: 2, last: "Show me who rules this clearing…" },
  { key: "law:9.2.2", times: 1, last: "does the vagabond count toward that" },
  { key: "law:4.3.5", times: 1, last: "and if they have no warriors there at all?" },
  { key: "ltp:22:Two Players", times: 1, last: "how long does a 4 player game take" },
];
export const askedBefore: { key: string; q: string; verdict: string; by: string; when: string }[] = [
  { key: "law:4.3.1", q: "they ambushed me, can I do anything", verdict: "Yes, foil it", by: "Dan", when: "Last week" },
  { key: "law:3.1.1", q: "Two of us reach 30 points on the same turn. Who wins?", verdict: "Closest clockwise", by: "Maya", when: "Last week" },
  { key: "law:6.5.3", q: "cats: can I recruit twice if I spend birds", verdict: "No", by: "Shahaf", when: "3 weeks ago" },
  { key: "law:2.5", q: "Who rules a clearing when two players are tied?", verdict: "No one", by: "Noa", when: "Tonight" },
];
export const lawIndexTerms = lawIndex;
