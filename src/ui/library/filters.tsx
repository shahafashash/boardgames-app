"use client";
// The chips that narrow the Library, each with its drop-down, and the sheet with all of them.
import { useEffect, useRef, useState } from "react";
import { Minus, Plus, SlidersHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { active, NOTHING, TIME_LIMITS, WEIGHT_BANDS, type Wanted } from "@/shared/find";
import { MODES } from "@/shared/library";
import { BigButton } from "../kit";
import { Sheet } from "../sheet";
import { games, TIME_LABEL, WEIGHT_LABEL } from "./filter-text";
import { MODE_LABEL } from "./games";

/** The filters that have a chip; the name has the search field. */
type Chosen = "players" | "time" | "weight" | "modes" | "rulebook";
type Change = (changes: Partial<Wanted>) => void;

const QUICK_PLAYERS = [1, 2, 3, 4, 5, 6, 7, 8];
const MOST_PLAYERS = 99;

const picked = "border-gold bg-gold text-gold-ink";

function Chip({ on, children, ...button }: { on: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...button}
      className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 font-sc text-[15px] tracking-wide disabled:cursor-default ${on ? picked : "border-line enabled:hover:border-gold"}`}
    >
      {children}
    </button>
  );
}

/** One of several, as a row of chips. */
function Option({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Chip on={on} aria-pressed={on} onClick={onClick}>
      {children}
    </Chip>
  );
}

/** The choices of one filter. The Pick offers the same ones. */
export function Choices({ filter, wanted, change }: { filter: Exclude<Chosen, "players">; wanted: Wanted; change: Change }) {
  return (
    <div className="flex flex-wrap gap-2">
      {filter === "modes" ? (
        MODES.map((mode) => {
          const on = wanted.modes.includes(mode);
          return (
            <Option key={mode} on={on} onClick={() => change({ modes: MODES.filter((other) => (other === mode ? !on : wanted.modes.includes(other))) })}>
              {MODE_LABEL[mode]}
            </Option>
          );
        })
      ) : filter === "rulebook" ? (
        <>
          <Option on={!wanted.rulebook} onClick={() => change({ rulebook: false })}>Any</Option>
          <Option on={wanted.rulebook} onClick={() => change({ rulebook: true })}>Has a Rulebook</Option>
        </>
      ) : filter === "time" ? (
        <>
          <Option on={wanted.time === null} onClick={() => change({ time: null })}>Any</Option>
          {TIME_LIMITS.map((limit) => (
            <Option key={limit} on={wanted.time === limit} onClick={() => change({ time: limit })}>{TIME_LABEL[limit]}</Option>
          ))}
        </>
      ) : (
        <>
          <Option on={wanted.weight === null} onClick={() => change({ weight: null })}>Any</Option>
          {WEIGHT_BANDS.map((band) => (
            <Option key={band} on={wanted.weight === band} onClick={() => change({ weight: band })}>{WEIGHT_LABEL[band]}</Option>
          ))}
        </>
      )}
    </div>
  );
}

const TITLES: Record<Chosen, string> = { players: "How many are playing?", time: "Time", weight: "Weight", modes: "Modes", rulebook: "Rulebook" };

function chipLabel(filter: Chosen, wanted: Wanted) {
  if (filter === "players" && wanted.players !== null) return `${wanted.players} ${wanted.players === 1 ? "player" : "players"}`;
  if (filter === "time" && wanted.time !== null) return TIME_LABEL[wanted.time];
  if (filter === "weight" && wanted.weight !== null) return WEIGHT_LABEL[wanted.weight];
  if (filter === "modes" && wanted.modes.length) return wanted.modes.map((mode) => MODE_LABEL[mode]).join(", ");
  if (filter === "rulebook" && wanted.rulebook) return "Has a Rulebook";
  return filter === "players" ? "Players" : TITLES[filter];
}

/** `count` says how many Games a choice would show, for the sheet's button. */
export function FilterChips({ wanted, change, count }: { wanted: Wanted; change: Change; count: (wanted: Wanted) => number }) {
  const [open, setOpen] = useState<Chosen | "all" | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const on = active(wanted);
  const chips = on.filter((filter) => filter !== "name").length;

  // A drop-down goes away on a tap anywhere else, or Escape.
  useEffect(() => {
    if (!open || open === "all") return;
    const away = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !row.current!.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, [open]);

  // One choice is all there is to make, except with Modes.
  const quick: Change = (changes) => {
    change(changes);
    if (!changes.modes) setOpen(null);
  };

  return (
    <div ref={row} className="relative mt-3 flex flex-wrap gap-2">
      <Chip on={false} aria-haspopup="dialog" onClick={() => setOpen("all")}>
        <SlidersHorizontal size={16} aria-hidden />
        {chips ? `All filters · ${chips}` : "All filters"}
      </Chip>
      {(Object.keys(TITLES) as Chosen[]).map((filter) => (
        <Chip key={filter} on={on.includes(filter)} aria-expanded={open === filter} onClick={() => setOpen(open === filter ? null : filter)}>
          {chipLabel(filter, wanted)}
          <span aria-hidden className="text-[11px] opacity-70">▼</span>
        </Chip>
      ))}
      {open && open !== "all" && (
        <motion.div
          key={open}
          role="group"
          aria-label={TITLES[open]}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute left-0 top-full z-30 mt-2 w-[300px] max-w-full rounded-lg border border-line bg-bg-2 p-4 shadow-[0_18px_50px_rgba(0,0,0,.45)]"
        >
          <div className="mb-2 font-sc text-[15px] tracking-wide text-gold">{TITLES[open]}</div>
          {open === "players" ? (
            <>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_PLAYERS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={wanted.players === n}
                    onClick={() => quick({ players: n })}
                    className={`h-12 rounded-md border font-sc text-[20px] font-bold ${wanted.players === n ? picked : "border-line"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => quick({ players: null })} className="mt-2 min-h-11 w-full rounded-md border border-line font-sc text-[15px]">
                Any number
              </button>
              <p className="mt-2 font-sans text-[13px] text-muted">Counts every Expansion we have.</p>
            </>
          ) : (
            <Choices filter={open} wanted={wanted} change={quick} />
          )}
        </motion.div>
      )}
      {open === "all" && (
        <AllFilters
          wanted={wanted}
          count={count}
          onClose={() => setOpen(null)}
          onShow={(draft) => {
            change(draft);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function AllFilters({ wanted, count, onShow, onClose }: { wanted: Wanted; count: (wanted: Wanted) => number; onShow: (wanted: Wanted) => void; onClose: () => void }) {
  // Nothing changes underneath until "Show".
  const [draft, setDraft] = useState(wanted);
  const change: Change = (changes) => setDraft((now) => ({ ...now, ...changes }));
  return (
    <Sheet
      title="All filters"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          {/* The search field is not one of these. */}
          <button type="button" onClick={() => setDraft({ ...NOTHING, name: draft.name })} className="h-14 flex-1 rounded-md border border-line font-sc text-[17px]">
            Clear
          </button>
          <BigButton className="flex-[2] sm:min-w-0" onClick={() => onShow(draft)}>
            Show {games(count(draft))}
          </BigButton>
        </div>
      }
    >
      <div className="space-y-6 pt-2">
        <Field label={TITLES.players} hint="A Game shows when it plays this many, with any of its Expansions.">
          <Players value={draft.players} change={(players) => change({ players })} />
        </Field>
        {(["time", "weight", "modes", "rulebook"] as const).map((filter) => (
          <Field key={filter} label={TITLES[filter]}>
            <Choices filter={filter} wanted={draft} change={change} />
          </Field>
        ))}
      </div>
    </Sheet>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-sc text-[15px] tracking-wide text-gold">{label}</legend>
      {children}
      {hint && <p className="mt-2 font-sans text-[13px] text-muted">{hint}</p>}
    </fieldset>
  );
}

/** Steps through the numbers; below one is any number. */
function Players({ value, change }: { value: number | null; change: (value: number | null) => void }) {
  const button = "grid h-12 w-12 place-items-center rounded-full border border-line disabled:opacity-40";
  return (
    <div className="flex items-center gap-4">
      <button type="button" aria-label="Fewer players" disabled={value === null} onClick={() => change(value! > 1 ? value! - 1 : null)} className={button}>
        <Minus size={18} aria-hidden />
      </button>
      <output className="w-12 text-center font-sc text-[26px] font-bold">{value ?? "Any"}</output>
      <button type="button" aria-label="More players" disabled={value === MOST_PLAYERS} onClick={() => change((value ?? 0) + 1)} className={button}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}
