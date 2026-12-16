"use client";
// The page's one live connection to the laptop (server side: src/server/live). Screens say which
// topic they show with `useLive`; all of them travel over one `EventSource`, which is reopened when
// the topics change, when the phone wakes, and by itself after a drop. Each time the laptop sends
// every topic's current state, so nothing missed has to be replayed.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_EVERY_MS, LIVE_PATH, type LiveMessage } from "@/shared/live";
import { call } from "./api";
import { useSignIn } from "./signed-in";

/** This long without even a ping, and the connection is dead though the browser hasn't noticed. */
const SILENCE_MS = LIVE_EVERY_MS * 3;
const RETRY_MS = 1000;

type Live = {
  subscribe: (topic: string) => () => void;
  states: Record<string, unknown>;
  lost: boolean;
  trying: boolean;
  retry: () => void;
};

const LiveContext = createContext<Live | null>(null);

function useLiveContext() {
  const live = useContext(LiveContext);
  if (!live) throw new Error("Only inside <LiveProvider>");
  return live;
}

/**
 * The latest state of a topic ("now-playing", "documents:3"); undefined until the laptop has said.
 * What is shown stays while the laptop is out of reach.
 */
export function useLive<T>(topic: string) {
  const { subscribe, states } = useLiveContext();
  useEffect(() => subscribe(topic), [subscribe, topic]);
  return states[topic] as T | undefined;
}

/** Whether the laptop can be reached. Changes wait while it can't; `retry` asks again at once. */
export function useLaptop() {
  const { lost, trying, retry } = useLiveContext();
  return { lost, trying, retry };
}

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const { me } = useSignIn();
  const counts = useRef(new Map<string, number>());
  const [wanted, setWanted] = useState("[]");
  const [states, setStates] = useState<Record<string, unknown>>({});
  const [lost, setLost] = useState(false);
  const [trying, setTrying] = useState(false);
  /** Goes up to open the connection afresh. */
  const [attempt, setAttempt] = useState(0);
  const failures = useRef(0);

  const subscribe = useCallback((topic: string) => {
    const count = (by: number) => {
      const now = (counts.current.get(topic) ?? 0) + by;
      if (now) counts.current.set(topic, now);
      else counts.current.delete(topic);
      setWanted(JSON.stringify([...counts.current.keys()].sort()));
    };
    count(1);
    return () => count(-1);
  }, []);

  const retry = useCallback(() => {
    setTrying(true);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const topics: string[] = JSON.parse(wanted);
    // A topic nobody shows would be stale by the time somebody does.
    setStates((now) => Object.fromEntries(Object.entries(now).filter(([topic]) => topics.includes(topic))));
    if (topics.length === 0) return;

    const source = new EventSource(`${LIVE_PATH}?${new URLSearchParams(topics.map((topic) => ["on", topic]))}`);
    let silence: ReturnType<typeof setTimeout>;
    let again: ReturnType<typeof setTimeout>;
    let done = false;

    function heard() {
      clearTimeout(silence);
      silence = setTimeout(() => dropped(true), SILENCE_MS);
      failures.current = 0;
      setLost(false);
      setTrying(false);
    }

    /** One failure may be a blink; a second, or a long silence, is worth saying. */
    function dropped(silent = false) {
      source.close();
      clearTimeout(silence);
      setTrying(false);
      failures.current += silent ? 2 : 1;
      if (failures.current > 1) setLost(true);
      again = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
      // A sign-in that has ended also closes it. Asking tells the two apart, and raises the PIN sheet.
      call("GET", "/api/me").then(
        ({ status }) => {
          if (done || status !== 401) return;
          clearTimeout(again);
          failures.current = 0;
          setLost(false);
        },
        () => {},
      );
    }

    silence = setTimeout(() => dropped(true), SILENCE_MS);
    source.onmessage = (event) => {
      heard();
      const { topic, state } = JSON.parse(event.data) as LiveMessage;
      setStates((now) => ({ ...now, [topic]: state }));
    };
    source.addEventListener("ping", heard);
    source.onerror = () => dropped();
    return () => {
      done = true;
      source.close();
      clearTimeout(silence);
      clearTimeout(again);
    };
  }, [wanted, attempt, me.until]);

  // A phone that slept, or came back to the Wi-Fi, starts afresh rather than wait to find out.
  useEffect(() => {
    const awake = () => document.visibilityState === "visible" && setAttempt((n) => n + 1);
    document.addEventListener("visibilitychange", awake);
    window.addEventListener("online", awake);
    return () => {
      document.removeEventListener("visibilitychange", awake);
      window.removeEventListener("online", awake);
    };
  }, []);

  const value = useMemo(() => ({ subscribe, states, lost, trying, retry }), [subscribe, states, lost, trying, retry]);
  return <LiveContext value={value}>{children}</LiveContext>;
}
