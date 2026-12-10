import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "./harness";

let app: TestApp;
beforeEach(() => {
  app = createTestApp({ now: "2026-12-10T20:00:00" });
});
afterEach(() => app.close());

describe("joining a Game Night", () => {
  it("a new friend types their name and becomes a present Member with no approval", async () => {
    const phone = app.phone();

    const joined = await phone.post("/api/me", { name: "Dana" });

    expect(joined.status).toBe(200);
    expect(joined.body.member).toMatchObject({ name: "Dana", present: true });
    const list = await app.phone().get("/api/members");
    expect(list.body.members).toEqual([expect.objectContaining({ name: "Dana", present: true })]);
  });

  it("a Member who picks their name is present and their phone is remembered for the Game Night", async () => {
    const dana = await joinAs("Dana");
    app.setTime("2026-12-17T19:00:00"); // the next week's Game Night
    const phone = app.phone();
    expect((await phone.get("/api/me")).body.member).toBeNull();
    expect(await presentNames()).toEqual([]);

    const picked = await phone.post("/api/me", { memberId: dana.id });

    expect(picked.body.member).toMatchObject({ id: dana.id, name: "Dana", present: true });
    app.setTime("2026-12-17T23:30:00");
    expect((await phone.get("/api/me")).body.member).toMatchObject({ name: "Dana" });
    expect(await presentNames()).toEqual(["Dana"]);
  });

  it("a Game Night that runs past midnight is still the same Game Night", async () => {
    const phone = app.phone();
    await phone.post("/api/me", { name: "Dana" });

    app.setTime("2026-12-11T01:30:00");

    expect((await phone.get("/api/me")).body.member).toMatchObject({ name: "Dana", present: true });
  });

  it("the phone is forgotten on the next Game Night", async () => {
    const phone = app.phone();
    await phone.post("/api/me", { name: "Dana" });

    app.setTime("2026-12-17T19:00:00");

    expect((await phone.get("/api/me")).body.member).toBeNull();
    expect(await presentNames()).toEqual([]);
  });

  it("a phone can switch to a different Member", async () => {
    const amir = await joinAs("Amir");
    const phone = app.phone();
    await phone.post("/api/me", { name: "Dana" });

    await phone.post("/api/me", { memberId: amir.id });

    expect((await phone.get("/api/me")).body.member).toMatchObject({ name: "Amir" });
  });

  it("Members and tonight's presence survive the Host restarting the app", async () => {
    const phone = app.phone();
    await phone.post("/api/me", { name: "Dana" });

    app.restart();

    expect((await phone.get("/api/me")).body.member).toMatchObject({ name: "Dana", present: true });
  });

  it("a new friend cannot take a name that is already a Member's", async () => {
    await joinAs("Dana");

    const typed = await app.phone().post("/api/me", { name: " dana " });

    expect(typed.status).toBe(409);
    expect((await app.phone().get("/api/members")).body.members).toHaveLength(1);
  });

  it("a blank name is refused", async () => {
    const typed = await app.phone().post("/api/me", { name: "   " });

    expect(typed.status).toBe(400);
  });

  it("a name is text of at most 40 characters, its spacing tidied", async () => {
    expect((await app.phone().post("/api/me", { name: 42 })).status).toBe(400);
    expect((await app.phone().post("/api/me", { name: "x".repeat(41) })).status).toBe(400);
    expect((await app.phone().post("/api/me", { name: "x".repeat(40) })).status).toBe(200);

    const typed = await app.phone().post("/api/me", { name: "  Dana   Levi " });

    expect(typed.body.member.name).toBe("Dana Levi");
  });

  it("picking a Member who does not exist is refused", async () => {
    const picked = await app.phone().post("/api/me", { memberId: 999 });

    expect(picked.status).toBe(404);
  });
});

describe("looking after the Members list", () => {
  it("a Member cannot mark someone else present: only picking your own name on your own phone does", async () => {
    const amir = await joinAs("Amir");
    app.setTime("2026-12-17T19:00:00");
    const dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });

    const marked = await dana.send("POST", `/api/members/${amir.id}/presence`);

    expect([404, 405]).toContain(marked.status);
    expect(await presentNames()).toEqual(["Dana"]);
  });

  it("a Member renames another Member", async () => {
    const amir = await joinAs("Amir");
    const dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });

    const renamed = await dana.patch(`/api/members/${amir.id}`, { name: "Amir B." });

    expect(renamed.status).toBe(200);
    const names = (await dana.get("/api/members")).body.members.map((m: { name: string }) => m.name);
    expect(names).toEqual(["Amir B.", "Dana"]);
  });

  it("renaming or removing a Member who does not exist finds nothing", async () => {
    const dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });

    expect((await dana.patch("/api/members/999", { name: "Ghost" })).status).toBe(404);
    expect((await dana.delete("/api/members/999")).status).toBe(404);
  });

  it("renaming to another Member's name is refused", async () => {
    const amir = await joinAs("Amir");
    const dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });

    const renamed = await dana.patch(`/api/members/${amir.id}`, { name: "DANA" });

    expect(renamed.status).toBe(409);
  });

  it("a Member removes another Member, whose phone is then forgotten", async () => {
    const amirPhone = app.phone();
    const amir = (await amirPhone.post("/api/me", { name: "Amir" })).body.member;
    const dana = app.phone();
    await dana.post("/api/me", { name: "Dana" });

    const removed = await dana.delete(`/api/members/${amir.id}`);

    expect(removed.status).toBe(200);
    expect(await presentNames()).toEqual(["Dana"]);
    expect((await amirPhone.get("/api/me")).body.member).toBeNull();
  });

  it("a phone that has not picked a name cannot change the Members list", async () => {
    const amir = await joinAs("Amir");
    const stranger = app.phone();

    expect((await stranger.patch(`/api/members/${amir.id}`, { name: "X" })).status).toBe(401);
    expect((await stranger.delete(`/api/members/${amir.id}`)).status).toBe(401);
  });

  it("a Member can say the phone is not theirs, and it forgets them", async () => {
    const phone = app.phone();
    await phone.post("/api/me", { name: "Dana" });

    await phone.delete("/api/me");

    expect((await phone.get("/api/me")).body.member).toBeNull();
  });
});

async function joinAs(name: string) {
  const joined = await app.phone().post("/api/me", { name });
  expect(joined.status).toBe(200);
  return joined.body.member as { id: number; name: string };
}

async function presentNames(): Promise<string[]> {
  const { body } = await app.phone().get("/api/members");
  return body.members.filter((m: { present: boolean }) => m.present).map((m: { name: string }) => m.name);
}
