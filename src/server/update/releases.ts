// The app's releases on GitHub, the one thing `gamenight update` needs the internet for.
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { Stop } from "../stop.ts";

export const RELEASES = "https://api.github.com/repos/shahafashash/boardgames-app/releases/latest";

export type Release = { tag: string; tarball: string };

const offline = () => new Stop("Couldn't reach GitHub. Connect to the internet, then type gamenight update again.");

/** The newest release, or nothing when none has been made. */
export async function latestRelease(url: string, signal: AbortSignal): Promise<Release | undefined> {
  const response = await fetch(url, {
    headers: { accept: "application/vnd.github+json", "user-agent": "game-night-companion" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  }).catch(() => {
    signal.throwIfAborted();
    throw offline();
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Stop(`GitHub answered ${response.status}. Try gamenight update again later.`);
  const { tag_name: tag, tarball_url: tarball } = (await response.json()) as { tag_name: string; tarball_url: string };
  // The tag names a folder, so nothing but a version number will do.
  if (!versionOf(tag)) throw new Stop(`The newest release is called "${tag}", which isn't a version number.`);
  return { tag, tarball };
}

export async function download(url: string, to: string, signal: AbortSignal) {
  try {
    const both = AbortSignal.any([signal, AbortSignal.timeout(10 * 60_000)]);
    const response = await fetch(url, { headers: { "user-agent": "game-night-companion" }, signal: both });
    if (!response.ok) throw new Error(`${response.status}`);
    await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(to), { signal: both });
  } catch {
    signal.throwIfAborted();
    throw new Stop("The download didn't finish. Check the internet, then type gamenight update again.");
  }
}

const versionOf = (tag: string) => tag.match(/^v?(\d+)\.(\d+)\.(\d+)$/)?.slice(1).map(Number);

export function newer(tag: string, than: string) {
  const [a, b] = [versionOf(tag)!, versionOf(than)!];
  const at = a.findIndex((part, i) => part !== b[i]);
  return at >= 0 && a[at]! > b[at]!;
}
