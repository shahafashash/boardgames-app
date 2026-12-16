// The Mac's own programs the command runs, faked as scripts on PATH that note what they were asked.
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const fakeOllamaFile = fileURLToPath(new URL("./ollama.ts", import.meta.url));

/** `open` returns at once; the others run until they are stopped, as the real ones do. */
const scripts = {
  open: "",
  caffeinate: "exec /bin/sleep 600",
  "dns-sd": "exec /bin/sleep 600",
  ollama: `exec "${process.execPath}" "${fakeOllamaFile}" "$@"`,
};
export type Tool = keyof typeof scripts;

export async function fakeTools(installed: Tool[] = ["open", "caffeinate", "dns-sd"]) {
  const dir = await mkdtemp(join(tmpdir(), "gamenight-tools-"));
  const log = join(dir, "log");
  await writeFile(log, "");
  for (const tool of installed) {
    await writeFile(join(dir, tool), `#!/bin/sh\necho "$$ ${tool} $*" >> "${log}"\n${scripts[tool]}\n`);
    await chmod(join(dir, tool), 0o755);
  }
  const lines = async () => (await readFile(log, "utf8")).split("\n").filter(Boolean);
  /** The runs of a tool: its process id and arguments. */
  const runs = async (tool: Tool) =>
    (await lines()).flatMap((line) => {
      const [, pid, name, args] = line.match(/^(\d+) (\S+) ?(.*)$/) ?? [];
      return name === tool ? [{ pid: Number(pid), args: args! }] : [];
    });
  return { env: { PATH: dir, FAKE_LOG: log }, lines, runs, remove: () => rm(dir, { recursive: true, force: true }) };
}

export function running(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
