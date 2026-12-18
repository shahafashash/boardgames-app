"use client";
// Which Chat is open. It is in the page's address (?chat=…&of=…), so a phone's way back closes it,
// and coming back from a cited Rule finds it open again.
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { call } from "../api";

/** A Chat's id; "tonight" is the one to carry on with, "new" none yet. */
export type ChatRef = number | "tonight" | "new";
export type OpenChat = { gameId: number; chat: ChatRef };

export function useOpenChat(): OpenChat | null {
  const query = useSearchParams();
  const gameId = Number(query.get("of"));
  const chat = query.get("chat");
  if (!gameId || !chat) return null;
  return { gameId, chat: chat === "tonight" || chat === "new" ? chat : Number(chat) };
}

/** What is typed about each Game and not yet asked, so closing a Chat loses nothing. */
const drafts = new Map<number, string>();
const typed = new Set<() => void>();

export function setDraft(gameId: number, text: string) {
  drafts.set(gameId, text);
  for (const heard of typed) heard();
}

/** The same in every field that shows it, however often the Chat around it is redrawn. */
export const useDraft = (gameId: number) =>
  useSyncExternalStore(
    (changed) => {
      typed.add(changed);
      return () => void typed.delete(changed);
    },
    () => drafts.get(gameId) ?? "",
    () => "",
  );
/** The answer the Chat about to open should show, rather than where it was left. */
let wanted = 0;
const asking = new Set<() => void>();
export function showAnswer(questionId: number) {
  wanted = questionId;
  for (const heard of asking) heard();
}
export const useWanted = () =>
  useSyncExternalStore(
    (changed) => {
      asking.add(changed);
      return () => void asking.delete(changed);
    },
    () => wanted,
    () => 0,
  );

/** Where each Chat was left, so coming back to it lands there. */
export const places = new Map<number, number>();

/** How many entries opening a Chat has added to the history. */
let pushed = 0;

const address = (change: (query: URLSearchParams) => void) => {
  const url = new URL(window.location.href);
  change(url.searchParams);
  return url.pathname + url.search;
};

export function openChat(gameId: number, chat: ChatRef = "tonight", draft?: string) {
  if (draft !== undefined) setDraft(gameId, draft);
  const next = address((query) => {
    query.set("of", String(gameId));
    query.set("chat", String(chat));
  });
  if (new URL(window.location.href).searchParams.has("chat")) window.history.replaceState(null, "", next);
  else {
    pushed += 1;
    window.history.pushState(null, "", next);
  }
}

export function closeChat() {
  if (pushed > 0) {
    pushed -= 1;
    return window.history.back();
  }
  window.history.replaceState(
    null,
    "",
    address((query) => {
      query.delete("of");
      query.delete("chat");
    }),
  );
}

/** Asks. Undefined when the laptop couldn't be reached; otherwise its status and the Chat it went to. */
export async function ask(body: { gameId: number; text: string; chatId?: number; fresh?: boolean; follows?: number; expansions?: number[] }) {
  try {
    const { status, body: said } = await call<{ chatId?: number; problem?: string }>("POST", "/api/questions", body);
    return { status, ...said };
  } catch {
    return undefined;
  }
}

/** Ends an answer being written; it keeps what is written. A Question that has just ended needs nothing. */
export const stopQuestion = (questionId: number) => call("POST", "/api/questions/stop", { questionId }).catch(() => {});

/** Takes a Question back from the line, before the model has begun on it. */
export const takeBack = (questionId: number) => call("POST", "/api/questions/cancel", { questionId }).catch(() => {});

const WIDE = "(min-width: 1024px)";

/** A laptop's width, where a Chat is in the dock; a phone's, where it rises over the screen. */
export const useWide = () =>
  useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
