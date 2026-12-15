import { request } from "node:http";
import { networkInterfaces } from "node:os";
import { describe, expect, it } from "vitest";
import type { ServerOptions } from "../../src/server/app.ts";
import { app, clock, phone } from "./phone.ts";

/** The tests' phones connect from 127.0.0.1; this makes the laptop be somewhere else. */
const elsewhere = { laptopAddresses: () => ["10.9.9.9"] };

async function group(options: Partial<ServerOptions> = {}) {
  const server = await app(options);
  const host = phone(server.url);
  const noa = phone(server.url);
  const hostId: number = (await host("POST", "/api/members", { name: "Shahaf", pin: "1111" })).body.member.id;
  const noaId: number = (await noa("POST", "/api/members", { name: "Noa", pin: "2222" })).body.member.id;
  return { ...server, host, noa, hostId, noaId };
}

const listed = async (url: string) => (await phone(url)("GET", "/api/members")).body.members;

describe("Members & PINs, from the laptop", () => {
  it("is offered to the laptop", async () => {
    const { host } = await group();

    expect(await host("GET", "/api/laptop")).toMatchObject({ status: 200, body: { onLaptop: true } });
  });

  it("says who is signed in where, when each joined and last signed in", async () => {
    const time = clock("2026-12-15T19:00:00.000Z");
    const { url, host, noaId } = await group({ now: time.now });
    time.advance({ hours: 1 });
    await phone(url)("POST", "/api/sign-ins", { memberId: noaId, pin: "2222" });

    const roster = await host("GET", "/api/roster");

    expect(roster.status).toBe(200);
    expect(roster.body.members).toEqual([
      { id: 1, name: "Shahaf", joinedAt: "2026-12-15T19:00:00.000Z", lastSignedInAt: "2026-12-15T19:00:00.000Z", devices: 1, until: "2026-12-16T03:00:00.000Z", newPin: false },
      { id: 2, name: "Noa", joinedAt: "2026-12-15T19:00:00.000Z", lastSignedInAt: "2026-12-15T20:00:00.000Z", devices: 2, until: "2026-12-16T04:00:00.000Z", newPin: false },
    ]);
    expect(roster.text).not.toMatch(/hash|salt|1111|2222/);
  });

  it("doesn't count sign-ins that have ended", async () => {
    const time = clock("2026-12-15T19:00:00.000Z");
    const { url, hostId } = await group({ now: time.now });
    time.advance({ hours: 8 });
    const host = phone(url);
    await host("POST", "/api/sign-ins", { memberId: hostId, pin: "1111" });

    const [, noa] = (await host("GET", "/api/roster")).body.members;

    expect(noa).toMatchObject({ name: "Noa", devices: 0, until: null, lastSignedInAt: "2026-12-15T19:00:00.000Z" });
  });

  it("needs a sign-in as well as the laptop", async () => {
    const { url, noaId } = await group();

    expect((await phone(url)("GET", "/api/roster")).status).toBe(401);
    expect((await phone(url)("POST", "/api/pin-resets", { memberId: noaId })).status).toBe(401);
  });
});

describe("Members & PINs, from another device", () => {
  it.each([
    ["as itself", {}],
    ["claiming to be the laptop in x-forwarded-for", { "x-forwarded-for": "10.9.9.9" }],
    ["claiming to be 127.0.0.1", { "x-forwarded-for": "127.0.0.1", "x-real-ip": "127.0.0.1", forwarded: "for=127.0.0.1", host: "localhost" }],
  ])("is refused %s", async (_, headers: Record<string, string>) => {
    const { url, host, noa, noaId } = await group(elsewhere);

    expect((await host("GET", "/api/laptop", undefined, headers)).body).toEqual({ onLaptop: false });
    expect(await host("GET", "/api/roster", undefined, headers)).toMatchObject({ status: 403, body: { problem: "not-the-laptop" } });
    expect(await host("POST", "/api/pin-resets", { memberId: noaId }, headers)).toMatchObject({ status: 403, body: { problem: "not-the-laptop" } });
    expect((await listed(url))[1]).toEqual({ id: noaId, name: "Noa" });
    expect((await noa("POST", "/api/sign-ins", { memberId: noaId, pin: "2222" })).status).toBe(200);
  });

  it("is checked on every request, whatever was allowed before", async () => {
    let addresses = ["127.0.0.1"];
    const { host, noaId } = await group({ laptopAddresses: () => addresses });
    expect((await host("GET", "/api/roster")).status).toBe(200);

    addresses = ["10.9.9.9"];

    expect((await host("GET", "/api/roster")).status).toBe(403);
    expect((await host("POST", "/api/pin-resets", { memberId: noaId })).status).toBe(403);
  });
});

/** A request made to one of this machine's addresses, so it also comes from there. */
function onLaptop(hostname: string, port: number) {
  return new Promise<unknown>((resolve, reject) => {
    request({ hostname, port, path: "/api/laptop" }, (res) => {
      let text = "";
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(text) }));
    })
      .on("error", reject)
      .setHeader("cookie", cookie)
      .end();
  });
}
let cookie = "";

