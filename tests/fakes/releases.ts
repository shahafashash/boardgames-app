// A fake GitHub, and releases to put on it. A release is this repository's own server code, packed
// as GitHub packs a tag, with whatever a test changes in it. Only npm and Next are stood in for.
import { execFileSync } from "node:child_process";
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The source as written: in Stryker's sandbox, not its rewritten copy, which `edit` couldn't change.
const repo = fileURLToPath(new URL("../..", import.meta.url)).replace(/\.stryker-tmp\/[^/]+\//, "");

/** The app's own files, without what npm and the build add. */
export async function copyApp(to: string, version = "0.1.0") {
  for (const part of ["bin", "src/server", "src/shared"]) await cp(join(repo, part), join(to, part), { recursive: true });
  await writeFile(join(to, "package.json"), JSON.stringify({ type: "module", version, scripts: {} }));
}

/** What the fake npm does in a release's folder, instead of installing and building. */
export type Npm = {
  fail?: "ci" | "run build" | "run setup:docling";
  /** Never finishes this step. */
  hang?: "ci" | "run build";
  /** The stand-in for Next can't prepare the pages, or serves this status. */
  pages?: "broken" | number;
};

const npmScript = `#!${process.execPath}
const fs = require("node:fs");
const step = process.argv.slice(2).join(" ");
const does = fs.existsSync("fake-npm.json") ? JSON.parse(fs.readFileSync("fake-npm.json", "utf8")) : {};
fs.appendFileSync(process.env.FAKE_LOG, "npm " + step + " " + (process.env.NODE_ENV || "") + "\\n");
if (does.hang === step) { fs.writeFileSync(process.env.FAKE_LOG + ".hung", String(process.pid)); setInterval(() => {}, 1000); }
else if (does.fail === step) { console.error("fake npm could not " + step); process.exit(1); }
else if (step === "ci") {
  fs.mkdirSync("node_modules/next", { recursive: true });
  fs.writeFileSync("node_modules/next/package.json", JSON.stringify({ name: "next", type: "module", exports: "./index.js" }));
  const status = typeof does.pages === "number" ? does.pages : 200;
  const prepare = does.pages === "broken" ? "throw new Error('no pages')" : "";
  fs.writeFileSync("node_modules/next/index.js", "export default ({ dev, dir }) => dev !== false || !dir ? null : ({ prepare: async () => {" + prepare + "}, getRequestHandler: () => (req, res) => res.writeHead(" + status + ").end('page') });");
} else if (step === "run build") {
  fs.mkdirSync(".next", { recursive: true });
  fs.writeFileSync(".next/BUILD_ID", "fake");
}
`;

/** Puts a fake npm beside the other stand-ins on PATH. */
export async function fakeNpm(dir: string) {
  await writeFile(join(dir, "npm"), npmScript);
  await chmod(join(dir, "npm"), 0o755);
}

export type Release = {
  tag: string;
  npm?: Npm;
  /** Changes to the release's files: each takes a file's text and gives the new one. */
  edit?: Record<string, (text: string) => string>;
};

async function pack({ tag, npm, edit = {} }: Release) {
  const dir = await mkdtemp(join(tmpdir(), "gamenight-release-"));
  const top = join(dir, `boardgames-app-${tag}`);
  await copyApp(top, tag.replace(/^v/, ""));
  if (npm) await writeFile(join(top, "fake-npm.json"), JSON.stringify(npm));
  for (const [path, change] of Object.entries(edit)) {
    const file = join(top, path);
    await mkdir(dirname(file), { recursive: true });
    const before = await readFile(file, "utf8").catch(() => "");
    const after = change(before);
    if (after === before) throw new Error(`The release's ${path} wasn't changed`);
    await writeFile(file, after);
  }
  execFileSync("/usr/bin/tar", ["-czf", join(dir, "release.tar.gz"), "-C", dir, `boardgames-app-${tag}`]);
  const packed = await readFile(join(dir, "release.tar.gz"));
  await rm(dir, { recursive: true, force: true });
  return packed;
}

/** GitHub's "latest release" and its downloads. */
export async function fakeGitHub() {
  let latest: { tag: string; packed: Buffer } | undefined;
  let answer: number | undefined;
  let cut = false;
  let broken = false;
  let held: { path: string; asked: () => void } | undefined;
  const server = createHttpServer((req, res) => {
    if (req.url === held?.path) return held!.asked(); // Never answered.
    // GitHub refuses a caller that doesn't say who it is.
    if (req.headers["user-agent"] !== "game-night-companion") return void res.writeHead(403).end("{}");
    if (answer) return void res.writeHead(answer).end("{}");
    if (!latest) return void res.writeHead(404).end("{}");
    if (req.url === "/latest")
      return void res.end(JSON.stringify({ tag_name: latest.tag, tarball_url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/tarball` }));
    if (broken) return void res.writeHead(500).end(latest.packed);
    if (!cut) return void res.end(latest.packed);
    // The connection drops partway through.
    res.writeHead(200, { "content-length": latest.packed.length });
    res.write(latest.packed.subarray(0, 100), () => res.destroy());
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/latest`,
    async publish(release: Release) {
      latest = { tag: release.tag, packed: await pack(release) };
    },
    /** A tag with no files behind it, for tags that must be refused before any download. */
    name: (tag: string) => void (latest = { tag, packed: Buffer.from("not a tarball") }),
    respond: (status: number) => void (answer = status),
    /** Leaves a path unanswered, and settles when it is asked for. */
    hold: (path: string) => new Promise<void>((asked) => (held = { path, asked })),
    breakDownloads: () => void (broken = true),
    cutDownloads: () => void (cut = true),
    close: () => new Promise((resolve) => (server.closeAllConnections(), server.close(resolve))),
  };
}

export async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
