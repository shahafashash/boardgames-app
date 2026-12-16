// How words are matched: by the server to find Rules, and by phones to mark them. Rule search's
// ranking too, as the model's search (#105) builds on it.
import { describe, expect, test } from "vitest";
import { rank } from "../../src/server/search/keyword.ts";
import { marked, matches, sought, stem, words } from "../../src/shared/words.ts";

describe("plurals are treated alike", () => {
  test.each([
    ["cards", "card"],
    ["Warriors", "warrior"],
    ["allies", "ally"],
    ["movies", "movie"],
    ["boxes", "box"],
    ["matches", "match"],
    ["phases", "phase"],
    ["dice", "die"],
    ["dies", "die"],
    ["Vagabond's", "vagabonds"],
    ["Vagabond’s", "vagabond"],
    ["can't", "cant"],
  ])("%s as %s", (one, other) => expect(stem(one)).toBe(stem(other)));

  test.each([
    ["pass", "pa"],
    ["bus", "bu"],
    ["the", "th"],
    ["pie", "pi"],
    ["cargo", "car"],
    ["tied", "ty"],
    ["see", "s"],
    ["ss", "s"],
  ])("but %s is not %s", (one, other) => expect(stem(one)).not.toBe(stem(other)));

  test("short words stand as they are", () => {
    expect(["gas", "use", "ore", "owls", "class"].map(stem)).toEqual(["gas", "use", "ore", "owl", "class"]);
  });
});

test("a word keeps its apostrophes and digits, and punctuation is no word", () => {
  expect(words("Can't the Vagabond’s 2nd (move)?")).toEqual(["Can't", "the", "Vagabond’s", "2nd", "move"]);
  expect(words("?! —")).toEqual([]);
});

describe("what is looked for", () => {
  const stems = (query: string) => sought(query).map((one) => one.stem);
  const starts = (query: string) => sought(query).map((one) => one.start);

  test("is the words that tell Rules apart", () => {
    expect(stems("can I move the warriors")).toEqual(["mov", "warrior"]);
    expect(stems("Move THE")).toEqual(["mov"]);
  });

  test("is every word when all are small", () => {
    expect(stems("can we ")).toEqual(["can", "we"]);
    expect(stems("the")).toEqual(["the"]);
  });

  test("lets the last word be unfinished, if it has two letters", () => {
    expect(starts("Move War")).toEqual([null, "war"]);
    expect(starts("war ")).toEqual([null]);
    expect(starts("war?")).toEqual([null]);
    expect(starts("move w")).toEqual([null, null]);
    expect(starts("")).toEqual([]);
  });

  test("an unfinished word begins the words it matches", () => {
    const [unfinished] = sought("amb");
    expect([matches("Ambush", unfinished!), matches("lamb", unfinished!)]).toEqual([true, false]);
    expect(matches("Ambush", sought("amb ")[0]!)).toBe(false);
  });
});

describe("marking", () => {
  const found = (text: string, query: string) => marked(text, query).map((piece) => (piece.found ? `[${piece.text}]` : piece.text));

  test("cuts a text at the words looked for", () => {
    expect(found("Cards beat a card.", "card")).toEqual(["[Cards]", " beat a ", "[card]", "."]);
    expect(found("Move now", "now")).toEqual(["Move ", "[now]"]);
    expect(found("Move now", "dragon")).toEqual(["Move now"]);
    expect(found("", "move")).toEqual([]);
  });
});

describe("ranking passages", () => {
  const order = (passages: string[], query: string) =>
    rank(passages, sought(query))
      .sort((a, b) => b.score - a.score)
      .map((one) => one.at);

  test("leaves out passages with none of the words, and counts the words each has", () => {
    expect(rank(["a mole digs", "an owl hoots", "moles and owls"], sought("mole owl ")).map(({ at, has }) => [at, has])).toEqual([
      [0, 1],
      [1, 1],
      [2, 2],
    ]);
    expect(rank([], sought("mole"))).toEqual([]);
  });

  test("a rarer word weighs more", () => {
    expect(order(["mole here now", "mole here too", "badger here now"], "mole badger ")[0]).toBe(2);
  });

  test("a word said more often weighs more, and more in a short passage", () => {
    expect(order(["mole and the rest", "mole and mole too"], "mole ")).toEqual([1, 0]);
    expect(order(["mole and a great deal more besides all this", "mole and more"], "mole ")).toEqual([1, 0]);
  });

  // Worked by hand: one passage of the two has the word, so it weighs ln 2; said twice in four words,
  // where the usual length is three, that is ln 2 × 2×2.2 / (2 + 1.2×(0.25 + 0.75×4/3)).
  test("scores by BM25", () => {
    const [{ score }] = rank(["mole mole digs deep", "owl hoots"], sought("mole "));
    expect(score).toBeCloseTo((Math.log(2) * 4.4) / 3.5, 10);
  });
});
