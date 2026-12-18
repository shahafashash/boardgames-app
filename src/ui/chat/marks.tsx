"use client";
// What is wrong with an answer: a Member flagged it, or a Rule under it has changed since.
import { Clock, Flag } from "lucide-react";

/** The small signs on a line that stands for an answer. */
export function Marks({ flagged, outdated }: { flagged: boolean; outdated: boolean }) {
  return (
    <>
      {flagged && (
        <span role="img" aria-label="Flagged as wrong" className="inline-grid shrink-0 place-items-center text-blood">
          <Flag size={14} fill="currentColor" aria-hidden />
        </span>
      )}
      {outdated && (
        <span role="img" aria-label="May be out of date" className="inline-grid shrink-0 place-items-center text-blood">
          <Clock size={14} aria-hidden />
        </span>
      )}
    </>
  );
}
