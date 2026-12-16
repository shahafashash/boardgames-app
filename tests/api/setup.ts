// Tests must never reach the Host's own Ollama or run the Mac's real programs, not even when
// mutation testing breaks the code that chooses where to look.
process.env.OLLAMA_HOST = "127.0.0.1:1";
process.env.PATH = "/nowhere";

const real = globalThis.fetch;
globalThis.fetch = (input, init) =>
  new URL(input instanceof Request ? input.url : input).port === "11434"
    ? Promise.reject(new Error("Tests never talk to the real Ollama"))
    : real(input, init);
