"use client";

// Draws a laid-out Sketch (src/sketch/drawing.ts) with tldraw, read-only:
// every box a geo shape, every text a text shape, every arrow an arrow bound
// to its two boxes. The layout is the app's; tldraw only renders it. Loaded
// in the browser only (see Sketch.tsx), as tldraw needs the DOM.

import { createShapeId, Tldraw, toRichText, type Editor, type TLShapeId } from "tldraw";
import "tldraw/tldraw.css";
import type { Drawing } from "@/sketch/drawing";

export default function SketchCanvas({ drawing, interactive }: { drawing: Drawing; interactive: boolean }) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: interactive ? "auto" : "none" }}>
      <Tldraw
        hideUi
        onMount={(editor) => {
          draw(editor, drawing);
          editor.updateInstanceState({ isReadonly: true });
          editor.zoomToFit({ animation: { duration: 0 } });
        }}
      />
    </div>
  );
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
      const start = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
      const id = createShapeId();
      editor.createShape({
        id,
        type: "arrow",
        x: start.x,
        y: start.y,
        props: {
          start: { x: 0, y: 0 },
          end: { x: to.x + to.w / 2 - start.x, y: to.y + to.h / 2 - start.y },
          richText: toRichText(a.label),
          bend: a.bend,
          color: a.color,
          dash: a.dash,
          size: "s",
          font: "draw",
        },
      });
      const anchor = { normalizedAnchor: { x: 0.5, y: 0.5 }, isPrecise: false, isExact: false };
      editor.createBindings([
        { fromId: id, toId: fromId, type: "arrow", props: { terminal: "start", ...anchor } },
        { fromId: id, toId: toId, type: "arrow", props: { terminal: "end", ...anchor } },
      ]);
    }
  });
}
