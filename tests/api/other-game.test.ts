// A Question that names another Game of the Library: the Member is asked where to ask it.
import { describe, expect, test } from "vitest";
import { namesOtherGame } from "../../src/shared/other-game.ts";

const root = { id: 1, name: "Root" };
const wingspan = { id: 2, name: "Wingspan" };
const library = [
  root,
  wingspan,
  { id: 3, name: "Slay the Spire" },
  { id: 4, name: "Everdell: Pearlbrook" },
  { id: 5, name: "Catan" },
  { id: 6, name: "Catan Seafarers" },
  { id: 7, name: "Ra" },
  { id: 8, name: "Wingspan Asia" },
];
const named = (question: string, current = root) => namesOtherGame(question, library, current)?.name;

describe("a Question that names another Game", () => {
  test.each([
    ["How many eggs does a Wingspan bird cost?", "Wingspan"],
    ["WINGSPAN: how many eggs?", "Wingspan"],
    ["in slay the spire, can i keep a card?", "Slay the Spire"],
    ["Everdell has a tie rule too, right?", "Everdell: Pearlbrook"],
    ["Pearlbrook is part of Everdell", "Everdell: Pearlbrook"],
    ["Is this like Wingspan Asia?", "Wingspan Asia"],
  ])("is told which: %s", (question, game) => expect(named(question)).toBe(game));

  test.each([
    ["Who rules a clearing when two players are tied?"],
    ["Who rules a clearing in Root when I am tied?"],
    ["Is this more fun than Wingspan, or just Root?"],
    ["Wingspans are birds"],
    ["Do I have to ra"],
    ["Who rules the roost?"],
  ])("is not, when it names none, or this one too: %s", (question) => expect(named(question)).toBeUndefined());

  test("the name of this Game's own Expansion or edition is not another Game", () => {
    expect(named("Do Catan Seafarers ships block roads?", { id: 5, name: "Catan" })).toBeUndefined();
    expect(named("Do Catan ships block roads?", { id: 6, name: "Catan Seafarers" })).toBeUndefined();
    expect(named("Do Catan ships block roads?", root)).toBe("Catan");
  });

  test("the longest name wins", () => {
    expect(named("Wingspan Asia scoring")).toBe("Wingspan Asia");
  });

  test("a Game is never another to itself", () => {
    expect(namesOtherGame("Wingspan eggs", [wingspan], wingspan)).toBeUndefined();
  });

  test("a name after a dash or a colon is a subtitle, and a short name still counts at three letters", () => {
    const games = [root, { id: 9, name: "Pandemic - Legacy" }, { id: 10, name: "Ark" }, { id: 11, name: "Ab" }];
    expect(namesOtherGame("is pandemic hard", games, root)?.name).toBe("Pandemic - Legacy");
    expect(namesOtherGame("is the ark big", games, root)?.name).toBe("Ark");
    expect(namesOtherGame("pandemic-legacy rules", games, root)?.name).toBe("Pandemic - Legacy");
    expect(namesOtherGame("is ab big", games, root)).toBeUndefined();
  });

  test("a Question naming this Game with a longer name or only its subtitle is about this Game", () => {
    const here = { id: 4, name: "Everdell: Pearlbrook" };
    expect(namesOtherGame("Everdell wingspan", [here, wingspan], here)).toBeUndefined();
    expect(namesOtherGame("Pearlbrook and wingspan", [here, wingspan], here)?.name).toBe("Wingspan");
  });

  test("of two names of the same length, the first in the Library", () => {
    const games = [{ id: 20, name: "Alpha Beta" }, { id: 21, name: "Gamma Delta" }];
    expect(namesOtherGame("alpha beta or gamma delta", games, root)?.id).toBe(20);
  });
});
