// A Sketch: the picture under an answer. The model fills the shape of its kind, with no positions;
// the app lays it out and draws it.

export type Step = {
  label: string;
  /** A yes or no question in the Rules. */
  decision: boolean;
  /** The step or phase that "yes" leads to, or "". */
  goTo: string;
  /** Where it is printed, if the box says so. */
  note?: string;
};

export type Flowchart = {
  kind: "flowchart";
  title: string;
  phases: { name: string; steps: Step[] }[];
  /** The phase it loops back to, or "". */
  repeats: string;
  /** What ends it, or "". */
  endsWhen: string;
};

/** A comparison: its first column names the things compared. */
export type Grid = { kind: "grid"; title: string; columns: string[]; rows: string[][] };

/** What a thing on the table can be; anything else the model names is "other". */
export const OBJECT_TYPES = ["card", "pile", "mat", "enemy", "token", "die", "warrior", "clearing", "other"] as const;
export type ObjectType = (typeof OBJECT_TYPES)[number];

/** The table in rows. An arrow joins two things by their labels; a count of 0 shows none. */
export type Scene = {
  kind: "scene";
  title: string;
  rows: { name: string; objects: { type: ObjectType; label: string; count: number }[] }[];
  arrows: { from: string; to: string; label: string }[];
};

/** Where a part of a component sits. */
export const REGIONS = ["top", "left", "center", "right", "bottom"] as const;
export type Region = (typeof REGIONS)[number];

/** A component and its labelled parts. */
export type Anatomy = { kind: "anatomy"; title: string; parts: { label: string; region: Region; note: string }[] };

export type Drawing = Flowchart | Grid | Scene | Anatomy;

export type Sketch = { state: "queued" | "drawing" | "ready" | "failed"; drawing: Drawing | null };

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

const heading = (kind: string, title: string) => sentence(title ? `${kind}. ${title}` : kind);

/** A phase's name, unless its only step says the same: the model sometimes writes one as the other. */
export const phaseName = ({ name, steps }: Flowchart["phases"][number]) => (steps.length === 1 && steps[0]!.label.toLowerCase() === name.toLowerCase() ? "" : name);

const WHERE: Record<Region, string> = { top: "at the top", left: "on the left", center: "in the middle", right: "on the right", bottom: "at the bottom" };

/** A Sketch in words, for a screen reader. */
export function describe(drawing: Drawing): string {
  if (drawing.kind === "scene") {
    const rows = drawing.rows.map(({ name, objects }) => {
      const said = objects.map((one) => (one.count ? `${one.label} (${one.count})` : one.label)).join(", ");
      return sentence(name ? `${name}: ${said}` : said);
    });
    const arrows = drawing.arrows.map((one) => sentence(`${one.from} to ${one.to}${one.label ? `: ${one.label}` : ""}`));
    return [heading("Table scene", drawing.title), ...rows, ...arrows].join(" ");
  }
  if (drawing.kind === "anatomy") {
    const parts = drawing.parts.map((part) => sentence(`${part.label}, ${WHERE[part.region]}${part.note ? `: ${part.note}` : ""}`));
    return [heading("Component", drawing.title), ...parts].join(" ");
  }
  if (drawing.kind === "grid") {
    const rows = drawing.rows.map((row) => sentence(row.map((cell, i) => (i ? `${drawing.columns[i]}: ${cell}` : cell)).join(", ")));
    return [heading("Comparison", drawing.title), ...rows].join(" ");
  }
  const phases = drawing.phases.map((phase) => {
    const { steps } = phase;
    const name = phaseName(phase);
    const said = steps.map((step) => (step.goTo ? `${step.label} (if yes, go to ${step.goTo})` : step.label)).join(", then ");
    return sentence(name ? `${name}: ${said}` : said);
  });
  return [
    heading("Flowchart", drawing.title),
    ...phases,
    ...(drawing.repeats ? [sentence(`Then back to ${drawing.repeats}`)] : []),
    ...(drawing.endsWhen ? [sentence(`Ends when ${drawing.endsWhen}`)] : []),
  ].join(" ");
}
