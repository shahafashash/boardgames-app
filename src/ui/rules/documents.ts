"use client";
// A Game's documents as a phone sees them, kept current while one is being read.
import type { DocumentKind, RulebookDocument, UploadProblem } from "@/shared/rules";
import { SIGNED_OUT } from "../api";
import { useLive } from "../live";

/** The Game's documents, kept current over the live connection; undefined while loading. */
export const useDocuments = (gameId: number) => useLive<RulebookDocument[]>(`documents:${gameId}`);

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

/** Sends a PDF to be read. With no `expansionId` said, a newer copy stays whose the old one was. */
export const sendPdf = (gameId: number, file: File, kind: DocumentKind, { replaces, expansionId }: { replaces?: number; expansionId?: number | null } = {}) =>
  send<{ document?: RulebookDocument }>(
    `/api/rulebooks?game=${gameId}&kind=${kind}&${replaces ? `replaces=${replaces}&` : ""}${expansionId === undefined ? "" : `expansion=${expansionId ?? 0}&`}`,
    file,
  );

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
        : problem === "document-gone"
          ? "The document you're replacing has been removed."
        : problem === "expansion-gone"
          ? "That Expansion has been removed. Choose again."
        : "The laptop didn't take that. Try again.";
