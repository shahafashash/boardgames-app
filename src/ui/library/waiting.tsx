"use client";
// Before the Library has arrived, and when it can't.
import { CANT_REACH } from "../api";
import { BigButton } from "../kit";

/** Nothing for the first moment, then grey lines in the page's shape. No words. */
export function Loading() {
  return (
    <div aria-busy className="space-y-3 opacity-0 animate-[appear_0s_0.3s_forwards]">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-14 rounded-md bg-line/40" />
      ))}
    </div>
  );
}

export function Unreachable({ again }: { again: () => void }) {
  return (
    <div className="flex flex-col items-center gap-5 py-10 text-center">
      <p role="alert" className="text-balance font-serif text-[20px]">
        {CANT_REACH}
      </p>
      <BigButton className="max-w-xs" onClick={again}>
        Try again
      </BigButton>
    </div>
  );
}
