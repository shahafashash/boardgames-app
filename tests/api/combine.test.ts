// The spec's fixed rules for Expansions. Phones and the laptop share them, so they are tried as they are.
import { describe, expect, it } from "vitest";
import { changedBy, combine, type ExpansionChanges } from "../../src/shared/expansions.ts";
import type { GameDetails } from "../../src/shared/library.ts";

const base: GameDetails = { name: "Root", minPlayers: 2, maxPlayers: 4, bestWith: 3, time: { min: 60, max: 90 }, modes: ["competitive"] };
const nothing: ExpansionChanges = { minPlayers: null, maxPlayers: null, bestWith: null, time: null, modes: [] };
const changing = (changes: Partial<ExpansionChanges>) => ({ ...nothing, ...changes });

describe("a Game with Expansions in play", () => {
  it("is just the Game when none are", () => {
    expect(combine(base, [])).toEqual(base);
  });

  it("is unchanged by an Expansion that changes nothing", () => {
    expect(combine(base, [nothing])).toEqual(base);
  });

  it("plays from the lowest fewest to the highest most", () => {
    expect(combine(base, [changing({ maxPlayers: 6 }), changing({ minPlayers: 1, maxPlayers: 5 })])).toMatchObject({ minPlayers: 1, maxPlayers: 6 });
  });

  it("is never narrowed below what the Game plays alone", () => {
    expect(combine(base, [changing({ minPlayers: 3, maxPlayers: 3 })])).toMatchObject({ minPlayers: 2, maxPlayers: 4 });
  });

  it("has all their Modes, in the usual order", () => {
    expect(combine(base, [changing({ modes: ["solo"] }), changing({ modes: ["coop", "competitive"] })]).modes).toEqual(["competitive", "coop", "solo"]);
  });

  it("takes the highest time", () => {
    const longer = changing({ time: { min: 90, max: 120 } });
    const shorter = changing({ time: { min: 30, max: 45 } });

    expect(combine(base, [longer, shorter])).toMatchObject({ time: { min: 90, max: 120 } });
    expect(combine(base, [shorter])).toMatchObject({ time: { min: 60, max: 90 } });
  });

  it("takes the higher of each end of the time", () => {
    expect(combine(base, [changing({ time: { min: 45, max: 180 } })]).time).toEqual({ min: 60, max: 180 });
    expect(combine(base, [changing({ time: { min: 75, max: 80 } })]).time).toEqual({ min: 75, max: 90 });
  });

  it("takes an Expansion's time when the Game's is not set, and leaves it not set otherwise", () => {
    const bare = { ...base, time: null };

    expect(combine(bare, [changing({ time: { min: 30, max: 45 } })])).toMatchObject({ time: { min: 30, max: 45 } });
    expect(combine(bare, [nothing])).toMatchObject({ time: null });
  });

  it("is best with what the one Expansion that says so says", () => {
    expect(combine(base, [changing({ bestWith: 5 }), nothing]).bestWith).toBe(5);
  });

  it("is best with what the Game says when two Expansions disagree, or none says", () => {
    expect(combine(base, [changing({ bestWith: 5 }), changing({ bestWith: 6 })]).bestWith).toBe(3);
    expect(combine(base, [changing({ bestWith: 5 }), changing({ bestWith: 5 })]).bestWith).toBe(3);
    expect(combine(base, [nothing]).bestWith).toBe(3);
  });
});

describe("what one Expansion changes", () => {
  it("is nothing when it says nothing, or only repeats the Game", () => {
    expect(changedBy(base, nothing)).toEqual([]);
    expect(changedBy(base, changing({ minPlayers: 2, maxPlayers: 4, bestWith: 3, time: { min: 60, max: 90 }, modes: ["competitive"] }))).toEqual([]);
  });

  it.each([
    ["players", { minPlayers: 1 }],
    ["players", { maxPlayers: 6 }],
    ["bestWith", { bestWith: 4 }],
    ["time", { time: { min: 61, max: 90 } }],
    ["time", { time: { min: 60, max: 91 } }],
    ["modes", { modes: ["solo" as const] }],
  ])("names %s", (name, change) => {
    expect(changedBy(base, changing(change))).toEqual([name]);
  });

  it("names a time it gives a Game that had none", () => {
    expect(changedBy({ ...base, time: null }, changing({ time: { min: 60, max: 90 } }))).toEqual(["time"]);
  });
});
