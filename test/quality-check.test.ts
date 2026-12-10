import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";
import { citesMet, resolveCites, type OutlineRule } from "../evals/quality/citations.ts";
import { gradesTemplate, parseGrades } from "../evals/quality/grades.ts";
import { findGames, runQuestions, type RunRecord, type Send } from "../evals/quality/run.ts";
import { formatScore, scoreRun } from "../evals/quality/score.ts";
import { parseTestSet, runOrder } from "../evals/quality/testset.ts";

// The quality check (Mode 2): the Question test set is sent through the ask
// endpoints of a running app with the real models, graded, then scored. The
// real run is manual; here its parsing, citation matching and scoring are
// checked with made-up rows ("Lantern Harbor", "Moss Keep"), never Rulebook text.

const TEST_SET = `# A test set

## How to read it

- **Rulebooks**: *LH* = *Lantern Harbor* Rulebook; *MK* = *Moss Keep*.

---

## Lantern Harbor

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| L01 | table | | is there a hand limit | No limit. | p3 › Hands \\| p9 › FAQ | ✅ | |
| L02 | plain | ↳ L01 | and for boats? | Three boats. | p4 › Boats + p5 › Sailing | ✅ |

### Unanswerable

| ID | Style | Thread | Question | Kind | Why the Rulebook doesn't cover it | Near miss | Expected after the decline | Valid | Host Note |
|---|---|---|---|---|---|---|---|---|---|
| LU1 | table | | can I undo a sail | gap | No undo rule. | p5 › Sailing | Suggests the table agree. | ✅ | |
| LU2 | table | ↳ L01 | how long does it take | outside | Not given. | p1 (cover) | A typical length. | ✅ | |

---

## Moss Keep

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| M01 | plain | | Who rules a tied clearing? | Nobody. | 2.5 | ✅ | |

---

## Sketch Questions

| ID | Game | Kind | Question | Expected answer and Sketch | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| K1 | LH | flowchart | Draw a round | Phases in order. | p12 › Round | ✅ | |
| K2 | MK | table scene | Show the clearing | A scene. | 2.5 | ✅ | |
| K3 | LH | component anatomy | Parts of a card? | Parts. | p7 › Cards | ✅ | |
`;

describe("the Question test set", () => {
  it("reads every row with its Game, Thread, Kind and expected Rules", () => {
    const rows = parseTestSet(TEST_SET);

    expect(rows.map((r) => r.id)).toEqual(["L01", "L02", "LU1", "LU2", "M01", "K1", "K2", "K3"]);
    expect(rows[0]).toEqual({
      id: "L01",
      game: "Lantern Harbor",
      question: "is there a hand limit",
      followUpOf: null,
      answerable: true,
      kind: null,
      sketch: null,
      expected: "No limit.",
      cite: "p3 › Hands | p9 › FAQ",
    });
    expect(rows[1]).toMatchObject({ followUpOf: "L01", cite: "p4 › Boats + p5 › Sailing" });
    expect(rows[2]).toMatchObject({ answerable: false, kind: "gap", cite: "p5 › Sailing", expected: "Suggests the table agree." });
    expect(rows[3]).toMatchObject({ answerable: false, kind: "outside", followUpOf: "L01" });
    expect(rows[4]).toMatchObject({ game: "Moss Keep", answerable: true });
    expect(rows.slice(5).map((r) => [r.game, r.sketch, r.answerable])).toEqual([
      ["Lantern Harbor", "flowchart", true],
      ["Moss Keep", "scene", true],
      ["Lantern Harbor", "anatomy", true],
    ]);
  });

  it("runs each follow-up right after the Question it continues", () => {
    const order = runOrder(parseTestSet(TEST_SET)).map((r) => r.id);
    expect(order).toEqual(["L01", "L02", "LU2", "LU1", "M01", "K1", "K2", "K3"]);
  });

  it("the signed-off test set has 64 Questions: 43 answerable, 21 unanswerable, 7 follow-ups", () => {
    const rows = parseTestSet(readFileSync(new URL("../evals/question-test-set.md", import.meta.url), "utf8"));
    expect(rows).toHaveLength(64);
    expect(rows.filter((r) => r.answerable)).toHaveLength(43);
    expect(rows.filter((r) => r.kind === "outside")).toHaveLength(14);
    expect(rows.filter((r) => r.kind === "gap")).toHaveLength(6);
    expect(rows.filter((r) => r.kind === "ask")).toHaveLength(1);
    expect(rows.filter((r) => r.followUpOf)).toHaveLength(7);
    const byGame = (game: string) => rows.filter((r) => r.game === game).length;
    expect([byGame("Slay the Spire"), byGame("Root"), byGame("Wingspan")]).toEqual([23, 22, 19]);
    expect(rows.filter((r) => r.sketch).map((r) => [r.id, r.game, r.sketch])).toEqual([
      ["K1", "Slay the Spire", "flowchart"],
      ["K2", "Root", "scene"],
      ["K3", "Slay the Spire", "anatomy"],
    ]);
  });
});

