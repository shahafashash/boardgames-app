"use client";

// A Thread: a Question and its follow-ups. A Member types a Question, ticks
// the Expansions in play, and watches the answer stream in: the quote and
// answer first, then each cited Rule (label + page; a page opens its image),
// then any "Not from the Rulebook" block, then any Sketch (drawn after the
// answer, read-only, with "Expand"). Each further Question is a
// follow-up in the same Thread, until "New question" starts a fresh one.
// Others' follow-ups in this Thread appear live. While another Question is
// being answered, it waits. An answer citing a Rule that has changed since
// is marked "may be out of date" with a "re-ask" button, which asks the same
// Question again below it; the old answer stays. While typing, matching
// earlier exchanges of the Game are offered: opening one shows its Thread, no
// model involved. Any Member can flag an answer as wrong (or unflag it); a
// flagged answer stays, with a warning. Plain and functional: the phone
// design is open.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useDialog } from "@/client/Dialog";
import { pageImageLink } from "@/client/page-image";
import { ExpansionsInPlay, NeedsRulebook } from "@/client/RulesFeatures";
import { Sketch } from "@/client/Sketch";
import {
  ask,
  call,
  CallError,
  onLive,
  type AnswerRule,
  type EarlierExchange,
  type Game,
  type ModelQueue,
  type Question,
  type Thread,
} from "@/client/api";

