"use client";

// A Pick: filters, live nominations, the Wheel or the Vote, the winner. Every phone shows
// the same Pick, kept up to date over the live-update channel.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { call, MODES, onLive, type Candidate, type Filters, type Member, type Mode, type Pick, type Ref } from "@/client/api";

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
      {pick?.phase === "running" && pick.way === "vote" && <Voting pick={pick} isStarter={isStarter} act={act} />}
      {pick?.phase === "winner" && <Winner pick={pick} act={act} />}
    </main>
  );
}

type Act = (work: () => Promise<{ pick: Pick | null }>) => () => Promise<void>;

const withExpansions = (c: Candidate) =>
  c.expansions.length === 0 ? "" : ` with ${c.expansions.map((e) => e.name).join(" and ")}`;

/** A detail as a Member would say it. */
const DETAIL_WORDS: Record<Candidate["notSet"][number], string> = {
  players: "player count",
  playTime: "play time",
  complexity: "complexity",
  modes: "Modes",
};

/** "2–5 players · play time not set", naming any detail a filter couldn't check because it's not set. */
function candidateDetails(c: Candidate): string {
  const playTime = c.display.playTime === "not set" ? "play time not set" : c.display.playTime;
  const others = c.notSet.filter((d) => d !== "playTime" && d !== "players").map((d) => `${DETAIL_WORDS[d]} not set`);
  return [`${c.display.players} players`, playTime, ...others].join(" · ");
}

/** The one-tap loosening offered when nothing fits. */
function loosenLabel(loosen: NonNullable<Pick["loosen"]>): string {
  return loosen.filter === "players" ? `Try ${loosen.to.players} players` : `Drop the ${FILTER_WORDS[loosen.filter]} filter`;
}

const FILTER_WORDS: Record<keyof Filters, string> = { players: "players", time: "time", complexity: "complexity", modes: "Modes" };

function Choosing({ pick, isStarter, act }: { pick: Pick; isStarter: boolean; act: Act }) {
  const nominated = new Set(pick.nominations.map((n) => n.game.id));
  return (
    <>
      <p>Started by {pick.starter?.name ?? "a former Member"}.</p>
      {isStarter ? (
        <FilterForm key={JSON.stringify(pick.filters)} filters={pick.filters} act={act} />
      ) : (
        <FilterSummary filters={pick.filters} />
      )}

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
          {pick.loosen && ` The ${FILTER_WORDS[pick.loosen.filter]} filter ruled out the most Games (${pick.loosen.removed}).`}{" "}
          {pick.loosen && isStarter && (
            <button onClick={act(() => call("PUT", "/api/pick/filters", pick.loosen!.to))}>{loosenLabel(pick.loosen)}</button>
          )}
          {pick.loosen && !isStarter && `${pick.starter?.name ?? "The starter"} can loosen it.`}
        </p>
      )}
      <ul>
        {pick.candidates.map((c) => (
          <li key={c.game.id}>
            {c.game.name}
            {withExpansions(c)} · {candidateDetails(c)}{" "}
            {pick.phase === "nominating" && !nominated.has(c.game.id) && pick.nominations.length < 6 && (
              <button onClick={act(() => call("POST", "/api/pick/nominations", { gameId: c.game.id }))}>Nominate</button>
            )}
          </li>
        ))}
      </ul>

      {isStarter && pick.phase === "nominating" && (
        <p>
          <button disabled={pick.candidates.length === 0} onClick={act(() => call("POST", "/api/pick/start", { way: "wheel" }))}>
            Start: spin the Wheel
          </button>{" "}
          <StartVote act={act} disabled={pick.candidates.length === 0} />
        </p>
      )}
      {!isStarter && pick.phase === "filtering" && <p>Waiting for {pick.starter?.name} to set the filters…</p>}
    </>
  );
}

function StartVote({ act, disabled }: { act: Act; disabled: boolean }) {
  const [minutes, setMinutes] = useState("");
  return (
    <>
      <button
        disabled={disabled}
        onClick={act(() => call("POST", "/api/pick/start", { way: "vote", timer: minutes ? Math.round(Number(minutes) * 60) : null }))}
      >
        Start a Vote
      </button>{" "}
      <label>
        timer (min, optional){" "}
        <input type="number" min={0.1} step="any" value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 80 }} />
      </label>
    </>
  );
}

