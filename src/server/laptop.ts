// Telling the laptop's own connections from a phone's. Only the socket's address is used: any
// header saying where a request came from (x-forwarded-for) is written by whoever sends it.
import type { IncomingMessage } from "node:http";
import { networkInterfaces } from "node:os";

/** An address without its IPv6 wrapping of an IPv4 one, or its zone. */
const plain = (address: string) => address.replace(/^::ffff:/, "").replace(/%.*$/, "");

/** Every address this machine has now. Its own browser uses the network one for gamenight.local. */
export const laptopAddresses = () =>
  Object.values(networkInterfaces())
    .flat()
    .map((address) => address!.address);

export const connectionIsFrom = (addresses: () => string[]) => (req: IncomingMessage) => {
  const from = req.socket.remoteAddress;
  return from !== undefined && addresses().map(plain).includes(plain(from));
};
