import { describe, expect, it } from "vitest";
import { layoutSketch } from "@/sketch/kinds";
import { textHeight, type Box, type Drawing, type Text } from "@/sketch/drawing";
import type { FlowchartSketch } from "@/sketch/flowchart";
import type { GridSketch } from "@/sketch/grid";
import type { SceneObject, SceneSketch } from "@/sketch/scene";
import type { AnatomySketch } from "@/sketch/anatomy";

// Laying out a Sketch: the model names game objects (phases and steps, table
// cells); the app places every shape. A pure function of the Sketch, so every
// phone draws the same picture. Made-up "Lantern Harbor" content.

const step = (label: string, more: Partial<FlowchartSketch["phases"][0]["steps"][0]> = {}) => ({ label, decision: false, ifYesGoTo: "", ...more });

const ROUND: FlowchartSketch = {
  title: "A round of Lantern Harbor",
  phases: [
    { name: "Sail", steps: [step("Move a boat"), step("Light the lantern")] },
    { name: "Fish", steps: [step("Take one fish token")] },
    { name: "Storm", steps: [step("Storm card drawn?", { decision: true, ifYesGoTo: "Boats return to port" }), step("Next player")] },
  ],
  repeats: "Sail",
  endsWhen: "",
};

const box = (d: Drawing, label: string): Box => {
  const found = d.boxes.filter((b) => b.label === label);
  if (found.length !== 1) throw new Error(`${found.length} boxes labelled ${label}`);
  return found[0];
};
const arrowsBetween = (d: Drawing, from: string, to: string) => d.arrows.filter((a) => a.from === box(d, from).id && a.to === box(d, to).id);
const inside = (inner: Box, outer: { x: number; y: number; w: number; h: number }) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

