/**
 * A laid-out Sketch (pure): positioned boxes, free text and arrows between
 * boxes, in page units. Kind layouts produce it; the phone hands it to tldraw
 * (src/client/SketchCanvas.tsx) as geo, text and arrow shapes.
 */

/** tldraw's colours (the Sketch schemas use a subset). */
export type Color =
  | "black"
  | "grey"
  | "light-violet"
  | "violet"
  | "blue"
  | "light-blue"
  | "yellow"
  | "orange"
  | "green"
  | "light-green"
  | "light-red"
  | "red"
  | "white";

export type Size = "s" | "m" | "l";

export type Box = {
  id: string;
  /** What it stands for, e.g. "step", "lane", "cell"; kinds name their own. */
  role: string;
  shape: "rectangle" | "diamond" | "oval" | "ellipse" | "triangle";
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: Color;
  fill: "none" | "semi" | "solid";
  dash: "draw" | "solid" | "dashed" | "dotted";
  size: Size;
  /** Where the label sits vertically. */
  verticalAlign: "start" | "middle" | "end";
};

export type Text = { id: string; role: string; x: number; y: number; w: number; text: string; color: Color; size: Size; align?: "start" | "middle" };

export type Arrow = {
  id: string;
  /** Box ids. */
  from: string;
  to: string;
  label: string;
  /** Curve, in page units (0 = straight). */
  bend: number;
  /** Joined at the middle of this side of both boxes (so it curves round them), instead of between their centres. */
  side?: "left" | "right";
  color: Color;
  dash: "draw" | "solid" | "dashed" | "dotted";
};

export type Drawing = {
  boxes: Box[];
  texts: Text[];
  arrows: Arrow[];
  /** What the model's fill got wrong and how it was drawn instead (e.g. a loop to a phase that doesn't exist). */
  warnings: string[];
};

export const emptyDrawing = (): Drawing => ({ boxes: [], texts: [], arrows: [], warnings: [] });

/** tldraw's label font sizes and line height (draw font), with room to spare. */
const FONT = { s: 18, m: 22, l: 26 } as const;
/** Free text (a text shape) is drawn larger than a label from size m up. */
const TEXT_FONT = { s: 18, m: 24, l: 36 } as const;
const LINE = 1.35;
const CHAR = 0.62; // average glyph width of the draw font, as a share of its size
const PADDING = 16;

/** How many lines `text` wraps to in a box `w` wide (each "\n" starts a new line). */
export function linesOf(text: string, w: number, size: Size = "s"): number {
  return wrap(text, w, FONT[size]);
}

function wrap(text: string, w: number, font: number): number {
  if (text.includes("\n")) return text.split("\n").reduce((sum, line) => sum + wrap(line, w, font), 0);
  const perLine = Math.max(1, Math.floor((w - 2 * PADDING) / (font * CHAR)));
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const len = Math.min(word.length, perLine);
    if (used === 0) used = len;
    else if (used + 1 + len <= perLine) used += 1 + len;
    else {
      lines++;
      used = len;
    }
    // A word longer than a line breaks over several.
    if (word.length > perLine) lines += Math.ceil(word.length / perLine) - 1;
  }
  return lines;
}

/** The height free text `w` wide wraps to. */
export function textHeight(text: string, w: number, size: Size = "s"): number {
  return Math.ceil(wrap(text, w + 2 * PADDING, TEXT_FONT[size]) * TEXT_FONT[size] * LINE + 4);
}

/** How far a Sketch's title `w` wide pushes the drawing down (nothing without one). */
export function titleHeight(title: string, w: number): number {
  return title ? textHeight(title, w, "l") + 12 : 0;
}

/** The height a box `w` wide needs to show `text` without growing (at least `min`). */
export function heightFor(text: string, w: number, min: number, size: Size = "s"): number {
  return Math.max(min, Math.ceil(linesOf(text, w, size) * FONT[size] * LINE + 2 * PADDING));
}
