// The forms an answer's body can take. Each is kept only if it is whole; otherwise the answer is
// plain text. Nothing here is shown unless the Rulebook settled the answer.
import { type Body, type Case, type Sides, type SumLine, type Table } from "../../shared/chats.ts";
import { clean, ruleNumbered, type Supplied } from "./support.ts";

const STEPS = { min: 2, max: 8 };
const SUM = { min: 2, max: 8 };
const COLS = { min: 2, max: 4 };
const ROWS = { min: 1, max: 12 };
const CASES = { min: 2, max: 4 };

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const record = (value: unknown) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});
const within = <T>(items: T[], { min, max }: { min: number; max: number }) => (items.length >= min ? items.slice(0, max) : []);

const steps = (value: unknown) =>
  within(
    list(value).map(clean).filter(Boolean),
    STEPS,
  );

const sum = (value: unknown): SumLine[] =>
  within(
    list(value)
      .map((one) => ({ line: clean(record(one).line), value: clean(record(one).value) }))
      .filter((one) => one.line),
    SUM,
  );

const table = (value: unknown): Table | null => {
  const cols = within(list(record(value).cols).map(clean), COLS);
  if (!cols.length || cols.some((col) => !col)) return null;
  // A row with a cell too few or too many can't be lined up under its columns.
  const rows = list(record(value).rows)
    .map((row) => list(row).map(clean))
    .filter((row) => row.length === cols.length)
    .slice(0, ROWS.max);
  return rows.length >= ROWS.min ? { cols, rows } : null;
};

const side = (value: unknown, rules: Supplied[]) => ({ text: clean(record(value).text), rule: ruleNumbered(record(value).cited, rules) ?? null });

const sides = (value: unknown, rules: Supplied[]): Sides | null => {
  const base = side(record(value).base, rules);
  const expansion = side(record(value).expansion, rules);
  return base.text && expansion.text ? { base, expansion } : null;
};

/** The "Depends" answer's one box per case. */
export const cases = (value: unknown): Case[] =>
  within(
    list(value)
      .map((one) => ({ when: clean(record(one).when), then: clean(record(one).then) }))
      .filter((one) => one.when && one.then),
    CASES,
  );

export type Form = { body: Body; steps: string[]; sum: SumLine[]; table: Table | null; sides: Sides | null };

export const PLAIN: Form = { body: "text", steps: [], sum: [], table: null, sides: null };

/** The form the model chose, if what it wrote for it is whole; else plain text. */
export function formOf(said: Record<string, unknown>, rules: Supplied[], expansionsInPlay: boolean): Form {
  switch (said.body) {
    case "steps": {
      const found = steps(said.steps);
      return found.length ? { ...PLAIN, body: "steps", steps: found } : PLAIN;
    }
    case "sum": {
      const found = sum(said.sum);
      return found.length ? { ...PLAIN, body: "sum", sum: found } : PLAIN;
    }
    case "table": {
      const found = table(said.table);
      return found ? { ...PLAIN, body: "table", table: found } : PLAIN;
    }
    case "base_vs_expansion": {
      // With no Expansion in play there is nothing for the base game to disagree with.
      const found = expansionsInPlay ? sides(said.sides, rules) : null;
      return found ? { ...PLAIN, body: "base_vs_expansion", sides: found } : PLAIN;
    }
    default:
      return PLAIN;
  }
}
