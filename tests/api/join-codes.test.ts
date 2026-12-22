import { describe, expect, test } from "vitest";
import { laptopAddress } from "../../src/server/join-codes/index.ts";
import { app, phone } from "./phone.ts";

const wifi = (address: string) => () => ({ en0: [{ address, family: "IPv4" as const, internal: false, netmask: "255.255.255.0", mac: "", cidr: null }] });

describe("the laptop's page", () => {
  test("gives the laptop its two addresses: by name and by number", async () => {
    const server = await app({ name: "gamenight", interfaces: wifi("192.168.1.20") });

    const { status, body } = await phone(server.url)("GET", "/api/join-codes");

    expect(status).toBe(200);
    expect(body).toEqual({
      app: "game-night",
      name: `http://gamenight.local:${server.port}`,
      number: `http://192.168.1.20:${server.port}`,
    });
  });

  test("follows the laptop when its address changes", async () => {
    let address = "192.168.1.20";
    const server = await app({ name: "gamenight", interfaces: () => wifi(address)() });
    const laptop = phone(server.url);

    address = "10.0.0.7";

    expect((await laptop("GET", "/api/join-codes")).body).toMatchObject({ name: `http://gamenight.local:${server.port}`, number: `http://10.0.0.7:${server.port}` });
  });

  test("has no addresses to show when the laptop isn't on Wi-Fi", async () => {
    const server = await app({ name: "gamenight", interfaces: () => ({}) });

    expect((await phone(server.url)("GET", "/api/join-codes")).body).toEqual({ app: "game-night", name: null, number: null });
  });
});

describe("only the laptop's own browser", () => {
  test("is given the codes: another device is refused, even when its header claims to be the laptop", async () => {
    const server = await app({ laptopAddresses: () => ["192.168.1.20"] });

    const { status, body } = await phone(server.url)("GET", "/api/join-codes", undefined, { "x-forwarded-for": "192.168.1.20", "x-real-ip": "192.168.1.20" });

    expect(status).toBe(403);
    expect(body).toEqual({ problem: "not-the-laptop" });
  });
});

describe("the number address", () => {
  const card = (address: string, more: { family?: "IPv6"; internal?: boolean } = {}) => ({ address, family: "IPv4" as const, internal: false, ...more });

  test("is the Wi-Fi one, never a VPN's or a virtual machine's", () => {
    expect(laptopAddress(() => ({ utun3: [card("10.8.0.2")], bridge100: [card("192.168.64.1")], en0: [card("192.168.1.20")] }))).toBe("192.168.1.20");
    expect(laptopAddress(() => ({ utun3: [card("10.8.0.2")], xen0: [card("10.0.0.1")], en0x: [card("10.0.0.2")] }))).toBeNull();
  });

  test("takes the first wired or Wi-Fi card that has a real address", () => {
    const interfaces = () => ({
      en10: [card("192.168.3.3")],
      en2: [card("192.168.2.2")],
      en0: [card("fe80::1", { family: "IPv6" }), card("127.0.0.1", { internal: true }), card("169.254.1.1")],
      en1: undefined,
    });
    expect(laptopAddress(interfaces)).toBe("192.168.2.2");
  });
});
