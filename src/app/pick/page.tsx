"use client";

// A Pick: filters, live nominations, the Wheel, the winner. Every phone shows
// the same Pick, kept up to date over the live-update channel.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { call, MODES, onLive, type Candidate, type Filters, type Member, type Mode, type Pick } from "@/client/api";

export default function PickScreen() {
  const [me, setMe] = useState<Member | null | undefined>(undefined);
  const [pick, setPick] = useState<Pick | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<{ member: Member | null }>("GET", "/api/me").then((r) => setMe(r.member), (e: Error) => setError(e.message));
    return onLive<{ pick: Pick | null }>("pick", (data) => setPick(data.pick));
  }, []);

  const act = (work: () => Promise<{ pick: Pick | null }>) => async () => {
    setError(null);
    try {
      setPick((await work()).pick);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (me === undefined || pick === undefined) return <p>Loading…</p>;
  if (!me) {
    return (
      <main>
        <p>
          <Link href="/">Pick your name</Link> first.
        </p>
      </main>
    );
  }

  const isStarter = pick?.starter?.id === me.id;
  return (
    <main>
      <p>
        <Link href="/">Game Night</Link>
      </p>
      <h1>Pick</h1>
      {error && <p role="alert">{error}</p>}
      {!pick && <button onClick={act(() => call("POST", "/api/pick"))}>Start a Pick</button>}
      {pick && (pick.phase === "filtering" || pick.phase === "nominating") && (
        <Choosing pick={pick} isStarter={isStarter} act={act} />
      )}
      {pick?.phase === "running" && <p>The {pick.way} is running…</p>}
      {pick?.phase === "winner" && <Winner pick={pick} act={act} />}
    </main>
  );
}

type Act = (work: () => Promise<{ pick: Pick | null }>) => () => Promise<void>;

const withExpansions = (c: Candidate) =>
  c.expansions.length === 0 ? "" : ` with ${c.expansions.map((e) => e.name).join(" and ")}`;

const notSetNote = (c: Candidate) => (c.notSet.length === 0 ? "" : ` (not set: ${c.notSet.join(", ")})`);

function Choosing({ pick, isStarter, act }: { pick: Pick; isStarter: boolean; act: Act }) {
  const nominated = new Set(pick.nominations.map((n) => n.game.id));
  return (
    <>
      <p>Started by {pick.starter?.name ?? "a former Member"}.</p>
      {isStarter ? <FilterForm filters={pick.filters} act={act} /> : <FilterSummary filters={pick.filters} />}

      <h2>Nominated ({pick.nominations.length} / 6)</h2>
      {pick.nominations.length === 0 && <p>Nothing yet. If nobody nominates, the app suggests up to 6.</p>}
      <ul>
        {pick.nominations.map((n) => (
          <li key={n.game.id}>
            {n.game.name}
            {withExpansions(n)} — by {n.by?.name ?? "someone"}{" "}
            <button onClick={act(() => call("DELETE", `/api/pick/nominations/${n.game.id}`))}>Withdraw</button>
          </li>
        ))}
      </ul>

      <h2>Games that fit</h2>
      {pick.candidates.length === 0 && (
        <p>
          No Game passes the filters.
          {pick.loosen && ` The ${pick.loosen.filter} filter removed the most (${pick.loosen.removed}).`}{" "}
          {pick.loosen && isStarter && pick.loosen.filter !== "players" && (
            <button onClick={act(() => call("PUT", "/api/pick/filters", { ...pick.filters, [pick.loosen!.filter]: null }))}>
              Drop the {pick.loosen.filter} filter
            </button>
          )}
        </p>
      )}
      <ul>
        {pick.candidates.map((c) => (
          <li key={c.game.id}>
            {c.game.name}
            {withExpansions(c)} · {c.display.players} players · {c.display.playTime}
            {notSetNote(c)}{" "}
            {pick.phase === "nominating" && !nominated.has(c.game.id) && pick.nominations.length < 6 && (
              <button onClick={act(() => call("POST", "/api/pick/nominations", { gameId: c.game.id }))}>Nominate</button>
            )}
          </li>
        ))}
      </ul>

      {isStarter && pick.phase === "nominating" && (
        <p>
          <button onClick={act(() => call("POST", "/api/pick/start", { way: "wheel" }))}>Start: spin the Wheel</button>{" "}
          <button disabled>Start a Vote (coming soon)</button>
        </p>
      )}
      {!isStarter && pick.phase === "filtering" && <p>Waiting for {pick.starter?.name} to set the filters…</p>}
    </>
  );
}

function FilterSummary({ filters }: { filters: Filters }) {
  return (
    <p>
      {filters.players} players
      {filters.time !== null && ` · up to ${filters.time} min`}
      {filters.complexity && ` · complexity ${filters.complexity.min}–${filters.complexity.max}`}
      {filters.modes.length > 0 && ` · ${filters.modes.join(" or ")}`}
    </p>
  );
}

function FilterForm({ filters, act }: { filters: Filters; act: Act }) {
  const [players, setPlayers] = useState(String(filters.players));
  const [time, setTime] = useState(filters.time === null ? "" : String(filters.time));
  const [minC, setMinC] = useState(filters.complexity ? String(filters.complexity.min) : "");
  const [maxC, setMaxC] = useState(filters.complexity ? String(filters.complexity.max) : "");
  const [modes, setModes] = useState<Mode[]>(filters.modes);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    act(() =>
      call("PUT", "/api/pick/filters", {
        players: Number(players),
        time: time ? Number(time) : null,
        complexity: minC || maxC ? { min: Number(minC || 1), max: Number(maxC || 5) } : null,
        modes,
      }),
    )();
  };

  return (
    <form onSubmit={submit}>
      <label>
        Players <input type="number" min={1} value={players} onChange={(e) => setPlayers(e.target.value)} />
      </label>{" "}
      <label>
        Time (min) <input type="number" min={1} value={time} onChange={(e) => setTime(e.target.value)} />
      </label>{" "}
      <label>
        Complexity <input type="number" min={1} max={5} value={minC} onChange={(e) => setMinC(e.target.value)} />
      </label>
      –<input type="number" min={1} max={5} value={maxC} onChange={(e) => setMaxC(e.target.value)} aria-label="highest complexity" />{" "}
      {MODES.map((m) => (
        <label key={m}>
          <input
            type="checkbox"
            checked={modes.includes(m)}
            onChange={(e) => setModes(e.target.checked ? [...modes, m] : modes.filter((x) => x !== m))}
          />
          {m}
        </label>
      ))}{" "}
      <button type="submit">Set filters</button>
    </form>
  );
}

function Winner({ pick, act }: { pick: Pick; act: Act }) {
  const winner = pick.winner!;
  const candidates = pick.running?.candidates ?? [];
  return (
    <>
      {pick.way === "wheel" && pick.wheel && (
        <>
          <h2>The Wheel{pick.running?.suggested ? " (suggested by the app)" : ""}</h2>
          <ol>
            {candidates.map((c, i) => (
              <li key={c.game.id}>
                {c.game.name}
                {i === Math.floor(pick.wheel!.landing * candidates.length) ? " ◀ stopped here" : ""}
              </li>
            ))}
          </ol>
        </>
      )}
      <h2>
        Play {winner.game.name}
        {withExpansions(winner)}
      </h2>
      <p>
        <Link href={winner.link}>Open {winner.game.name}</Link>
      </p>
      <button onClick={act(() => call("DELETE", "/api/pick"))}>Done</button>{" "}
      <button onClick={act(() => call("POST", "/api/pick"))}>Run another Pick</button>
    </>
  );
}
