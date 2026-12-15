"use client";
// PROTOTYPE — engraved plates for the empty and error states (#85). Throwaway.
// The candle is the app's running image: lit when it is ready, smoking when the laptop or the model is out.
import { motion } from "motion/react";

const line = { fill: "none", stroke: "var(--gold)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const thin = { ...line, strokeWidth: 1, strokeOpacity: 0.6 } as const;

export function Candle({ lit = true, size = 120 }: { lit?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 140 150" width={size} height={(size * 150) / 140} aria-hidden>
      <defs><radialGradient id="cglow"><stop offset="0" stopColor="#f0b548" stopOpacity=".5" /><stop offset="1" stopColor="#f0b548" stopOpacity="0" /></radialGradient></defs>
      {lit && <motion.circle cx="66" cy="34" r="34" fill="url(#cglow)" animate={{ opacity: [0.75, 1, 0.8, 0.95, 0.75] }} transition={{ duration: 3.4, repeat: Infinity }} />}
      {lit ? (
        <motion.g style={{ transformOrigin: "66px 48px" }} animate={{ scaleY: [1, 1.07, 0.97, 1.04, 1], skewX: [0, 2, -1.5, 1, 0] }} transition={{ duration: 2.8, repeat: Infinity }}>
          <path d="M66 12c10 13 13 20 13 26 0 8-6 12-13 12s-13-4-13-12c0-6 3-13 13-26Z" fill="#e0a33a" stroke="#a96a12" strokeWidth="1.5" />
          <path d="M66 28c5 7 6 10 6 13 0 4-3 6-6 6s-6-2-6-6c0-3 1-6 6-13Z" fill="#fff0c4" />
        </motion.g>
      ) : (
        <>
          <motion.path d="M66 46c-8-9 7-14 0-24s6-12 1-21" {...line} stroke="var(--muted)" strokeWidth="2.2" initial={{ pathLength: 0.2, opacity: 0.5 }} animate={{ pathLength: [0.35, 1], opacity: [0.8, 0.35] }} transition={{ duration: 3.6, repeat: Infinity, ease: "easeOut" }} />
          <path d="M72 44c5-6-3-10 2-17" {...line} stroke="var(--muted)" strokeOpacity=".45" strokeWidth="1.5" />
          <circle cx="66" cy="49" r="2.4" fill="var(--blood)" />
        </>
      )}
      <path d="M66 58v-8" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M50 62c0-5 7-7 16-7s16 2 16 7v54H50Z" fill="var(--page)" stroke="var(--gold)" strokeWidth="2" />
      <path d="M50 64c3 5 5 1 7 5s-1 16 3 16 2-17 6-19 8 2 10-1 4-1 6-3" {...line} strokeWidth="1.5" />
      {[74, 78].map((x, i) => <path key={x} d={`M${x} ${76 + i * 5}v${34 - i * 5}`} {...thin} />)}
      <path d="M45 108h42v10H45Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" />
      <path d="M18 118h96c0 12-18 18-48 18s-48-6-48-18Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" />
      <path d="M28 124c10 5 24 7 38 7M40 122h44" {...thin} />
      <path d="M113 120c17 1 20-19 7-20-9 0-11 10-4 12" {...line} />
    </svg>
  );
}

const shield = (x: number, y: number, s: number) => `M${x} ${y}h${34 * s}v${24 * s}c0 ${10 * s}-${8 * s} ${16 * s}-${17 * s} ${19 * s}c-${9 * s}-${3 * s}-${17 * s}-${9 * s}-${17 * s}-${19 * s}Z`;
export function EmptyShelf({ size = 220 }: { size?: number }) {
  return (
    <svg viewBox="0 0 220 120" width={size} height={(size * 120) / 220} aria-hidden>
      {[30, 93, 156].map((x, i) => (
        <motion.path key={x} d={shield(x, 34, 1)} {...line} strokeDasharray="5 5" initial={{ opacity: 0 }} animate={{ opacity: i === 1 ? 1 : 0.55 }} transition={{ delay: 0.15 * i }} />
      ))}
      <path d="M110 46v14M103 53h14" {...line} />
      <path d="M10 84h200v10H10Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" />
      <path d="M18 88h56M84 90h70M166 88h36" {...thin} />
      <path d="M28 94v16c0-9 5-16 14-16M192 94v16c0-9-5-16-14-16" {...line} />
    </svg>
  );
}

export function BlankPage({ size = 150 }: { size?: number }) {
  return (
    <svg viewBox="0 0 170 140" width={size} height={(size * 140) / 170} aria-hidden>
      <path d="M26 22l78-8 12 12 8 92-90 8Z" fill="var(--page)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M104 14l1 14 11-2" {...line} strokeWidth="1.5" />
      <path d="M42 46l50-5M44 60l54-5M45 74l34-3" {...thin} strokeDasharray="3 5" />
      <path d="M82 92C96 60 122 24 158 6c2 24-14 52-44 66-8 4-16 5-22 6Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M74 104c14-30 42-66 80-94M112 46l2 22M124 34l5 24M137 23l8 20" {...thin} strokeOpacity=".9" />
      <path d="M74 104l7-8" stroke="var(--blood)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* A closed book: a question of what is inside. With a padlock when the PDF is locked. */
export function ClosedTome({ lock, size = 130 }: { lock?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 150 140" width={size} height={(size * 140) / 150} aria-hidden>
      <path d="M30 24c0-6 4-10 10-10h78v100H42c-7 0-12 4-12 10Z" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 124c0-6 5-10 12-10h76v16H42c-7 0-12-1-12-6Z" fill="var(--page)" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 119h76M40 124h76" {...thin} />
      <path d="M44 14v100" {...thin} />
      <path d="M56 26h50v76H56Z" {...thin} />
      <path d="M56 36c6 0 10-4 10-10M106 36c-6 0-10-4-10-10M56 92c6 0 10 4 10 10M106 92c-6 0-10 4-10 10" {...thin} />
      {lock ? (
        <g><path d="M71 62v-8c0-13 20-13 20 0v8" {...line} strokeWidth="3" /><rect x="65" y="61" width="32" height="25" rx="3" fill="var(--seal)" stroke="var(--gold)" strokeWidth="1.5" /><path d="M81 70v7" stroke="#fbe5cf" strokeWidth="3.5" strokeLinecap="round" /></g>
      ) : (
        <g><path d="M81 46l12 18-12 18-12-18Z" {...line} strokeDasharray="4 4" /></g>
      )}
      <path d="M118 46h12v10h-12M118 78h12v10h-12" {...line} />
    </svg>
  );
}
