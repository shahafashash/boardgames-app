// Runs the Question test set through the app's own API with the real models: `npm run eval`.
// Everything it writes holds Rulebook words, so it goes outside the repository.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { startServer } from "../src/server/app.ts";
import type { Chat, Question } from "../src/shared/chats.ts";
import type { RuleWithBook } from "../src/shared/rules.ts";
import { score, tally, type Cited, type Grade } from "./score.ts";
import { readTestSet, select, type Row } from "./test-set.ts";

const HELP = `npm run eval -- [--only S01,W07] [--out <folder>] [--rulebooks <folder>] [--verdict-last] [--resume] [--score]

Asks the rows of evals/question-test-set.md and scores them. It needs mains power, Ollama with its
models, and the set-up reader and reranker. --score only scores what <folder> already holds, with the
grader's grades.json: { "S01": { "right": false, "why": "..." } }.`;

/** The Game each part of the set asks about, and the documents it is answered from. */
const GAMES: Record<string, { players: [number, number]; documents: [name: string, file: string][] }> = {
  "Slay the Spire": { players: [1, 4], documents: [["Rulebook", "slay-the-spire/Slay_the_Spire_-_Rulebook_v2.30_Reprint_Web.pdf"]] },
  Wingspan: { players: [1, 5], documents: [["Rulebook", "wingspan/rulebook-r24.pdf"]] },
  Root: {
    players: [2, 4],
    documents: [
      ["Law of Root", "root/rulebook-law-of-root-2025-10.pdf"],
      ["Learning to Play", "root/learn-to-play-2020-10-15.pdf"],
    ],
  },
  Codenames: { players: [2, 8], documents: [["Rulebook", "codenames/rulebook-v30.pdf"]] },
};

/** Reading a long document, or one answer: longer than this and something is wrong. */
const READ_MS = 20 * 60 * 1000;
const ANSWER_MS = 8 * 60 * 1000;