const nameList = (refs: Ref[]) => refs.map((r) => r.name).join(", ");

function Voting({ pick, isStarter, act }: { pick: Pick; isStarter: boolean; act: Act }) {
  const vote = pick.vote!;
  const candidates = pick.running?.candidates ?? [];
  const needed = Math.min(3, candidates.length);
  const [ranking, setRanking] = useState<number[]>([]);
  const [mine, setMine] = useState<Ref[] | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    call<{ ranking: Ref[] | null }>("GET", "/api/pick/vote").then((r) => setMine(r.ranking), () => {});
  }, []);
  useEffect(() => {
    if (!vote.timer) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [vote.timer]);

  const toggle = (id: number) =>
    setRanking(ranking.includes(id) ? ranking.filter((x) => x !== id) : ranking.length < needed ? [...ranking, id] : ranking);
  const send = act(async () => {
    const r = await call<{ pick: Pick; ranking: Ref[] | null }>("PUT", "/api/pick/vote", { games: ranking });
    setMine(r.ranking);
    setRanking([]);
    return r;
  });
  const left = vote.timer ? Math.max(0, Math.ceil((Date.parse(vote.timer.endsAt) - now) / 1000)) : null;

  return (
    <>
      <h2>Vote{pick.running?.suggested ? " (candidates suggested by the app)" : ""}</h2>
      <p>
        Tap your top {needed}, first choice first ({[3, 2, 1].slice(0, needed).join("/")} points).
      </p>
      <ul>
        {candidates.map((c) => {
          const place = ranking.indexOf(c.game.id);
          return (
            <li key={c.game.id}>
              <button onClick={() => toggle(c.game.id)}>{place >= 0 ? `#${place + 1}` : "rank"}</button> {c.game.name}
              {withExpansions(c)}
            </li>
          );
        })}
      </ul>
      <button disabled={ranking.length !== needed} onClick={send}>
        {mine ? "Change my vote" : "Vote"}
      </button>
      {mine && <p>Your vote: {nameList(mine)}.</p>}
      <p>Voted: {vote.voted.length ? nameList(vote.voted) : "nobody yet"}.</p>
      {vote.waitingFor.length > 0 && <p>Waiting for: {nameList(vote.waitingFor)}.</p>}
      {left !== null && (
        <p>
          Closes in {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}.
        </p>
      )}
      {isStarter && <button onClick={act(() => call("POST", "/api/pick/vote/close"))}>Close the Vote now</button>}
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
      <p>
        <label>
          Players <input type="number" min={1} value={players} onChange={(e) => setPlayers(e.target.value)} style={{ width: 80 }} />
        </label>
      </p>
      <p>
        <label>
          Time available (min) <input type="number" min={1} value={time} onChange={(e) => setTime(e.target.value)} style={{ width: 80 }} />
        </label>
      </p>
      <p>
        Complexity{" "}
        <label>
          from <input type="number" min={1} max={5} value={minC} onChange={(e) => setMinC(e.target.value)} style={{ width: 64 }} />
        </label>{" "}
        <label>
          to <input type="number" min={1} max={5} value={maxC} onChange={(e) => setMaxC(e.target.value)} style={{ width: 64 }} />
        </label>
      </p>
      <fieldset>
        <legend>Modes</legend>
        {MODES.map((m) => (
          <label key={m}>
            <input
              type="checkbox"
              checked={modes.includes(m)}
              onChange={(e) => setModes(e.target.checked ? [...modes, m] : modes.filter((x) => x !== m))}
            />
            {m}
          </label>
        ))}
      </fieldset>
      <p>
        <button type="submit">Set filters</button>
      </p>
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
      {pick.way === "vote" && pick.vote?.table && (
        <>
          <h2>Points</h2>
          <table>
            <tbody>
              {pick.vote.table.map((row) => (
                <tr key={row.game.id}>
                  <td>{row.game.name}</td>
                  <td>{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {pick.vote.draw && (
            <p>
              Tie between {nameList(pick.vote.draw.between)}: the draw chose {pick.vote.draw.drawn.name}.
            </p>
          )}
          <p>Voted: {pick.vote.voted.length ? nameList(pick.vote.voted) : "nobody"}.</p>
          <ul>
            {pick.vote.rankings?.map((r) => (
              <li key={r.member.id}>
                {r.member.name}: {nameList(r.games)}
              </li>
            ))}
          </ul>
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
