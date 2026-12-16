"use client";
// A Game's Rules by the book's own outline. Headings fold open; a Rule opens as its own screen.
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import type { Book, OutlineNode } from "@/shared/rules";
import { call, CANT_REACH } from "../api";

/** What was open, so coming back from a Rule finds the contents as they were left. */
const left = new Map<number, { open: Set<string>; book?: number }>();

export function Contents({ gameId, ready }: { gameId: number; ready: string }) {
  const [books, setBooks] = useState<Book[] | "unreachable">();
  const [state, setState] = useState(() => left.get(gameId) ?? { open: new Set<string>() });
  const keep = (next: typeof state) => {
    left.set(gameId, next);
    setState(next);
  };
  useEffect(() => {
    call<{ books: Book[] }>("GET", `/api/rules?game=${gameId}`).then(
      ({ status, body }) => status === 200 && setBooks(body.books),
      () => setBooks("unreachable"),
    );
  }, [gameId, ready]);

  if (books === "unreachable") return <p role="alert" className="text-center font-serif text-[18px]">{CANT_REACH}</p>;
  const book = books?.find((one) => one.id === state.book) ?? books?.[0];
  if (!books || !book) return null;

  const toggle = (key: string) => {
    const open = new Set(state.open);
    if (!open.delete(key)) open.add(key);
    keep({ ...state, open });
  };

  return (
    <section aria-label="Contents" className="mx-auto max-w-2xl">
      <div className="mb-2 flex items-baseline justify-between font-sc text-[17px] tracking-wide text-gold">
        Contents <span className="font-sans text-[13px] text-muted">{book.pages} pages</span>
      </div>
      {books.length > 1 && (
        <div role="tablist" aria-label="Rulebook" className="mb-2 grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-line bg-bg-2 p-1">
          {books.map((one) => (
            <button
              key={one.id}
              type="button"
              role="tab"
              aria-selected={one.id === book.id}
              onClick={() => keep({ ...state, book: one.id })}
              className="flex min-h-11 flex-col items-center justify-center rounded-md px-2 py-1 aria-selected:bg-gold aria-selected:text-gold-ink"
            >
              <span className="font-sc text-[15px] font-bold leading-tight">{one.name}</span>
              <span className="font-sans text-[12px] opacity-80">{one.rules === 1 ? "1 Rule" : `${one.rules} Rules`}</span>
            </button>
          ))}
        </div>
      )}
      <Tree gameId={gameId} nodes={book.outline} depth={0} within={String(book.id)} open={state.open} toggle={toggle} />
    </section>
  );
}

type TreeProps = { gameId: number; nodes: OutlineNode[]; depth: number; within: string; open: Set<string>; toggle: (key: string) => void };

function Tree({ nodes, depth, within, ...rest }: TreeProps) {
  return (
    <ul>
      {nodes.map((node, i) => (
        <Row key={`${within}/${i}`} node={node} depth={depth} at={`${within}/${i}`} {...rest} />
      ))}
    </ul>
  );
}

function Row({ gameId, node, depth, at, open, toggle }: Omit<TreeProps, "nodes" | "within"> & { node: OutlineNode; at: string }) {
  const folds = node.children.length > 0;
  const unfolded = folds && open.has(at);
  const top = depth === 0;
  const href = `/library/${gameId}/rules/${node.rule}`;
  const row = `flex min-h-12 w-full items-center gap-3 py-1.5 text-left ${top ? "border-b border-line" : ""}`;
  const inside = (
    <>
      {node.number && <span className={`w-[52px] shrink-0 font-sc font-bold tabular-nums text-gold ${top ? "text-[20px]" : "text-[15px]"}`}>{node.number}</span>}
      <span className={`min-w-0 flex-1 break-words leading-snug ${top ? "font-sc text-[19px] font-bold tracking-wide" : "font-serif text-[17px]"}`}>{node.title}</span>
      <span className="shrink-0 font-sans text-[13px] tabular-nums text-muted">p.{node.page}</span>
      <motion.span initial={false} animate={{ rotate: unfolded ? 90 : 0 }} className={`text-muted ${folds ? "" : "opacity-50"}`}>
        <ChevronRight size={folds ? 18 : 16} aria-hidden />
      </motion.span>
    </>
  );
  return (
    <li>
      <div className="flex items-stretch" style={{ paddingLeft: depth ? 14 + (depth - 1) * 14 : 0 }}>
        {!top && <span aria-hidden className="mr-3 w-px shrink-0 bg-line" />}
        {folds ? (
          <button type="button" aria-expanded={unfolded} onClick={() => toggle(at)} className={row}>
            {inside}
          </button>
        ) : node.rule ? (
          <Link href={href} className={row}>
            {inside}
          </Link>
        ) : (
          <div className={row}>{inside}</div>
        )}
      </div>
      {unfolded && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
          {/* A heading that is a Rule too is read from its first row. */}
          {node.rule && (
            <Link href={href} className="ml-[42px] flex min-h-11 items-center gap-1.5 font-sans text-[14px] text-gold">
              Read {node.number ?? node.title} itself <ChevronRight size={14} aria-hidden />
            </Link>
          )}
          <Tree gameId={gameId} nodes={node.children} depth={depth + 1} within={at} open={open} toggle={toggle} />
        </motion.div>
      )}
    </li>
  );
}
