import "server-only";
import { isRunning, runtime, type Runtime } from "./runtime";

/**
 * The model queue: the Host's laptop runs one answer at a time, so work that
 * calls the answer model (answering a Question, from its rule search to its
 * last word; drawing a Sketch) waits its turn here. Every change is pushed to
 * all phones as `queue` → `{ queue: { running, waiting } }`, so anyone can see
 * whose Question is being answered and whose are "waiting…".
 */

/** What phones are told about one piece of queued work. */
export type QueueItem = {
  /** Answering the Question, or drawing the Sketch for its answer. */
  work: "answer" | "sketch";
  /** The Question the work is for. */
  question: number;
  gameId: number;
  game: string;
  member: string;
  text: string;
};

export type QueueView = { running: QueueItem | null; waiting: QueueItem[] };

type Queue = { running: QueueItem | null; waiting: QueueItem[]; tail: Promise<unknown> };

// One queue per running server (a test app's runtime gets its own).
const queues = new WeakMap<Runtime, Queue>();

function queueOf(rt: Runtime): Queue {
  let queue = queues.get(rt);
  if (!queue) {
    queue = { running: null, waiting: [], tail: Promise.resolve() };
    queues.set(rt, queue);
  }
  return queue;
}

export function currentQueue(): QueueView {
  const { running, waiting } = queueOf(runtime());
  return { running, waiting: [...waiting] };
}

/** How many pieces of work run before this Question's (0 = it is running), or null if it isn't queued. */
export function placeInQueue(question: number): number | null {
  const { running, waiting } = queueOf(runtime());
  const answering = (item: QueueItem) => item.work === "answer" && item.question === question;
  if (running && answering(running)) return 0;
  const i = waiting.findIndex(answering);
  return i < 0 ? null : i + (running ? 1 : 0);
}

/** Run `work` when the model is free, after everything queued before it. */
export function inModelQueue<T>(item: QueueItem, work: () => Promise<T>): Promise<T> {
  const rt = runtime();
  const queue = queueOf(rt);
  queue.waiting.push(item);
  changed(rt, queue);
  const run = queue.tail.then(async () => {
    queue.waiting.splice(queue.waiting.indexOf(item), 1);
    queue.running = item;
    changed(rt, queue);
    try {
      return await work();
    } finally {
      queue.running = null;
      changed(rt, queue);
    }
  });
  queue.tail = run.catch(() => undefined);
  return run;
}

function changed(rt: Runtime, queue: Queue) {
  if (!isRunning(rt)) return; // the server stopped meanwhile
  rt.live.publish("queue", { queue: { running: queue.running, waiting: [...queue.waiting] } });
}
