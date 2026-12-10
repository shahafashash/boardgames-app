"use client";

// A Game's Threads, latest first: each opening Question as the headline
// (opening the Thread), its follow-ups beneath, and "may be out of date" when
// a Rule one of its answers cites has changed; answers flagged as wrong are
// marked. New Threads, follow-ups, marks and flags from other phones appear
// live.

import Link from "next/link";
import { useEffect, useState } from "react";
import { call, onLive, type Thread } from "@/client/api";

export function ThreadList({ gameId }: { gameId: number }) {
  const [threads, setThreads] = useState<Thread[] | null>(null);

  useEffect(() => {
    call<{ threads: Thread[] }>("GET", `/api/games/${gameId}/threads`).then(({ threads }) => setThreads(threads), () => setThreads([]));
    return onLive<{ thread: Thread }>("thread", ({ thread }) => {
      if (thread.gameId !== gameId) return;
      setThreads((shown) => [thread, ...(shown ?? []).filter((t) => t.id !== thread.id)].sort(latestFirst));
    });
  }, [gameId]);

  if (threads === null) return <p>Loading Threads…</p>;
  if (threads.length === 0) return <p>No Questions asked yet.</p>;
  return (
    <ul>
      {threads.map((t) => {
        const [opening, ...followUps] = t.questions;
        return (
          <li key={t.id}>
            <Link href={`/library/${gameId}/threads/${t.id}`}>{opening?.question ?? "(no Question)"}</Link>{" "}
            {t.outOfDate && <strong>(may be out of date) </strong>}
            {opening?.flag && <strong>(flagged as wrong) </strong>}
            <small>
              {opening?.member.name}, {new Date(t.lastAskedAt).toLocaleDateString()}
            </small>
            {followUps.length > 0 && (
              <ul>
                {followUps.map((q) => (
                  <li key={q.id}>
                    {q.question} <small>({q.member.name})</small>
                    {q.flag && <strong> (flagged as wrong)</strong>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const latestFirst = (a: Thread, b: Thread) => b.lastAskedAt.localeCompare(a.lastAskedAt) || b.id - a.id;
