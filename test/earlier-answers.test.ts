import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heading, rulebookPdf, text, words } from "./docling";
import { createTestApp, type Phone, type TestApp } from "./harness";
import { startModels, type ModelStub } from "./models";

// Earlier answers: while a Member types a Question, matching earlier
// exchanges of the Game are suggested and open in their Thread without
// calling the model. Any Member can flag an answer as wrong (and any Member
// unflag it); flagged answers stay visible with a warning, are no longer
// suggested, and are exported for the Question test set. Fixtures are a
// made-up "Lantern Harbor", never real Rulebook text.

let models: ModelStub;
beforeAll(async () => {
  models = await startModels();
});
afterAll(() => models.close());

let app: TestApp;
let dana: Phone;
let gameId: number;
beforeEach(async () => {
  models.reset();
  app = createTestApp({ ollama: models.url, reranker: { url: models.url } });
  dana = app.phone();
  await dana.post("/api/me", { name: "Dana" });
  gameId = (await dana.post("/api/games", { name: "Lantern Harbor", minPlayers: 2, maxPlayers: 5 })).body.game.id;
  await acceptedRulebook(`/api/games/${gameId}`);
});
afterEach(() => app.close());

async function acceptedRulebook(whose: string) {
  const pdf = rulebookPdf("Lantern Harbor Rules", [
    [heading("Setup"), text(`Each player takes three boats and a lantern. ${words(20)}`)],
    [heading("Storms"), text(`When the storm card is drawn every boat at sea returns to port. ${words(20)}`)],
  ]);
  await dana.upload(`${whose}/rulebook`, "documents", [pdf]);
  for (let i = 0; i < 200; i++) {
    const { body } = await dana.get(`${whose}/rulebook`);
    if (body.rulebook.status === "review") await dana.post(`${whose}/rulebook/accept`);
    if (body.rulebook.status !== "importing") return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("import never finished");
}

/** The stand-in model answers each Question with the next of these answers (the last one repeats). */
function answering(...answers: string[]) {
  let n = 0;
  models.answerWith(() => ({
    quote: "",
    answer: answers[Math.min(n++, answers.length - 1)],
    cited: [],
    answerable: true,
    ask_back: "",
    suggestion: "",
    visual: { kind: "none", brief: "" },
  }));
}

/** Ask from a phone; resolves to the finished Question. `thread` makes it a follow-up in that Thread. */
async function ask(phone: Phone, question: string, thread?: number) {
  const path = thread === undefined ? `/api/games/${gameId}/questions` : `/api/threads/${thread}/questions`;
  const events = await (await phone.listen(path, "POST", { question })).rest();
  return events.filter((e) => e.event === "question").at(-1)!.data.question;
}

/** What a phone is offered while its Member has typed `typed`: [Question, answer] pairs. */
async function suggested(phone: Phone, typed: string) {
  const { status, body } = await phone.get(`/api/games/${gameId}/earlier-exchanges?q=${encodeURIComponent(typed)}`);
  expect(status).toBe(200);
  return body.exchanges.map((e: any) => [e.question, e.answer]);
}

describe("suggesting earlier exchanges while typing", () => {
  it("an earlier exchange matching what is typed is suggested, and opening it calls no model", async () => {
    answering("Yes: every boat at sea goes back to port.", "Three boats each.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    await ask(dana, "How many boats does each player start with?");
    models.calls.length = 0;

    const { body } = await dana.get(`/api/games/${gameId}/earlier-exchanges?q=${encodeURIComponent("storm boats at s")}`);
    expect(body.exchanges).toEqual([
      expect.objectContaining({
        threadId: storm.threadId,
        questionId: storm.id,
        question: "Do boats at sea go back to port in a storm?",
        answer: "Yes: every boat at sea goes back to port.",
      }),
    ]);
    const opened = await dana.get(`/api/threads/${storm.threadId}`);

    expect(opened.body.thread.questions[0].answer.answer).toBe("Yes: every boat at sea goes back to port.");
    expect(models.calls).toEqual([]);
  });

  it("only answered exchanges of the same Game sharing most of the typed words are suggested", async () => {
    answering("Back to port.");
    await ask(dana, "Do boats at sea go back to port in a storm?");
    models.failWith(500);
    expect((await ask(dana, "Does a storm sink boats in port?")).status).toBe("failed");
    models.failWith(0);
    const otherId = (await dana.post("/api/games", { name: "Mill Town", minPlayers: 2, maxPlayers: 4 })).body.game.id;

    expect(await suggested(dana, "storm boats")).toEqual([["Do boats at sea go back to port in a storm?", "Back to port."]]);
    expect(await suggested(dana, "how many boats can a lantern light during setup")).toEqual([]);
    expect(await suggested(dana, "the ")).toEqual([]);
    expect(await suggested(dana, "st")).toEqual([]);
    expect((await dana.get(`/api/games/${otherId}/earlier-exchanges?q=storm%20boats`)).body.exchanges).toEqual([]);
    expect((await dana.get(`/api/games/999/earlier-exchanges?q=storm`)).status).toBe(404);
  });

  it("the word still being typed matches the words it starts", async () => {
    answering("Back to port.");
    await ask(dana, "Do boats at sea go back to port in a storm?");

    expect(await suggested(dana, "boats in a sto")).toEqual([["Do boats at sea go back to port in a storm?", "Back to port."]]);
    expect(await suggested(dana, "boats in a sto ")).toEqual([]);
  });

  it("one typed word is enough to suggest an exchange sharing it; a word being typed that matches nothing counts against", async () => {
    answering("Back to port.");
    await ask(dana, "Do boats at sea go back to port in a storm?");

    expect(await suggested(dana, "storm ")).toEqual([["Do boats at sea go back to port in a storm?", "Back to port."]]);
    expect(await suggested(dana, "storm xyl")).toEqual([]);
  });

  it("a word being typed counts from its third letter, so it can tell two exchanges apart", async () => {
    answering("Back to port.", "At dawn.");
    await ask(dana, "Do boats sink in a storm?");
    await ask(dana, "When does the storm end?");

    expect(await suggested(dana, "storm boa")).toEqual([["Do boats sink in a storm?", "Back to port."]]);
  });

  it("an exchange sharing half the typed words is suggested; one sharing fewer is not", async () => {
    answering("Back to port.");
    await ask(dana, "Do boats sink in a storm?");

    expect(await suggested(dana, "storm boats lantern berth ")).toEqual([["Do boats sink in a storm?", "Back to port."]]);
    expect(await suggested(dana, "storm boats lantern berth fish ")).toEqual([]);
  });

  it("the closest match comes first, at most 3 are suggested, and a Question asked again is suggested once, with its latest answer", async () => {
    answering("Old answer.", "Latest answer.", "Fishing answer.", "Lantern answer.", "Berth answer.");
    await ask(dana, "Do boats at sea go back to port in a storm?");
    await ask(dana, "Do boats at sea go back to port in a storm?");
    await ask(dana, "Can boats fish at sea in a storm?");
    await ask(dana, "Is my lantern lit at sea in a storm on a boat?");
    await ask(dana, "Can a storm close a berth at sea for boats?");

    expect(await suggested(dana, "boats at sea in a storm, back to port?")).toEqual([
      ["Do boats at sea go back to port in a storm?", "Latest answer."],
      ["Can boats fish at sea in a storm?", "Fishing answer."],
      ["Can a storm close a berth at sea for boats?", "Berth answer."],
    ]);
  });
});

describe("flagging wrong answers", () => {
  it("any Member flags an answer as wrong; it stays in its Thread with the flag, and every phone sees it", async () => {
    answering("Boats at sea sink.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });
    const watching = await app.phone().listen();
    app.setTime("2026-12-10T21:00:00");

    const { status, body } = await eli.put(`/api/questions/${storm.id}/flag`, { note: "The Rulebook says they return to port." });

    expect(status).toBe(200);
    const flag = {
      member: { id: expect.any(Number), name: "Eli" },
      flaggedAt: new Date("2026-12-10T21:00:00").toISOString(),
      note: "The Rulebook says they return to port.",
    };
    expect(body.question).toMatchObject({ id: storm.id, flag, answer: { answer: "Boats at sea sink." } });
    expect((await watching.next("thread")).thread.questions[0]).toMatchObject({ id: storm.id, flag });
    const opened = (await app.phone().get(`/api/threads/${storm.threadId}`)).body.thread;
    expect(opened.questions[0]).toMatchObject({ flag, answer: { answer: "Boats at sea sink." } });
    await watching.close();
  });

  it("any Member unflags it again, and a flag without a note is fine", async () => {
    answering("Boats at sea sink.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    expect((await dana.put(`/api/questions/${storm.id}/flag`)).body.question.flag).toMatchObject({ member: { name: "Dana" }, note: null });
    const eli = app.phone();
    await eli.post("/api/me", { name: "Eli" });
    const watching = await app.phone().listen();

    const { status, body } = await eli.delete(`/api/questions/${storm.id}/flag`);

    expect(status).toBe(200);
    expect(body.question.flag).toBeNull();
    expect((await watching.next("thread")).thread.questions[0].flag).toBeNull();
    await watching.close();
  });

  it("a flagged answer is no longer suggested, and is again once unflagged", async () => {
    answering("Boats at sea sink.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");

    await dana.put(`/api/questions/${storm.id}/flag`);
    expect(await suggested(dana, "storm boats")).toEqual([]);

    await dana.delete(`/api/questions/${storm.id}/flag`);
    expect(await suggested(dana, "storm boats")).toEqual([["Do boats at sea go back to port in a storm?", "Boats at sea sink."]]);
  });

  it("only a Member who picked their name tonight flags, and only an answer", async () => {
    answering("Boats at sea sink.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    models.failWith(500);
    const failed = await ask(dana, "And in port?", storm.threadId);

    expect((await app.phone().put(`/api/questions/${storm.id}/flag`)).status).toBe(401);
    expect((await app.phone().delete(`/api/questions/${storm.id}/flag`)).status).toBe(401);
    expect((await dana.put(`/api/questions/999/flag`)).status).toBe(404);
    expect((await dana.put(`/api/questions/${failed.id}/flag`)).status).toBe(409);
    expect((await dana.put(`/api/questions/${storm.id}/flag`, { note: 7 })).status).toBe(400);
  });
});

describe("exporting flagged answers for the Question test set", () => {
  it("lists each flagged answer with its Game and the earlier exchanges its Thread carried", async () => {
    answering("Three boats each.", "Boats at sea sink.", "Boats in port sink too.");
    const setup = await ask(dana, "How many boats does each player start with?");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    const inPort = await ask(dana, "And boats in port?", storm.threadId);
    await dana.put(`/api/questions/${inPort.id}/flag`, { note: "Port is safe." });

    const { status, body } = await app.phone().get("/api/flagged-answers");

    expect(status).toBe(200);
    expect(body.flagged).toEqual([
      {
        game: { id: gameId, name: "Lantern Harbor" },
        question: expect.objectContaining({ id: inPort.id, question: "And boats in port?", flag: expect.objectContaining({ note: "Port is safe." }) }),
        earlier: [expect.objectContaining({ id: storm.id, question: "Do boats at sea go back to port in a storm?" })],
      },
    ]);
    expect(JSON.stringify(body)).not.toContain(String(setup.question));
  });

  it("downloads as Markdown rows in the test set's table, one table per Game, a follow-up after the Question it continues", async () => {
    answering("Boats at sea sink.", "Boats in port sink too.");
    const storm = await ask(dana, "Do boats at sea go back to port in a storm?");
    app.setTime("2026-12-10T21:00:00");
    const inPort = await ask(dana, "And boats in port? (the | case)", storm.threadId);
    await dana.put(`/api/questions/${inPort.id}/flag`, { note: "Port is safe." });
    await dana.put(`/api/questions/${storm.id}/flag`);

    const { status, type, body } = await app.phone().get("/api/flagged-answers?format=markdown");

    expect(status).toBe(200);
    expect(type).toContain("text/markdown");
    const markdown = body.toString();
    expect(markdown).toContain("## Lantern Harbor");
    expect(markdown).toContain("| ID | Style | Thread | Question | Expected answer | Cite | Valid | Host Note |");
    const rows = markdown.split("\n").filter((line: string) => /^\| F\d+ /.test(line));
    expect(rows).toEqual([
      `| F${storm.id} | table |  | Do boats at sea go back to port in a storm? |  |  |  | Flagged as wrong by Dana on 2026-12-10. The app answered: Boats at sea sink. |`,
      `| F${inPort.id} | table | ↳ F${storm.id} | And boats in port? (the \\| case) |  |  |  | Flagged as wrong by Dana on 2026-12-10: Port is safe. The app answered: Boats in port sink too. |`,
    ]);
  });

  it("is empty when nothing is flagged", async () => {
    expect((await dana.get("/api/flagged-answers")).body.flagged).toEqual([]);
    expect((await dana.get("/api/flagged-answers?format=markdown")).body.toString()).toContain("No answers are flagged.");
  });
});
