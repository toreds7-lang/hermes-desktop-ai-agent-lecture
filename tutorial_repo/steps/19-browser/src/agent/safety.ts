// safety.ts: keep file tools inside the workspace, and web tools outside of your network.
import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import path from "node:path";

/** Turn a path from the model into a full path, or refuse if it leaves the workspace. */
export function resolveInside(workspace: string, requested: string): string {
  const root = path.resolve(workspace);
  const full = path.resolve(root, requested);
  const relative = path.relative(root, full); // "../x" or another drive is outside
  if (
    relative === ".." ||
    relative.startsWith(".." + path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`"${requested}" is outside the workspace`);
  }
  return full;
}

// This computer and private networks: routers, printers, company servers.
const privateNetworks = new BlockList();
for (const network of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "::/127",
  "fc00::/7",
  "fe80::/10",
]) {
  const [start = "", bits] = network.split("/");
  const family = start.includes(":") ? "ipv6" : "ipv4";
  privateNetworks.addSubnet(start, Number(bits), family);
}

/**
 * Refuse addresses that are not on the public web. A page could tell the agent to open
 * http://192.168.0.1 and your router would answer, because the question comes from inside.
 * `practiceSite` is the one exception, for the practice server of this course.
 */
export async function checkAddress(
  address: string,
  practiceSite?: string,
): Promise<void> {
  if (!URL.canParse(address)) throw new Error(`"${address}" is not an address`);
  const { protocol, origin, hostname } = new URL(address);
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error("Only http and https addresses are allowed");
  }
  if (practiceSite && origin === new URL(practiceSite).origin) return;
  const host = hostname.replace(/^\[|\]$/g, ""); // [::1] is written without brackets
  const found = await lookup(host, { all: true }).catch(() => {
    throw new Error(`There is no server called ${hostname}`);
  });
  for (const { address: ip, family } of found) {
    if (privateNetworks.check(ip, family === 6 ? "ipv6" : "ipv4")) {
      throw new Error(`${hostname} is in a private network`);
    }
  }
}
