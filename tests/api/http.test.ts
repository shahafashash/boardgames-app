import { request } from "node:http";
import { describe, expect, it } from "vitest";
import { app, phone } from "./phone.ts";

const join = { name: "Maya", pin: "4711" };

describe("what the API turns away", () => {
  it("has nothing at an unknown address, or for an unknown method", async () => {
    const { url } = await app();

    expect((await phone(url)("GET", "/api/nothing")).status).toBe(404);
    expect((await phone(url)("DELETE", "/api/members")).status).toBe(404);
  });

  it("takes only JSON, so another site's form can't post here", async () => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/members", join, { "content-type": "text/plain" })).status).toBe(415);
    expect((await phone(url)("GET", "/api/members")).body.members).toEqual([]);
  });

  it("turns away a post that doesn't say what it is", async () => {
    const { port } = await app();

    const status = await new Promise<number>((resolve) => {
      request({ port, host: "127.0.0.1", method: "POST", path: "/api/members" }, (res) => resolve(res.statusCode!)).end(JSON.stringify(join));
    });

    expect(status).toBe(415);
  });

  it("takes JSON that names its character set", async () => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/members", join, { "content-type": "application/json; charset=utf-8" })).status).toBe(201);
  });

  it.each(["{", "null", "[1]", '"Maya"'])("turns away a body of %s", async (body) => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/members", body)).status).toBe(400);
  });

  it("takes a body of exactly 64 KB", async () => {
    const { url } = await app();
    const body = JSON.stringify({ ...join, padding: "" });

    expect((await phone(url)("POST", "/api/members", body.replace('""', `"${"x".repeat(64 * 1024 - body.length)}"`))).status).toBe(201);
  });

  it("turns away a body over 64 KB", async () => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/members", { ...join, padding: "x".repeat(70_000) })).status).toBe(413);
  });
});

describe("serving pages", () => {
  it("has only the API when there are no pages", async () => {
    const { url } = await app();

    expect((await fetch(url + "/library")).status).toBe(404);
  });

  it("hands every other address to the pages", async () => {
    const { url } = await app({ pages: (req, res) => void res.end(`page ${req.url}`) });

    expect(await (await fetch(url + "/library?x=1")).text()).toBe("page /library?x=1");
    expect(await (await fetch(url + "/apiary")).text()).toBe("page /apiary");
    expect((await phone(url)("GET", "/api/members")).body).toEqual({ members: [] });
  });

  it("stays up when an address is nonsense", async () => {
    const { url, port } = await app();

    const status = await new Promise<number>((resolve) => {
      request({ port, host: "127.0.0.1", path: "//[" }, (res) => resolve(res.statusCode!)).end();
    });

    expect(status).toBe(404);
    expect((await phone(url)("GET", "/api/members")).status).toBe(200);
  });
});

describe("what every reply looks like", () => {
  it("is JSON that no phone keeps a copy of", async () => {
    const { url } = await app();

    const { headers } = await fetch(url + "/api/members");

    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("cache-control")).toBe("no-store");
  });

  it("says it didn't understand a body it can't read", async () => {
    const { url } = await app();

    expect((await phone(url)("POST", "/api/members", "{")).body).toEqual({ problem: "not-understood" });
  });
});

describe("stopping", () => {
  it("stops answering, and can be told twice", async () => {
    const server = await app();
    await phone(server.url)("GET", "/api/members");

    await Promise.all([server.close(), server.close()]);

    await expect(fetch(server.url + "/api/members")).rejects.toThrow();
  });
});