const { values } = parseArgs({
  options: {
    only: { type: "string", default: "" },
    out: { type: "string", default: join(homedir(), "Library", "Caches", "gamenight-eval") },
    rulebooks: { type: "string", default: new URL("../rulebooks", import.meta.url).pathname },
    "verdict-last": { type: "boolean", default: false },
    resume: { type: "boolean", default: false },
    score: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

type Result = { question: Question; kind: string; found: Cited[]; cites: Cited[] };

const out = resolve(values.out);
const resultsFile = join(out, "results.json");
const readJson = async <T>(file: string, otherwise: T) => (existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as T) : otherwise);

async function report(rows: Row[]) {
  const results = await readJson<Record<string, Result>>(resultsFile, {});
  const grades = await readJson<Record<string, Grade>>(join(out, "grades.json"), {});
  const scores = rows.map((row) => score(row, results[row.id], grades[row.id]));
  const mark = (yes: boolean) => (yes ? "yes" : "-");
  console.log("\nID      pass  kind          found cited graded");
  for (const one of scores) {
    const kind = results[one.id]?.kind ?? "not run";
    console.log(
      `${one.id.padEnd(7)} ${(one.pass ? "PASS" : "FAIL").padEnd(5)} ${kind.padEnd(13)} ${mark(one.found).padEnd(5)} ${mark(one.cited).padEnd(5)} ${mark(one.graded)}${one.proposed ? "  (proposed)" : ""}`,
    );
  }
  const { answerable, declined, ungraded } = tally(scores);
  const share = ({ passed, of }: { passed: number; of: number }) => `${passed}/${of} (${of ? Math.round((100 * passed) / of) : 0}%)`;
  console.log(`\nCorrect and cited: ${share(answerable)}. Correctly declined: ${share(declined)}. The bar is 80% for each.`);
  if (ungraded) console.log(`${ungraded} rows are not graded: they count as right wherever the kind and citation are, so this is an upper bound.`);
}

/** Calls of one phone, signed in as the tester. */
function phone(url: string) {
  let cookie = "";
  async function send(method: string, path: string, body?: unknown, type = "application/json") {
    const response = await fetch(url + path, {
      method,
      headers: { ...(body === undefined ? {} : { "content-type": type }), ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body),
    });
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${text}`);
    return (text ? JSON.parse(text) : {}) as any;
  }
  /** Waits for a Question to end, hearing its Chat as a phone does. */
  async function answered(chatId: number, questionId: number): Promise<Question> {
    const stop = new AbortController();
    const response = await fetch(`${url}/api/live?on=chat:${chatId}`, { headers: { cookie }, signal: AbortSignal.any([stop.signal, AbortSignal.timeout(ANSWER_MS)]) });
    let buffer = "";
    const text = new TextDecoder();
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      const blocks = (buffer += text.decode(chunk, { stream: true })).split("\n\n");
      buffer = blocks.pop()!;
      for (const block of blocks) {
        const data = /^data: (.*)$/m.exec(block)?.[1];
        const chat = data ? (JSON.parse(data) as { state?: Chat }).state : undefined;
        const question = chat?.questions?.find((one) => one.id === questionId);
        if (question && ["answered", "stopped", "failed"].includes(question.state)) {
          stop.abort();
          return question;
        }
      }
    }
    throw new Error(`The Chat ${chatId} went quiet.`);
  }
  return Object.assign(send, { answered });
}

async function open(dataDir: string) {
  const server = await startServer({ dataDir, host: "127.0.0.1", port: 0, verdictLast: values["verdict-last"] });
  return { server, send: phone(server.url) };
}

async function signIn(send: ReturnType<typeof phone>) {
  const [member] = (await send("GET", "/api/members")).members as { id: number }[];
  if (member) await send("POST", "/api/sign-ins", { memberId: member.id, pin: "4711" });
  else await send("POST", "/api/members", { name: "Tester", pin: "4711" });
}

/** A data folder with every Game's documents read, made once and copied for each run. */
async function seed(games: string[]) {
  const dir = join(out, "seed");
  await mkdir(dir, { recursive: true });
  const { server, send } = await open(dir);
  try {
    await signIn(send);
    for (const name of games) {
      const { players, documents } = GAMES[name]!;
      const has = (await send("GET", "/api/games")).games.find((one: { name: string }) => one.name === name);
      const gameId: number = has?.id ?? (await send("POST", "/api/games", { name, minPlayers: players[0], maxPlayers: players[1] })).game.id;
      const books = async () => (await send("GET", `/api/rulebooks?game=${gameId}`)).documents as { id: number; name: string; state: string }[];
      for (const [title, file] of documents) {
        if ((await books()).some((one) => one.name === title)) continue;
        console.log(`Reading ${name}: ${title}`);
        const pdf = await readFile(join(values.rulebooks, file));
        await send("POST", `/api/rulebooks?game=${gameId}&name=${encodeURIComponent(`${title}.pdf`)}`, pdf, "application/pdf");
      }
      const started = Date.now();
      for (;;) {
        const all = await books();
        const failed = all.find((one) => one.state === "failed");
        if (failed) throw new Error(`${name}: ${failed.name} could not be read.`);
        // One with no numbered clauses waits for its outline: the guess is taken.
        for (const one of all.filter((one) => one.state === "check")) await send("POST", "/api/rulebooks/outline", { id: one.id });
        if (all.every((one) => one.state === "ready")) break;
        if (Date.now() - started > READ_MS) throw new Error(`Reading ${name} took too long.`);
        await new Promise((done) => setTimeout(done, 2000));
      }
    }
  } finally {
    await server.close();
  }
  return dir;
}

async function run(rows: Row[]) {
  if (!execFileSync("pmset", ["-g", "batt"], { encoding: "utf8" }).includes("AC Power")) throw new Error("The test set needs mains power.");
  await mkdir(out, { recursive: true });
  const results = values.resume ? await readJson<Record<string, Result>>(resultsFile, {}) : {};
  const games = [...new Set(rows.map((row) => row.game))];
  const unknown = games.find((name) => !GAMES[name]);
  if (unknown) throw new Error(`No documents are named for ${unknown}.`);

  const dataDir = await mkdtemp(join(tmpdir(), "gamenight-eval-"));
  try {
    await cp(await seed(games), dataDir, { recursive: true });
    const { server, send } = await open(dataDir);
    try {
      await signIn(send);
      const ids = new Map(((await send("GET", "/api/games")).games as { id: number; name: string }[]).map((game) => [game.name, game.id]));
      const rules = new Map<number, Cited>();
      /** A found Rule with the headings it sits under, and every page it is printed on. */
      const ruleOf = async (id: number): Promise<Cited> => {
        if (!rules.has(id)) {
          const { rule, book } = (await send("GET", `/api/rules/rule?id=${id}`)) as RuleWithBook;
          const pages = [...new Set([rule.page, ...rule.areas.map((area) => area.page)])];
          rules.set(id, { book: book.name, number: rule.number, title: rule.title, headings: rule.path.map((h) => h.title), pages });
        }
        return rules.get(id)!;
      };
      const asked = new Map<string, { chatId: number; questionId: number }>();
      for (const row of rows) {
        const before = row.follows ? asked.get(row.follows) : undefined;
        // A Thread is asked again whole: its first Question has to be in this run's Chats.
        const needed = rows.some((one) => one.follows === row.id && !results[one.id]);
        if (results[row.id] && !needed) continue;
        const gameId = ids.get(row.game)!;
        const body = { gameId, text: row.question, ...(before ? { chatId: before.chatId, follows: before.questionId } : { fresh: true }) };
        const made = (await send("POST", "/api/questions", body)) as { chatId: number; questionId: number };
        asked.set(row.id, made);
        const question = await send.answered(made.chatId, made.questionId);
        const found = await Promise.all(question.found.map((one) => ruleOf(one.id)));
        const cites = await Promise.all(question.found.filter((one) => question.answer?.cites.includes(one.id)).map((one) => ruleOf(one.id)));
        results[row.id] = { question, kind: question.answer?.kind ?? question.state, found, cites };
        await writeFile(resultsFile, JSON.stringify(results, null, 2));
        const answer = question.answer;
        console.log(`${row.id}: ${results[row.id]!.kind} ${answer?.verdict ?? ""} [${cites.map((one) => one.number ?? `p${one.pages[0]} ${one.title}`).join("; ")}]`);
      }
    } finally {
      await server.close();
    }
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
}

if (values.help) console.log(HELP);
else {
  const all = readTestSet(await readFile(new URL("question-test-set.md", import.meta.url), "utf8"));
  const rows = select(all, values.only.split(",").filter(Boolean));
  if (!values.score) await run(rows);
  await report(rows);
}
