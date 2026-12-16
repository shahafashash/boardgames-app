"use client";
// Step 6 of a Vote: a bar for each Game, and every ballot folded underneath.
import { motion } from "motion/react";
import { Dices, Swords } from "lucide-react";
import type { Results } from "@/shared/pick";
import { Crest } from "../library/crest";
import { Heading, MainButton, PickFrame, type FrameProps } from "./frame";
import { tieLine } from "./state";

const PLACES = ["1st", "2nd", "3rd"];

export function ResultsStep({ results, frame, problem, main, hint }: { results: Results; frame: Omit<FrameProps, "at" | "children">; problem?: string; main?: React.ReactNode; hint?: string }) {
  const { rows, ballots, tied } = results;
  const top = rows[0]!.score;
  // The most one Game could have had.
  const most = ballots.length * (results.way === "ranked" ? 3 : 1);
  const nameOf = new Map(rows.map((row) => [row.id, row.name]));
  const places = PLACES.slice(0, results.way === "ranked" ? Math.min(3, rows.length) : 1);
  const unit = results.way === "ranked" ? "points" : "votes";

  return (
    <PickFrame {...frame} at={5} problem={problem} main={main} hint={hint}>
      <Heading sub={ballots.length === 1 ? "1 ballot, shown on every phone." : `All ${ballots.length} ballots, shown on every phone.`}>The results</Heading>
      <ul aria-label="The results" className="space-y-3">
        {rows.map((row, i) => (
          <li key={row.id} aria-label={`${row.name}: ${row.score} ${row.score === 1 ? unit.slice(0, -1) : unit}`}>
            <div className="flex items-center gap-3">
              <Crest game={row} size={36} />
              <span className="flex-1 font-serif text-[19px] font-bold leading-tight">{row.name}</span>
              <span className={`font-sc text-[22px] font-bold ${row.score === top ? "text-gold" : "text-muted"}`}>{row.score}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(row.score / most) * 100}%` }} transition={{ delay: 0.15 * i, duration: 0.7 }} className={`h-full rounded-full ${row.score === top ? "bg-gold" : "bg-muted"}`} />
            </div>
          </li>
        ))}
      </ul>
      {tied.length > 0 && (
        <p className="mt-5 rounded-md border border-seal bg-seal/15 px-4 py-3 font-serif text-[17px]">
          <b>{tieLine(results)}</b> The Wheel decides between them.
        </p>
      )}
      <details className="mt-5">
        <summary className="flex min-h-11 cursor-pointer items-center font-sc text-[16px] text-gold">See every ballot</summary>
        <table className="mt-2 w-full font-sans text-[14px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-normal">
                <span className="sr-only">Member</span>
              </th>
              {places.map((place) => (
                <th key={place} className="font-normal">
                  {results.way === "ranked" ? place : "Vote"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ballots.map(({ by, picks }) => (
              <tr key={by.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-2 text-left font-bold">
                  {by.name}
                </th>
                {places.map((place, i) => (
                  <td key={place} className="py-2 pr-2">
                    {nameOf.get(picks[i]!)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </PickFrame>
  );
}
