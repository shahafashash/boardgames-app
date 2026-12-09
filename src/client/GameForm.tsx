"use client";

// A Game's details as a plain form, for adding and editing.
// Name and player count are required; leaving anything else empty means "not set".

import { useState, type FormEvent, type ReactNode } from "react";
import { MODES, type Game, type Mode } from "./api";

export type GameInput = {
  name: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  bestPlayers: number | null;
  playTime: number | null;
  complexity: number | null;
  modes: Mode[];
};

const toText = (n: number | null | undefined) => (n == null ? "" : String(n));
const toNumber = (s: string) => (s.trim() === "" ? null : Number(s));

export function GameForm({
  game,
  submitLabel,
  onSubmit,
  onNameChange,
  belowName,
}: {
  game?: Game;
  submitLabel: string;
  onSubmit: (input: GameInput) => void;
  onNameChange?: (name: string) => void;
  belowName?: ReactNode;
}) {
  const [name, setName] = useState(game?.name ?? "");
  const [minPlayers, setMin] = useState(toText(game?.minPlayers));
  const [maxPlayers, setMax] = useState(toText(game?.maxPlayers));
  const [bestPlayers, setBest] = useState(toText(game?.bestPlayers));
  const [playTime, setTime] = useState(toText(game?.playTime));
  const [complexity, setComplexity] = useState(toText(game?.complexity));
  const [modes, setModes] = useState<Mode[]>(game?.modes ?? []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      minPlayers: toNumber(minPlayers),
      maxPlayers: toNumber(maxPlayers),
      bestPlayers: toNumber(bestPlayers),
      playTime: toNumber(playTime),
      complexity: toNumber(complexity),
      modes,
    });
  };

  return (
    <form onSubmit={submit}>
      <p>
        <label>
          Name (required){" "}
          <input
            value={name}
            required
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              onNameChange?.(e.target.value);
            }}
          />
        </label>
      </p>
      {belowName}
      <p>
        Players (required){" "}
        <input type="number" min={1} aria-label="Minimum players" required value={minPlayers} onChange={(e) => setMin(e.target.value)} style={{ width: 56 }} />
        –
        <input type="number" min={1} aria-label="Maximum players" required value={maxPlayers} onChange={(e) => setMax(e.target.value)} style={{ width: 56 }} />
      </p>
      <p>
        <label>
          Best player count <input type="number" min={1} value={bestPlayers} onChange={(e) => setBest(e.target.value)} style={{ width: 56 }} />
        </label>
      </p>
      <p>
        <label>
          Play time (min) <input type="number" min={1} value={playTime} onChange={(e) => setTime(e.target.value)} style={{ width: 72 }} />
        </label>
      </p>
      <p>
        <label>
          Complexity{" "}
          <select value={complexity} onChange={(e) => setComplexity(e.target.value)}>
            <option value="">not set</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} / 5
              </option>
            ))}
          </select>
        </label>
      </p>
      <fieldset>
        <legend>Modes</legend>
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
        <button type="submit">{submitLabel}</button>
      </p>
    </form>
  );
}

/** A Game's details, with "not set" for anything nobody has filled in. */
export function GameDetails({ game }: { game: Game }) {
  const rows: [string, string][] = [
    ["Players", game.display.players],
    ["Best with", game.display.bestPlayers],
    ["Play time", game.display.playTime],
    ["Complexity", game.display.complexity],
    ["Modes", game.display.modes],
  ];
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "2px 12px", margin: 0 }}>
      {rows.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd style={{ margin: 0, fontStyle: value === "not set" ? "italic" : undefined }}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