describe("flowchart layout", () => {
  it("each phase is a column, left to right in order, its steps stacked top to bottom without overlapping, inside a lane named after it", () => {
    const d = layoutSketch("flowchart", ROUND);

    const [move, light, fish] = [box(d, "Move a boat"), box(d, "Light the lantern"), box(d, "Take one fish token")];
    expect(light.x).toBe(move.x);
    expect(light.y).toBeGreaterThanOrEqual(move.y + move.h + 20);
    expect(fish.x).toBeGreaterThanOrEqual(move.x + move.w + 20);
    expect(box(d, "Storm card drawn?").x).toBeGreaterThan(fish.x + fish.w);

    const lanes = d.boxes.filter((b) => b.role === "lane");
    expect(lanes).toHaveLength(3);
    expect(inside(move, lanes[0]) && inside(light, lanes[0]) && inside(fish, lanes[1])).toBe(true);
    expect(d.texts.filter((t) => t.role === "lane-name").map((t) => t.text)).toEqual(["Sail", "Fish", "Storm"]);
    for (const [i, name] of d.texts.filter((t) => t.role === "lane-name").entries()) {
      expect(name.x).toBeGreaterThanOrEqual(lanes[i].x);
      expect(name.y).toBeGreaterThanOrEqual(lanes[i].y);
      expect(name.y).toBeLessThan(move.y);
    }
    expect(new Set(lanes.map((l) => l.h)).size).toBe(1); // lanes run to the same depth
  });

  it("steps follow one another by arrows, across phases too; a decision is a diamond whose 'no' continues and whose 'yes' goes to its step", () => {
    const sketch: FlowchartSketch = {
      ...ROUND,
      phases: [
        ...ROUND.phases.slice(0, 2),
        { name: "Storm", steps: [step("Storm card drawn?", { decision: true, ifYesGoTo: "boats return to port" }), step("Next player"), step("Boats return to port")] },
      ],
    };
    const d = layoutSketch("flowchart", sketch);

    expect(arrowsBetween(d, "Move a boat", "Light the lantern")).toMatchObject([{ label: "" }]);
    expect(arrowsBetween(d, "Light the lantern", "Take one fish token")).toMatchObject([{ label: "" }]);
    expect(arrowsBetween(d, "Take one fish token", "Storm card drawn?")).toHaveLength(1);
    expect(box(d, "Storm card drawn?").shape).toBe("diamond");
    expect(box(d, "Move a boat").shape).toBe("rectangle");
    expect(arrowsBetween(d, "Storm card drawn?", "Next player")).toMatchObject([{ label: "no" }]);
    expect(arrowsBetween(d, "Storm card drawn?", "Boats return to port")).toMatchObject([{ label: "yes" }]); // matched ignoring case
    expect(d.warnings).toEqual([]);
  });

  it("the last step loops back to the first step of the phase it repeats, as a dashed 'next round' arrow", () => {
    const d = layoutSketch("flowchart", { ...ROUND, repeats: "fish" });

    expect(arrowsBetween(d, "Next player", "Take one fish token")).toMatchObject([{ label: "next round", dash: "dashed" }]);
    expect(layoutSketch("flowchart", { ...ROUND, repeats: "" }).arrows.filter((a) => a.label === "next round")).toEqual([]);
  });

  it("a repeat naming no phase loops to the first phase, and a decision to a missing step draws no 'yes', each with a warning", () => {
    const d = layoutSketch("flowchart", { ...ROUND, repeats: "Harbor" });

    expect(arrowsBetween(d, "Next player", "Move a boat")).toMatchObject([{ label: "next round" }]);
    expect(d.arrows.filter((a) => a.label === "yes")).toEqual([]);
    expect(d.warnings).toEqual([
      'The decision "Storm card drawn?" goes to "Boats return to port", which is not a step',
      'It repeats "Harbor", which is not a phase: looped to the first phase',
    ]);
  });

  it("a one-step process that repeats has no loop onto itself; a decision with nowhere to go draws nothing and warns of nothing; no title or end, none drawn", () => {
    const d = layoutSketch("flowchart", { title: "", phases: [{ name: "Sail", steps: [step("Wind up?", { decision: true })] }], repeats: "Sail", endsWhen: "" });

    expect(d.arrows).toEqual([]);
    expect(d.warnings).toEqual([]);
    expect(d.texts.filter((t) => t.role === "title")).toEqual([]);
    expect(d.boxes.filter((b) => b.label.startsWith("Ends"))).toEqual([]);
  });

  it("what ends the process is an oval below the lanes, after the last step", () => {
    const d = layoutSketch("flowchart", { ...ROUND, endsWhen: "Someone has ten fish" });

    const end = box(d, "Ends: Someone has ten fish");
    expect(end.shape).toBe("oval");
    const lanes = d.boxes.filter((b) => b.role === "lane");
    expect(end.y).toBeGreaterThan(Math.max(...lanes.map((l) => l.y + l.h)));
    expect(arrowsBetween(d, "Next player", "Ends: Someone has ten fish")).toHaveLength(1);
  });

  it("a long step label makes its box taller and moves the steps under it down", () => {
    const long = "Move a boat to any open berth that no other player's boat has visited this round";
    const short = layoutSketch("flowchart", ROUND);
    const tall = layoutSketch("flowchart", { ...ROUND, phases: [{ name: "Sail", steps: [step(long), step("Light the lantern")] }, ...ROUND.phases.slice(1)] });

    expect(box(tall, long).h).toBeGreaterThan(box(short, "Move a boat").h);
    expect(box(tall, "Light the lantern").y).toBeGreaterThanOrEqual(box(tall, long).y + box(tall, long).h + 20);
  });

  it("a phase name too long for one line moves every lane's steps down, so it never covers a step", () => {
    const named = (name: string) => layoutSketch("flowchart", { ...ROUND, phases: [...ROUND.phases.slice(0, 2), { ...ROUND.phases[2], name }] });

    const short = named("Storm");
    const long = named("The storm and the next player's turn");

    expect(box(long, "Move a boat").y).toBeGreaterThan(box(short, "Move a boat").y);
    expect(box(long, "Storm card drawn?").y).toBe(box(long, "Move a boat").y);
  });

  it("the 'next round' loop arcs above the lanes, which leave room for it under the title", () => {
    const looped = layoutSketch("flowchart", ROUND);
    const once = layoutSketch("flowchart", { ...ROUND, repeats: "" });

    const lane = (d: Drawing) => d.boxes.find((b) => b.role === "lane")!;
    expect(lane(looped).y).toBeGreaterThan(lane(once).y);
    const [loop] = looped.arrows.filter((a) => a.label === "next round");
    expect(loop.bend).toBeGreaterThan(0); // the last step is right of the first: a positive bend curves upwards
  });

  it("the title sits above everything, and the drawing is the same every time", () => {
    const d = layoutSketch("flowchart", ROUND);

    const [title] = d.texts.filter((t) => t.role === "title");
    expect(title.text).toBe("A round of Lantern Harbor");
    expect(Math.min(...d.boxes.map((b) => b.y))).toBeGreaterThan(title.y);
    expect(layoutSketch("flowchart", ROUND)).toEqual(d);
  });
});

