// What a Rulebook's reading sends over the live connection.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { listen } from "./live.ts";
import { clock, freshDataDir, phone } from "./phone.ts";
import { attach, numbered, pdf, readingTable, rulebook } from "./rulebook.ts";

describe("a Rulebook being read, on a phone that is watching", () => {
  test("appears, counts down by itself, and ends up ready", async () => {
    const time = clock();
    const { server, maya, game } = await readingTable({ now: time.now, liveEveryMs: 20 });
    const gate = join(await freshDataDir(), "go");
    const dan = phone(server.url);
    await dan("POST", "/api/members", { name: "Dan", pin: "1234" });
    const theirs = await listen(dan, `documents:${game}`, "now-playing");
    await maya("POST", "/api/now-playing", { gameId: game });
    await theirs.state("now-playing", (state) => expect(state).toMatchObject({ hasRulebook: false }));

    await attach(maya, game, rulebook(numbered, { hold: gate, pages: 32 }));
    const first = await theirs.state(`documents:${game}`, ([document]) => expect(document).toMatchObject({ state: "reading", pages: 32 }));
    await theirs.state("now-playing", (state) => expect(state.hasRulebook).toBe(true));
    time.advance({ seconds: 60 });
    await theirs.state(`documents:${game}`, ([document]) => expect(document.secondsLeft).toBeLessThan(first[0].secondsLeft));

    writeFileSync(gate, "");
    await theirs.state(`documents:${game}`, ([document]) => expect(document.state).toBe("ready"));
  });

  test("a Rulebook that couldn't be read is none, for the Game on the table", async () => {
    const { maya, game } = await readingTable({ liveEveryMs: 20 });
    await maya("POST", "/api/now-playing", { gameId: game });
    await attach(maya, game, pdf({ error: "locked" }));
    const mine = await listen(maya, `documents:${game}`, "now-playing");
    await mine.state(`documents:${game}`, ([document]) => expect(document.state).toBe("failed"));
    await mine.state("now-playing", (state) => expect(state.hasRulebook).toBe(false));
  });
});
