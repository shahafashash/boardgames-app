"use client";

// Asking a Question: a Member types it, ticks the Expansions in play, and
// watches the answer stream in: the quote and answer first, then each cited
// Rule (label + page; a page opens its image), then any "Not from the
// Rulebook" block. While another Question is being answered, it waits.
// Plain and functional: the phone design is still open.

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ask, call, CallError, onLive, type AnswerRule, type Game, type ModelQueue, type Question } from "@/client/api";

export default function AskPage() {
  const { id } = useParams<{ id: string }>();
  const [game, setGame] = useState<Game | null>(null);
  const [inPlay, setInPlay] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const [asking, setAsking] = useState(false);
  const [queue, setQueue] = useState<ModelQueue | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    call<{ game: Game }>("GET", `/api/games/${id}`).then(({ game }) => setGame(game), (e) => setProblem(message(e)));
    return onLive<{ queue: ModelQueue }>("queue", ({ queue }) => setQueue(queue));
  }, [id]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setAsking(true);
    setProblem(null);
    setQuestion(null);
    try {
      await ask(id, text, inPlay, setQuestion);
    } catch (e) {
      setProblem(message(e));
    } finally {
      setAsking(false);
    }
  }

  const toggle = (expansionId: number) =>
    setInPlay((ids) => (ids.includes(expansionId) ? ids.filter((i) => i !== expansionId) : [...ids, expansionId]));
  const answer = question?.answer;
  const othersWaiting = queue && !asking && (queue.running || queue.waiting.length > 0);

  return (
    <main>
      <p>
        <Link href={`/library/${id}`}>← {game?.name ?? "Game"}</Link>
      </p>
      <h1>Ask a Question</h1>
      <form onSubmit={submit}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to know?" rows={3} cols={40} autoFocus />
        <br />
        <button type="submit" disabled={asking}>
          {asking ? "Asking…" : "Ask"}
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
      {othersWaiting && (
        <p>
          <small>
            The model is busy: {queue.running ? `answering ${queue.running.member}` : ""}
            {queue.waiting.length > 0 ? `, ${queue.waiting.length} waiting` : ""}.
          </small>
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {question && (
        <section>
          <p>
            <em>{question.question}</em>
          </p>
          {question.status === "waiting" && (
            <p>Waiting… {question.waitingBehind ? `(${question.waitingBehind} ahead)` : ""}</p>
          )}
          {question.status === "searching" && <p>Searching the Rules…</p>}
          {question.status === "answering" && !question.partial?.answer && !question.partial?.quote && <p>Thinking…</p>}
          {question.status === "failed" && <p role="alert">{question.problem}</p>}
          {question.partial && <Words quote={question.partial.quote} answer={question.partial.answer} />}
          {answer && (
            <>
              <Words quote={answer.quote} answer={answer.answer} />
              {answer.askBack && (
                <p>
                  <strong>Question back:</strong> {answer.askBack}
                </p>
              )}
              {answer.cited.length > 0 && (
                <>
                  <h2>{answer.answerable ? "Rules" : "Closest Rules"}</h2>
                  <ul>
                    {answer.cited.map((rule) => (
                      <Cited key={rule.id} rule={rule} />
                    ))}
                  </ul>
                </>
              )}
              {answer.suggestion && (
                <aside>
                  <h2>Not from the Rulebook</h2>
                  <p>{answer.suggestion}</p>
                </aside>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}

function Words({ quote, answer }: { quote: string; answer: string }) {
  return (
    <>
      {quote && <blockquote>“{quote}”</blockquote>}
      {answer && <p>{answer}</p>}
    </>
  );
}

function Cited({ rule }: { rule: AnswerRule }) {
  return (
    <li>
      {rule.label}
      {rule.from.expansionId !== null && ` (${rule.from.name})`} ·{" "}
      {rule.pages.map((p) => (
        <a key={p.page} href={p.image} target="_blank" rel="noreferrer">
          p. {p.page}{" "}
        </a>
      ))}
      {rule.errata.map((e) => (
        <p key={e.id}>
          <strong>Errata:</strong> {e.text}
        </p>
      ))}
    </li>
  );
}

function message(error: unknown): string {
  return error instanceof CallError || error instanceof Error ? error.message : "Something went wrong";
}
