import "server-only";
import { spawn, type ChildProcess } from "node:child_process";
import { ApiError } from "../http";
import { whenClosed, type Runtime } from "../runtime";
import type { SearchSettings } from "./settings";

/**
 * The two local models rule search uses, reached over HTTP:
 * - embeddings from Ollama (`POST /api/embed`, qwen3-embedding:0.6b);
 * - relevance scores (0–1) from the Qwen3-Reranker sidecar (`POST /rerank`,
 *   python/reranker.py), which the app starts on first use unless the runtime
 *   gives its URL.
 * Unreachable or failing models surface as 503 with a reason the Host can act on.
 */

/** L2-normalized embeddings of `texts`, one per text. */
export async function embed(rt: Runtime, texts: string[], settings: SearchSettings): Promise<Float32Array[]> {
  let response: Response;
  try {
    response = await fetch(new URL("/api/embed", rt.ollama), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: settings.embedModel, input: texts, keep_alive: settings.keepAlive }),
    });
  } catch {
    throw new ApiError(503, `Rule search needs Ollama: it isn't running at ${rt.ollama}`);
  }
  const body = (await response.json().catch(() => ({}))) as { embeddings?: number[][]; error?: string };
  if (!response.ok || !Array.isArray(body.embeddings) || body.embeddings.length !== texts.length) {
    throw new ApiError(503, `Ollama could not embed with ${settings.embedModel}: ${body.error ?? `status ${response.status}`}`);
  }
  return body.embeddings.map((v) => normalized(Float32Array.from(v)));
}

function normalized(v: Float32Array): Float32Array {
  const norm = Math.hypot(...v) || 1;
  return v.map((x) => x / norm);
}

// Reranks run one at a time: the model is small, but memory on the Host's laptop is not.
const queue = globalThis as { rerankQueue?: Promise<unknown> };

/** How well each document answers the Question, from 0 to 1. */
export function rerank(rt: Runtime, question: string, documents: string[]): Promise<number[]> {
  const run = (queue.rerankQueue ?? Promise.resolve()).catch(() => undefined).then(() => rerankNow(rt, question, documents));
  queue.rerankQueue = run;
  return run;
}

async function rerankNow(rt: Runtime, question: string, documents: string[]): Promise<number[]> {
  if (documents.length === 0) return [];
  const url = await rerankerUrl(rt);
  let response: Response;
  try {
    response = await fetch(new URL("/rerank", url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: question, documents }),
    });
  } catch {
    throw new ApiError(503, `Rule search needs the reranker: it isn't running at ${url}`);
  }
  const body = (await response.json().catch(() => ({}))) as { scores?: number[]; error?: string };
  if (!response.ok || !Array.isArray(body.scores) || body.scores.length !== documents.length) {
    throw new ApiError(503, `The reranker failed: ${body.error ?? `status ${response.status}`}`);
  }
  return body.scores;
}

/** Started sidecars, per runtime: the URL once it is ready. */
const sidecars = new WeakMap<Runtime, Promise<string>>();

/** How long the sidecar may take to load the model before giving up. */
const START_TIMEOUT_MS = 180_000;

function rerankerUrl(rt: Runtime): Promise<string> {
  if ("url" in rt.reranker) return Promise.resolve(rt.reranker.url);
  let started = sidecars.get(rt);
  if (!started) {
    started = startSidecar(rt, rt.reranker.command);
    sidecars.set(rt, started);
    // A sidecar that failed to start is tried again on the next search.
    started.catch(() => sidecars.delete(rt));
  }
  return started;
}

/**
 * Starts the reranker sidecar on a free port. It prints one JSON line,
 * `{"port": N}`, once the model is loaded and it is serving.
 */
function startSidecar(rt: Runtime, command: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    let child: ChildProcess;
    try {
      child = spawn(command[0], [...command.slice(1), "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      return reject(unavailable((error as Error).message));
    }
    const stop = () => child.kill();
    whenClosed(rt, stop);
    process.once("exit", stop);
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(unavailable("it took too long to start"));
    }, START_TIMEOUT_MS);
    timer.unref();
    child.stdout!.on("data", (chunk: Buffer) => {
      out += chunk.toString();
      const port = /\{"port":\s*(\d+)\}/.exec(out)?.[1];
      if (port) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${port}`);
      }
    });
    child.stderr!.on("data", (chunk: Buffer) => void (err = (err + chunk.toString()).slice(-2000)));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(unavailable(error.message));
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      process.off("exit", stop);
      // Exiting after it was ready: forget it, so the next search starts it again.
      if (sidecars.has(rt)) sidecars.delete(rt);
      reject(unavailable(err.trim().split("\n").at(-1) || `it exited (${code})`));
    });
  });
}

function unavailable(reason: string) {
  return new ApiError(503, `The reranker could not be started (run scripts/setup-python.sh): ${reason}`);
}
