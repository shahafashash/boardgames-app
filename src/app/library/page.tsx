"use client";

// The Library: every Game, and adding one by hand.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, CallError, type Game } from "@/client/api";
import { GameDetails, GameForm, type GameInput } from "@/client/GameForm";

export default function Library() {
  const router = useRouter();
  const [games, setGames] = useState<Game[] | undefined>(undefined);
  const [typed, setTyped] = useState("");
  const [suggestions, setSuggestions] = useState<Game[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<{ games: Game[] }>("GET", "/api/games")
      .then((r) => setGames(r.games))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!typed.trim()) return setSuggestions([]);
    let current = true;
    call<{ games: Game[] }>("GET", `/api/games?name=${encodeURIComponent(typed)}`)
      .then((r) => current && setSuggestions(r.games))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [typed]);

  const add = async (input: GameInput) => {
    setError(null);
    try {
      const { game } = await call<{ game: Game }>("POST", "/api/games", input);
      router.push(`/library/${game.id}`);
    } catch (e) {
      // Already in the Library: open the existing Game instead of adding it twice.
      const existing = e instanceof CallError && e.status === 409 ? (e.body.game as Game | undefined) : undefined;
      if (existing) router.push(`/library/${existing.id}`);
      else setError((e as Error).message);
    }
  };

  return (
    <main>
      <p>
        <Link href="/">← Tonight</Link>
      </p>
      <h1>Library</h1>
      {error && <p role="alert">{error}</p>}

      {adding ? (
        <>
          <h2>Add a Game</h2>
          <GameForm
            submitLabel="Add to the Library"
            onSubmit={add}
            onNameChange={setTyped}
            belowName={
              suggestions.length > 0 && (
                <div>
                  Already in the Library:
                  <ul>
                    {suggestions.map((g) => (
                      <li key={g.id}>
                        <Link href={`/library/${g.id}`}>{g.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            }
          />
          <button onClick={() => setAdding(false)}>Cancel</button>
        </>
      ) : (
        <button onClick={() => setAdding(true)}>Add a Game</button>
      )}

      {games === undefined ? (
        <p>Loading…</p>
      ) : games.length === 0 ? (
        <p>No Games yet.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {games.map((game) => (
            <li key={game.id} style={{ margin: "16px 0" }}>
              <Link href={`/library/${game.id}`}>
                <strong>{game.name}</strong>
              </Link>
              <GameDetails game={game} />
            </li>
          ))}
        </ul>
      )}
      <p>
        <small>
          For the Host: <a href="/api/flagged-answers?format=markdown">download answers flagged as wrong</a> as draft rows for the
          Question test set.
        </small>
      </p>
    </main>
  );
}
