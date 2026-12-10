"use client";

// One Game: its details (with Expansion notes), editing them, its Expansions, its Threads,
// and removing it after a confirmation.
// Plain, functional screen: the phone design is still open (At-the-table UI).

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { call, type Expansion, type Game, type Removal } from "@/client/api";
import { useDialog } from "@/client/Dialog";
import { ExpansionForm, expansionChanges, type ExpansionInput } from "@/client/ExpansionForm";
import { GameDetails, GameForm, type GameInput } from "@/client/GameForm";
import { ThreadList } from "@/client/ThreadList";

/** Everything that goes with the Game, listed in full for the confirmation. */
function goingWith({ goesWith }: Removal): ReactNode {
  const lists: [string, string[]][] = [
    ["Its Expansions", goesWith.expansions.map((e) => e.name)],
    ["Its Rulebooks", goesWith.rulebooks.map((r) => r.name)],
    ["Its Threads", goesWith.threads.map((t) => t.question)],
  ];
  const shown = lists.filter(([, names]) => names.length > 0);
  if (shown.length === 0) return null;
  return (
    <>
      <p>These go with it:</p>
      {shown.map(([label, names]) => (
        <div key={label}>
          <strong>{label}</strong>
          <ul>
            {names.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ask = useDialog();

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
    if (!(await ask({ title: `Remove ${expansion.name} from ${game?.name}?`, confirm: "Remove" }))) return;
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
      const confirmed = await ask({ title: `Remove ${removal.game.name} from the Library?`, message: goingWith(removal), confirm: "Remove" });
      if (!confirmed) return;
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
              {game.rulesFeatures ? (
                <p>
                  <Link href={`/library/${game.id}/rulebook`}>Rulebook</Link> ·{" "}
                  <Link href={`/library/${game.id}/search`}>Search the Rules</Link> ·{" "}
                  <Link href={`/library/${game.id}/ask`}>Ask a Question</Link>
                </p>
              ) : (
                <p>
                  Searching the Rules and asking Questions need the Rulebook, attached and its outline accepted.{" "}
                  <Link href={`/library/${game.id}/rulebook`}>Attach or review the Rulebook</Link>
                </p>
              )}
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
