import { describe, expect, test } from "vitest";
import { phone } from "./phone.ts";
import { attach, numbered, pdf, read, readingTable, rulebook } from "./rulebook.ts";

const add = async (who: ReturnType<typeof phone>, name: string) => (await who("POST", "/api/games", { name, minPlayers: 2, maxPlayers: 4 })).body.game.id as number;
const withRulebook = async (who: ReturnType<typeof phone>) => (await who("GET", "/api/rulebooks/games")).body.games;

describe("which Games have a Rulebook", () => {
  test("those with a document, each once", async () => {
    const { maya, game } = await readingTable();
    const azul = await add(maya, "Azul");
    await add(maya, "Catan");
    expect(await withRulebook(maya)).toEqual([]);

    await attach(maya, azul, rulebook(numbered));
    await attach(maya, game, rulebook(numbered));
    await attach(maya, game, rulebook(numbered), "Errata.pdf");

    expect(await withRulebook(maya)).toEqual([game, azul]);
    await read(maya, game);
    await read(maya, azul);
  });

  test("not one whose only document couldn't be read", async () => {
    const { maya, game } = await readingTable();

    await attach(maya, game, pdf({ error: "locked" }));
    await read(maya, game);

    expect(await withRulebook(maya)).toEqual([]);
  });

  test("only to a signed-in phone", async () => {
    const { server } = await readingTable();

    expect((await phone(server.url)("GET", "/api/rulebooks/games")).status).toBe(401);
  });
});
