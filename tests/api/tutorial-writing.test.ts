// What the model is asked for a Tutorial, and when one is written, waited for or given up.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import type { Tutorial } from "../../src/shared/tutorials.ts";
import { fakeOllama, type ChatBody } from "../fakes/ollama.ts";
import { MODELS } from "./chat.ts";
import { clock, freshDataDir } from "./phone.ts";
import { attach, heading, item, read, readingTable, rulebook, type Phone } from "./rulebook.ts";

const rule = (number: string, title: string, words = `The rule about ${title.toLowerCase()} has words enough.`) => item(`${number} ${title}. ${words}`);
const book = [
  heading("1. Setup"),
  rule("1.1", "Burrows"),
  rule("1.2", "Acorns"),
  heading("2. Player Turn"),
  ...["Digging", "Paying", "Resting", "Peeking", "Hiding", "Waving", "Napping", "Humming"].map((title, i) => rule(`2.${i + 1}`, title)),
];

const lesson = (title: string, kind: string, ...rules: number[]) => ({ title, teaches: `${title} well`, kind, rules });
const plan = { goal: "Win.", lessons: [lesson("One", "overview", 9), lesson("Two", "setup", 1, 2), lesson("Three", "turn", 3), lesson("Four", "concept", 6), lesson("Five", "end", 10)] };
const written = { steps: [{ say: "First.", cites: [1] }, { say: "Second.", cites: [1] }], try_it: "", check: { question: "Which?", choices: ["Red", "Blue", "Green"], answer: "Blue", why: "", cites: [1] }, not_covered: "" };
const round = { title: "Round", steps: [{ label: "Dig", rule: 1 }, { label: "Pay", rule: 2 }], ends_when: "" };
const kindOf = (body: ChatBody) => (body.format.properties.lessons ? "plan" : body.format.properties.check ? "lesson" : "round");
const usual = (body: ChatBody) => ({ plan, lesson: written, round })[kindOf(body)] as object;

const gate = () => {
  let open = () => {};
  const shut = new Promise<void>((resolve) => (open = resolve));
  return { open, shut };
};

async function table(write: (body: ChatBody) => object | string | Promise<object | string> = usual, options: Parameters<typeof readingTable>[0] = {}) {
  const ollama = await fakeOllama({ write });
  onTestFinished(() => void ollama.close());
  const made = await readingTable({ ollama: { url: ollama.url, models: MODELS }, liveEveryMs: 20, ...options });
  return { ...made, ollama, prompts: () => ollama.chats.map((body) => body.messages[0]!.content) };
}

const tutorial = async (who: Phone, game: number): Promise<Tutorial | null> => (await who("GET", `/api/tutorial?game=${game}`)).body.tutorial;
const until = (who: Phone, game: number, state: Tutorial["state"]) =>
  vi.waitFor(async () => {
    const found = await tutorial(who, game);
    expect(found?.state).toBe(state);
    return found!;
  }, 5000);
const pause = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

async function ready(lines = book, write = usual) {
  const made = await table(write);
  await attach(made.maya, made.game, rulebook(lines));
  await until(made.maya, made.game, "ready");
  return made;
}

