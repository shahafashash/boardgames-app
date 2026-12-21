// The quality check's own reading and scoring, on made-up rows.
import { describe, expect, test } from "vitest";
import { readCite, satisfies, score, tally, type Cited } from "../../evals/score.ts";
import { readTestSet, select } from "../../evals/test-set.ts";

const set = `# A test set

| Not | a row |
|---|---|
| table | about something else |

## StS

### Answerable

| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| A1 | table | | how many acorns | One. | 2.1 | ✅ | |
| A2 | table | ↳ A1 | and two | Still one. | p2 › Acorns \\| p3 › Digging | proposed | |

### Unanswerable

| ID | Style | Thread | Question | Kind | Why | Near miss | Expected after the decline | Valid | Host Note |
|---|---|---|---|---|---|---|---|---|---|
| U1 | table | ↳ A2 | may I hum | gap | Silent. | 2.1 | Agree. | ✅ | |

## Sketch Questions

| ID | Game | Kind | Question | Expected answer and Sketch | Cite | Valid | Host Note |
|---|---|---|---|---|---|---|---|
| K1 | StS | flowchart | draw it | A chart. | p2 › Acorns | ✅ | |
| K2 | Root | scene | show it | A scene. | 2.1 | ✅ | |
`;

const acorns: Cited = { book: "Law of Root", number: "2.1", title: "Acorns", headings: ["The Burrow"], pages: [2, 3] };
const digging: Cited = { book: "Learning to Play", number: null, title: "Digging!", headings: ["Option 1. Play a mole"], pages: [6] };

describe("reading the test set", () => {
  const rows = readTestSet(set);

  test("takes each row with its Game, kind and Thread", () => {
    expect(rows.map(({ id, game, kind, follows, proposed }) => [id, game, kind, follows, proposed])).toEqual([
      ["A1", "StS", "answerable", null, false],
      ["A2", "StS", "answerable", "A1", true],
      ["U1", "StS", "gap", "A2", false],
      ["K1", "Slay the Spire", "sketch", null, false],
      ["K2", "Root", "sketch", null, false],
    ]);
    expect(rows[0]).toMatchObject({ question: "how many acorns", expected: "One.", cite: "2.1" });
    expect(rows[1]!.cite).toBe("p2 › Acorns | p3 › Digging");
    expect(rows[2]!.expected).toBe("Agree.");
    expect(rows[3]!.expected).toBe("A chart.");
  });

  test("a row asked for brings the Thread it continues", () => {
    expect(select(rows, ["U1"]).map((row) => row.id)).toEqual(["A1", "A2", "U1"]);
    expect(select(rows, ["K1", "nothing"]).map((row) => row.id)).toEqual(["K1"]);
    expect(select(rows, [])).toBe(rows);
  });
});

describe("whether the right Rule was cited", () => {
  test.each([
    ["2.1", true],
    ["2.2", false],
    ["2.1–2.3", true],
    ["2.2–2.3", false],
    ["2 | 2.1", true],
    ["2.1.1", false],
    ["p2 › The Burrow › Acorns", true],
    ["p3 › Acorns ¹", true],
    ["p4 › Acorns", false],
    ["p2 › Nuts", false],
    ["p6 › Digging", true],
    ["p6 › Option 1 › Play a mole", true],
    ["LtP p6 › Digging", true],
    ["LtP p2 › Acorns", false],
    ["2.1 + p6 › Digging", true],
    ["2.1 + p6 › Nuts", false],
    ["2.1 + p6 › Nuts | p6 › Digging", true],
    ["2.1, plus 9.9", true],
  ])("%s", (cite, yes) => expect(satisfies([acorns, digging], cite)).toBe(yes));

  test("a page alone is any Rule on it", () => expect(readCite("p6")).toEqual([[{ book: undefined, page: 6, heading: undefined }]]));
});

describe("scoring", () => {
  const rows = readTestSet(set);
  const row = (id: string) => rows.find((one) => one.id === id)!;
  const got = (kind: string, cites: Cited[] = [], found = cites) => ({ kind, cites, found });

  test("an answer passes with a Verdict that cites the right Rule, unless the grader says it is wrong", () => {
    expect(score(row("A1"), got("verdict", [acorns]))).toMatchObject({ found: true, cited: true, shaped: true, pass: true, graded: false });
    expect(score(row("A1"), got("verdict", [acorns]), { right: false })).toMatchObject({ pass: false, graded: true });
    expect(score(row("A1"), got("verdict", [digging], [acorns, digging]))).toMatchObject({ found: true, cited: false, pass: false });
    expect(score(row("A1"), got("not-covered", [acorns]))).toMatchObject({ shaped: false, pass: false });
    expect(score(row("A1"), got("caption", [acorns]))).toMatchObject({ pass: false });
    expect(score(row("K1"), got("caption", [acorns]))).toMatchObject({ pass: true });
    expect(score(row("A1"), undefined)).toMatchObject({ found: false, cited: false, pass: false });
  });

  test("a Question without an answer passes by being declined", () => {
    expect(score(row("U1"), got("not-covered"))).toMatchObject({ answerable: false, pass: true });
    expect(score(row("U1"), got("not-covered"), { right: false })).toMatchObject({ pass: false });
    expect(score(row("U1"), got("verdict"))).toMatchObject({ pass: false });
    expect(score({ ...row("U1"), kind: "ask" }, got("ask-back"))).toMatchObject({ pass: true });
  });

  test("proposed rows are not counted against the bars", () => {
    const scores = [score(row("A1"), got("verdict", [acorns]), { right: true }), score(row("A2"), undefined), score(row("U1"), got("not-covered"))];
    expect(tally(scores)).toEqual({ answerable: { passed: 1, of: 1 }, declined: { passed: 1, of: 1 }, ungraded: 1 });
  });
});
