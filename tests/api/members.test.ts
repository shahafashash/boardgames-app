import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { app, clock, freshDataDir, phone } from "./phone.ts";

describe("joining", () => {
  it("starts with no Members and lets the first person join, signed in", async () => {
    const { url } = await app();
    const maya = phone(url);
    expect(await maya("GET", "/api/members")).toMatchObject({ status: 200, body: { members: [] } });

    const joined = await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

    expect(joined.status).toBe(201);
    expect(joined.body.member).toMatchObject({ name: "Maya" });
    expect((await maya("GET", "/api/me")).body.member).toEqual(joined.body.member);
  });
});

async function joined(name = "Maya", pin = "4711") {
  const server = await app();
  const { body } = await phone(server.url)("POST", "/api/members", { name, pin });
  return { ...server, member: body.member as { id: number; name: string } };
}

describe("signing in", () => {
  it("signs a Member in on another phone with their PIN, and says until when", async () => {
    const time = clock("2026-12-15T19:48:00.000Z");
    const { url } = await app({ now: time.now });
    const { body } = await phone(url)("POST", "/api/members", { name: "Maya", pin: "4711" });
    time.advance({ hours: 1 });
    const other = phone(url);

    const signedIn = await other("POST", "/api/sign-ins", { memberId: body.member.id, pin: "4711" });

    expect(signedIn).toMatchObject({ status: 200, body: { member: body.member, until: "2026-12-16T04:48:00.000Z" } });
    expect((await other("GET", "/api/me")).body).toEqual(signedIn.body);
  });

  it("refuses a wrong PIN, and lets the Member try again", async () => {
    const { url, member } = await joined();
    const other = phone(url);

    const wrong = await other("POST", "/api/sign-ins", { memberId: member.id, pin: "4712" });

    expect(wrong).toMatchObject({ status: 401, body: { problem: "wrong-pin" }, setCookie: null });
    expect((await other("GET", "/api/me")).status).toBe(401);
    expect((await other("POST", "/api/sign-ins", { memberId: member.id, pin: "4711" })).status).toBe(200);
  });

  it("answers a Member nobody has heard of like a wrong PIN", async () => {
    const { url } = await joined();

    expect(await phone(url)("POST", "/api/sign-ins", { memberId: 99, pin: "4711" })).toMatchObject({ status: 401, body: { problem: "wrong-pin" } });
  });

  it("keeps the cookie from scripts and other sites, for as long as the sign-in", async () => {
    const { url } = await app();

    const { setCookie } = await phone(url)("POST", "/api/members", { name: "Maya", pin: "4711" });

    expect(setCookie).toMatch(/^signin=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=28800$/);
  });

  it("finds the sign-in among a phone's other cookies", async () => {
    const { url } = await app();
    const { setCookie } = await phone(url)("POST", "/api/members", { name: "Maya", pin: "4711" });
    const mine = setCookie!.split(";")[0]!;

    expect((await phone(url)("GET", "/api/me", undefined, { cookie: `theme=dark; ${mine}; a=b` })).status).toBe(200);
    expect((await phone(url)("GET", "/api/me", undefined, { cookie: "signin=made-up" })).status).toBe(401);
  });

  it("ends a sign-in 8 hours after it started, however much it is used", async () => {
    const time = clock();
    const { url } = await app({ now: time.now });
    const maya = phone(url);
    await maya("POST", "/api/members", { name: "Maya", pin: "4711" });

    time.advance({ hours: 7, minutes: 59, seconds: 59 });
    expect((await maya("GET", "/api/me")).status).toBe(200);
    time.advance({ seconds: 1 });

    expect(await maya("GET", "/api/me")).toMatchObject({ status: 401, body: { problem: "signed-out" } });
  });

  it("keeps Members and sign-ins when the app restarts", async () => {
    const dataDir = await freshDataDir();
    const before = await app({ dataDir });
    const first = phone(before.url);
    const { body, setCookie } = await first("POST", "/api/members", { name: "Maya", pin: "4711" });
    await before.close();

    const after = await app({ dataDir });
    const cookie = setCookie!.split(";")[0]!;

    expect((await phone(after.url)("GET", "/api/me", undefined, { cookie })).body.member).toEqual(body.member);
    expect((await phone(after.url)("GET", "/api/members")).body.members).toEqual([body.member]);
    expect((await phone(after.url)("POST", "/api/sign-ins", { memberId: body.member.id, pin: "4711" })).status).toBe(200);
  });
});

describe("names and PINs", () => {
  it("says when a name is taken, whatever its capitals and spacing", async () => {
    const { url } = await joined("Dan K");
    // Full-width letters, as some phone keyboards type them, are the same name too.
    expect((await phone(url)("POST", "/api/members", { name: "ＤＡＮ K", pin: "1234" })).status).toBe(409);

    const again = await phone(url)("POST", "/api/members", { name: "  dan   k ", pin: "1234" });

    expect(again).toMatchObject({ status: 409, body: { problem: "name-taken", name: "Dan K" }, setCookie: null });
    expect((await phone(url)("GET", "/api/members")).body.members).toHaveLength(1);
  });

  it("lets friends with different names join, and lists them in the order they did", async () => {
    const { url } = await joined("Maya");

    expect((await phone(url)("POST", "/api/members", { name: "Dan", pin: "4711" })).status).toBe(201);
    expect((await phone(url)("GET", "/api/members")).body.members.map((m: { name: string }) => m.name)).toEqual(["Maya", "Dan"]);
  });

  it("tidies the spaces in a name", async () => {
    const { member } = await joined("  Dan   K  ");

    expect(member.name).toBe("Dan K");
  });

  it.each([
    ["no name", { pin: "4711" }],
    ["a blank name", { name: "   ", pin: "4711" }],
    ["a name of more than 20 characters", { name: "x".repeat(21), pin: "4711" }],
    ["a name that isn't text", { name: 7, pin: "4711" }],
    ["no PIN", { name: "Maya" }],
    ["a PIN of 3 digits", { name: "Maya", pin: "471" }],
    ["a PIN of 5 digits", { name: "Maya", pin: "47111" }],
    ["a PIN with a letter", { name: "Maya", pin: "47a1" }],
    ["a PIN that isn't text", { name: "Maya", pin: 4711 }],
  ])("turns away %s", async (_, body) => {
    const { url } = await app();

    expect(await phone(url)("POST", "/api/members", body)).toMatchObject({ status: 400, body: { problem: "not-understood" } });
    expect((await phone(url)("GET", "/api/members")).body.members).toEqual([]);
  });

  it("takes a name of 20 characters", async () => {
    const { member } = await joined("x".repeat(20));

    expect(member.name).toHaveLength(20);
  });

  it("never sends a PIN back, and never writes one down", async () => {
    const dataDir = await freshDataDir();
    const server = await app({ dataDir });
    const maya = phone(server.url);
    const replies = [
      await maya("POST", "/api/members", { name: "Maya", pin: "8317" }),
      await maya("GET", "/api/members"),
      await maya("GET", "/api/me"),
      await maya("POST", "/api/sign-ins", { memberId: 1, pin: "8317" }),
    ];
    for (const reply of replies) {
      expect(reply.text).not.toContain("8317");
      expect(reply.text).not.toMatch(/pin|hash|salt/i);
    }
    await server.close();

    for (const file of await readdir(dataDir)) expect((await readFile(join(dataDir, file))).includes("8317")).toBe(false);
  });
});
