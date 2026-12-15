// The model's guards (src/server/guards/) are held to a higher mutation score than the rest.
// Run after Stryker; passes while there are no guards yet.
import { readFileSync } from "node:fs";

const TARGET = 90;
const { files } = JSON.parse(readFileSync("reports/mutation/mutation.json", "utf8"));
const mutants = Object.entries(files)
  .filter(([file]) => file.startsWith("src/server/guards/"))
  .flatMap(([, result]) => result.mutants);
const detected = mutants.filter((m) => m.status === "Killed" || m.status === "Timeout").length;
const valid = detected + mutants.filter((m) => m.status === "Survived" || m.status === "NoCoverage").length;

if (valid === 0) console.log("Model guards: none yet.");
else {
  const score = (100 * detected) / valid;
  console.log(`Model guards: ${score.toFixed(2)}% (needs ${TARGET}%).`);
  if (score < TARGET) process.exit(1);
}
