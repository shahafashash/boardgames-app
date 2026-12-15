import { describe, expect, it } from "vitest";
import { app, phone } from "./phone.ts";

describe("signing out", () => {
  it("ends this phone's sign-in and no other, and clears its cookie", async () => {
    const { url } = await app();
    const mine = phone(url);
    const { body, setCookie } = await mine("POST", "/api/members", { name: "Maya", pin: "4711" });
    const old = setCookie!.split(";")[0]!;
    const theirs = phone(url);
    await theirs("POST", "/api/sign-ins", { memberId: body.member.id, pin: "4711" });

    const out = await mine("POST", "/api/sign-outs", {});

    expect(out.status).toBe(200);
    expect(out.setCookie).toBe("signin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    // Even a phone that kept the old cookie is signed out.
    expect((await phone(url)("GET", "/api/me", undefined, { cookie: old })).status).toBe(401);
    expect((await theirs("GET", "/api/me")).status).toBe(200);
  });

  it("is fine from a phone that isn't signed in", async () => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/sign-outs", {})).status).toBe(200);
  });
});
