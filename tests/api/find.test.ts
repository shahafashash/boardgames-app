// The spec's fixed rules for narrowing the Library, shared by phones and the laptop, tried as they are.
import { describe, expect, it } from "vitest";
import type { Expansion } from "../../src/shared/expansions.ts";
import { active, ANY, find, fit, loosen, NOTHING, type DetailFilters, type Wanted } from "../../src/shared/find.ts";
import type { Game } from "../../src/shared/library.ts";

const root: Game = { id: 1, version: 1, name: "Root", minPlayers: 2, maxPlayers: 4, bestWith: 3, time: { min: 60, max: 90 }, weight: 2.5, modes: ["competitive"], expansions: [] };
const x = (name: string, changes: Partial<Expansion> = {}): Expansion => ({ id: name.length, version: 1, name, minPlayers: null, maxPlayers: null, bestWith: null, time: null, weight: null, modes: [], ...changes });
const wanting = (wanted: Partial<DetailFilters>) => ({ ...ANY, ...wanted });
const has = (...expansions: Expansion[]) => ({ ...root, expansions });
const fitted = (game: Game, wanted: Partial<DetailFilters>) => {
  const found = fit(game, wanting(wanted));
  return found && { needs: found.needs.map((one) => one.name), unsure: found.unsure };
};
const alone = { needs: [], unsure: [] };

describe("whether a Game fits", () => {
  it("fits when nothing is asked", () => {
    expect(fitted(root, {})).toEqual(alone);
  });

  it.each([
    [1, null],
    [2, alone],
    [4, alone],
    [5, null],
  ])("for %d players", (players, answer) => {
    expect(fitted(root, { players })).toEqual(answer);
  });

  it.each([
    [{ min: 20, max: 30 }, 30, alone],
    [{ min: 20, max: 31 }, 30, null],
    [{ min: 30, max: 60 }, 60, alone],
    [{ min: 60, max: 90 }, 60, null],
    [{ min: 90, max: 120 }, 120, alone],
  ] as const)("by its longest time, %o within %d minutes", (time, limit, answer) => {
    expect(fitted({ ...root, time }, { time: limit })).toEqual(answer);
  });

  it.each([
    [1, "light"],
    [1.99, "light"],
    [2, "medium"],
    [2.99, "medium"],
    [3, "heavy"],
    [5, "heavy"],
  ] as const)("weight %d is %s", (weight, band) => {
    const fits = (["light", "medium", "heavy"] as const).filter((one) => fit({ ...root, weight }, wanting({ weight: one })));
    expect(fits).toEqual([band]);
  });

  it("when it can be played in any one of the Modes asked for", () => {
    expect(fitted(root, { modes: ["coop"] })).toBeNull();
    expect(fitted(root, { modes: ["coop", "competitive"] })).toEqual(alone);
  });

  it("when everything asked holds at once", () => {
    expect(fitted(root, { players: 3, time: 120, weight: "medium", modes: ["competitive"] })).toEqual(alone);
    expect(fitted(root, { players: 3, weight: "heavy" })).toBeNull();
  });
});

describe("a detail that isn't set", () => {
  it("never hides the Game, and is marked when it was asked about", () => {
    const bare: Game = { ...root, time: null, weight: null, modes: [] };

    expect(fitted(bare, { time: 30, weight: "heavy", modes: ["solo"] })).toEqual({ needs: [], unsure: ["time", "weight", "modes"] });
    expect(fitted(bare, { players: 3 })).toEqual(alone);
  });

  it("is not filled in by an Expansion nobody needs", () => {
    expect(fitted({ ...has(x("Riverfolk", { modes: ["coop"] })), modes: [] }, { modes: ["solo"] })).toEqual({ needs: [], unsure: ["modes"] });
  });

  it("is settled by an Expansion that is needed anyway and says it", () => {
    const game = { ...has(x("Riverfolk", { maxPlayers: 6, modes: ["coop"] })), modes: [] };

    expect(fitted(game, { players: 6, modes: ["coop"] })).toEqual({ needs: ["Riverfolk"], unsure: [] });
  });

  it("is settled by the needed Expansion that says it, over one that doesn't", () => {
    const game = { ...has(x("Marauder", { maxPlayers: 6 }), x("Riverfolk", { maxPlayers: 6, weight: 3.5 })), weight: null };

    expect(fitted(game, { players: 6, weight: "heavy" })).toEqual({ needs: ["Riverfolk"], unsure: [] });
  });
});

