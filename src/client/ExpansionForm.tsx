"use client";

// Adding an Expansion under a base Game, as a plain form. Only the name is
// required; every other field is the value when played with the base Game,
// and left empty means the Expansion doesn't change it.

import { useState, type FormEvent } from "react";
import { MODES, type Display, type Expansion, type Mode } from "./api";

export type ExpansionInput = {
  name: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  bestPlayers: number | null;
  playTime: number | null;
  complexity: number | null;
  modes: Mode[];
};

const toNumber = (s: string) => (s.trim() === "" ? null : Number(s));

export function ExpansionForm({ onSubmit }: { onSubmit: (input: ExpansionInput) => Promise<boolean> }) {
  const empty = { name: "", minPlayers: "", maxPlayers: "", bestPlayers: "", playTime: "", complexity: "" };
  const [fields, setFields] = useState(empty);
  const [modes, setModes] = useState<Mode[]>([]);
  const field = (key: keyof typeof empty) => ({
    value: fields[key],
    onChange: (e: { target: { value: string } }) => setFields({ ...fields, [key]: e.target.value }),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const added = await onSubmit({
      name: fields.name,
      minPlayers: toNumber(fields.minPlayers),
      maxPlayers: toNumber(fields.maxPlayers),
      bestPlayers: toNumber(fields.bestPlayers),
      playTime: toNumber(fields.playTime),
      complexity: toNumber(fields.complexity),
      modes,
    });
    if (added) {
      setFields(empty);
      setModes([]);
    }
  };

  return (
    <form onSubmit={submit}>
      <p>
        <label>
          Expansion name (required) <input required autoComplete="off" {...field("name")} />
        </label>
      </p>
      <p>Fill in only what it changes, as the value when played with the base Game.</p>
      <p>
        Players <input type="number" min={1} aria-label="Minimum players" style={{ width: 56 }} {...field("minPlayers")} />
        –
        <input type="number" min={1} aria-label="Maximum players" style={{ width: 56 }} {...field("maxPlayers")} />
      </p>
      <p>
        <label>
          Best player count <input type="number" min={1} style={{ width: 56 }} {...field("bestPlayers")} />
        </label>
      </p>
      <p>
        <label>
          Play time (min) <input type="number" min={1} style={{ width: 72 }} {...field("playTime")} />
        </label>
      </p>
      <p>
        <label>
          Complexity{" "}
          <select {...field("complexity")}>
            <option value="">no change</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} / 5
              </option>
            ))}
          </select>
        </label>
      </p>
      <fieldset>
        <legend>Modes it adds</legend>
        {MODES.map((mode) => (
          <label key={mode} style={{ marginRight: 12 }}>
            <input
              type="checkbox"
              checked={modes.includes(mode)}
              onChange={(e) => setModes(e.target.checked ? [...modes, mode] : modes.filter((m) => m !== mode))}
            />{" "}
            {mode}
          </label>
        ))}
      </fieldset>
      <p>
        <button type="submit">Add Expansion</button>
      </p>
    </form>
  );
}

const LABELS: [keyof Display, string][] = [
  ["players", "players"],
  ["bestPlayers", "best with"],
  ["playTime", "play time"],
  ["complexity", "complexity"],
  ["modes", "Modes"],
];

/** What an Expansion changes, in one line ("changes nothing" if nothing). */
export function expansionChanges(expansion: Expansion): string {
  const changes = LABELS.filter(([key]) => expansion.display[key] !== "no change").map(([key, label]) =>
    key === "modes" ? expansion.display.modes : `${label} ${expansion.display[key]}`,
  );
  return changes.length === 0 ? "changes nothing" : changes.join(", ");
}
