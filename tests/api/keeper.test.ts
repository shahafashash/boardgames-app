// Whether the model is in memory, and starting it again.
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { openKeeper } from "../../src/server/model/keeper.ts";
import { openOllama } from "../../src/server/model/index.ts";
import { fakeOllama } from "../fakes/ollama.ts";

const MODELS = { model: "gemma4:12b", embedModel: "qwen3-embedding:0.6b" };

async function keeping(relaunch?: (signal: AbortSignal) => Promise<void>) {
  const fake = await fakeOllama();
  onTestFinished(() => void fake.close());
  const ollama = openOllama(fake.url, MODELS);
  return { fake, ollama, keeper: openKeeper({ ollama, relaunch }) };
}

describe("the model", () => {
  test("is there once loaded, and not when only the embedding model is", async () => {
    const { fake, ollama } = await keeping();
    expect(await ollama.loaded()).toBe(false);
    fake.resident.add(MODELS.embedModel);
    expect(await ollama.loaded()).toBe(false);
    fake.resident.add(MODELS.model);
    expect(await ollama.loaded()).toBe(true);
  });

  test("named without a tag is the one Ollama lists as :latest", async () => {
    const fake = await fakeOllama();
    onTestFinished(() => void fake.close());
    fake.resident.add("mine:latest");
    expect(await openOllama(fake.url, { ...MODELS, model: "mine" }).loaded()).toBe(true);
  });

  test("starting it loads it and says it is up, and it has to wake again", async () => {
    const { keeper } = await keeping();
    expect(keeper.awake()).toBe(false);
    keeper.woke();
    expect(keeper.awake()).toBe(true);
    expect(await keeper.start(new AbortController().signal)).toBe(true);
    expect(await keeper.alive()).toBe(true);
    expect(keeper.awake()).toBe(false);
  });

  test("a start that fails says so, and why, in Terminal; one cut short by the app closing says nothing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => log.mockRestore());
    const { keeper } = await keeping(async () => {
      throw new Error("no Ollama");
    });
    expect(await keeper.start(new AbortController().signal)).toBe(false);
    expect(log).toHaveBeenCalledWith(new Error("no Ollama"));

    log.mockClear();
    expect(await keeper.start(AbortSignal.abort())).toBe(false);
    expect(log).not.toHaveBeenCalled();
  });
});