export function ThreadScreen({ gameId, threadId }: { gameId: string; threadId?: number }) {
  const router = useRouter();
  const [game, setGame] = useState<Game | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [inPlay, setInPlay] = useState<number[]>([]);
  const [text, setText] = useState("");
  /** This phone's Question while its answer streams in (newer than the Thread's live pushes). */
  const [streaming, setStreaming] = useState<Question | null>(null);
  const [asking, setAsking] = useState(false);
  const [queue, setQueue] = useState<ModelQueue | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<EarlierExchange[]>([]);

  useEffect(() => {
    call<{ game: Game }>("GET", `/api/games/${gameId}`).then(({ game }) => setGame(game), (e) => setProblem(message(e)));
    if (threadId !== undefined) {
      call<{ thread: Thread }>("GET", `/api/threads/${threadId}`).then(
        ({ thread }) => {
          setThread(thread);
          setInPlay(thread.questions.at(-1)?.expansions.map((e) => e.id) ?? []);
        },
        (e) => setProblem(message(e)),
      );
    }
    const stopQueue = onLive<{ queue: ModelQueue }>("queue", ({ queue }) => setQueue(queue));
    const stopThreads = onLive<{ thread: Thread }>("thread", ({ thread: pushed }) =>
      setThread((shown) => (shown && shown.id === pushed.id ? pushed : shown)),
    );
    return () => {
      stopQueue();
      stopThreads();
    };
  }, [gameId, threadId]);

  // Earlier exchanges matching what is typed (a cheap local match on the server; no model).
  useEffect(() => {
    if (asking || text.trim().length < 3) return setEarlier([]);
    let current = true;
    const timer = setTimeout(() => {
      call<{ exchanges: EarlierExchange[] }>("GET", `/api/games/${gameId}/earlier-exchanges?q=${encodeURIComponent(text)}`).then(
        ({ exchanges }) => current && setEarlier(exchanges),
        () => {},
      );
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [gameId, text, asking]);

  /** Show a Question as a flag or unflag left it (the live `thread` push follows). */
  function replaced(question: Question) {
    setThread((shown) => shown && { ...shown, questions: shown.questions.map((q) => (q.id === question.id ? question : q)) });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    const sent = text;
    // Cleared once finished (after any Sketch), unless a next Question is being typed meanwhile.
    if (await send(thread ? { thread: thread.id } : { game: gameId })) setText((now) => (now === sent ? "" : now));
  }

  /** Ask (a new Question, a follow-up or a re-ask) and stream its answer in; true once it finished. */
  async function send(to: Parameters<typeof ask>[0]): Promise<boolean> {
    setAsking(true);
    setProblem(null);
    try {
      await ask(to, text, inPlay, (q) => {
        setStreaming(q);
        setThread((shown) => shown ?? { id: q.threadId, gameId: q.gameId, startedAt: q.askedAt, lastAskedAt: q.askedAt, outOfDate: false, questions: [q] });
        if (!thread) window.history.replaceState(null, "", `/library/${gameId}/threads/${q.threadId}`);
        // The stream stays open while a Sketch is drawn; the next Question can be asked once this one is answered.
        if (q.status === "answered") setAsking(false);
      });
      return true;
    } catch (e) {
      setProblem(message(e));
      return false;
    } finally {
      setAsking(false);
    }
  }

  function newQuestion() {
    setThread(null);
    setStreaming(null);
    setText("");
    setProblem(null);
    router.push(`/library/${gameId}/ask`);
  }

  const toggle = (expansionId: number) =>
    setInPlay((ids) => (ids.includes(expansionId) ? ids.filter((i) => i !== expansionId) : [...ids, expansionId]));
  const othersWaiting = queue && !asking && (queue.running || queue.waiting.length > 0);
  const questions = shownQuestions(thread, streaming);

  return (
    <main>
      <p>
        <Link href={`/library/${gameId}`}>← {game?.name ?? "Game"}</Link>
      </p>
      <h1>{questions.length > 0 ? "Thread" : "Ask a Question"}</h1>
      {thread?.outOfDate && <p role="status">This Thread may be out of date: a Rule an answer cites has changed.</p>}
      {questions.map((q) => (
        <Exchange
          key={q.id}
          question={q}
          asking={asking}
          reask={() => send({ reask: q.id })}
          onFlag={replaced}
          onProblem={(e) => setProblem(message(e))}
        />
      ))}
      {game && !game.rulesFeatures && <NeedsRulebook game={game} what="Asking a Question" />}
      {game?.rulesFeatures && (
        <form onSubmit={submit}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={thread ? "Ask a follow-up" : "What do you want to know?"}
            rows={3}
            cols={40}
            autoFocus
          />
          {earlier.filter((e) => e.threadId !== thread?.id).length > 0 && (
            <div>
              <small>Asked before:</small>
              <ul>
                {earlier
                  .filter((e) => e.threadId !== thread?.id)
                  .map((e) => (
                    <li key={e.questionId}>
                      <Link href={`/library/${gameId}/threads/${e.threadId}#q${e.questionId}`}>{e.question}</Link>
                      <br />
                      <small>
                        {e.answer} ({e.member}
                        {e.expansions.length > 0 && `, with ${e.expansions.map((x) => x.name).join(", ")}`})
                      </small>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <br />
          <button type="submit" disabled={asking}>
            {asking ? "Asking…" : thread ? "Ask a follow-up" : "Ask"}
          </button>{" "}
          {thread && (
            <button type="button" onClick={newQuestion} disabled={asking}>
              New question
            </button>
          )}
          <ExpansionsInPlay game={game} inPlay={inPlay} toggle={toggle} />
        </form>
      )}
      {othersWaiting && (
        <p>
          <small>
            The model is busy
            {queue.running
              ? queue.running.work === "sketch"
                ? `: drawing a Sketch for ${queue.running.member}`
                : `: answering ${queue.running.member}`
              : ""}
            {queue.waiting.length > 0 ? `, ${queue.waiting.length} waiting` : ""}.
          </small>
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
    </main>
  );
}

/** The Thread's Questions, with this phone's streaming Question in place of its (older) pushed copy. */
function shownQuestions(thread: Thread | null, streaming: Question | null): Question[] {
  const questions = thread?.questions ?? [];
  if (!streaming || streaming.threadId !== thread?.id) return questions;
  const finished = (q: Question) => q.status === "answered" || q.status === "failed";
  const pushed = questions.find((q) => q.id === streaming.id);
  if (!pushed) return [...questions, streaming];
  return questions.map((q) => (q.id === streaming.id && !finished(q) ? streaming : q));
}

function Exchange({
  question,
  asking,
  reask,
  onFlag,
  onProblem,
}: {
  question: Question;
  asking: boolean;
  reask: () => void;
  onFlag: (q: Question) => void;
  onProblem: (e: unknown) => void;
}) {
  const answer = question.answer;
  const [busy, setBusy] = useState(false);
  const ask = useDialog();

  async function flag(wrong: boolean) {
    const typed = wrong
      ? await ask({
          title: "Flag this answer as wrong",
          fields: [{ name: "note", label: "What is wrong with it? (optional)", multiline: true }],
          confirm: "Flag as wrong",
        })
      : null;
    if (wrong && typed === null) return; // cancelled
    const note = typed?.note ?? null;
    setBusy(true);
    try {
      const path = `/api/questions/${question.id}/flag`;
      const { question: flagged } = wrong ? await call<{ question: Question }>("PUT", path, { note }) : await call<{ question: Question }>("DELETE", path);
      onFlag(flagged);
    } catch (e) {
      onProblem(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id={`q${question.id}`}>
      <p>
        <strong>{question.member.name}:</strong> <em>{question.question}</em>
        {question.expansions.length > 0 && <small> (with {question.expansions.map((e) => e.name).join(", ")})</small>}
      </p>
      {question.status === "waiting" && <p>Waiting… {question.waitingBehind ? `(${question.waitingBehind} ahead)` : ""}</p>}
      {question.status === "searching" && <p>Searching the Rules…</p>}
      {question.status === "answering" && !question.partial?.answer && !question.partial?.quote && <p>Thinking…</p>}
      {question.status === "failed" && <p role="alert">{question.problem}</p>}
      {question.partial && <Words quote={question.partial.quote} answer={question.partial.answer} />}
      {question.flag && (
        <p role="alert">
          <strong>Flagged as wrong</strong> by {question.flag.member.name}
          {question.flag.note ? `: ${question.flag.note}` : ""}. Check the Rules before relying on this answer.
        </p>
      )}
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
          <Sketch question={question} />
          {question.outOfDate && <OutOfDate outOfDate={question.outOfDate} asking={asking} reask={reask} />}
          <button type="button" onClick={() => flag(!question.flag)} disabled={busy}>
            {question.flag ? "Unflag" : "Flag as wrong"}
          </button>
        </>
      )}
      <hr />
    </section>
  );
}

function OutOfDate({ outOfDate, asking, reask }: { outOfDate: NonNullable<Question["outOfDate"]>; asking: boolean; reask: () => void }) {
  return (
    <aside role="status">
      <p>
        <strong>May be out of date:</strong>{" "}
        {outOfDate.rules.map((r) => `${r.label} was ${r.change === "removed" ? "removed" : "changed"}`).join("; ")}.
      </p>
      {outOfDate.reasked === null ? (
        <button type="button" onClick={reask} disabled={asking}>
          Re-ask
        </button>
      ) : (
        <p>
          <small>Asked again below.</small>
        </p>
      )}
    </aside>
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
        <a key={p.page} href={pageImageLink(p)} target="_blank" rel="noreferrer">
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
