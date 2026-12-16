// Which copy of the app runs, and the switch from one to the next.
//
// `gamenight` is linked to the folder the Host cloned, and that folder is never changed by an
// update. Each update is a whole other copy under `<data folder>-app/versions/`, and `current.json`
// names the one to run. The launcher in the clone reads it, and never gets newer itself: the two
// files here, `current.json` and `switch.json`, must keep their shape.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Stop } from "../stop.ts";

export function installation(dataDir: string) {
  const home = `${dataDir}-app`;
  const file = (name: string) => join(home, name);
  const read = <T>(name: string) => (existsSync(file(name)) ? (JSON.parse(readFileSync(file(name), "utf8")) as T) : undefined);
  /** All at once: a reader finds the whole of the old file or the whole of the new one. */
  function write(name: string, value: unknown) {
    mkdirSync(home, { recursive: true });
    writeFileSync(file(`${name}.tmp`), JSON.stringify(value), { flush: true });
    renameSync(file(`${name}.tmp`), file(name));
  }

  const folder = (tag: string) => join(home, "versions", tag);
  /** The update in use, if the app has ever been updated. */
  const current = () => read<{ tag: string }>("current.json")?.tag;

  /**
   * Puts right a switch that was cut off partway (a flat battery, say): unless `current.json` got as
   * far as naming the new version, the saved data goes back where it was. Only renames.
   */
  function recover() {
    const cut = read<Switch>("switch.json");
    if (!cut) return;
    if (current() !== cut.tag) {
      // The converted copy is no longer beside the data, so it is what sits in the data's place.
      if (!existsSync(cut.converted) && existsSync(cut.kept) && existsSync(cut.data)) renameSync(cut.data, cut.converted);
      if (!existsSync(cut.data) && existsSync(cut.kept)) renameSync(cut.kept, cut.data);
    }
    rmSync(file("switch.json"));
  }

  return {
    home,
    folder,
    current,
    recover,

    /**
     * Makes `tag` the version that runs. With saved data, its converted copy takes the data's place
     * and the data as it was is kept beside it, both or neither.
     */
    switchTo(tag: string, saved?: Omit<Switch, "tag">) {
      if (saved) {
        write("switch.json", { tag, ...saved });
        renameSync(saved.data, saved.kept);
        renameSync(saved.converted, saved.data);
      }
      write("current.json", { tag });
      rmSync(file("switch.json"), { force: true });
    },

    /** Holds the installation for one update. Returns the way to let go. */
    lock() {
      mkdirSync(home, { recursive: true });
      refuseWhileUpdating(file("update.lock"));
      rmSync(file("update.lock"), { force: true });
      // "wx": of two updates started at the same moment, one fails here.
      writeFileSync(file("update.lock"), String(process.pid), { flag: "wx" });
      return () => rmSync(file("update.lock"), { force: true });
    },

    /** The folder to run the app from, when it isn't the clone's own. */
    toRun(): string | undefined {
      refuseWhileUpdating(file("update.lock"));
      recover();
      const tag = current();
      return tag === undefined ? undefined : folder(tag);
    },
  };
}

export type Switch = { tag: string; data: string; converted: string; kept: string };

function refuseWhileUpdating(lock: string) {
  if (!existsSync(lock)) return;
  const pid = Number(readFileSync(lock, "utf8"));
  if (!pid || pid === process.pid) return;
  try {
    process.kill(pid, 0);
  } catch {
    return; // Left behind by an update that was killed.
  }
  throw new Stop(`Game Night is being updated. Wait for that to finish.\nIf no update is running, delete ${lock}`);
}
