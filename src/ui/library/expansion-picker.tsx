"use client";
// Which Expansions: the list's names to tick, and typing one the list doesn't know.
import { useState } from "react";
import { Plus } from "lucide-react";
import { EXPANSION_NAME_MAX } from "@/shared/expansions";
import { nameKey, tidyName } from "@/shared/members";

const has = (names: string[], name: string) => names.some((other) => nameKey(other) === nameKey(name));

/** The names ticked so far, and one still being typed (null while the box is closed). */
export function useExpansionPick(single = false) {
  const [pick, setPick] = useState<{ ticked: string[]; added: string[]; typing: string | null }>({ ticked: [], added: [], typing: null });

  const tick = (name: string, on: boolean) =>
    setPick((now) =>
      // When only one can be chosen, tapping one drops what was being typed.
      single ? { ...now, ticked: [name], typing: null } : { ...now, ticked: on ? [...now.ticked, name] : now.ticked.filter((other) => other !== name) },
    );

  /** Every name chosen, with what is still in the box. */
  const chosen = () => {
    const typed = tidyName(pick.typing ?? "");
    if (!typed) return pick.ticked;
    if (single) return [typed];
    return has(pick.ticked, typed) ? pick.ticked : [...pick.ticked, typed];
  };

  return {
    ...pick,
    single,
    tick,
    chosen,
    type: (typing: string) => setPick((now) => ({ ...now, typing })),
    reset: () => setPick({ ticked: [], added: [], typing: null }),
    /** Puts the typed name in the list, ticked; a name already there is ticked instead. */
    commit(offered: string[]) {
      const typed = tidyName(pick.typing ?? "");
      if (!typed) return;
      const same = [...offered, ...pick.added].find((name) => nameKey(name) === nameKey(typed));
      const name = same ?? typed;
      setPick({
        added: same ? pick.added : [...pick.added, name],
        ticked: single ? [name] : has(pick.ticked, name) ? pick.ticked : [...pick.ticked, name],
        typing: null,
      });
    },
  };
}

type Props = {
  pick: ReturnType<typeof useExpansionPick>;
  /** The names the offline list has. */
  names: string[];
  /** The Game's Expansions already in the Library. */
  owned?: string[];
  onChange?: () => void;
};

export function ExpansionPicker({ pick, names, owned = [], onChange }: Props) {
  // The list's names, then the group's own that the list doesn't have, then those just typed.
  const rows = [...names];
  for (const name of [...owned, ...pick.added]) if (!has(rows, name)) rows.push(name);
  const commit = () => (pick.commit([...names, ...owned]), onChange?.());

  return (
    <div>
      {rows.length > 0 && (
        <ul aria-label="Expansions" className="divide-y divide-line border-y border-line">
          {rows.map((name) => {
            const had = has(owned, name);
            const on = !had && pick.ticked.includes(name);
            return (
              <li key={name}>
                <label className={`flex min-h-12 items-center gap-3 py-1.5 ${had ? "opacity-60" : ""}`}>
                  <input
                    type={pick.single ? "radio" : "checkbox"}
                    name="expansion"
                    // Radios hold one mark between them, so those already here carry only their words.
                    checked={on || (had && !pick.single)}
                    disabled={had}
                    onChange={(event) => (pick.tick(name, event.target.checked), onChange?.())}
                    className="h-5 w-5 shrink-0 accent-gold"
                  />
                  <span className="min-w-0 flex-1 break-words font-serif text-[17px] leading-snug">{name}</span>
                  {had && <span className="shrink-0 font-sans text-[12px] text-muted">in the Library</span>}
                  {on && <span className="shrink-0 font-sc text-[12px] text-gold">adding</span>}
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {pick.typing !== null ? (
        <div className="mt-3 flex gap-2">
          <input
            autoFocus
            aria-label="Expansion name"
            placeholder="Name of the Expansion"
            maxLength={EXPANSION_NAME_MAX}
            value={pick.typing}
            onChange={(event) => (pick.type(event.target.value), onChange?.())}
            // Enter puts the name in the list; it doesn't move on.
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              commit();
            }}
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-md border-2 border-line bg-bg-2 px-3.5 font-serif text-[18px] outline-none placeholder:text-muted focus:border-gold"
          />
          <button type="button" onClick={commit} className="h-12 shrink-0 rounded-md border border-gold px-4 font-sc text-[16px] text-gold">
            Add
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => pick.type("")} className="mt-2 flex min-h-11 items-center gap-1.5 font-sans text-[15px] text-gold">
          <Plus size={16} aria-hidden /> {names.length ? "Not in the list? Type its name" : "Type its name"}
        </button>
      )}
    </div>
  );
}