describe("grid layout", () => {
  const GRID: GridSketch = {
    title: "Berths and the sea",
    columns: ["Place", "Fish", "Storm"],
    rows: [
      ["Berth", "1 token", "safe"],
      ["Sea", "none", "back to port, and the lantern goes out until the next round begins"],
    ],
  };

  const cells = (d: Drawing) => d.boxes.filter((b) => b.role === "cell" || b.role === "header");
  const row = (d: Drawing, y: number) => cells(d).filter((b) => b.y === y).sort((a, b) => a.x - b.x);

  it("a header row of the columns, then one row per row, cells side by side in equal columns", () => {
    const d = layoutSketch("grid", GRID);

    const ys = [...new Set(cells(d).map((b) => b.y))].sort((a, b) => a - b);
    expect(ys.map((y) => row(d, y).map((b) => b.label))).toEqual([GRID.columns, ...GRID.rows]);
    expect(row(d, ys[0]).every((b) => b.role === "header")).toBe(true);
    for (const y of ys) {
      const r = row(d, y);
      expect(r.map((b) => b.x)).toEqual(row(d, ys[0]).map((b) => b.x));
      for (let i = 1; i < r.length; i++) expect(r[i].x).toBe(r[i - 1].x + r[i - 1].w);
    }
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBe(ys[i - 1] + row(d, ys[i - 1])[0].h);
    expect(d.texts.find((t) => t.role === "title")?.text).toBe("Berths and the sea");
    expect(d.warnings).toEqual([]);
  });

  it("every cell of a row is as tall as its tallest cell", () => {
    const d = layoutSketch("grid", GRID);

    const ys = [...new Set(cells(d).map((b) => b.y))].sort((a, b) => a - b);
    const heights = ys.map((y) => new Set(row(d, y).map((b) => b.h)));
    expect(heights.every((h) => h.size === 1)).toBe(true);
    expect([...heights[2]][0]).toBeGreaterThan([...heights[1]][0]); // the long cell's row
  });

  it("a row with too few or too many cells is evened out to the columns, with a warning", () => {
    const d = layoutSketch("grid", { ...GRID, rows: [["Berth", "1 token"], ["Sea", "none", "back to port", "extra"]] });

    const ys = [...new Set(cells(d).map((b) => b.y))].sort((a, b) => a - b);
    expect(row(d, ys[1]).map((b) => b.label)).toEqual(["Berth", "1 token", ""]);
    expect(row(d, ys[2]).map((b) => b.label)).toEqual(["Sea", "none", "back to port"]);
    expect(d.warnings).toEqual(["2 rows did not have one cell per column"]);
  });
});

