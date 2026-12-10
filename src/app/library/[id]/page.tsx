"use client";

// One Game: its details (with Expansion notes), editing them, its Expansions, its Threads,
// and removing it after a confirmation.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, type Expansion, type Game, type Removal } from "@/client/api";
import { ExpansionForm, expansionChanges, type ExpansionInput } from "@/client/ExpansionForm";
import { GameDetails, GameForm, type GameInput } from "@/client/GameForm";
import { ThreadList } from "@/client/ThreadList";

function confirmation({ game, goesWith }: Removal): string {
  const lines = [`Remove ${game.name} from the Library?`];
  const list = (label: string, names: string[]) => {
    if (names.length > 0) lines.push(`${label}: ${names.join(", ")}`);
  };
  list("Its Expansions", goesWith.expansions.map((e) => e.name));
  list("Its Rulebooks", goesWith.rulebooks.map((r) => r.name));
  list("Its Threads", goesWith.threads.map((t) => t.question));
  if (lines.length > 1) lines.splice(1, 0, "These go with it:");
  return lines.join("\n");
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call<{ game: Game }>("GET", `/api/games/${id}`)
      .then((r) => setGame(r.game))
      .catch(() => setGame(null));
  }, [id]);

  const save = async (input: GameInput) => {
    setError(null);
    try {
      const { game } = await call<{ game: Game }>("PATCH", `/api/games/${id}`, input);
      setGame(game);
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const reload = async () => setGame((await call<{ game: Game }>("GET", `/api/games/${id}`)).game);

  const addExpansion = async (input: ExpansionInput) => {
    setError(null);
    try {
      await call("POST", `/api/games/${id}/expansions`, input);
      await reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  const removeExpansion = async (expansion: Expansion) => {
    if (!window.confirm(`Remove ${expansion.name} from ${game?.name}?`)) return;
    setError(null);
    try {
      await call("DELETE", `/api/expansions/${expansion.id}`);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async () => {
    setError(null);
    try {
      const removal = await call<Removal>("GET", `/api/games/${id}/removal`);
      if (!window.confirm(confirmation(removal))) return;
      await call("DELETE", `/api/games/${id}`);
      router.push("/library");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (game === undefined) return <p>Loading…</p>;

  return (
    <main>
      <p>
        <Link href="/library">← Library</Link>
      </p>
      {game === null ? (
        <p>This Game is not in the Library.</p>
      ) : (
        <>
          <h1>{game.name}</h1>
          {error && <p role="alert">{error}</p>}
          {editing ? (
            <>
              <GameForm game={game} submitLabel="Save" onSubmit={save} />
              <button onClick={() => setEditing(false)}>Cancel</button>
            </>
          ) : (
            <>
              <GameDetails game={game} />
              <p>
                <Link href={`/library/${game.id}/rulebook`}>Rulebook</Link> ·{" "}
                <Link href={`/library/${game.id}/search`}>Search the Rules</Link> ·{" "}
                <Link href={`/library/${game.id}/ask`}>Ask a Question</Link>
              </p>
              <p>
                <button onClick={() => setEditing(true)}>Edit</button> <button onClick={remove}>Remove</button>
              </p>
            </>
          )}
          <h2>Expansions</h2>
          {game.expansions.length === 0 ? (
            <p>No Expansions yet.</p>
          ) : (
            <ul>
              {game.expansions.map((e) => (
                <li key={e.id}>
                  {e.name}: {expansionChanges(e)} <Link href={`/library/${game.id}/expansions/${e.id}/rulebook`}>Rulebook</Link>{" "}
                  <button onClick={() => removeExpansion(e)}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          <ExpansionForm onSubmit={addExpansion} />
          <h2>Threads</h2>
          <ThreadList gameId={game.id} />
        </>
      )}
    </main>
  );
}