describe("what the model is asked", () => {
  const object = (properties: Record<string, object>) => ({ type: "object", properties, required: Object.keys(properties) });
  const string = { type: "string" };
  const integer = { type: "integer" };
  const array = (items: object, more: object) => ({ type: "array", items, ...more });

  test("has a shape for each stage, and room to write it", async () => {
    const { ollama } = await ready();
    const [planned, first] = ollama.chats;
    const last = ollama.chats.at(-1)!;
    const kind = { type: "string", enum: ["overview", "setup", "turn", "concept", "end"] };
    expect(planned!.format).toEqual(object({ goal: string, lessons: array(object({ title: string, teaches: string, kind, rules: array(integer, { maxItems: 14 }) }), { minItems: 5, maxItems: 8 }) }));
    expect(first!.format).toEqual(
      object({
        steps: array(object({ say: string, cites: array(integer, { minItems: 1, maxItems: 4 }) }), { minItems: 2, maxItems: 8 }),
        try_it: string,
        check: object({ question: string, choices: array(string, { minItems: 3, maxItems: 3 }), answer: string, why: string, cites: array(integer, { maxItems: 3 }) }),
        not_covered: string,
      }),
    );
    expect(last.format).toEqual(object({ title: string, part_1: array(object({ label: string, rule: integer }), { minItems: 1, maxItems: 6 }), ends_when: string }));
    expect([planned, first, last].map((body) => [body!.options.num_predict, body!.messages[0]!.role])).toEqual([[1500, "user"], [1500, "user"], [900, "user"]]);
  });

  test("shows the Rules numbered under their headings", async () => {
    const { prompts } = await ready();
    const [planned] = prompts();
    expect(planned).toContain("Rule headings:\n[1] Setup › 1.1 Burrows\n");
    expect(planned).toContain("using only what the headings show.");
    expect(planned).not.toContain("must be taught");
    const setup = prompts().find((prompt) => prompt.includes("Lesson: Two."))!;
    expect(setup).toContain("After it, the players can: Two well\n");
    expect(setup).toContain("Rules:\n[1] Setup › 1.1 Burrows\nThe rule about burrows has words enough.\n\n[2] ");
    const roundAsked = prompts().at(-1)!;
    expect(roundAsked).toMatch(/- "part_1": Three, from Rules \[1\], \[2\], \[3\], \[4\], \[5\]\n/);
  });

  test("names what must be taught", async () => {
    const lines = [...book, heading("3. Combat Setup"), rule("3.1", "Lines"), heading("4. Rewards"), rule("4.1", "Spoils")];
    const { prompts } = await ready(lines);
    expect(prompts()[0]).toContain("\nThese Rules must be taught: [11], [12].\n");
  });

  test("gives only the first part of a long Rule about winning", async () => {
    const lines = [...book, heading("3. Winning"), rule("3.1", "Last burrow", `${"Stand alone. ".repeat(100)}Unreached.`)];
    const { prompts } = await ready(lines);
    const aim = /On winning:\n([\s\S]*?)\n\nRule headings:/.exec(prompts()[0]!)![1]!;
    expect(aim).toHaveLength(700);
    expect(prompts()[0]).toContain("using only what the headings and the words on winning below show.");
  });

  test("cuts a long Rule to what the short ones leave", async () => {
    const short = "Every mole takes two acorns from the middle pile.";
    const lines = [book[0]!, rule("1.1", "Burrows", "Deal every mole three burrows. ".repeat(900)), rule("1.2", "Acorns", short), ...book.slice(3)];
    const { prompts } = await ready(lines);
    const setup = prompts().find((prompt) => prompt.includes("Lesson: Two."))!;
    const [long, other] = setup.split("Rules:\n")[1]!.split("\n\n");
    expect(long!.split("\n").slice(1).join("\n")).toHaveLength(17_000 - short.length);
    expect(other!.endsWith(short)).toBe(true);
  });

  test("leaves the deepest headings out of a long book's plan", async () => {
    const chapters = Array.from({ length: 40 }, (_, c) => [
      heading(`${c + 3}. A chapter of the long law, number ${c}, about rare things`, { page: 3 + c }),
      item(`${c + 3}.1 Outer rule ${c}. Moles seldom do this, and only at night.`, { page: 3 + c }),
      ...Array.from({ length: 6 }, (_, i) => item(`${c + 3}.1.${i + 1} A very particular clause about a rare thing, number ${c} and ${i}. It hardly ever happens.`, { page: 3 + c })),
    ]).flat();
    const { prompts } = await ready([...book, ...chapters]);
    expect(prompts()[0]).toContain("Outer rule 39");
    expect(prompts()[0]).not.toContain("very particular clause");
  });

  test("takes a short run of blank as part of the writing, and a long one as its end", async () => {
    const [before, after] = JSON.stringify(written).split('"check"') as [string, string];
    for (const [blank, checked] of [[30, true], [60, false]] as const) {
      const said = `${before}${" ".repeat(blank)}"check"${after}`;
      const { maya, game } = await ready(book, (body) => (kindOf(body) === "lesson" ? (said as unknown as object) : usual(body)));
      expect((await tutorial(maya, game))!.lessons[0]!.check !== null).toBe(checked);
    }
  });
});

