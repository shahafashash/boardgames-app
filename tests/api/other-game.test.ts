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
});
