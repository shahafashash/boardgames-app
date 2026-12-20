// Stands in for tools/rerank.py at its process boundary: it says it is ready, then scores each
// passage by the share of the Question's words it has. A Question says how to misbehave:
// "[rerank:crash]" ends the process, "[rerank:silent]" never answers, "[rerank:reverse]" likes best what has the fewest of the Question's words.
// Never imported by the app.
import { createInterface } from "node:readline";

const say = (message) => process.stdout.write(JSON.stringify(message) + "\n");
const words = (text) => new Set((text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).map((word) => word.replace(/s$/, "")));

say({ ready: true });
for await (const line of createInterface({ input: process.stdin })) {
  const { id, query, docs } = JSON.parse(line);
  if (query.includes("[rerank:crash]")) process.exit(1);
  if (query.includes("[rerank:silent]")) continue;
  const wanted = [...words(query)];
  process.stdout.write("Some library's warning\n");
  const reverse = query.includes("[rerank:reverse]");
  const share = (doc) => wanted.filter((word) => words(doc).has(word)).length / (wanted.length || 1);
  say({ id, scores: docs.map((doc, at) => (reverse ? at : share(doc))) });
}
