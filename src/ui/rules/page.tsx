"use client";
// A printed page of the Rulebook with a Rule marked on it, and the same page large.
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Maximize2, Minus, Plus, X } from "lucide-react";
import type { Area, PageOfRules } from "@/shared/rules";
import { Sheet } from "../sheet";

type Props = {
  book: { id: number; name: string };
  sheet: PageOfRules;
  /** The Rule being read: the one marked. */
  rule: number;
};

/** An area as a box over the page image, a little wider than its words. */
const box = ({ x0, y0, x1, y1 }: Area) => ({ left: `${(x0 - 0.01) * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0 + 0.02) * 100}%`, height: `${(y1 - y0) * 100}%` });

/** The page and its mark. With `href`, every other Rule on it can be tapped. */
function Printed({ book, sheet, rule, href }: Props & { href?: (rule: number) => string }) {
  const marked = sheet.rules.find((one) => one.id === rule);
  return (
    <figure className="relative overflow-hidden rounded-[3px] bg-white shadow-[0_10px_34px_rgba(0,0,0,.45)]">
      {/* The laptop's own file, already the size it is read at. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/rules/page?document=${book.id}&page=${sheet.page}`} alt={`Page ${sheet.page} of ${book.name}`} className="block w-full" />
      {marked?.areas.map((area, i) => (
        <motion.span
          key={`${rule}/${i}`}
          aria-hidden
          data-mark
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="pointer-events-none absolute rounded-[2px] bg-[#b23a2f]/15 shadow-[inset_3px_0_0_#b23a2f]"
          style={box(area)}
        />
      ))}
      {href &&
        sheet.rules.flatMap((other) =>
          other.id === rule
            ? []
            : other.areas.map((area, i) => (
                <Link
                  key={`${other.id}/${i}`}
                  href={href(other.id)}
                  aria-label={other.number ? `${other.number} ${other.title}` : other.title}
                  className="absolute rounded-[2px] outline-none hover:bg-[#b23a2f]/10 focus-visible:ring-2 focus-visible:ring-[#b23a2f]"
                  style={box(area)}
                />
              )),
        )}
    </figure>
  );
}

export function PageBeside({ gameId, ...page }: Props & { gameId: number }) {
  const [full, setFull] = useState(false);
  const count = page.sheet.rules.length;
  return (
    <section aria-label={`Page ${page.sheet.page}`}>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-sc text-[13px] tracking-[.14em] text-muted">
          Page {page.sheet.page} · {count === 1 ? "1 Rule" : `${count} Rules`}
        </h2>
        <button type="button" onClick={() => setFull(true)} className="flex min-h-11 items-center gap-1.5 px-1 font-sc text-[14px] text-gold">
          <Maximize2 size={15} aria-hidden /> Full size
        </button>
      </div>
      <Printed {...page} href={(rule) => `/library/${gameId}/rules/${rule}`} />
      {full && <Viewer {...page} onClose={() => setFull(false)} />}
    </section>
  );
}

const ZOOM = { least: 1, most: 3, step: 0.5 };

/** The page over the whole screen, to enlarge and move around in. */
function Viewer({ onClose, ...page }: Props & { onClose: () => void }) {
  const [zoom, setZoom] = useState(ZOOM.least);
  const key = "grid h-11 w-11 place-items-center rounded-full disabled:opacity-35";
  return (
    <Sheet full title={`Page ${page.sheet.page}`} onClose={onClose}>
      <div className="flex h-dvh w-full shrink-0 flex-col bg-black/95 text-[#efe4c8]">
        <div className="flex items-center justify-between px-3 pt-[calc(env(safe-area-inset-top)+8px)] pb-2">
          <button type="button" aria-label="Close the page" onClick={onClose} className={key}>
            <X size={24} aria-hidden />
          </button>
          <span className="min-w-0 flex-1 truncate text-center font-sc text-[16px]">
            {page.book.name} · page {page.sheet.page}
          </span>
          <button type="button" aria-label="Zoom out" disabled={zoom === ZOOM.least} onClick={() => setZoom(zoom - ZOOM.step)} className={key}>
            <Minus size={20} aria-hidden />
          </button>
          <button type="button" aria-label="Zoom in" disabled={zoom === ZOOM.most} onClick={() => setZoom(zoom + ZOOM.step)} className={key}>
            <Plus size={20} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-6">
          {/* At its smallest the whole page shows on a laptop; enlarged, it outgrows the screen. */}
          <motion.div initial={false} animate={{ width: `${zoom * 100}%` }} className="mx-auto" style={{ maxWidth: `calc(${zoom} * min(100vw - 24px, 72dvh))` }}>
            <Printed {...page} />
          </motion.div>
        </div>
      </div>
    </Sheet>
  );
}
