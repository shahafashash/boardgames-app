/**
 * The anatomy kind of Sketch (pure): the parts of ONE physical thing (a card,
 * a player board), each named by the region of the thing where it sits and a
 * short note of what it tells you.
 */

import { emptyDrawing, heightFor, titleHeight, type Box, type Color, type Drawing } from "./drawing";

export const REGIONS = ["top-left", "top", "top-right", "upper-middle", "middle", "lower-middle", "bottom-left", "bottom", "bottom-right"] as const;
export type Region = (typeof REGIONS)[number];

export type AnatomyPart = {
  label: string;
  /** One of REGIONS, as the model wrote it (the layout warns about others). */
  region: string;
  note: string;
};
export type AnatomySketch = {
  title: string;
  /** The thing whose parts these are, e.g. "boat card", "player board". */
  object: string;
  parts: AnatomyPart[];
};

/** The JSON Schema forced on the model (the spec's anatomy schema). */
export const anatomySchema = {
  type: "object",
  required: ["title", "object", "parts"],
  properties: {
    title: { type: "string", maxLength: 80 },
    object: { type: "string", maxLength: 60, description: 'the one thing whose parts are shown, e.g. "faction board", "item card"' },
    parts: {
      type: "array",
      maxItems: 9,
      items: {
        type: "object",
        required: ["label", "region", "note"],
        properties: {
          label: { type: "string", maxLength: 60 },
          region: { type: "string", enum: [...REGIONS] },
          note: { type: "string", maxLength: 80 },
        },
      },
    },
  },
};

/** What the model is told about drawing an anatomy. */
export const anatomyGuide = `Label the parts of ONE object (a card, a board). "object" names it (e.g. "faction board", "item card").
For each part: its name, the region where it sits on the object, and a short note (under 8 words) of what it tells you or is for.
Only parts the Rules name. If the Rules don't say where a part sits, pick the most likely region and say "position not stated" in the note.`;

const str = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** The model's fill, tidied (parts without a name dropped); null without parts. */
export function readAnatomy(raw: unknown): AnatomySketch | null {
  const a = obj(raw);
  const parts = list(a.parts)
    .map((p) => ({ label: str(obj(p).label), region: str(obj(p).region).toLowerCase(), note: str(obj(p).note) }))
    .filter((p) => p.label);
  if (parts.length === 0) return null;
  return { title: str(a.title), object: str(a.object), parts };
}

/** Where each region lies on the object: x, y, w, h as shares of its width and height (they don't overlap). */
const REGION_RECT: Record<Region, [number, number, number, number]> = {
  "top-left": [0.04, 0.03, 0.22, 0.13],
  top: [0.28, 0.03, 0.44, 0.13],
  "top-right": [0.74, 0.03, 0.22, 0.13],
  "upper-middle": [0.06, 0.19, 0.88, 0.26],
  middle: [0.06, 0.48, 0.88, 0.12],
  "lower-middle": [0.06, 0.63, 0.88, 0.18],
  "bottom-left": [0.04, 0.84, 0.22, 0.13],
  bottom: [0.28, 0.84, 0.44, 0.13],
  "bottom-right": [0.74, 0.84, 0.22, 0.13],
};

/** Things that lie flat and wide; anything else is drawn as an upright card. */
const LANDSCAPE = /\b(board|map|mat|tableau|sheet|track|screen)s?\b/i;
const COLORS: Color[] = ["blue", "red", "green", "violet", "orange", "light-blue", "light-red", "light-green"];
const PORTRAIT = { w: 260, h: 370 };
const WIDE = { w: 400, h: 270 };
const CALLOUT_W = 190;
const CALLOUT_GAP = 14; // between callouts in a column
const COLUMN_GAP = 60; // between the columns and the object

const isRegion = (r: string): r is Region => (REGIONS as readonly string[]).includes(r);

/**
 * The object as a frame (upright for a card, wide for a board or map), each
 * part a coloured zone on it at its region (parts sharing a region share it
 * side by side). Each part's name and note sit in a column left or right of
 * the object, the side its zone is on, in the order of the zones from top to
 * bottom so the arrows from names to zones don't cross.
 */