const textHeightOf = (t: Text) => textHeight(t.text, t.w, t.size);
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("scene layout", () => {
  const obj = (type: SceneObject["type"], label: string, more: Partial<SceneObject> = {}): SceneObject => ({ type, label, color: null, count: 1, ...more });
  const SCENE: SceneSketch = {
    plan: "Harbor board on the far side; each player's dock in front of them",
    title: "Setting up Lantern Harbor",
    rows: [
      { label: "Far side", objects: [obj("board", "Harbor board"), obj("pile", "Storm deck")] },
      { label: "Your dock", objects: [obj("player_mat", "Dock mat"), obj("card", "Boat card"), obj("token", "Lantern")] },
    ],
    side: null,
    arrows: [],
  };

  const rows = (d: Drawing) => d.boxes.filter((b) => b.role === "row");
  const things = (d: Drawing) => d.boxes.filter((b) => b.role === "object");
  /** The object named `label`: inside its box, or in its caption just under it. */
  const thing = (d: Drawing, label: string): Box => {
    const found = things(d).filter((b) => b.label === label || d.texts.some((t) => t.id === `${b.id}-caption` && t.text === label));
    if (found.length !== 1) throw new Error(`${found.length} objects named ${label}`);
    return found[0];
  };

  it("each row is a band, the far side of the table at the top, named on its left; its objects sit left to right inside it without overlapping", () => {
    const d = layoutSketch("scene", SCENE);

    expect(rows(d)).toHaveLength(2);
    const [far, dock] = rows(d);
    expect(dock.y).toBeGreaterThanOrEqual(far.y + far.h);
    expect(d.texts.filter((t) => t.role === "row-name").map((t) => t.text)).toEqual(["Far side", "Your dock"]);
    expect(inside(thing(d, "Harbor board"), far) && inside(thing(d, "Storm deck"), far)).toBe(true);
    const mine = ["Dock mat", "Boat card", "Lantern"].map((l) => thing(d, l));
    expect(mine.every((b) => inside(b, dock))).toBe(true);
    expect(mine[1].x).toBeGreaterThan(mine[0].x + mine[0].w);
    expect(mine[2].x).toBeGreaterThan(mine[1].x + mine[1].w);
    for (const a of things(d)) for (const b of things(d)) if (a !== b) expect(overlap(a, b)).toBe(false);
    const nameRight = Math.max(...d.texts.filter((t) => t.role === "row-name").map((t) => t.x + t.w));
    expect(Math.min(...things(d).map((b) => b.x))).toBeGreaterThanOrEqual(nameRight);
    expect(d.warnings).toEqual([]);
  });

  it("an object with a count is drawn as that many numbered copies side by side, at most six, with a warning beyond that", () => {
    const three = layoutSketch("scene", { ...SCENE, rows: [{ label: "Sea", objects: [obj("figure", "Boat", { count: 3 }), obj("token", "Fish")] }] });

    const boats = ["Boat 1", "Boat 2", "Boat 3"].map((l) => thing(three, l));
    expect(boats[1].x).toBeGreaterThan(boats[0].x + boats[0].w);
    expect(thing(three, "Fish").x).toBeGreaterThan(boats[2].x + boats[2].w);
    expect(three.warnings).toEqual([]);

    const ten = layoutSketch("scene", { ...SCENE, rows: [{ label: "Sea", objects: [obj("token", "Fish", { count: 10 })] }] });
    expect(things(ten)).toHaveLength(6);
    expect(() => thing(ten, "Fish 6")).not.toThrow();
    expect(ten.warnings).toEqual(['"Fish": 6 of 10 drawn']);
  });

  it("the side is a named column beside every row, its objects stacked top to bottom inside it", () => {
    const side = { label: "Supply", objects: [obj("pile", "Fish supply"), obj("die", "Wind die")] };
    for (const position of ["right", "left"] as const) {
      const d = layoutSketch("scene", { ...SCENE, side: { position, ...side } });

      const [column] = d.boxes.filter((b) => b.role === "side");
      const all = rows(d);
      const rowsTop = Math.min(...all.map((r) => r.y));
      const rowsBottom = Math.max(...all.map((r) => r.y + r.h));
      if (position === "right") expect(column.x).toBeGreaterThanOrEqual(Math.max(...all.map((r) => r.x + r.w)));
      else expect(column.x + column.w).toBeLessThanOrEqual(Math.min(...all.map((r) => r.x)));
      expect(column.y).toBe(rowsTop);
      expect(column.y + column.h).toBeGreaterThanOrEqual(rowsBottom);
      const [supply, die] = [thing(d, "Fish supply"), thing(d, "Wind die")];
      expect(inside(supply, column) && inside(die, column)).toBe(true);
      expect(die.y).toBeGreaterThan(supply.y + supply.h);
      const [name] = d.texts.filter((t) => t.role === "side-name");
      expect(name.text).toBe("Supply");
      expect(name.y + textHeightOf(name)).toBeLessThanOrEqual(supply.y);
      for (const a of things(d)) for (const b of things(d)) if (a !== b) expect(overlap(a, b)).toBe(false);
    }
  });

  it("a scene of only a side column draws that column and its objects, with no rows", () => {
    const d = layoutSketch("scene", { ...SCENE, title: "", rows: [], side: { position: "right", label: "Supply", objects: [obj("pile", "Fish supply"), obj("die", "Wind die")] } });

    expect(rows(d)).toEqual([]);
    const [column] = d.boxes.filter((b) => b.role === "side");
    const [supply, die] = [thing(d, "Fish supply"), thing(d, "Wind die")];
    expect(inside(supply, column) && inside(die, column)).toBe(true);
    expect(column.x).toBeGreaterThanOrEqual(0);
    expect(column.y).toBeGreaterThanOrEqual(0);
    for (const b of d.boxes) expect([b.x, b.y, b.w, b.h].every(Number.isFinite)).toBe(true);
    expect(d.texts.filter((t) => t.role === "title")).toEqual([]);
  });

  it("arrows join objects by label, ignoring case; an arrow to a counted object goes to its first copy; an unknown label draws no arrow and warns", () => {
    const d = layoutSketch("scene", {
      ...SCENE,
      rows: [...SCENE.rows, { label: "Sea", objects: [obj("figure", "Boat", { count: 2 })] }],
      arrows: [
        { from: "boat card", to: "Harbor board", label: "sails to" },
        { from: "Lantern", to: "Boat", label: "" },
        { from: "Storm deck", to: "Lighthouse", label: "" },
      ],
    });

    const between = (from: string, to: string) => d.arrows.filter((a) => a.from === thing(d, from).id && a.to === thing(d, to).id);
    expect(between("Boat card", "Harbor board")).toMatchObject([{ label: "sails to" }]);
    expect(between("Lantern", "Boat 1")).toHaveLength(1);
    expect(d.arrows).toHaveLength(2);
    expect(d.warnings).toEqual(['The arrow from "Storm deck" to "Lighthouse": no object "Lighthouse"']);
  });

  it("each type of object has its own shape and size: a boss outsizes a card, a card a token; small things are named under them", () => {
    const d = layoutSketch("scene", {
      ...SCENE,
      rows: [{ label: "Table", objects: [obj("boss", "Kraken"), obj("card", "Boat card"), obj("token", "Lantern"), obj("clearing", "Cove"), obj("warrior", "Sailor")] }],
    });

    const [kraken, card, lantern] = [thing(d, "Kraken"), thing(d, "Boat card"), thing(d, "Lantern")];
    expect(kraken.w * kraken.h).toBeGreaterThan(card.w * card.h);
    expect(card.w * card.h).toBeGreaterThan(lantern.w * lantern.h);
    expect(kraken.label).toBe("Kraken");
    expect(lantern.shape).toBe("ellipse");
    expect(thing(d, "Cove").shape).toBe("ellipse");
    expect(thing(d, "Sailor").shape).toBe("triangle");
    const caption = d.texts.find((t) => t.id === `${lantern.id}-caption`)!;
    expect(caption.y).toBeGreaterThanOrEqual(lantern.y + lantern.h);
    expect(caption.y + textHeightOf(caption)).toBeLessThanOrEqual(rows(d)[0].y + rows(d)[0].h);
  });

  it("an object's own colour wins over its type's; the title sits above everything; the drawing is the same every time", () => {
    const d = layoutSketch("scene", { ...SCENE, rows: [{ label: "Table", objects: [obj("card", "Boat card", { color: "red" }), obj("card", "Fish card")] }] });

    expect(thing(d, "Boat card").color).toBe("red");
    expect(thing(d, "Fish card").color).not.toBe("red");
    const [title] = d.texts.filter((t) => t.role === "title");
    expect(title.text).toBe("Setting up Lantern Harbor");
    expect(Math.min(...d.boxes.map((b) => b.y))).toBeGreaterThan(title.y);
    expect(layoutSketch("scene", SCENE)).toEqual(layoutSketch("scene", SCENE));
  });
});

