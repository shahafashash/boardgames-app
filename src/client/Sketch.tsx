"use client";

// The Sketch under an answer in a Thread, after the answer text: drawn
// read-only and inline, with "Expand" to see it full screen (pan and zoom
// there). While it waits for the model or is being drawn, it says so; if it
// failed, it says why and offers to try again. An answer without one offers
// to draw it. Plain and functional: the phone design is open.

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { askForSketch, CallError, type Question } from "@/client/api";
import { layoutSketch, SKETCH_KINDS, type SketchKindName } from "@/sketch/kinds";

// The most page height an inline Sketch may take; a taller one is shrunk to fit (Expand shows it full size).
const INLINE_MAX_HEIGHT = 960;

// tldraw needs the browser.
const SketchCanvas = dynamic(() => import("./SketchCanvas"), { ssr: false, loading: () => <p>Loading the Sketch…</p> });

export function Sketch({ question }: { question: Question }) {
  const [expanded, setExpanded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Inline, the canvas is as tall as the drawing needs once fitted to its width (see SketchCanvas).
  const [height, setHeight] = useState(320);
  const sketch = question.sketch;
  const drawing = useMemo(
    () => (sketch?.status === "drawn" && sketch.content ? layoutSketch(sketch.kind, sketch.content as never) : null),
    [sketch],
  );
  if (question.status !== "answered") return null;

  async function draw(kind?: SketchKindName) {
    setProblem(null);
    try {
      await askForSketch(question.id, kind);
    } catch (e) {
      setProblem(e instanceof CallError ? e.message : "Something went wrong");
    }
  }

  if (!sketch) {
    // A Sketch illustrates the Rules an answer cites: a decline or an answer citing nothing has none.
    if (!question.answer?.answerable || question.answer.cited.length === 0) return null;
    return (
      <p>
        <small>
          Draw it as a{" "}
          {(Object.keys(SKETCH_KINDS) as SketchKindName[]).map((kind) => (
            <button key={kind} type="button" onClick={() => draw(kind)}>
              {kind}
            </button>
          ))}
          {problem && <span role="alert"> {problem}</span>}
        </small>
      </p>
    );
  }
  if (sketch.status === "waiting") return <p>Sketch: waiting for the model…</p>;
  if (sketch.status === "drawing") return <p>Drawing a Sketch…</p>;
  if (sketch.status === "failed" || !drawing) {
    return (
      <p role="alert">
        {/* The reason names the Sketch and ends with a full stop. */}
        {sketch.problem}{" "}
        <button type="button" onClick={() => draw(sketch.kind)}>
          Try again
        </button>
        {problem && <span> {problem}</span>}
      </p>
    );
  }
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 640, height, border: "1px solid #ccc" }}>
        <SketchCanvas drawing={drawing} interactive={false} maxHeight={INLINE_MAX_HEIGHT} onHeight={setHeight} />
      </div>
      <figcaption>
        <small>Sketch: {sketch.brief}</small>{" "}
        <button type="button" onClick={() => setExpanded(true)}>
          Expand
        </button>
        {drawing.warnings.length > 0 && <small> (drawn with fixes: {drawing.warnings.join("; ")})</small>}
      </figcaption>
      {expanded && (
        <div role="dialog" aria-label="Sketch" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "white" }}>
          <SketchCanvas drawing={drawing} interactive />
          <button type="button" onClick={() => setExpanded(false)} style={{ position: "absolute", top: 12, right: 12, zIndex: 1001 }}>
            Close
          </button>
        </div>
      )}
    </figure>
  );
}
