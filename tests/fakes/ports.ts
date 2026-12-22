// A port nobody is using, for tests that start the app. Many agents and tests share this laptop.
import { createServer, type AddressInfo } from "node:net";

/** macOS gives outgoing connections the ports from 49152 up: a port taken from there can be one of theirs a moment later. */
const FROM = 20_000;
const BELOW = 45_000;

async function listensOn(port: number) {
  const server = createServer();
  return new Promise<boolean>((resolve) => {
    server.once("error", () => resolve(false));
    server.listen(port, "0.0.0.0", () => server.close(() => resolve(true)));
  });
}

/** Ports this process was given: a test that has not started its server yet must not be given the same one twice. */
const given = new Set<number>();

/** A port that is free now, from below where outgoing connections are given theirs. Looked at twice, a moment apart, since another process can take one between. */
export async function freePort(tries = 50): Promise<number> {
  for (let i = 0; i < tries; i++) {
    const port = FROM + Math.floor(Math.random() * (BELOW - FROM));
    if (given.has(port) || !(await listensOn(port))) continue;
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (!(await listensOn(port))) continue;
    given.add(port);
    return port;
  }
  // Every one tried was busy: let the system choose.
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

const taken = /Another app is using port|EADDRINUSE|EACCES/;

/**
 * Runs `start` with a free port. Another process can take the port between the looking and the
 * listening, which fails the start: it is tried again with another port, a few times.
 */
export async function onFreePort<T>(start: (port: number) => Promise<T>, tries = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await start(await freePort());
    } catch (error) {
      if (i >= tries || !taken.test(String(error))) throw error;
    }
  }
}
