"use client";
// The outline check: the headings as the app nested them, moved in or out, then saved or accepted.
import { useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, CornerDownRight } from "lucide-react";
import type { OutlineCheck, OutlineRow } from "@/shared/rules";
import { call, CANT_REACH } from "../api";
import { Flow, StepHeading } from "../flow";
import { useSignIn } from "../signed-in";

const LEVELS = 3;

/** Moves made and not yet saved, so coming back finds them. */
const left = new Map<number, number[]>();

export function OutlineCheckStep({ title, documentId, steps, onClose, onDone }: { title: string; documentId: number; steps: string[]; onClose: () => void; onDone: () => void }) {
  const { me, say } = useSignIn();
  const [check, setCheck] = useState<OutlineCheck>();
  const [levels, setLevels] = useState<number[]>([]);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call<OutlineCheck>("GET", `/api/rulebooks/outline?id=${documentId}`).then(
      ({ status, body }) => {
        // Checked already, on this phone or another.
        if (status === 404) return onDone();
        if (status !== 200) return;
        setCheck(body);
        const guess = body.rows.filter((row) => !row.example).map((row) => row.level);
        const kept = left.get(documentId);
        setLevels(kept?.length === guess.length ? kept : guess);
      },
      () => setProblem(CANT_REACH),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId, me.until]);

  async function settle(chosen?: number[]) {
    if (!check) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const { status } = await call("POST", "/api/rulebooks/outline", { id: documentId, levels: chosen });
      if (status === 200 || status === 409) {
        left.delete(documentId);
        say(status === 200 ? `${check.name} is ready` : "Someone else just saved this outline.");
        return onDone();
      }
      if (status !== 401) setProblem("The laptop didn't take that. Try again.");
    } catch {
      setProblem(CANT_REACH);
    }
    setBusy(false);
  }

  function move(at: number, by: number) {
    const moved = levels.map((level, i) => (i === at ? level + by : level));
    left.set(documentId, moved);
    setLevels(moved);
  }

  let heading = -1;
  return (
    <Flow
      title={title}
      steps={steps}
      at={steps.length - 1}
      closeLabel="Check it later"
      onClose={onClose}
      skip={{ label: "Accept the guess", onSkip: () => void settle() }}
      next={busy ? "Saving…" : "Save the outline"}
      onNext={() => void settle(levels)}
      busy={busy}
      problem={problem}
    >
      {check && (
        <>
          <StepHeading sub={`${check.name} · ${levels.length} headings`}>Check the outline</StepHeading>
          <div className="flex items-start gap-2 rounded-md border-l-4 border-gold bg-gold/10 px-3 py-2 font-sans text-[14px] leading-snug">
            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-gold" aria-hidden />
            <span>
              <b>{check.name}</b> {check.numbered ? "has gaps in its numbers" : "has no numbers"}, so the app guessed which headings sit inside which, from their type size. Fix any that look
              wrong, or accept the guess.
            </span>
          </div>
          <ul aria-label="Headings" className="mt-3">
            {check.rows.map((row, i) => {
              if (row.example) return <Example key={i} row={row} level={Math.min((levels[heading] ?? 1) + 1, LEVELS)} />;
              const at = ++heading;
              return <Movable key={i} row={row} level={levels[at] ?? row.level} onMove={(by) => move(at, by)} />;
            })}
          </ul>
        </>
      )}
    </Flow>
  );
}

const line = "flex min-h-12 items-center gap-2 border-b border-line";
const indent = (level: number) => ({ paddingLeft: (level - 1) * 18 });
const page = (row: OutlineRow) => <span className="shrink-0 font-sans text-[12px] tabular-nums text-muted">p.{row.page}</span>;
const arrow = "grid h-11 w-10 shrink-0 place-items-center text-gold disabled:opacity-25";

function Movable({ row, level, onMove }: { row: OutlineRow; level: number; onMove: (by: number) => void }) {
  const name = [row.number, row.title].filter(Boolean).join(" ");
  return (
    <li className={line} aria-label={`${name}, level ${level}`}>
      <span className="min-w-0 flex-1" style={indent(level)}>
        <span className={`line-clamp-2 break-words leading-snug ${level === 1 ? "font-sc text-[17px] font-bold" : "font-serif text-[16px]"}`}>{name}</span>
      </span>
      {page(row)}
      <button type="button" aria-label={`Move “${name}” out a level`} disabled={level <= 1} onClick={() => onMove(-1)} className={arrow}>
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button type="button" aria-label={`Move “${name}” in a level`} disabled={level >= LEVELS} onClick={() => onMove(1)} className={arrow}>
        <ChevronRight size={18} aria-hidden />
      </button>
    </li>
  );
}

function Example({ row, level }: { row: OutlineRow; level: number }) {
  return (
    <li className={line}>
      <span className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-muted" style={indent(level)}>
        <CornerDownRight size={15} className="shrink-0" aria-hidden />
        <span className="min-w-0 break-words font-serif text-[16px] italic leading-snug">{row.title}</span>
        <span className="shrink-0 font-sans text-[11px]">joins the Rule above</span>
      </span>
      {page(row)}
      <span className="w-[88px] shrink-0" />
    </li>
  );
}
