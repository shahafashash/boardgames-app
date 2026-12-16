// The addresses phones join by, as the laptop's page shows them.
import type { NetworkInterfaceInfo } from "node:os";

export type Interfaces = () => NodeJS.Dict<Pick<NetworkInterfaceInfo, "address" | "family" | "internal">[]>;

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
