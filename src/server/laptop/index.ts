// What is particular to the laptop: telling its own browser from a phone, and the addresses phones use.
import type { NetworkInterfaceInfo } from "node:os";

export type Interfaces = () => NodeJS.Dict<Pick<NetworkInterfaceInfo, "address" | "family" | "internal">[]>;

/**
 * Whether a connection comes from the laptop itself. Give it the socket's own remote address, never a
 * header: a phone can send whatever header it likes. The laptop's browser may arrive by the laptop's
 * network address, so all of the laptop's addresses count.
 */
export function fromLaptop(remote: string | undefined, interfaces: Interfaces) {
  if (!remote) return false;
  const address = remote.replace(/^::ffff:/, "");
  if (address === "::1" || address.startsWith("127.")) return true;
  return Object.values(interfaces()).some((list) => list?.some((own) => own.address === address));
}

/** The number address phones can reach: the Wi-Fi (or cable) one, never a VPN's or a virtual machine's. */
export function laptopAddress(interfaces: Interfaces) {
  const wired = Object.entries(interfaces())
    .filter(([device]) => /^en\d+$/.test(device))
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
  for (const [, list] of wired) {
    // 169.254 is what a Mac gives itself when the network gave it nothing.
    const found = list?.find((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."));
    if (found) return found.address;
  }
  return null;
}
