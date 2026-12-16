// The outline check (#10): an outline as a flat list whose headings a Member moves in or out.
import type { Heading, OutlineRow } from "../../shared/rules.ts";
import type { Cut, CutNode, CutRule } from "./cut.ts";
import { LEVELS } from "./headings.ts";

type Flat = { node: CutNode; level: number; parent: CutNode | null };

/** The outline top to bottom, which is book order. */
function flat(nodes: CutNode[], level = 1, parent: CutNode | null = null): Flat[] {
  return nodes.flatMap((node) => [{ node, level: Math.min(level, LEVELS), parent }, ...flat(node.children, level + 1, node)]);
}

/** What the check lists: the headings, and the examples that join the Rule above. */
export const rows = (outline: CutNode[]): OutlineRow[] =>
  flat(outline)
    .filter(({ node }) => !node.entry)
    .map(({ node: { title, number, page, example }, level }) => ({ title, number, page, level, example: example ?? false }));

/**
 * The outline with its headings at new levels, one for each that isn't an example, and every Rule's
 * path to match. Null if the levels don't fit the outline.
 */
export function relevel({ rules, outline }: Cut, levels: unknown): { rules: CutRule[]; outline: CutNode[] } | null {
  const all = flat(outline);
  const headings = all.filter(({ node }) => !node.entry && !node.example);
  if (!Array.isArray(levels) || levels.length !== headings.length) return null;
  if (!levels.every((level) => Number.isInteger(level) && level >= 1 && level <= LEVELS)) return null;

  const moved: CutRule[] = [...rules];
  const top: CutNode[] = [];
  const open: { level: number; node: CutNode; path: Heading[] }[] = [];
  /** Where each heading went, for what goes wherever its heading goes. */
  const copies = new Map<CutNode, { node: CutNode; path: Heading[] }>();
  const put = (node: CutNode, within: Heading[], siblings: CutNode[]) => {
    const copy: CutNode = { ...node, children: [] };
    siblings.push(copy);
    if (copy.rule !== null) moved[copy.rule] = { ...moved[copy.rule]!, path: within };
    return { node: copy, path: [...within, { number: node.number, title: node.title }] };
  };

  let next = 0;
  for (const { node, parent } of all) {
    if (node.entry || node.example) {
      const heading = copies.get(parent!)!;
      put(node, heading.path, heading.node.children);
      continue;
    }
    const level = levels[next++] as number;
    while (open.length > 0 && open.at(-1)!.level >= level) open.pop();
    const above = open.at(-1);
    const placed = put(node, above?.path ?? [], above?.node.children ?? top);
    copies.set(node, placed);
    open.push({ level, ...placed });
  }
  return { rules: moved, outline: top };
}

/** The outline as it is browsed: no examples, and no heading with nothing to read at or under it. */
export const browsable = (nodes: CutNode[]): CutNode[] =>
  nodes.flatMap(({ entry: _, example, children, ...node }) => {
    const kept = browsable(children);
    return example || (node.rule === null && kept.length === 0) ? [] : [{ ...node, children: kept }];
  });