describe("anatomy layout", () => {
  const ANATOMY: AnatomySketch = {
    title: "Parts of a boat card",
    object: "boat card",
    parts: [
      { label: "Cost", region: "top-left", note: "Fish paid to launch it" },
      { label: "Name", region: "top", note: "" },
      { label: "Hold", region: "bottom-right", note: "How many fish it carries" },
      { label: "Ability", region: "lower-middle", note: "Used once per round" },
    ],
  };

  const frame = (d: Drawing) => d.boxes.find((b) => b.role === "object")!;
  /** The callout naming a part (its label, then its note). */
  const callout = (d: Drawing, label: string) => {
    const found = d.boxes.filter((b) => b.role === "part" && b.label.split("\n")[0] === label);
    if (found.length !== 1) throw new Error(`${found.length} parts named ${label}`);
    return found[0];
  };
  /** The zone of a part on the object (part-N goes with zone-N). */
  const zone = (d: Drawing, label: string) => d.boxes.find((b) => b.role === "zone" && b.id === callout(d, label).id.replace("part", "zone"))!;
  const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

  it("each part is a zone on the object where its region says, named with its note in a column beside it, an arrow from the name to the zone", () => {
    const d = layoutSketch("anatomy", ANATOMY);

    const card = frame(d);
    expect(card.h).toBeGreaterThan(card.w); // a card stands upright
    for (const part of ANATOMY.parts) expect(inside(zone(d, part.label), card)).toBe(true);
    const at = (label: string) => ({ x: (centre(zone(d, label)).x - card.x) / card.w, y: (centre(zone(d, label)).y - card.y) / card.h });
    expect(at("Cost").x).toBeLessThan(0.34);
    expect(at("Cost").y).toBeLessThan(0.25);
    expect(at("Name").y).toBeLessThan(0.25);
    expect(at("Hold").x).toBeGreaterThan(0.66);
    expect(at("Hold").y).toBeGreaterThan(0.75);
    expect(at("Ability").y).toBeGreaterThan(0.5);
    expect(at("Ability").y).toBeLessThan(at("Hold").y);

    expect(callout(d, "Cost").label).toBe("Cost\nFish paid to launch it");
    expect(callout(d, "Name").label).toBe("Name");
    expect(callout(d, "Cost").x + callout(d, "Cost").w).toBeLessThanOrEqual(card.x); // left parts on the left
    expect(callout(d, "Hold").x).toBeGreaterThanOrEqual(card.x + card.w); // right parts on the right
    for (const part of ANATOMY.parts) {
      expect(d.arrows.filter((a) => a.from === callout(d, part.label).id && a.to === zone(d, part.label).id)).toHaveLength(1);
      expect(callout(d, part.label).color).toBe(zone(d, part.label).color);
    }
    const callouts = d.boxes.filter((b) => b.role === "part");
    for (const a of callouts) for (const b of callouts) if (a !== b) expect(overlap(a, b)).toBe(false);
    expect(d.warnings).toEqual([]);
  });

  it("parts in the same region share it side by side, and names in a column follow their zones top to bottom so arrows don't cross", () => {
    const d = layoutSketch("anatomy", {
      ...ANATOMY,
      parts: [
        { label: "Hold", region: "bottom-left", note: "" },
        { label: "Sail", region: "top-left", note: "" },
        { label: "Mast", region: "upper-middle", note: "" },
        { label: "Flag", region: "upper-middle", note: "" },
        { label: "Keel", region: "upper-middle", note: "" },
      ],
    });

    const [mast, flag, keel] = ["Mast", "Flag", "Keel"].map((l) => zone(d, l));
    expect(overlap(mast, flag) || overlap(flag, keel) || overlap(mast, keel)).toBe(false);
    expect(mast.y).toBe(flag.y);
    expect(mast.x).toBeLessThan(flag.x);
    for (const side of [0, 1]) {
      const column = d.boxes.filter((b) => b.role === "part" && (b.x < frame(d).x) === (side === 0));
      const byName = [...column].sort((a, b) => a.y - b.y).map((c) => centre(zone(d, c.label)).y);
      expect(byName).toEqual([...byName].sort((a, b) => a - b));
    }
    expect(callout(d, "Sail").y).toBeLessThan(callout(d, "Hold").y);
  });

  it("a board or a map is drawn wide; a region the model made up is drawn in the middle, with a warning", () => {
    const d = layoutSketch("anatomy", { ...ANATOMY, object: "Harbor board", parts: [{ label: "Tide track", region: "along the edge", note: "" }] });

    expect(frame(d).w).toBeGreaterThan(frame(d).h);
    const at = (centre(zone(d, "Tide track")).y - frame(d).y) / frame(d).h;
    expect(at).toBeGreaterThan(0.4);
    expect(at).toBeLessThan(0.6);
    expect(d.warnings).toEqual(['"Tide track" sits at "along the edge", which is not a region: drawn in the middle']);
  });

  it("the object is named under it, the title sits above everything, and the drawing is the same every time", () => {
    const d = layoutSketch("anatomy", ANATOMY);

    const [name] = d.texts.filter((t) => t.role === "object-name");
    expect(name.text).toBe("boat card");
    expect(name.y).toBeGreaterThanOrEqual(frame(d).y + frame(d).h);
    const [title] = d.texts.filter((t) => t.role === "title");
    expect(title.text).toBe("Parts of a boat card");
    expect(Math.min(...d.boxes.map((b) => b.y))).toBeGreaterThan(title.y);
    expect(layoutSketch("anatomy", ANATOMY)).toEqual(layoutSketch("anatomy", ANATOMY));
  });
});