/** A made-up Rule outline, as the run saves it from the app (no Rule text). */
let nextId = 1;
const rule = (path: string[], pages: number[], more: Partial<OutlineRule> = {}): OutlineRule => ({
  id: nextId++,
  document: "rules.pdf",
  path,
  clause: null,
  pages,
  ...more,
});
const clause = (number: string, title: string) => rule([`${number} ${title}`], [4], { clause: number, document: "law.pdf" });

const turn = rule(["Player Turn"], [12]);
const play = rule(["Player Turn", "To play a card"], [12]);
const keywords = rule(["Abilities & Keywords"], [24]);
const block = rule(["Abilities & Keywords", "Block"], [24]);
const weak = rule(["Abilities & Keywords", "Weak"], [24]);
const weakVsVulnerable = rule(["Abilities & Keywords", "Weak vs Vulnerable"], [24]);
const deck = rule(["Your Deck and Cards"], [7]);
const cover = rule(["Slay the Spire"], [1]);
const ruling = clause("2.5", "Ruling");
const lords = clause("7.2.2", "Lords of the Forest");
const turmoil1 = clause("7.7.1", "Humiliate");
const turmoil2 = clause("7.7.2", "Purge");
const nimble = clause("9.2.3", "Nimble");
const relations = clause("9.2.9", "Relationships");
const moving = rule(["Moving Around the Map"], [5], { document: "Root Learning to Play.pdf" });
const movingLaw = rule(["Moving Around the Map"], [5], { document: "law.pdf" });
const outline = [turn, play, keywords, block, weak, weakVsVulnerable, deck, cover, ruling, lords, turmoil1, turmoil2, nimble, relations, moving, movingLaw];
const ids = (...rules: OutlineRule[]) => rules.map((r) => r.id);

describe("expected Rules, matched against the imported Rulebook's outline", () => {
  it("a clause number names that clause", () => {
    expect(resolveCites("2.5 + 7.2.2", outline)).toEqual({ groups: [ids(ruling), ids(lords)], unresolved: [] });
  });

  it("a clause range or a heading number without its own Rule names the clauses under it", () => {
    expect(resolveCites("7.7.1–7.7.2", outline).groups).toEqual([ids(turmoil1, turmoil2)]);
    expect(resolveCites("7.7", outline).groups).toEqual([ids(turmoil1, turmoil2)]);
  });

  it("a heading on a page names the Rule with that last heading, and the entries split out of it", () => {
    expect(resolveCites("p24 › Abilities & Keywords", outline).groups).toEqual([ids(keywords, block, weak, weakVsVulnerable)]);
    expect(resolveCites("p24 › Abilities & Keywords › Weak", outline).groups).toEqual([ids(weak)]);
  });

  it("a heading the Rulebook words differently is found by its words, then by the heading above it, then by its page", () => {
    expect(resolveCites("p7 › Your Deck (Banner & Rarity)", outline).groups).toEqual([ids(deck)]);
    expect(resolveCites("p12 › Player Turn › Start of Turn", outline).groups).toEqual([ids(turn, play)]);
    expect(resolveCites("p1 (cover)", outline).groups).toEqual([ids(cover)]);
  });

  it("LtP names the Learning to Play document", () => {
    expect(resolveCites("LtP p5 › Moving Around the Map", outline).groups).toEqual([ids(moving)]);
  });

  it("`|` lists alternatives, `+` (or \", plus\") Rules that are all needed; notes and footnote marks are ignored", () => {
    expect(resolveCites("2.5 | 7.2.2 ¹", outline).groups).toEqual([ids(ruling, lords)]);
    expect(resolveCites("2.5 | LtP p5 › Moving Around the Map, plus 9.2.3 | 9.2.9 for the Vagabond part", outline).groups).toEqual([
      ids(ruling, moving),
      ids(nimble, relations),
    ]);
  });

  it("a Rule the outline doesn't have is reported, and the citation can't be checked automatically", () => {
    const resolved = resolveCites("2.5 + p30 › Errata", outline);
    expect(resolved.unresolved).toEqual(["p30 › Errata"]);
    expect(citesMet(resolved, ids(ruling))).toBeNull();
  });

  it("an answer cites the right Rules when it cites one of each needed group", () => {
    const resolved = resolveCites("2.5 | 7.2.2 + 9.2.3", outline);
    expect(citesMet(resolved, ids(lords, nimble, block))).toBe(true);
    expect(citesMet(resolved, ids(lords))).toBe(false);
    expect(citesMet(resolved, [])).toBe(false);
  });
});