describe("with its Expansions", () => {
  it("names the one that makes it fit", () => {
    expect(fitted(has(x("Marauder"), x("Riverfolk", { maxPlayers: 6 })), { players: 6 })).toEqual({ needs: ["Riverfolk"], unsure: [] });
    expect(fitted(has(x("Clockwork", { minPlayers: 1 })), { players: 1 })).toEqual({ needs: ["Clockwork"], unsure: [] });
  });

  it("names the first, A to Z, of two that would each do", () => {
    expect(fitted(has(x("Marauder", { maxPlayers: 6 }), x("Riverfolk", { maxPlayers: 6 })), { players: 6 })).toEqual({ needs: ["Marauder"], unsure: [] });
  });

  it("names none when it fits without", () => {
    expect(fitted(has(x("Riverfolk", { maxPlayers: 6 })), { players: 4 })).toEqual(alone);
  });

  it("is hidden when no combination fits", () => {
    expect(fitted(has(x("Riverfolk", { maxPlayers: 6 })), { players: 7 })).toBeNull();
    // The only one that seats six makes it too long.
    expect(fitted(has(x("Riverfolk", { maxPlayers: 6, time: { min: 90, max: 180 } })), { players: 6, time: 120 })).toBeNull();
  });

  it("passes over an Expansion that would spoil another filter", () => {
    const game = has(x("Marauder", { maxPlayers: 6, time: { min: 90, max: 180 } }), x("Riverfolk", { maxPlayers: 6 }));

    expect(fitted(game, { players: 6, time: 120 })).toEqual({ needs: ["Riverfolk"], unsure: [] });
  });

  it("counts an Expansion that makes it heavier", () => {
    expect(fitted(has(x("Homeland", { weight: 3.2 })), { weight: "heavy" })).toEqual({ needs: ["Homeland"], unsure: [] });
  });

  it("names every one needed, and no more", () => {
    const game = has(x("Clockwork", { modes: ["coop"] }), x("Homeland", { weight: 3.2 }), x("Marauder"), x("Riverfolk", { maxPlayers: 6 }));

    expect(fitted(game, { players: 6, weight: "heavy", modes: ["coop"] })).toEqual({ needs: ["Clockwork", "Homeland", "Riverfolk"], unsure: [] });
  });
});

const shelf: Game[] = [
  { ...root, id: 1, name: "Azul", time: { min: 30, max: 45 }, weight: 1.8 },
  { ...root, id: 2, name: "Gloomhaven", time: { min: 90, max: 150 }, weight: 3.9, modes: ["coop", "solo"] },
  { ...root, id: 3, name: "Root", expansions: [x("Riverfolk", { maxPlayers: 8 })] },
];
const rulebooks = new Set([3]);
const asking = (wanted: Partial<Wanted>) => ({ ...NOTHING, ...wanted });
const names = (wanted: Partial<Wanted>) => find(shelf, asking(wanted), rulebooks).map((one) => one.game.name);

describe("narrowing the Library", () => {
  it("shows every Game, in the order given, when nothing is asked", () => {
    expect(names({})).toEqual(["Azul", "Gloomhaven", "Root"]);
    expect(active(NOTHING)).toEqual([]);
  });

  it("finds by any part of the name, whatever the case or the spaces around it", () => {
    expect(names({ name: "  OO " })).toEqual(["Gloomhaven", "Root"]);
    expect(active(asking({ name: "  " }))).toEqual([]);
  });

  it("keeps those with a Rulebook when asked", () => {
    expect(names({ rulebook: true })).toEqual(["Root"]);
  });

  it("asks everything at once, and says what each needs", () => {
    expect(find(shelf, asking({ players: 6, name: "o" }), rulebooks)).toEqual([{ game: shelf[2], needs: shelf[2]!.expansions, unsure: [] }]);
  });

  it("says which filters are on, in the order they are shown", () => {
    const all = asking({ name: "a", players: 2, time: 30, weight: "light", modes: ["solo"], rulebook: true });

    expect(active(all)).toEqual(["name", "players", "time", "weight", "modes", "rulebook"]);
  });
});

describe("when nothing fits", () => {
  const loosened = (wanted: Partial<Wanted>) => loosen(shelf, asking(wanted), rulebooks).map((one) => [one.filter, one.games.map((game) => game.name)]);

  it("says what loosening each filter would bring back", () => {
    expect(loosened({ players: 8, modes: ["coop"] })).toEqual([
      ["players", ["Gloomhaven"]],
      ["modes", ["Root"]],
    ]);
  });

  it("leaves out a filter whose loosening brings nothing back", () => {
    expect(loosened({ players: 8, time: 30 })).toEqual([["time", ["Root"]]]);
    expect(loosened({ name: "zzz", players: 8, time: 30 })).toEqual([]);
  });

  it("can give up the name or the Rulebook too", () => {
    expect(loosened({ name: "azul", rulebook: true })).toEqual([
      ["name", ["Root"]],
      ["rulebook", ["Azul"]],
    ]);
  });

  it("can give up the weight", () => {
    expect(loosened({ weight: "light", players: 8 })).toEqual([
      ["players", ["Azul"]],
      ["weight", ["Root"]],
    ]);
  });
});
