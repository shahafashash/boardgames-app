// The Sketch under an answer: laid out here from what the model filled in, and opened full size.
import { useState } from "react";
import { Maximize2, Repeat, X } from "lucide-react";
import { describe, phaseName, type Drawing, type Flowchart, type Sketch } from "@/shared/sketches";
import { Sheet } from "../sheet";
import { Table } from "./forms";

const Down = () => (
  <svg aria-hidden width="12" height="16" viewBox="0 0 12 16" className="mx-auto block shrink-0 text-page-muted">
    <path d="M6 0v13M2 9l4 5 4-5" fill="none" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

function Flow({ chart }: { chart: Flowchart }) {
  // What comes round again is set inside a dashed line.
  const from = chart.repeats ? chart.phases.findIndex((phase) => phase.name === chart.repeats) : -1;
  const phase = (one: Flowchart["phases"][number], i: number) => {
    const { steps } = one;
    const name = phaseName(one);
    return (
      <div key={i}>
        {i > 0 && <Down />}
        {name && <div className="mb-1 font-sc text-[14px] font-bold tracking-wider text-[#8f241c]">{name}</div>}
        {steps.map((step, j) => (
          <div key={j}>
            {j > 0 && <Down />}
            <div className={`rounded-sm border-[1.5px] bg-white/35 px-2.5 py-1.5 text-center font-sans text-[14px] leading-snug ${step.decision ? "border-dashed border-[#8f241c]" : "border-page-ink/70"}`}>
              <span className="break-words">{step.label}</span>
              {step.note && <span className="ml-2 whitespace-nowrap font-sc text-[12px] tracking-wider text-page-muted">{step.note}</span>}
              {step.goTo && <span className="mt-0.5 block break-words font-serif text-[13px] italic text-[#8f241c]">If yes: {step.goTo}</span>}
            </div>
          </div>
        ))}
      </div>
    );
  };
  const before = from < 0 ? chart.phases : chart.phases.slice(0, from);
  return (
    <div>
      {before.map(phase)}
      {from >= 0 && (
        <>
          {from > 0 && <Down />}
          <div className="rounded-md border-[1.5px] border-dashed border-[#8f241c]/70 p-2">
            {chart.phases.slice(from).map((one, i) => phase(one, i))}
            <div className="mt-2 flex items-center justify-center gap-1.5 font-serif text-[14px] italic text-[#8f241c]">
              <Repeat size={14} /> Back to {chart.repeats}
            </div>
          </div>
        </>
      )}
      {chart.endsWhen && <div className="mt-2 text-center font-serif text-[15px] italic">Ends when {chart.endsWhen}</div>}
    </div>
  );
}

/** A drawing with its title; to a screen reader, one picture said in words. */
export function Picture({ drawing }: { drawing: Drawing }) {
  return (
    <figure role="img" aria-label={describe(drawing)}>
      {drawing.title && <figcaption className="mb-2 text-center font-sc text-[17px] font-bold tracking-wide">{drawing.title}</figcaption>}
      {drawing.kind === "flowchart" ? <Flow chart={drawing} /> : <Table table={{ cols: drawing.columns, rows: drawing.rows }} />}
    </figure>
  );
}

const frame = "my-3 rounded-sm border border-page-muted/30 bg-black/[.03] p-2.5";

export function SketchBlock({ sketch }: { sketch: Sketch }) {
  const [open, setOpen] = useState(false);
  const { drawing } = sketch;
  if (!drawing)
    return (
      <div role="status" className={`${frame} border-dashed text-center font-serif text-[16px] italic text-page-muted`}>
        {sketch.state === "failed" ? "The Sketch didn't come out. The answer stands." : <span className="animate-pulse">{sketch.state === "drawing" ? "Drawing a Sketch" : "A Sketch follows"}</span>}
      </div>
    );
  return (
    <div className={frame}>
      <Picture drawing={drawing} />
      <button type="button" onClick={() => setOpen(true)} className="mt-1 ml-auto flex min-h-11 items-center gap-1.5 px-2 font-sans text-[14px] font-bold text-page-muted">
        <Maximize2 size={14} aria-hidden /> Full size
      </button>
      {open && (
        <Sheet full title="Sketch" onClose={() => setOpen(false)}>
          <div className="mx-auto w-full max-w-2xl px-3 pt-[calc(env(safe-area-inset-top)+8px)] pb-6">
            <button type="button" onClick={() => setOpen(false)} className="ml-auto flex min-h-11 items-center gap-1.5 px-2 font-sans text-[15px] font-bold">
              <X size={18} aria-hidden /> Close
            </button>
            {/* Wider than the screen, a comparison is scrolled rather than squeezed. */}
            <div className="overflow-x-auto rounded-md bg-page p-3 text-page-ink [zoom:1.15]">
              <Picture drawing={drawing} />
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