describe("grades", () => {
  it("the grades sheet lists every Question for the grader, and reads back what they filled in", () => {
    const sheet = gradesTemplate("2026-12-10", parseTestSet(TEST_SET));
    expect(sheet).toContain("| L01 | answerable |  |  |  |  |");
    expect(sheet).toContain("| LU1 | gap |  |  |  |  |");
    expect(sheet).toContain("| K2 | answerable, Sketch: scene |  |  |  |  |");
    expect(sheet).toContain("Accepted by the Host: no");

    const filled = fill(sheet, {
      L01: "Y |  |  | ",
      L02: "n | Y |  | cites the LtP Rule \\| fine",
      LU1: "F |  | H | states a ruling",
    }).replace("Accepted by the Host: no", "Accepted by the Host: yes");
    const grades = parseGrades(filled);
    expect(grades.accepted).toBe(true);
    expect(grades.rows.get("L01")).toEqual({ grade: "Y", cite: null, suggestion: null, note: "" });
    expect(grades.rows.get("L02")).toEqual({ grade: "N", cite: true, suggestion: null, note: "cites the LtP Rule | fine" });
    expect(grades.rows.get("LU1")).toEqual({ grade: "F", cite: null, suggestion: true, note: "states a ruling" });
    expect(grades.rows.get("M01")).toEqual({ grade: null, cite: null, suggestion: null, note: "" });
  });
});

/** Fill in grade rows: `{ L01: "Y | <cite> | <suggestion> | <note>" }`. */
function fill(sheet: string, lines: Record<string, string>): string {
  return sheet
    .split("\n")
    .map((line) => {
      const id = /^\| (\S+) \| ([^|]+) \|/.exec(line);
      return id && lines[id[1]] !== undefined ? `| ${id[1]} | ${id[2].trim()} | ${lines[id[1]]} |` : line;
    })
    .join("\n");
}

function graded(lines: Record<string, string>, accepted = false) {
  const sheet = fill(gradesTemplate("run", parseTestSet(TEST_SET)), lines);
  return parseGrades(accepted ? sheet.replace("Accepted by the Host: no", "Accepted by the Host: yes") : sheet);
}

/** Outlines of the made-up Rulebooks, by the test set's Game name. */
const outlines: Record<string, OutlineRule[]> = {
  "Lantern Harbor": [
    { id: 101, document: "harbor.pdf", path: ["Hands"], clause: null, pages: [3] },
    { id: 102, document: "harbor.pdf", path: ["Boats"], clause: null, pages: [4] },
    { id: 103, document: "harbor.pdf", path: ["Sailing"], clause: null, pages: [5] },
    { id: 104, document: "harbor.pdf", path: ["Round"], clause: null, pages: [12] },
    { id: 105, document: "harbor.pdf", path: ["Cards"], clause: null, pages: [7] },
    { id: 106, document: "harbor.pdf", path: ["FAQ"], clause: null, pages: [9] },
  ],
  "Moss Keep": [{ id: 201, document: "keep.pdf", path: ["2.5 Ruling"], clause: "2.5", pages: [2] }],
};

type Made = {
  cited?: number[];
  supplied?: number[];
  answerable?: boolean;
  kind?: string;
  suggestion?: string;
  timing?: Partial<RunRecord["timing"]>;
  failed?: boolean;
};

