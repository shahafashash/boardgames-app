"use client";

// Draws a laid-out Sketch (src/sketch/drawing.ts) with tldraw, read-only:
// every box a geo shape, every text a text shape, every arrow an arrow bound
// to its two boxes. The layout is the app's; tldraw only renders it. Loaded
// in the browser only (see Sketch.tsx), as tldraw needs the DOM.
//
// The drawing is fitted to the width of the screen, not to its height, so its
// text stays readable on a phone: inline, the canvas then grows as tall as
// the drawing needs (up to `maxHeight`, past which the whole of it is fitted
// in); expanded, a tall drawing starts at its top and is panned down.

import { createShapeId, Tldraw, toRichText, type Editor, type TLShapeId } from "tldraw";
import "tldraw/tldraw.css";
import type { Drawing } from "@/sketch/drawing";

const MARGIN = 8; // screen pixels around the drawing
const MAX_ZOOM = 1.5; // a small drawing isn't blown up past this

export default function SketchCanvas({
  drawing,
  interactive,
  maxHeight,
  onHeight,
}: {
  drawing: Drawing;
  interactive: boolean;
  /** Inline: the most screen height the drawing may take; taller, the whole of it is fitted in. */
  maxHeight?: number;
  /** Told the screen height the drawing takes once fitted (to size an inline canvas). */
  onHeight?: (height: number) => void;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: interactive ? "auto" : "none" }}>
      <Tldraw
        hideUi
        onMount={(editor) => {
          draw(editor, drawing);
          editor.updateInstanceState({ isReadonly: true });
          const height = fitWidth(editor, maxHeight);
          if (height !== null) onHeight?.(height);
        }}
      />
    </div>
  );
}

/** Zoom so the drawing fills the screen's width, its top at the top; returns the screen height it then takes. */
function fitWidth(editor: Editor, maxHeight?: number): number | null {
  const bounds = editor.getCurrentPageBounds();
  if (!bounds || bounds.w === 0) return null;
  const view = editor.getViewportScreenBounds();
  let zoom = Math.min(MAX_ZOOM, (view.w - 2 * MARGIN) / bounds.w);
  if (maxHeight !== undefined && bounds.h * zoom + 2 * MARGIN > maxHeight) zoom = (maxHeight - 2 * MARGIN) / bounds.h;
  // Screen = (page + camera) × zoom: the drawing centred across, MARGIN from the top.
  editor.setCamera({ x: (view.w - bounds.w * zoom) / 2 / zoom - bounds.x, y: MARGIN / zoom - bounds.y, z: zoom }, { immediate: true });
  return Math.ceil(bounds.h * zoom + 2 * MARGIN);
}

function draw(editor: Editor, drawing: Drawing) {
  const ids = new Map<string, TLShapeId>();
  editor.run(() => {
    for (const b of drawing.boxes) {
      const id = createShapeId();
      ids.set(b.id, id);
      editor.createShape({
        id,
        type: "geo",
        x: b.x,
        y: b.y,
        props: {
          geo: b.shape,
          w: b.w,
          h: b.h,
          richText: toRichText(b.label),
          color: b.color,
          labelColor: "black",
          fill: b.fill,
          dash: b.dash,
          size: b.size,
          font: "draw",
          align: "middle",
          verticalAlign: b.verticalAlign,
        },
      });
    }
    for (const t of drawing.texts) {
      editor.createShape({
        id: createShapeId(),
        type: "text",
        x: t.x,
        y: t.y,
        props: { richText: toRichText(t.text), color: t.color, size: t.size, font: "draw", w: t.w, autoSize: false, textAlign: t.align ?? "start" },
      });
    }
    for (const a of drawing.arrows) {
      const from = drawing.boxes.find((b) => b.id === a.from);
      const to = drawing.boxes.find((b) => b.id === a.to);
      const fromId = ids.get(a.from);
      const toId = ids.get(a.to);
      if (!from || !to || !fromId || !toId) continue;
      // Between the boxes' centres, or between the middles of one side of each (to curve round a column).
      const anchor = { x: a.side === "right" ? 1 : a.side === "left" ? 0 : 0.5, y: 0.5 };
      const at = (b: typeof from) => ({ x: b.x + b.w * anchor.x, y: b.y + b.h * anchor.y });
      const start = at(from);
      const end = at(to);
      const id = createShapeId();
      editor.createShape({
        id,
        type: "arrow",
        x: start.x,
        y: start.y,
        props: {
          start: { x: 0, y: 0 },
          end: { x: end.x - start.x, y: end.y - start.y },
          richText: toRichText(a.label),
          bend: a.bend,
          color: a.color,
          dash: a.dash,
          size: "s",
          font: "draw",
        },
      });
      const binding = { normalizedAnchor: anchor, isPrecise: a.side !== undefined, isExact: false };
      editor.createBindings([
        { fromId: id, toId: fromId, type: "arrow", props: { terminal: "start", ...binding } },
        { fromId: id, toId: toId, type: "arrow", props: { terminal: "end", ...binding } },
      ]);
    }
  });
}
