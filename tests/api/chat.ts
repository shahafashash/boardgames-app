// Phones asking about a made-up Game, with a fake model and a fake reranker at their own boundaries.
import { onTestFinished, vi, expect } from "vitest";
import type { ServerOptions } from "../../src/server/app.ts";
import type { Chat, Question } from "../../src/shared/chats.ts";
import { fakeOllama } from "../fakes/ollama.ts";
import { listen } from "./live.ts";
import { fakeReranker } from "./phone.ts";
import { attach, heading, item, readingTable, read, rulebook, type Phone } from "./rulebook.ts";

export { fakeReranker };

export const MODELS = { model: "gemma4:12b", embedModel: "qwen3-embedding:0.6b" };

/** A Law of a made-up Game, with a clause that refers to another and a faction of its own. */
export const law = [
  heading("1. Golden Rules"),
  item("1.1 Precedence. A card beats this book when they disagree.", { marker: "" }),
  heading("2. The Burrow"),
  item("2.1 Acorns. An acorn pays for one dig and no more."),
  item("2.2 Digging. Dig once a turn, under your own burrows."),
  item("2.3 Rulers. Whoever has the most moles in a burrow rules it; a tie means nobody rules it."),
  heading("3. The Badger Clan"),
  item("3.1 Stubborn. Badgers rule a tied burrow, as an exception to 2.3 above."),
];

export type ModelOptions = Parameters<typeof fakeOllama>[0];

export async function askingTable({ model, lines = law, ...options }: { model?: ModelOptions; lines?: typeof law } & Partial<ServerOptions> = {}) {
  const ollama = await fakeOllama(model);
  onTestFinished(() => void ollama.close());
  const table = await readingTable({ ollama: { url: ollama.url, models: MODELS }, reranker: fakeReranker, liveEveryMs: 20, ...options, limits: { fused: 0, ...options.limits } }); // The searches' own best join only where a test asks for them.
  if (lines.length) {
    await attach(table.maya, table.game, rulebook(lines));
    await read(table.maya, table.game);
  }
  return { ...table, ollama };
}

export const ask = (who: Phone, gameId: number, text: string, more: Record<string, unknown> = {}) => who("POST", "/api/questions", { gameId, text, ...more });

const ended = ["answered", "stopped", "failed"];

/** Waits for a Chat's last Question to end, hearing it as a phone does, and gives it. */
export async function answered(who: Phone, chatId: number): Promise<Question> {
  const heard = await listen(who, `chat:${chatId}`);
  const chat = await heard.state<Chat>(`chat:${chatId}`, (chat) => expect(ended).toContain(chat.questions.at(-1)!.state));
  heard.stop();
  return chat.questions.at(-1)!;
}

export async function askAndHear(who: Phone, gameId: number, text: string, more: Record<string, unknown> = {}) {
  const asked = await ask(who, gameId, text, more);
  expect(asked.status).toBe(201);
  return answered(who, asked.body.chatId);
}