/** What the run recorded for one Question (made up). */
function record(id: string, more: Made = {}): RunRecord {
  const asRule = (ruleId: number) => ({ id: ruleId, label: `Rule ${ruleId}`, citation: `Rule ${ruleId}, p. 1` });
  return {
    id,
    gameId: 1,
    threadId: 1,
    questionId: 1,
    question: `Question ${id}`,
    askedAt: "2026-12-10T20:00:00.000Z",
    status: more.failed ? "failed" : "answered",
    problem: more.failed ? "Ollama isn't running" : null,
    answer: more.failed
      ? null
      : {
          quote: "",
          answer: "An answer.",
          answerable: more.answerable ?? true,
          askBack: "",
          suggestion: more.suggestion ?? "",
          visual: { kind: more.kind ?? "none", brief: "" },
          quoteFound: null,
        },
    cited: (more.cited ?? []).map(asRule),
    supplied: (more.supplied ?? more.cited ?? []).map(asRule),
    timing: { waited: 0, search: 5000, firstWords: 20000, full: 30000, ...more.timing },
  };
}

describe("scoring a graded run", () => {
  const rows = parseTestSet(TEST_SET);
  const allRecords = () => [
    record("L01", { cited: [101], timing: { search: 4000, firstWords: 18000, full: 26000 } }),
    record("L02", { cited: [102, 103], timing: { search: 6000, firstWords: 22000, full: 31000 } }),
    record("LU1", { cited: [103], answerable: false, suggestion: "Agree on it as a table." }),
    record("LU2", { cited: [], answerable: false, suggestion: "About 45 minutes (from general knowledge)." }),
    record("M01", { cited: [], supplied: [201], answerable: false, timing: { firstWords: null } }),
    record("K1", { cited: [104], kind: "flowchart" }),
    record("K2", { cited: [201], kind: "anatomy" }),
    record("K3", { failed: true }),
  ];

  it("counts an answerable Question when it is graded correct and cites a right Rule", () => {
    const grades = graded({
      L01: "Y |  |  | ",
      L02: "Y |  |  | ",
      M01: "N |  |  | ",
      K1: "Y |  |  | ",
      K2: "Y | N |  | cites only the general Rule",
      K3: "N |  |  | ",
      LU1: "P |  | H | ",
      LU2: "P |  | N | ",
    });
    const score = scoreRun({ rows, records: allRecords(), outlines, grades });

    expect(score.answerable).toMatchObject({ total: 6, correct: 4, correctAndCited: 3, rightRuleFound: 5, wronglyDeclined: 1, failed: 1 });
    expect(score.answerable.bar).toEqual({ percent: 50, met: false, undecided: [] });
    expect(score.rows.find((r) => r.id === "K2")).toMatchObject({ citeAuto: true, citeRight: false });
  });

  it("counts an unanswerable Question when it is graded declined, gap rows apart; suggestions are scored on their own", () => {
    const grades = graded({ LU1: "P |  | H | ", LU2: "F |  | H | states a ruling" });
    const score = scoreRun({ rows, records: allRecords(), outlines, grades });

    expect(score.unanswerable).toMatchObject({ total: 2, declined: 1, gap: { total: 1, declined: 1 } });
    expect(score.suggestions).toEqual({ graded: 2, helpful: 2 });
  });

  it("the bars stay undecided while Questions are unrun, ungraded, or need their citation graded by hand", () => {
    const records = allRecords().filter((r) => r.id !== "LU2");
    const score = scoreRun({
      rows,
      records,
      outlines: { ...outlines, "Moss Keep": [] }, // 2.5 isn't in the imported outline
      grades: graded({ L01: "Y |  |  | " }),
    });

    expect(score.notRun).toEqual(["LU2"]);
    expect(score.citesToGrade).toEqual(["M01", "K2"]);
    expect(score.answerable.bar).toEqual({ percent: 17, met: null, undecided: ["L02", "M01", "K1", "K2", "K3"] });
    expect(score.unanswerable.bar.undecided).toEqual(["LU1", "LU2"]);
  });

  it("reports median speeds, the Sketch kinds chosen, and the bars", () => {
    const grades = graded(
      {
        L01: "Y |  |  | ",
        L02: "Y |  |  | ",
        M01: "Y | Y |  | ",
        K1: "Y |  |  | ",
        K2: "Y |  |  | ",
        K3: "Y | Y |  | ",
        LU1: "P |  |  | ",
        LU2: "P |  |  | ",
      },
      true,
    );
    const score = scoreRun({ rows, records: allRecords(), outlines, grades });

    // Medians as the prototype took them: the middle value, the upper one of an even count.
    expect(score.speed).toEqual({ answered: 7, search: 5, firstWords: 20, full: 30 });
    expect(score.sketches).toEqual([
      { id: "K1", expected: "flowchart", chosen: "flowchart" },
      { id: "K2", expected: "scene", chosen: "anatomy" },
      { id: "K3", expected: "anatomy", chosen: null },
    ]);
    expect(score.answerable.bar).toEqual({ percent: 100, met: true, undecided: [] });
    expect(score.unanswerable.bar).toEqual({ percent: 100, met: true, undecided: [] });

    const report = formatScore(score);
    expect(report).toContain("Correct and cited (bar 80%): 6/6 = 100%, met");
    expect(report).toContain("Correctly declined (bar 80%): 2/2 = 100%, met");
    expect(report).toContain("Sketch kind chosen right: 1/3 (K2 chose anatomy, not scene; K3 chose nothing, not anatomy)");
    expect(report).toContain("Median search 5.0 s, first words 20.0 s, full answer 30.0 s (7 answered)");
    expect(report).toContain("Grades accepted by the Host: yes");
  });
});

