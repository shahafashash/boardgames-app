/**
 * The scene kind of Sketch (pure): game objects laid out on the table, in
 * rows from the far side of the table to the near side, with an optional
 * column beside every row and arrows between objects.
 */

import { emptyDrawing, heightFor, textHeight, titleHeight, type Box, type Color, type Drawing } from "./drawing";

export const SCENE_OBJECT_TYPES = [
  "card",
  "pile",
  "player_mat",
  "enemy",
  "boss",
  "token",
  "die",
  "figure",
  "board",
  "warrior",
  "building",
  "clearing",
  "note",
] as const;
export type SceneObjectType = (typeof SCENE_OBJECT_TYPES)[number];

export const SCENE_COLORS = ["grey", "blue", "light-blue", "green", "light-green", "red", "light-red", "orange", "yellow", "violet", "light-violet"] as const;
export type SceneColor = (typeof SCENE_COLORS)[number];

export type SceneObject = {
  type: SceneObjectType;
  label: string;
  /** null: the type's own colour. */
  color: SceneColor | null;
  /** How many identical copies (at least 1). */
  count: number;
};
export type SceneSketch = {
  /** The model's list of placements, written before it draws (not drawn). */
  plan: string;
  title: string;
  /** From the far side of the table (top) to the near side (bottom). */
  rows: { label: string; objects: SceneObject[] }[];
  /** Things beside every row. */
  side: { position: "left" | "right"; label: string; objects: SceneObject[] } | null;
  /** Between objects, by label. */
  arrows: { from: string; to: string; label: string }[];
};

const sceneObjectSchema = {
  type: "object",
  required: ["type", "label"],
  properties: {
    type: { type: "string", enum: [...SCENE_OBJECT_TYPES] },
    label: { type: "string", maxLength: 60 },
    color: { type: "string", enum: [...SCENE_COLORS] },
    count: { type: "integer", minimum: 1, maximum: 20, description: "how many identical copies to draw, default 1" },
  },
};

/**
 * The JSON Schema forced on the model (the spec's scene schema). Every list
 * and text is capped: left open, Gemma sometimes lists one object again and
 * again until it runs out of tokens, and the whole Sketch fails.
 */
export const sceneSchema = {
  type: "object",
  required: ["plan", "title", "rows"],
  properties: {
    plan: { type: "string", maxLength: 400, description: "each placement the Rules state, briefly, before drawing" },
    title: { type: "string", maxLength: 80 },
    rows: {
      type: "array",
      maxItems: 5,
      description: "horizontal bands from top (far side of the table) to bottom (near side)",
      items: {
        type: "object",
        required: ["label", "objects"],
        properties: {
          label: { type: "string", maxLength: 60 },
          objects: { type: "array", maxItems: 6, description: "each object once; count draws copies", items: sceneObjectSchema },
        },
      },
    },
    side: {
      type: "object",
      description: "things that sit beside all rows",
      required: ["position", "label", "objects"],
      properties: {
        position: { type: "string", enum: ["left", "right"] },
        label: { type: "string", maxLength: 60 },
        objects: { type: "array", maxItems: 6, items: sceneObjectSchema },
      },
    },
    arrows: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        required: ["from", "to"],
        properties: { from: { type: "string", maxLength: 60 }, to: { type: "string", maxLength: 60 }, label: { type: "string", maxLength: 40 } },
      },
    },
  },
};

/** What the model is told about drawing a scene. */
export const sceneGuide = `First write "plan": each placement the Rules state that matters for the brief (e.g. "Draw pile: left of the board"). Then draw exactly that plan.
Draw the scene as it looks on the table, with game objects: card, pile (a deck or draw/discard pile), player_mat (a player's board), enemy, boss, token, die, figure (a mini or pawn), board, warrior, building, clearing, note (short text).
Put objects in "rows" from the far side of the table (top) to the near side (bottom), left to right in each row, as the Rules place them.
Use "side" only for things beside every row. Name each object once: use "count" for identical copies instead of listing them again. Use the exact numbers the Rules or the brief give.
Only draw what the brief is about. "arrows" join object labels when something moves.`;

const str = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function readObject(v: unknown): SceneObject | null {
  const o = obj(v);
  const label = str(o.label);
  if (!label) return null;
  const type = SCENE_OBJECT_TYPES.find((t) => t === str(o.type)) ?? "note";
  const color = SCENE_COLORS.find((c) => c === str(o.color)) ?? null;
  const count = typeof o.count === "number" && Number.isFinite(o.count) ? Math.max(1, Math.floor(o.count)) : 1;
  return { type, label, color, count };
}

/** The objects of a row or the side; the same object listed again (a model repeating itself) is kept once. */
function readObjects(v: unknown): SceneObject[] {
  const seen = new Set<string>();
  return list(v).flatMap((o) => {
    const object = readObject(o);
    const key = object && `${object.type} ${object.label.toLowerCase()}`;
    if (!object || !key || seen.has(key)) return [];
    seen.add(key);
    return [object];
  });
}

