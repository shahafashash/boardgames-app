"use client";
// A Game's documents as a phone sees them, kept current while one is being read.
import type { RulebookDocument, UploadProblem } from "@/shared/rules";
import { SIGNED_OUT } from "../api";
import { useLive } from "../live";

/** The Game's documents, kept current over the live connection; undefined while loading. */
export const useDocuments = (gameId: number) => useLive<RulebookDocument[]>(`documents:${gameId}`);

/** Sends a PDF to be read. A rejected promise means the laptop couldn't be reached. */
export async function sendPdf(gameId: number, file: File) {
  const response = await fetch(`/api/rulebooks?game=${gameId}&name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: file,
  });
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  const body = (await response.json()) as { document?: RulebookDocument } & Partial<UploadProblem>;
  return { status: response.status, ...body };
}