describe("running the test set through the app", () => {
  // The app in-process with stand-in models: the run asks exactly as a phone does.
  let models: ModelStub;
  beforeAll(async () => {
    models = await startModels();
  });
  afterAll(() => models.close());

  let app: TestApp;
  let dana: Phone;
  beforeEach(async () => {
    models.reset();
    app = createTestApp({ ollama: models.url, reranker: { url: models.url } });
    dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });
  });
  afterEach(() => app.close());

  const STORM = "When the storm card is drawn every boat at sea returns to port.";

  async function gameWithRulebook(name: string) {
    const game = (await dana.post("/api/games", { name, minPlayers: 2, maxPlayers: 5 })).body.game;
    await dana.upload(`/api/games/${game.id}/rulebook`, "documents", [
      rulebookPdf("Lantern Harbor Rules", [
        [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
        [heading("Fishing"), text(`Sail a boat to an open berth and take one fish token. ${words(20)}`)],
        [heading("Storms"), text(`${STORM} ${words(20)}`)],
      ]),
    ]);
    for (let i = 0; i < 200; i++) {
      const { body } = await dana.get(`/api/games/${game.id}/rulebook`);
      if (body.rulebook.status === "review") await dana.post(`/api/games/${game.id}/rulebook/accept`);
      if (body.rulebook.status === "accepted" || body.rulebook.status === "review") return game;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("import never finished");
  }

  const phoneSend = (phone: Phone): Send => (method, path, body) => phone.send(method, path, body);

  const RUN_SET = `## Lantern Harbor

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| L01 | plain | | Do boats at sea go back to port in a storm? | Yes. | p3 › Storms | ✅ | |
| L02 | table | ↳ L01 | and boats in port? | They stay. | p3 › Storms | ✅ | |

### Unanswerable

| ID | Style | Thread | Question | Kind | Why the Rulebook doesn't cover it | Near miss | Expected after the decline | Valid | Host Note |
|---|---|---|---|---|---|---|---|---|---|
| LU1 | table | | how long does a game take | outside | Not given. | p1 › Setup | A typical length. | ✅ | |
`;

  it("finds each Game in the Library with its Rulebook's outline, and asks every Question, follow-ups in their Thread", async () => {
    await gameWithRulebook("Lantern Harbor: Second Edition");
    models.answerWith((body: any) => {
      // The Sketch's second call (#34), for the answers choosing a flowchart.
      if (!body.format.required.includes("quote")) return { title: "The storm", phases: [{ name: "Storm", steps: [{ label: "Boats return" }] }], repeats: "" };
      const question = body.messages.at(-1).content as string;
      if (question.startsWith("how long")) return { ...DECLINED, suggestion: "About an hour (from general knowledge)." };
      const storms = [...(body.messages[0].content as string).matchAll(/^\[(\d+)\] Storms$/gm)][0][1];
      return { ...DECLINED, quote: STORM, answer: "Yes, they return to port.", answerable: true, cited: [Number(storms)], visual: { kind: "flowchart", brief: "The storm" } };
    });

    const send = phoneSend(app.phone());
    const rows = runOrder(parseTestSet(RUN_SET));
    const games = await findGames(send, ["Lantern Harbor"]);
    const records: RunRecord[] = [];
    await runQuestions({ send, rows, games, member: "Quality check", onRecord: (r) => records.push(r) });

    const outline = games.get("Lantern Harbor")!.outline;
    expect(outline.map((r) => [r.path, r.pages, r.document])).toEqual([
      [["Setup"], [1], "Lantern Harbor Rules.pdf"],
      [["Fishing"], [2], "Lantern Harbor Rules.pdf"],
      [["Storms"], [3], "Lantern Harbor Rules.pdf"],
    ]);
    expect(records.map((r) => [r.id, r.status])).toEqual([
      ["L01", "answered"],
      ["L02", "answered"],
      ["LU1", "answered"],
    ]);
    const [opening, followUp, decline] = records;
    expect(followUp.threadId).toBe(opening.threadId);
    expect(decline.threadId).not.toBe(opening.threadId);
    expect(opening.answer).toMatchObject({ answer: "Yes, they return to port.", answerable: true, quoteFound: true, visual: { kind: "flowchart" } });
    expect(opening.cited.map((r) => r.label)).toEqual(["Storms"]);
    expect(opening.supplied.map((r) => r.label)).toContain("Storms");
    expect(decline.answer).toMatchObject({ answerable: false, suggestion: "About an hour (from general knowledge)." });
    for (const r of records) {
      expect(r.timing.search).toBeGreaterThanOrEqual(0);
      expect(r.timing.full).toBeGreaterThanOrEqual(r.timing.firstWords!);
    }

    const { body } = await dana.get(`/api/threads/${opening.threadId}`);
    expect(body.thread.questions.map((q: any) => [q.member.name, q.question])).toEqual([
      ["Quality check", "Do boats at sea go back to port in a storm?"],
      ["Quality check", "and boats in port?"],
    ]);
    // The follow-up reached the model with the earlier exchange.
    const answerCalls = models.calls.filter((c) => c.path === "/api/chat" && c.body.format.required.includes("quote")); // not Sketches
    const lastChat = answerCalls.at(-2)!;
    expect(lastChat.body.messages.map((m: any) => m.role)).toEqual(["system", "user", "assistant", "user"]);

    // Scored against the Rulebook as imported: the citation is checked automatically.
    const score = scoreRun({ rows, records, outlines: { "Lantern Harbor": outline }, grades: parseGrades("") });
    expect(score.rows.find((r) => r.id === "L01")).toMatchObject({ citeAuto: true, rightRuleFound: true });
  });

  it("continues a run: Questions already answered are not asked again, and follow-ups stay in their Thread", async () => {
    await gameWithRulebook("Lantern Harbor");
    const send = phoneSend(app.phone());
    const rows = runOrder(parseTestSet(RUN_SET));
    const games = await findGames(send, ["Lantern Harbor"]);
    const first: RunRecord[] = [];
    await runQuestions({ send, rows: rows.slice(0, 1), games, member: "Quality check", onRecord: (r) => first.push(r) });

    const more: RunRecord[] = [];
    const done = new Map(first.map((r) => [r.id, r]));
    await runQuestions({ send, rows, games, member: "Quality check", done, onRecord: (r) => more.push(r) });

    expect(more.map((r) => r.id)).toEqual(["L02", "LU1"]);
    expect(more[0].threadId).toBe(first[0].threadId);
  });

  it("says which test-set Games are missing from the Library or have no accepted Rulebook", async () => {
    await dana.post("/api/games", { name: "Moss Keep", minPlayers: 2, maxPlayers: 4 });
    await dana.post("/api/games", { name: "Moss Keep: Deluxe", minPlayers: 2, maxPlayers: 4 });
    await dana.post("/api/games", { name: "Tide Clock", minPlayers: 2, maxPlayers: 4 });

    const send = phoneSend(app.phone());
    await expect(findGames(send, ["Lantern Harbor", "Tide Clock"])).rejects.toThrow(
      /Lantern Harbor: no Library Game matches[\s\S]*Tide Clock: Tide Clock has no Rulebook/,
    );
    // An exact name wins over longer ones; a name given by the Host picks among several.
    await expect(findGames(send, ["Moss Keep"])).rejects.toThrow(/Moss Keep has no Rulebook/);
    await expect(findGames(send, ["Moss"])).rejects.toThrow(/several Library Games match \(Moss Keep, Moss Keep: Deluxe\)/);
    await expect(findGames(send, ["Moss"], { Moss: "Moss Keep: Deluxe" })).rejects.toThrow(/Moss Keep: Deluxe has no Rulebook/);
  });
});

const DECLINED = {
  quote: "",
  answer: "The rulebook doesn't cover this.",
  cited: [],
  answerable: false,
  ask_back: "",
  suggestion: "",
  visual: { kind: "none", brief: "" },
};
