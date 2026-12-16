// What a Rule has to do with its printed page: how far its mark runs, and what else is printed there.
import type { Area, PageOfRules } from "../../shared/rules.ts";
import type { Line } from "./docling.ts";

/** Keeps a mark clear of what starts under it. */
const GAP = 0.004;
/** Lines that touch may overlap by a hair. */
const TOUCH = 0.002;

const sameColumn = (a: Area, b: Area) => a.page === b.page && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > Math.min(a.x1 - a.x0, b.x1 - b.x0) / 2;

/**
 * Runs each Rule's mark from its own start down to the next Rule or heading in its column, so that a
 * picture under its words is marked with it. The last one in a column ends with its words.
 */
export function reach<R extends { areas: Area[] }>(rules: R[], lines: Line[]): R[] {
  const starts = [...lines.flatMap((line) => (line.kind === "heading" && line.area ? [line.area] : [])), ...rules.flatMap((rule) => rule.areas)];
  const down = (area: Area) => {
    const next = Math.min(...starts.filter((start) => sameColumn(area, start) && start.y0 >= area.y1 - TOUCH).map((start) => start.y0));
    return Number.isFinite(next) ? { ...area, y1: Math.max(area.y1, next - GAP) } : area;
  };
  return rules.map((rule) => ({ ...rule, areas: rule.areas.map(down) }));
}

type Placed = { id: number; number: string | null; title: string; areas: Area[] };

/** For each of these pages, every Rule printed on it, with its place there only. */
export const printed = (book: Placed[], pages: number[]): PageOfRules[] =>
  pages.map((page) => ({
    page,
    rules: book.flatMap(({ id, number, title, areas }) => {
      const here = areas.filter((area) => area.page === page);
      return here.length ? [{ id, number, title, areas: here }] : [];
    }),
  }));