/**
 * The model's fill, tidied: objects without a label dropped, an unknown type
 * read as a note, an unknown colour as the type's own, a missing or bad count
 * as 1, an object listed again in its row kept once, empty rows dropped. Null
 * when there is no object to draw.
 */
export function readScene(raw: unknown): SceneSketch | null {
  const a = obj(raw);
  const rows = list(a.rows)
    .map((r) => ({ label: str(obj(r).label), objects: readObjects(obj(r).objects) }))
    .filter((r) => r.objects.length > 0);
  const s = obj(a.side);
  const sideObjects = readObjects(s.objects);
  const side = sideObjects.length > 0 ? { position: str(s.position) === "left" ? ("left" as const) : ("right" as const), label: str(s.label), objects: sideObjects } : null;
  if (rows.length === 0 && !side) return null;
  const arrows = list(a.arrows)
    .map((x) => ({ from: str(obj(x).from), to: str(obj(x).to), label: str(obj(x).label) }))
    .filter((x) => x.from && x.to);
  return { plan: str(a.plan), title: str(a.title), rows, side, arrows };
}

type Look = { w: number; h: number; shape: Box["shape"]; color: Color; fill: Box["fill"]; caption: boolean; verticalAlign: Box["verticalAlign"] };

/** How each type of object looks: its size, shape and colour; small things are named by a caption under them. */
const LOOKS: Record<SceneObjectType, Look> = {
  card: { w: 70, h: 98, shape: "rectangle", color: "blue", fill: "solid", caption: true, verticalAlign: "middle" },
  pile: { w: 76, h: 104, shape: "rectangle", color: "grey", fill: "solid", caption: true, verticalAlign: "middle" },
  enemy: { w: 84, h: 118, shape: "rectangle", color: "red", fill: "solid", caption: true, verticalAlign: "middle" },
  boss: { w: 160, h: 210, shape: "rectangle", color: "violet", fill: "solid", caption: false, verticalAlign: "end" },
  player_mat: { w: 200, h: 120, shape: "rectangle", color: "green", fill: "semi", caption: false, verticalAlign: "start" },
  board: { w: 260, h: 170, shape: "rectangle", color: "light-green", fill: "semi", caption: false, verticalAlign: "start" },
  clearing: { w: 96, h: 96, shape: "ellipse", color: "light-green", fill: "semi", caption: true, verticalAlign: "middle" },
  token: { w: 44, h: 44, shape: "ellipse", color: "yellow", fill: "solid", caption: true, verticalAlign: "middle" },
  die: { w: 44, h: 44, shape: "rectangle", color: "black", fill: "semi", caption: true, verticalAlign: "middle" },
  figure: { w: 40, h: 54, shape: "triangle", color: "orange", fill: "solid", caption: true, verticalAlign: "middle" },
  warrior: { w: 40, h: 54, shape: "triangle", color: "orange", fill: "solid", caption: true, verticalAlign: "middle" },
  building: { w: 46, h: 46, shape: "rectangle", color: "light-red", fill: "solid", caption: true, verticalAlign: "middle" },
  note: { w: 150, h: 50, shape: "rectangle", color: "grey", fill: "none", caption: false, verticalAlign: "middle" },
};

const MAX_COPIES = 6;
const CAPTION_W = 96; // room for a caption under a small object
const CAPTION_GAP = 6;
const GAP = 18; // between objects
const PAD = 20; // inside a row
const NAME_W = 120; // row names, left of the objects
const ROW_GAP = 12;
const SIDE_GAP = 30;

/** One object (one copy of it) placed in a slot: its box size and caption. */
type Slot = { object: SceneObject; label: string; look: Look; w: number; h: number; captionH: number };

function slotsOf(objects: SceneObject[], warnings: string[]): Slot[] {
  return objects.flatMap((object) => {
    const look = LOOKS[object.type];
    const copies = Math.min(MAX_COPIES, object.count);
    if (object.count > copies) warnings.push(`"${object.label}": ${copies} of ${object.count} drawn`);
    return Array.from({ length: copies }, (_, i): Slot => {
      const label = copies > 1 ? `${object.label} ${i + 1}` : object.label;
      const w = look.caption ? Math.max(look.w, CAPTION_W) : look.w;
      const h = look.caption ? look.h : heightFor(label, look.w, look.h);
      return { object, label, look, w, h, captionH: look.caption ? textHeight(label, w) + CAPTION_GAP : 0 };
    });
  });
}

/**
 * Rows of objects as on the table, top (far side) to bottom (near side), each
 * a dashed band named on its left; objects left to right in it, each type
 * with its own size and shape (small ones named by a caption under them).
 * The side is a column left or right of every row, its objects stacked.
 */