async function signedIn(options: Partial<ServerOptions>) {
  const server = await app(options);
  cookie = (await phone(server.url)("POST", "/api/members", { name: "Shahaf", pin: "1111" })).setCookie!.split(";")[0]!;
  return server;
}

describe("which connections are the laptop's own", () => {
  const network = Object.values(networkInterfaces())
    .flat()
    .find((a) => a?.family === "IPv4" && !a.internal)?.address;

  it.skipIf(!network)("the laptop's own network address, which its browser uses for gamenight.local", async () => {
    const { port } = await signedIn({ host: "0.0.0.0" });

    expect(await onLaptop(network!, port)).toEqual({ status: 200, body: { onLaptop: true } });
  });

  it("an address the system gives with its network card's name on the end", async () => {
    const { host } = await group({ laptopAddresses: () => ["127.0.0.1%lo0"] });

    expect((await host("GET", "/api/laptop")).body).toEqual({ onLaptop: true });
  });

  it.each(["127.0.0.1", "::1"])("%s, also when the app listens on IPv6 too", async (address) => {
    const { port } = await signedIn({ host: "::" });

    expect(await onLaptop(address, port)).toEqual({ status: 200, body: { onLaptop: true } });
  });
});

describe("resetting a PIN", () => {
  it("marks the Member as due a new PIN and keeps their sign-ins", async () => {
    const { url, host, noa, noaId, hostId } = await group();

    expect((await host("POST", "/api/pin-resets", { memberId: noaId })).status).toBe(200);

    expect(await listed(url)).toEqual([
      { id: hostId, name: "Shahaf" },
      { id: noaId, name: "Noa", newPin: true },
    ]);
    expect((await noa("GET", "/api/me")).status).toBe(200);
    expect((await host("GET", "/api/roster")).body.members[1]).toMatchObject({ newPin: true, devices: 1 });
  });

  it.each([99, "2", undefined])("doesn't understand a reset of %s", async (memberId) => {
    const { url, host } = await group();

    expect(await host("POST", "/api/pin-resets", { memberId })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect((await listed(url)).every((m: { newPin?: boolean }) => !m.newPin)).toBe(true);
  });

  it("stops the old PIN working", async () => {
    const { url, host, noaId } = await group();
    await host("POST", "/api/pin-resets", { memberId: noaId });

    const tried = await phone(url)("POST", "/api/sign-ins", { memberId: noaId, pin: "2222" });

    expect(tried).toMatchObject({ status: 409, body: { problem: "pin-reset" }, setCookie: null });
  });

  it("lets the Member choose a new PIN at the next sign-in, which signs them in", async () => {
    const { url, host, noaId } = await group();
    await host("POST", "/api/pin-resets", { memberId: noaId });
    const next = phone(url);

    const chosen = await next("POST", "/api/new-pins", { memberId: noaId, pin: "3333" });

    expect(chosen).toMatchObject({ status: 200, body: { member: { id: noaId, name: "Noa" } } });
    expect((await next("GET", "/api/me")).body).toEqual(chosen.body);
    expect((await listed(url))[1]).toEqual({ id: noaId, name: "Noa" });
    expect((await phone(url)("POST", "/api/sign-ins", { memberId: noaId, pin: "3333" })).status).toBe(200);
    expect((await phone(url)("POST", "/api/sign-ins", { memberId: noaId, pin: "2222" })).status).toBe(401);
  });

  it("gives no new PIN to a Member whose PIN wasn't reset, or was already chosen again", async () => {
    const { url, host, noaId } = await group();
    const other = phone(url);

    expect(await other("POST", "/api/new-pins", { memberId: noaId, pin: "3333" })).toMatchObject({ status: 409, body: { problem: "pin-chosen" }, setCookie: null });
    await host("POST", "/api/pin-resets", { memberId: noaId });
    await phone(url)("POST", "/api/new-pins", { memberId: noaId, pin: "4444" });
    expect((await other("POST", "/api/new-pins", { memberId: noaId, pin: "3333" })).status).toBe(409);
    expect((await other("POST", "/api/new-pins", { memberId: 99, pin: "3333" })).status).toBe(409);
    expect((await other("POST", "/api/sign-ins", { memberId: noaId, pin: "4444" })).status).toBe(200);
  });

  it.each([
    ["no PIN", {}],
    ["a PIN of 3 digits", { pin: "333" }],
    ["a PIN that isn't text", { pin: 3333 }],
    ["no Member", { pin: "3333", memberId: undefined }],
    ["a Member that isn't a number", { pin: "3333", memberId: "2" }],
  ])("turns away a new PIN with %s", async (_, body) => {
    const { url, host, noaId } = await group();
    await host("POST", "/api/pin-resets", { memberId: noaId });

    expect(await phone(url)("POST", "/api/new-pins", { memberId: noaId, ...body })).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect((await listed(url))[1].newPin).toBe(true);
  });
});
