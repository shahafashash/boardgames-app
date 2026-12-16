"use client";
// A Game's documents as a phone sees them, kept current while one is being read.
import { useEffect, useState } from "react";
import type { RulebookDocument, UploadProblem } from "@/shared/rules";
import { call, SIGNED_OUT } from "../api";
import { useSignIn } from "../signed-in";

const WHILE_READING_MS = 2000;
/** Another phone may attach one at any time. */
const OTHERWISE_MS = 8000;

const unfinished = (document: RulebookDocument) => document.state === "waiting" || document.state === "reading";

/**
 * The Game's documents; undefined while loading. It asks again and again: the app's live
 * connection (#97) can take this hook's place. It asks at once when `changed` does.
 */
export function useDocuments(gameId: number, changed = 0) {
  const { me } = useSignIn();
  const [documents, setDocuments] = useState<RulebookDocument[]>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let gone = false;
    let busy = false;
    async function look() {
      let soon = busy;
      try {
        const { status, body } = await call<{ documents: RulebookDocument[] }>("GET", `/api/rulebooks?game=${gameId}`);
        if (gone || status !== 200) return; // Signed out: signing in again starts this afresh.
        setDocuments(body.documents);
        soon = busy = body.documents.some(unfinished);
      } catch {
        // Out of reach: what is shown stays, and it goes on asking.
      }
      if (!gone) timer = setTimeout(look, soon ? WHILE_READING_MS : OTHERWISE_MS);
    }
    void look();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [gameId, changed, me.until]);
  return documents;
}

/** A rejected promise means the laptop couldn't be reached. */
async function send<T>(path: string, file: File) {
  const response = await fetch(`${path}name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: file,
  });
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  const body = (await response.json()) as T & Partial<UploadProblem>;
  return { status: response.status, ...body };
}

/** Sends a PDF to be read. */
export const sendPdf = (gameId: number, file: File) => send<{ document?: RulebookDocument }>(`/api/rulebooks?game=${gameId}&`, file);

/** Sends a PDF to be read before its Game is in the Library. */
export const sendDraft = (file: File) => send<{ draft?: string }>("/api/rulebooks/draft?", file);

/** Why a PDF wasn't taken. */
export const notTaken = (file: File, problem?: UploadProblem["problem"]) =>
  problem === "not-a-pdf"
    ? `${file.name} isn't a PDF. Take it out and choose the PDF.`
    : problem === "too-big"
      ? `${file.name} is too big for the laptop to take.`
      : problem === "game-gone"
        ? "This Game has been removed."
        : "The laptop didn't take that. Try again.";