describe("when it is written", () => {
  test("waits for every document to be read", async () => {
    const dir = await freshDataDir();
    const { maya, game, ollama } = await table();
    const [one, two] = [join(dir, "one"), join(dir, "two")];
    await attach(maya, game, rulebook(book, { hold: one }), "One.pdf");
    await attach(maya, game, rulebook([heading("9. Aside"), rule("9.1", "Aside")], { hold: two }), "Two.pdf");
    writeFileSync(one, "");
    await pause(300);
    expect(await tutorial(maya, game)).toBeNull();
    expect(ollama.chats).toEqual([]);
    writeFileSync(two, "");
    await until(maya, game, "ready");
  });

  test("goes on when the other document can't be read", async () => {
    const dir = await freshDataDir();
    const { maya, game } = await table();
    const one = join(dir, "one");
    await attach(maya, game, rulebook(book, { hold: one }), "One.pdf");
    await attach(maya, game, "%PDF-1.7\n" + JSON.stringify({ error: "locked" }), "Two.pdf");
    writeFileSync(one, "");
    await until(maya, game, "ready");
  });

  test("waits for an outline to be checked", async () => {
    const { maya, game } = await table();
    await attach(maya, game, rulebook(book), "One.pdf");
    await until(maya, game, "ready");
    const loose = await table();
    await attach(loose.maya, loose.game, rulebook([heading("Aside"), item("Something without any number at all.")]), "Loose.pdf");
    await attach(loose.maya, loose.game, rulebook(book), "One.pdf");
    const documents = await read(loose.maya, loose.game);
    expect(documents.map((document: { state: string }) => document.state)).toEqual(["check", "ready"]);
    expect(await tutorial(loose.maya, loose.game)).toBeNull();
    await loose.maya("POST", "/api/rulebooks/outline", { id: documents[0].id });
    await until(loose.maya, loose.game, "ready");
  });

  test("counts no errata towards a Rulebook long enough", async () => {
    const { maya, game } = await table();
    const notes = Array.from({ length: 12 }, (_, i) => rule(`5.${i + 1}`, `Note${i}`));
    await maya("POST", `/api/rulebooks?game=${game}&name=Errata.pdf&kind=errata`, rulebook([heading("5. Notes"), ...notes]), { "content-type": "application/pdf" });
    await read(maya, game);
    await attach(maya, game, rulebook(book.slice(0, 4)));
    await read(maya, game);
    await pause();
    expect(await tutorial(maya, game)).toBeNull();
  });

  test("goes with the Rulebook it was written from", async () => {
    const { maya, game } = await ready();
    const [document] = (await maya("GET", `/api/rulebooks?game=${game}`)).body.documents;
    await maya("POST", "/api/rulebooks/remove", { id: document.id });
    expect(await tutorial(maya, game)).toBeNull();
  });

  test("throws away what was written from a Rulebook replaced meanwhile", async () => {
    const held = gate();
    let lessons = 0;
    const { maya, game, ollama } = await table(async (body) => {
      if (kindOf(body) === "lesson" && ++lessons === 1) await held.shut;
      return usual(body);
    });
    await attach(maya, game, rulebook(book));
    await vi.waitFor(() => expect(lessons).toBe(1));
    const [document] = (await maya("GET", `/api/rulebooks?game=${game}`)).body.documents;
    await maya("POST", `/api/rulebooks?game=${game}&name=New.pdf&replaces=${document.id}`, rulebook(book), { "content-type": "application/pdf" });
    await read(maya, game);
    held.open();
    await until(maya, game, "ready");
    expect(ollama.chats.map(kindOf)).toEqual(["plan", "lesson", "plan", ...Array(5).fill("lesson"), "round"]);
  });

  test("says how long is left, by how fast this laptop has been", async () => {
    const time = clock();
    const planned = gate();
    const taught = gate();
    let lessons = 0;
    const { maya, game } = await table(
      async (body) => {
        if (kindOf(body) === "plan") await planned.shut;
        if (kindOf(body) === "lesson" && ++lessons === 1) await taught.shut;
        return usual(body);
      },
      { now: time.now },
    );
    await attach(maya, game, rulebook(book));
    const left = async () => (await tutorial(maya, game))?.secondsLeft;
    await vi.waitFor(async () => expect((await tutorial(maya, game))?.working).toBe(true));
    // A plan, six lessons guessed and the round.
    expect(await left()).toBe(50 + 6 * 45 + 60);
    time.advance({ seconds: 100 });
    expect(await left()).toBe(50 + 6 * 45 + 60 - 100);
    planned.open();
    // Twice as slow as measured: five lessons and the round, at that pace.
    await vi.waitFor(() => expect(lessons).toBe(1));
    expect(await left()).toBe((5 * 45 + 60) * 2);
    time.advance({ seconds: 30 });
    expect(await left()).toBe((5 * 45 + 60) * 2 - 30);
    time.advance({ hours: 1 });
    expect(await left()).toBe(5);
    taught.open();
    expect((await until(maya, game, "ready")).seconds).toBe(100 + 3630);
  });

  test("gives up on a model that stays away", async () => {
    const gone = await fakeOllama();
    await gone.close();
    const { maya, game } = await readingTable({ ollama: { url: gone.url, models: MODELS }, tutorialAwayMs: 5 });
    await attach(maya, game, rulebook(book));
    await until(maya, game, "failed");
  });

  test("tries no Tutorial when told not to", async () => {
    const { maya, game, ollama } = await table(usual, { writeTutorials: false });
    await attach(maya, game, rulebook(book));
    await read(maya, game);
    await pause();
    expect(await tutorial(maya, game)).toBeNull();
    expect(ollama.chats).toEqual([]);
  });
});
