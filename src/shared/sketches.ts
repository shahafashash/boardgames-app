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

export type Drawing = Flowchart | Grid;

export type Sketch = { state: "queued" | "drawing" | "ready" | "failed"; drawing: Drawing | null };

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

const heading = (kind: string, title: string) => sentence(title ? `${kind}. ${title}` : kind);

/** A phase's name, unless its only step says the same: the model sometimes writes one as the other. */
export const phaseName = ({ name, steps }: Flowchart["phases"][number]) => (steps.length === 1 && steps[0]!.label.toLowerCase() === name.toLowerCase() ? "" : name);

/** A Sketch in words, for a screen reader. */
export function describe(drawing: Drawing): string {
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
