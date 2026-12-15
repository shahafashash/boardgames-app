import { describe, expect, test } from "vitest";
import { networkInterfaces } from "node:os";
import { fromLaptop, laptopAddress } from "../../src/server/laptop/index.ts";
import { app, phone } from "./phone.ts";

/** This machine's own network address, to arrive at the app by something other than loopback. */
function networkAddress() {
  const found = Object.values(networkInterfaces()).flat().find((a) => a?.family === "IPv4" && !a.internal);
  if (!found) throw new Error("This test needs a network address: connect to Wi-Fi.");
  return found.address;
}

const wifi = (address: string) => () => ({ en0: [{ address, family: "IPv4" as const, internal: false, netmask: "255.255.255.0", mac: "", cidr: null }] });

describe("the laptop's page", () => {
  test("gives the laptop its two addresses: by name and by number", async () => {
    const server = await app({ name: "gamenight", interfaces: wifi("192.168.1.20") });

    const { status, body } = await phone(server.url)("GET", "/api/laptop");

    expect(status).toBe(200);
    expect(body).toEqual({
      app: "game-night",
      name: `http://gamenight.local:${server.port}`,
      number: `http://192.168.1.20:${server.port}`,
    });
  });

  test("follows the laptop when its address changes", async () => {
    let address = "192.168.1.20";
    const server = await app({ interfaces: () => wifi(address)() });
    const laptop = phone(server.url);

    address = "10.0.0.7";

    expect((await laptop("GET", "/api/laptop")).body).toMatchObject({ name: null, number: `http://10.0.0.7:${server.port}` });
  });

  test("has no addresses to show when the laptop isn't on Wi-Fi", async () => {
    const server = await app({ name: "gamenight", interfaces: () => ({}) });

    expect((await phone(server.url)("GET", "/api/laptop")).body).toEqual({ app: "game-night", name: null, number: null });
  });
});

describe("only the laptop's own browser", () => {
  test.each(["127.0.0.1", "127.0.1.1", "::1", "::ffff:127.0.0.1", "192.168.1.20", "::ffff:192.168.1.20", "fe80::1"])("%s is the laptop", (remote) => {
    const own = () => ({ en0: [...wifi("192.168.1.20")().en0, { address: "fe80::1", family: "IPv6" as const, internal: false }] });
    expect(fromLaptop(remote, own)).toBe(true);
  });

  test.each(["192.168.1.21", "::ffff:192.168.1.2", "10.127.0.1", "", undefined])("%s is another device", (remote) => {
    expect(fromLaptop(remote, wifi("192.168.1.20"))).toBe(false);
  });

  test("another device is refused, even when its header claims to be the laptop", async () => {
    // Over the network address, with a laptop that doesn't count that address as its own.
    const server = await app({ host: "0.0.0.0", interfaces: () => ({}) });
    const elsewhere = phone(`http://${networkAddress()}:${server.port}`);

    const { status, body } = await elsewhere("GET", "/api/laptop", undefined, { "x-forwarded-for": "127.0.0.1", "x-real-ip": "127.0.0.1" });

    expect(status).toBe(403);
    expect(body).toEqual({});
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