export function layoutScene(sketch: SceneSketch): Drawing {
  const d = emptyDrawing();
  const placed: Box[] = [];
  // Objects by label (ignoring case): each copy's own, and a counted object's plain label for its first copy.
  const byLabel = new Map<string, string>();
  const band = (id: string, role: string, x: number, y: number, w: number, h: number, color: Color): Box => ({
    id,
    role,
    shape: "rectangle",
    x,
    y,
    w,
    h,
    label: "",
    color,
    fill: "none",
    dash: "dashed",
    size: "s",
    verticalAlign: "middle",
  });

  const place = (slot: Slot, id: string, x: number, y: number) => {
    const { look } = slot;
    placed.push({
      id,
      role: "object",
      shape: look.shape,
      x: x + (slot.w - look.w) / 2,
      y,
      w: look.w,
      h: slot.h,
      label: look.caption ? "" : slot.label,
      color: slot.object.color ?? look.color,
      fill: look.fill,
      dash: "draw",
      size: "s",
      verticalAlign: look.verticalAlign,
    });
    for (const label of [slot.label, slot.object.label]) if (!byLabel.has(label.toLowerCase())) byLabel.set(label.toLowerCase(), id);
    if (look.caption) d.texts.push({ id: `${id}-caption`, role: "caption", x, y: y + slot.h + CAPTION_GAP, w: slot.w, text: slot.label, color: "black", size: "s", align: "middle" });
  };

  const rows = sketch.rows.map((row) => {
    const slots = slotsOf(row.objects, d.warnings);
    const objectsH = Math.max(0, ...slots.map((s) => s.h));
    const contentH = Math.max(0, ...slots.map((s) => s.h + s.captionH));
    const h = Math.max(contentH, textHeight(row.label, NAME_W - 16)) + 2 * PAD;
    const w = NAME_W + slots.reduce((sum, s) => sum + s.w + GAP, 0) - GAP + PAD;
    return { row, slots, objectsH, h, w };
  });
  const rowsW = Math.max(0, ...rows.map((r) => r.w));
  const rowsH = rows.reduce((sum, r) => sum + r.h + ROW_GAP, 0) - (rows.length > 0 ? ROW_GAP : 0);

  const side = sketch.side && { ...sketch.side, slots: slotsOf(sketch.side.objects, d.warnings) };
  const sideW = side ? Math.max(...side.slots.map((s) => s.w)) + 2 * PAD : 0;
  const rowsX = side?.position === "left" && rows.length > 0 ? sideW + SIDE_GAP : 0;
  const width = Math.max(rowsW + (side ? sideW + (rows.length > 0 ? SIDE_GAP : 0) : 0), 300);
  const top = titleHeight(sketch.title, width);

  let y = top;
  rows.forEach(({ row, slots, objectsH, h }, i) => {
    d.boxes.push(band(`row-${i}`, "row", rowsX, y, rowsW, h, "grey"));
    d.texts.push({ id: `row-name-${i}`, role: "row-name", x: rowsX + 8, y: y + 8, w: NAME_W - 16, text: row.label, color: "grey", size: "s" });
    let x = rowsX + NAME_W;
    slots.forEach((slot, k) => {
      place(slot, `object-${i}-${k}`, x, y + PAD + (objectsH - slot.h) / 2);
      x += slot.w + GAP;
    });
    y += h + ROW_GAP;
  });

  if (side) {
    const x = side.position === "left" || rows.length === 0 ? 0 : rowsW + SIDE_GAP;
    const nameH = side.label ? textHeight(side.label, sideW - 16) + 8 : 0;
    const stackH = side.slots.reduce((sum, s) => sum + s.h + s.captionH + GAP, 0) - GAP;
    const h = Math.max(rowsH, nameH + stackH + 2 * PAD);
    d.boxes.push(band("side", "side", x, top, sideW, h, "violet"));
    if (side.label) d.texts.push({ id: "side-name", role: "side-name", x: x + 8, y: top + 8, w: sideW - 16, text: side.label, color: "violet", size: "s" });
    let sy = top + nameH + PAD + (h - nameH - stackH - 2 * PAD) / 2;
    side.slots.forEach((slot, k) => {
      place(slot, `object-side-${k}`, x + PAD, sy);
      sy += slot.h + slot.captionH + GAP;
    });
  }

  d.boxes.push(...placed);
  for (const arrow of sketch.arrows) {
    const [from, to] = [byLabel.get(arrow.from.toLowerCase()), byLabel.get(arrow.to.toLowerCase())];
    const missing = [arrow.from, arrow.to].filter((l) => !byLabel.has(l.toLowerCase()));
    if (!from || !to) {
      d.warnings.push(`The arrow from "${arrow.from}" to "${arrow.to}": no object ${missing.map((l) => `"${l}"`).join(" or ")}`);
      continue;
    }
    d.arrows.push({ id: `arrow-${d.arrows.length}`, from, to, label: arrow.label, bend: 0, color: "orange", dash: "draw" });
  }
  if (sketch.title) d.texts.push({ id: "title", role: "title", x: 0, y: 0, w: width, text: sketch.title, color: "black", size: "l" });
  return d;
}
