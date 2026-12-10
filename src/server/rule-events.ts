import "server-only";
import type { Runtime } from "./runtime";

/**
 * A small hook between Rulebooks and what depends on their Rules: Rulebooks
 * say which Rules changed or were removed, once the change is stored; Threads
 * listen (answers citing them may be out of date). So Rulebooks never import
 * Threads. Listeners live on globalThis, keyed by name, because Next bundles
 * routes separately and a module may load more than once.
 */

type Listener = (ruleIds: number[], rt: Runtime) => void;

const slot = globalThis as typeof globalThis & { ruleChangeListeners?: Map<string, Listener> };

function listeners(): Map<string, Listener> {
  slot.ruleChangeListeners ??= new Map();
  return slot.ruleChangeListeners;
}

/** Hear about changed Rules; a second listener under the same name replaces the first. */
export function onRulesChanged(name: string, listener: Listener): void {
  listeners().set(name, listener);
}

/** These Rules changed or were removed (stored already). */
export function rulesChanged(ruleIds: number[], rt: Runtime): void {
  if (ruleIds.length === 0) return;
  for (const listener of listeners().values()) listener(ruleIds, rt);
}
