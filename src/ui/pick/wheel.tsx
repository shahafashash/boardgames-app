"use client";
// The Wheel: the Games round a disc, which turns under the pointer and stops on the one drawn.
import { useEffect, useRef } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { SPIN_MS, type OnWheel } from "@/shared/pick";

const jewels = ["#7a2a24", "#2f4a3a", "#2b3d5c", "#5a3a1c", "#4a2f52", "#3c4a2a"];
const R = 100;
const SMALLEST = 7;
/** Roughly how wide a small-capital letter is, against its height. */
const LETTER = 0.6;

/** A name sized, and if need be cut, to sit across its slice. */
function label(name: string, slices: number) {
  const room = Math.min(2 * 66 * Math.sin(Math.PI / Math.max(slices, 2)), 120);
  const size = Math.min(13, room / (LETTER * name.length));
  if (size >= SMALLEST) return { size, text: name };
  return { size: SMALLEST, text: `${name.slice(0, Math.floor(room / (LETTER * SMALLEST)) - 1).trim()}…` };
}

const point = (turn: number) => {
  const at = ((turn - 90) * Math.PI) / 180;
  return `${R * Math.cos(at)} ${R * Math.sin(at)}`;
};

/** `land` is where it stops; left out, it stands still. */
export function Wheel({ items, land, onDone }: { items: OnWheel[]; land?: number; onDone: () => void }) {
  const reduce = useReducedMotion();
  const turn = useMotionValue(0);
  const slice = 360 / items.length;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (land === undefined) return;
    // Six whole turns, then the middle of the slice under the pointer.
    const stop = 360 * 6 + (360 - (land * slice + slice / 2));
    if (reduce) {
      turn.set(stop);
      return done.current();
    }
    const spin = animate(turn, stop, { duration: SPIN_MS / 1000, ease: [0.12, 0.7, 0.18, 1], onComplete: () => done.current() });
    return () => spin.stop();
  }, [land, slice, reduce, turn]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]" role="img" aria-label={`The Wheel with ${items.map((one) => one.name).join(", ")}`}>
      <motion.svg viewBox="-104 -104 208 208" className="h-full w-full drop-shadow-[0_14px_40px_rgba(0,0,0,.45)]" style={{ rotate: turn }} aria-hidden>
        <circle r="103" fill="var(--gold)" />
        {items.map((one, i) => {
          const { size, text } = label(one.name, items.length);
          // Never two neighbours of one colour.
          const fill = jewels[i === items.length - 1 && i % jewels.length === 0 && i ? 1 : i % jewels.length];
          return (
            <g key={one.id}>
              {items.length === 1 ? (
                <circle r={R} fill={fill} />
              ) : (
                <path d={`M0 0 L${point(i * slice)} A${R} ${R} 0 ${slice > 180 ? 1 : 0} 1 ${point((i + 1) * slice)} Z`} fill={fill} stroke="var(--gold)" strokeWidth="1.2" />
              )}
              <g transform={`rotate(${i * slice + slice / 2}) translate(0 -62)`} className="font-sc" fill="#f1d68f">
                <text textAnchor="middle" fontSize={size} fontWeight="700">
                  {text}
                </text>
                <text y="22" textAnchor="middle" fontSize="22" fontWeight="700" opacity=".55">
                  {[...one.name][0]?.toUpperCase()}
                </text>
              </g>
            </g>
          );
        })}
        <circle r="18" fill="var(--bg-2)" stroke="var(--gold)" strokeWidth="2" />
        <path d="M0 -8 L2.5 -2.5 L8 0 L2.5 2.5 L0 8 L-2.5 2.5 L-8 0 L-2.5 -2.5Z" fill="var(--gold)" />
      </motion.svg>
      <svg viewBox="0 0 40 44" className="absolute -top-3 left-1/2 w-10 -translate-x-1/2 drop-shadow-[0_3px_6px_rgba(0,0,0,.45)]" aria-hidden>
        <path d="M20 42 L4 6 Q20 -2 36 6Z" fill="var(--seal)" stroke="#f3c9a8" strokeOpacity=".6" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