export function layoutAnatomy(sketch: AnatomySketch): Drawing {
  const d = emptyDrawing();
  const size = LANDSCAPE.test(sketch.object) ? WIDE : PORTRAIT;
  const width = 2 * (CALLOUT_W + COLUMN_GAP) + size.w;
  const top = titleHeight(sketch.title, width);
  const frame: Box = {
    id: "object",
    role: "object",
    shape: "rectangle",
    x: CALLOUT_W + COLUMN_GAP,
    y: top,
    w: size.w,
    h: size.h,
    label: "",
    color: "grey",
    fill: "semi",
    dash: "draw",
    size: "s",
    verticalAlign: "middle",
  };

  const regions = sketch.parts.map((part) => {
    if (isRegion(part.region)) return part.region;
    d.warnings.push(`"${part.label}" sits at "${part.region}", which is not a region: drawn in the middle`);
    return "middle";
  });
  const zones = sketch.parts.map((part, i): Box => {
    const sharing = regions.flatMap((r, j) => (r === regions[i] ? [j] : []));
    const [fx, fy, fw, fh] = REGION_RECT[regions[i]];
    const share = fw / sharing.length;
    const k = sharing.indexOf(i);
    return {
      id: `zone-${i}`,
      role: "zone",
      shape: "rectangle",
      x: Math.round(frame.x + (fx + k * share) * frame.w + (k > 0 ? 3 : 0)),
      y: Math.round(frame.y + fy * frame.h),
      w: Math.round(share * frame.w - (sharing.length > 1 ? 3 : 0)),
      h: Math.round(fh * frame.h),
      label: "",
      color: COLORS[i % COLORS.length],
      fill: "semi",
      dash: "solid",
      size: "s",
      verticalAlign: "middle",
    };
  });

  // Each part's side: where its zone is; a zone across the middle goes to the shorter column.
  const sides: ("left" | "right")[] = [];
  const count = { left: 0, right: 0 };
  const byHeight = sketch.parts.map((_, i) => i).sort((a, b) => centreY(zones[a]) - centreY(zones[b]) || a - b);
  for (const i of byHeight) {
    const x = (zones[i].x + zones[i].w / 2 - frame.x) / frame.w;
    const side = x < 0.45 ? "left" : x > 0.55 ? "right" : count.left <= count.right ? "left" : "right";
    sides[i] = side;
    count[side]++;
  }

  const callouts: Box[] = [];
  for (const side of ["left", "right"] as const) {
    let bottom = -Infinity;
    for (const i of byHeight.filter((j) => sides[j] === side)) {
      const part = sketch.parts[i];
      const label = part.note ? `${part.label}\n${part.note}` : part.label;
      const h = heightFor(label, CALLOUT_W, 50);
      const y = Math.round(Math.max(centreY(zones[i]) - h / 2, bottom + CALLOUT_GAP, top));
      bottom = y + h;
      callouts[i] = {
        id: `part-${i}`,
        role: "part",
        shape: "rectangle",
        x: side === "left" ? 0 : frame.x + frame.w + COLUMN_GAP,
        y,
        w: CALLOUT_W,
        h,
        label,
        color: zones[i].color,
        fill: "none",
        dash: "draw",
        size: "s",
        verticalAlign: "middle",
      };
    }
  }

  d.boxes.push(frame, ...zones, ...callouts);
  callouts.forEach((c, i) => d.arrows.push({ id: `arrow-${i}`, from: c.id, to: zones[i].id, label: "", bend: 0, color: c.color, dash: "draw" }));
  if (sketch.object) {
    d.texts.push({ id: "object-name", role: "object-name", x: frame.x, y: frame.y + frame.h + 8, w: frame.w, text: sketch.object, color: "grey", size: "s" });
  }
  if (sketch.title) {
    d.texts.push({ id: "title", role: "title", x: 0, y: 0, w: width, text: sketch.title, color: "black", size: "l" });
  }
  return d;
}

const centreY = (b: Box) => b.y + b.h / 2;
