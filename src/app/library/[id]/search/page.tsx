"use client";

// Rule search: a Member types what to look for, ticks the Expansions in play,
// and gets the best matching Rules with their text, errata and page images.
// Plain and functional: the phone design is still open.

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { call, CallError, type FoundRule, type Game } from "@/client/api";

export default function RuleSearchPage() {
  const { id } = useParams<{ id: string }>();
  const [game, setGame] = useState<Game | null>(null);
  const [inPlay, setInPlay] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [rules, setRules] = useState<FoundRule[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    call<{ game: Game }>("GET", `/api/games/${id}`).then(({ game }) => setGame(game), (e) => setProblem(message(e)));
  }, [id]);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setProblem(null);
    try {
      const params = new URLSearchParams({ q: query });
      if (inPlay.length > 0) params.set("expansions", inPlay.join(","));
      setRules((await call<{ rules: FoundRule[] }>("GET", `/api/games/${id}/search?${params}`)).rules);
    } catch (e) {
      setProblem(message(e));
    } finally {
      setSearching(false);
    }
  }

  const toggle = (expansionId: number) =>
    setInPlay((ids) => (ids.includes(expansionId) ? ids.filter((i) => i !== expansionId) : [...ids, expansionId]));

  return (
    <main>
      <p>
        <Link href={`/library/${id}`}>← {game?.name ?? "Game"}</Link>
      </p>
      <h1>Search the Rules</h1>
      <form onSubmit={search}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="What do you want to look up?" size={40} autoFocus />{" "}
        <button type="submit" disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </button>
        {game && game.expansions.length > 0 && (
          <fieldset>
            <legend>Expansions in play</legend>
            {game.expansions.map((e) => (
              <label key={e.id}>
                <input type="checkbox" checked={inPlay.includes(e.id)} onChange={() => toggle(e.id)} /> {e.name}{" "}
              </label>
            ))}
          </fieldset>
        )}
      </form>
      {problem && <p role="alert">{problem}</p>}
      {rules && rules.length === 0 && <p>No Rules to search yet.</p>}
      {rules && (
        <ol>
          {rules.map((rule) => (
            <li key={rule.id}>
              <h2>{rule.label}</h2>
              <p>
                <small>
                  {rule.citation}
                  {rule.from.expansionId !== null && ` · ${rule.from.name}`}
                </small>
              </p>
              {rule.errata.map((e) => (
                <p key={e.id}>
                  <strong>Errata:</strong> {e.text}
                </p>
              ))}
              {rule.text.split("\n\n").map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
              <p>
                Pages:{" "}
                {rule.pages.map((p) => (
                  <a key={p.page} href={p.image} target="_blank" rel="noreferrer">
                    p. {p.page}{" "}
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

function message(error: unknown): string {
  return error instanceof CallError || error instanceof Error ? error.message : "Something went wrong";
}
