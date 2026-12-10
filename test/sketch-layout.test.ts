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
    { name: "Storm", steps: [step("Storm card drawn?", { decision: true, ifYesGoTo: "Boats return to port" }), step("Next player"), step("Boats return to port")] },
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
const labelOf = (d: Drawing, id: string) => d.boxes.find((b) => b.id === id)!.label;
/** Every arrow as "from → to (label)", by box label. */
const edges = (d: Drawing) => d.arrows.map((a) => `${labelOf(d, a.from)} → ${labelOf(d, a.to)}${a.label ? ` (${a.label})` : ""}`);

describe("flowchart layout", () => {
  it("phases run top to bottom, each a lane named on its left, its steps stacked in one column without overlapping", () => {
    const d = layoutSketch("flowchart", ROUND);

    const steps = ["Move a boat", "Light the lantern", "Take one fish token", "Storm card drawn?", "Next player", "Boats return to port"].map((l) => box(d, l));
    for (const s of steps) expect(s.x + s.w / 2).toBe(steps[0].x + steps[0].w / 2); // one column
    for (const [i, s] of steps.slice(1).entries()) expect(s.y).toBeGreaterThanOrEqual(steps[i].y + steps[i].h + 20);

    const lanes = d.boxes.filter((b) => b.role === "lane");
    expect(lanes).toHaveLength(3);
    for (const [i, lane] of lanes.slice(1).entries()) expect(lane.y).toBeGreaterThan(lanes[i].y + lanes[i].h);
    expect(inside(steps[0], lanes[0]) && inside(steps[1], lanes[0]) && inside(steps[2], lanes[1]) && inside(steps[5], lanes[2])).toBe(true);
    const names = d.texts.filter((t) => t.role === "lane-name");
    expect(names.map((t) => t.text)).toEqual(["Sail", "Fish", "Storm"]);
    for (const [i, name] of names.entries()) {
      expect(name.x).toBeGreaterThanOrEqual(lanes[i].x);
      expect(name.y).toBeGreaterThanOrEqual(lanes[i].y);
      expect(name.x + name.w).toBeLessThanOrEqual(steps[0].x); // left of the steps, so no arrow crosses it
    }
  });

  it("every arrow joins the steps the Sketch names: each step to the next, across phases too; a decision's 'no' to the next step and its 'yes' to the step it names; the loop to the phase repeated", () => {
    const d = layoutSketch("flowchart", { ...ROUND, phases: [...ROUND.phases.slice(0, 2), { ...ROUND.phases[2], steps: [step("Storm card drawn?", { decision: true, ifYesGoTo: "boats RETURN to port" }), ...ROUND.phases[2].steps.slice(1)] }] });

    expect(edges(d)).toEqual([
      "Move a boat → Light the lantern",
      "Light the lantern → Take one fish token",
      "Take one fish token → Storm card drawn?",
      "Storm card drawn? → Next player (no)",
      "Next player → Boats return to port",
      "Storm card drawn? → Boats return to port (yes)", // matched ignoring case
      "Boats return to port → Move a boat (next round)",
    ]);
    expect(box(d, "Storm card drawn?").shape).toBe("diamond");
    expect(box(d, "Move a boat").shape).toBe("rectangle");
    expect(d.warnings).toEqual([]);
  });

  it("arrows between neighbouring steps run straight down the column; 'yes' and the loop curve round its right, clear of every step", () => {
    const d = layoutSketch("flowchart", ROUND);

    for (const label of ["Move a boat → Light the lantern", "Light the lantern → Take one fish token", "Storm card drawn? → Next player (no)"]) {
      expect(d.arrows[edges(d).indexOf(label)]).toMatchObject({ bend: 0 });
      expect(d.arrows[edges(d).indexOf(label)].side).toBeUndefined();
    }
    const yes = d.arrows[edges(d).indexOf("Storm card drawn? → Boats return to port (yes)")];
    const loop = d.arrows[edges(d).indexOf("Boats return to port → Move a boat (next round)")];
    expect(yes).toMatchObject({ side: "right" });
    expect(loop).toMatchObject({ side: "right", dash: "dashed", color: "grey" });
    // Joined at their right sides, a downward arc bulges right with a negative bend, an upward one with a positive bend.
    expect(yes.bend).toBeLessThan(0);
    expect(loop.bend).toBeGreaterThan(0);
    expect(loop.bend).toBeGreaterThan(Math.abs(yes.bend)); // the loop runs outside every 'yes'
  });

  it("a decision that is no yes/no question, or whose 'yes' goes nowhere, back to itself or where 'no' goes, is drawn as a plain step, with a warning", () => {
    const storm = (decision: ReturnType<typeof step>) =>
      layoutSketch("flowchart", { ...ROUND, phases: [...ROUND.phases.slice(0, 2), { name: "Storm", steps: [decision, step("Next player"), step("Boats return to port")] }] });
    const cases = [
      [step("Discard pile becomes draw pile", { decision: true, ifYesGoTo: "Boats return to port" }), 'The decision "Discard pile becomes draw pile" is no yes/no question: drawn as a step'],
      [step("Storm card drawn?", { decision: true, ifYesGoTo: "Harbor" }), 'The decision "Storm card drawn?" goes to "Harbor" on yes, which is not a step: drawn as a step'],
      [step("Storm card drawn?", { decision: true }), 'The decision "Storm card drawn?" goes nowhere on yes: drawn as a step'],
      [step("Storm card drawn?", { decision: true, ifYesGoTo: "Storm card drawn?" }), 'The decision "Storm card drawn?" goes back to itself on yes: drawn as a step'],
      [step("Storm card drawn?", { decision: true, ifYesGoTo: "Next player" }), 'The decision "Storm card drawn?" goes to "Next player" on yes and on no: drawn as a step'],
    ] as const;

    for (const [decision, warning] of cases) {
      const d = storm(decision);
      expect(box(d, decision.label).shape).toBe("rectangle");
      expect(edges(d).filter((e) => e.startsWith(decision.label))).toEqual([`${decision.label} → Next player`]);
      expect(d.warnings).toEqual([warning]);
    }
  });

  it("a decision whose 'no' skips ahead goes straight down on 'yes' and round the right of the column on 'no'", () => {
    const d = layoutSketch("flowchart", {
      ...ROUND,
      phases: [
        { name: "Storm", steps: [step("Draw the storm card"), step("Boat at sea?", { decision: true, ifYesGoTo: "Return it to port", ifNoGoTo: "Pass the lantern" }), step("Return it to port")] },
        { name: "Next", steps: [step("Pass the lantern")] },
      ],
      repeats: "",
    });

    expect(edges(d)).toEqual([
      "Draw the storm card → Boat at sea?",
      "Boat at sea? → Return it to port (yes)",
      "Return it to port → Pass the lantern",
      "Boat at sea? → Pass the lantern (no)",
    ]);
    expect(box(d, "Boat at sea?").shape).toBe("diamond");
    expect(d.arrows[1]).toMatchObject({ bend: 0 });
    expect(d.arrows[1].side).toBeUndefined();
    expect(d.arrows[3]).toMatchObject({ side: "right" });
    expect(d.arrows[3].bend).toBeLessThan(0);
    expect(d.warnings).toEqual([]);
  });

  it("a decision at the very end says 'no' by the loop to the next round, or by the arrow to the end; with neither it is a plain step", () => {
    const last = step("Anyone has ten fish?", { decision: true, ifYesGoTo: "Count the fish" });
    const sketch = (more: Partial<FlowchartSketch>): FlowchartSketch => ({
      ...ROUND,
      phases: [{ name: "Fish", steps: [step("Take one fish token"), step("Count the fish"), last] }],
      ...more,
    });

    expect(edges(layoutSketch("flowchart", sketch({ repeats: "Fish" })))).toEqual([
      "Take one fish token → Count the fish",
      "Count the fish → Anyone has ten fish?",
      "Anyone has ten fish? → Count the fish (yes)",
      "Anyone has ten fish? → Take one fish token (no: next round)",
    ]);
    expect(edges(layoutSketch("flowchart", sketch({ repeats: "", endsWhen: "Someone wins" })))).toContain("Anyone has ten fish? → Ends: Someone wins (no)");
    const neither = layoutSketch("flowchart", sketch({ repeats: "", endsWhen: "" }));
    expect(box(neither, "Anyone has ten fish?").shape).toBe("rectangle");
    expect(neither.warnings).toEqual(['The decision "Anyone has ten fish?" goes nowhere on no: drawn as a step']);
  });

  it("a repeat naming no phase loops to the first phase, with a warning; a one-step process that repeats has no loop onto itself", () => {
    const d = layoutSketch("flowchart", { ...ROUND, repeats: "Harbor" });
    expect(arrowsBetween(d, "Boats return to port", "Move a boat")).toMatchObject([{ label: "next round" }]);
    expect(d.warnings).toEqual(['It repeats "Harbor", which is not a phase: looped to the first phase']);

    const one = layoutSketch("flowchart", { title: "", phases: [{ name: "Sail", steps: [step("Wind up")] }], repeats: "Sail", endsWhen: "" });
    expect(one.arrows).toEqual([]);
    expect(one.warnings).toEqual([]);
    expect(one.texts.filter((t) => t.role === "title")).toEqual([]);
    expect(layoutSketch("flowchart", { ...ROUND, repeats: "" }).arrows.filter((a) => a.label.includes("next round"))).toEqual([]);
  });

  it("what ends the process is an oval below the lanes, after the last step", () => {
    const d = layoutSketch("flowchart", { ...ROUND, endsWhen: "Someone has ten fish" });

    const end = box(d, "Ends: Someone has ten fish");
    expect(end.shape).toBe("oval");
    const lanes = d.boxes.filter((b) => b.role === "lane");
    expect(end.y).toBeGreaterThan(Math.max(...lanes.map((l) => l.y + l.h)));
    expect(arrowsBetween(d, "Boats return to port", "Ends: Someone has ten fish")).toHaveLength(1);
  });

  it("a long step label makes its box taller and moves the steps under it down", () => {
    const long = "Move a boat to any open berth that no other player's boat has visited this round";
    const short = layoutSketch("flowchart", ROUND);
    const tall = layoutSketch("flowchart", { ...ROUND, phases: [{ name: "Sail", steps: [step(long), step("Light the lantern")] }, ...ROUND.phases.slice(1)] });

    expect(box(tall, long).h).toBeGreaterThan(box(short, "Move a boat").h);
    expect(box(tall, "Light the lantern").y).toBeGreaterThanOrEqual(box(tall, long).y + box(tall, long).h + 20);
  });

  it("a phase name too long for its column makes its lane taller, so the name stays inside it", () => {
    const d = layoutSketch("flowchart", { ...ROUND, phases: [{ name: "The storm and the next player's long turn", steps: [step("Wind up")] }, ...ROUND.phases.slice(1)] });

    const [lane] = d.boxes.filter((b) => b.role === "lane");
    const [name] = d.texts.filter((t) => t.role === "lane-name");
    expect(name.y + textHeight(name.text, name.w, name.size)).toBeLessThanOrEqual(lane.y + lane.h);
    expect(box(d, "Take one fish token").y).toBeGreaterThan(lane.y + lane.h);
  });

  it("however many phases, the drawing stays narrow enough for its step text to show at 14 px or more on a 390 px wide phone", () => {
    const phases = Array.from({ length: 6 }, (_, i) => ({
      name: `Phase number ${i + 1} with a long name`,
      steps: [step(`Do the ${i + 1}th thing the Rules say to do now`), step(`Anything else?`, { decision: true, ifYesGoTo: `Do the ${i + 1}th thing the Rules say to do now` })],
    }));
    const d = layoutSketch("flowchart", { title: "A long title for a long process with many phases", phases, repeats: phases[0].name, endsWhen: "Someone wins" });

    const right = Math.max(...d.boxes.map((b) => b.x + b.w), ...d.texts.map((t) => t.x + t.w));
    const left = Math.min(...d.boxes.map((b) => b.x), ...d.texts.map((t) => t.x));
    const bulge = Math.max(...d.arrows.map((a) => Math.abs(a.bend)));
    const width = right - left + bulge;
    // Fitted to the phone's width (390 px less a margin), the label size of a step (18) must show at 14 px or more.
    expect((18 * (390 - 16)) / width).toBeGreaterThanOrEqual(14);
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

describe("titles", () => {
  const TITLE = "Slay the Spire: what happens when your draw pile runs out in the middle of a turn";
  const sketches = {
    flowchart: { title: TITLE, phases: [{ name: "Draw", steps: [step("Draw 5 cards")] }], repeats: "", endsWhen: "" },
    grid: { title: TITLE, columns: ["Pile", "When"], rows: [["Draw", "start"]] },
    scene: { plan: "", title: TITLE, rows: [{ label: "Yours", objects: [{ type: "pile", label: "Draw pile", color: null, count: 1 }] }], side: null, arrows: [] },
    anatomy: { title: TITLE, object: "card", parts: [{ label: "Cost", region: "top-left", note: "" }] },
  } as const;

  for (const [kind, sketch] of Object.entries(sketches)) {
    it(`${kind === "anatomy" ? "an" : "a"} ${kind}'s long title wraps above the drawing, never over it`, () => {
      const d = layoutSketch(kind as keyof typeof sketches, sketch as never);

      const [title] = d.texts.filter((t) => t.role === "title");
      // tldraw draws large free text at 36 px, about 22 px a letter, 1.35 lines high.
      const lines = Math.ceil((TITLE.length * 36 * 0.62) / (title.w - 32));
      const below = Math.min(...d.boxes.map((b) => b.y), ...d.texts.filter((t) => t !== title).map((t) => t.y));
      expect(below).toBeGreaterThanOrEqual(title.y + lines * 36 * 1.35);
    });
  }
});
