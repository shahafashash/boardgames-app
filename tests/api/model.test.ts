import { expect, test } from "vitest";
import { dataDirFrom } from "../../src/server/data-dir.ts";
import { ollamaUrl } from "../../src/server/model/index.ts";

test.each([
  [undefined, "http://127.0.0.1:11434"],
  ["", "http://127.0.0.1:11434"],
  ["127.0.0.1:5000", "http://127.0.0.1:5000"],
  ["0.0.0.0", "http://127.0.0.1:11434"],
  ["http://mac.local:8080/", "http://mac.local:8080"],
  ["http://mac.local", "http://mac.local"],
])("OLLAMA_HOST %s is read the way Ollama reads it", (host, url) => {
  expect(ollamaUrl(host)).toBe(url);
});

test("saved data goes in the Host's user Library, unless a folder is given", () => {
  expect(dataDirFrom({})).toMatch(/\/Library\/Application Support\/gamenight$/);
  expect(dataDirFrom({ GAMENIGHT_DATA_DIR: "/tmp/x" })).toBe("/tmp/x");
});
