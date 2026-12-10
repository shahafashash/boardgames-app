import { describe, expect, it } from "vitest";
import { layoutSketch } from "@/sketch/kinds";
import type { Box, Drawing } from "@/sketch/drawing";
import type { FlowchartSketch } from "@/sketch/flowchart";
import type { GridSketch } from "@/sketch/grid";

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
