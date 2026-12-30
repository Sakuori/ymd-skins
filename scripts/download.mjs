// Gets a file from GitHub, and only from GitHub: its addresses send to other servers of its own, and
// any other one is not followed.
import { createHash } from "node:crypto";

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export class TooBig extends Error {}

const HOSTS = [
  "github.com",
  // The pictures and the files of the issues.
  "github-production-user-asset-6210df.s3.amazonaws.com",
  "objects.githubusercontent.com",
  // The files of the releases.
  "release-assets.githubusercontent.com",
];
const HOPS = 5;
const PATIENCE = 60_000;

/** A program that is waited for stops all the rest, and then a connection that was left open can be
 * closed on the other side without anybody noticing: the next question would fail. */
export const ALONE = { connection: "close" };

/** `fetch` is another one only in the tests. */
export async function download(address, most, fetch = globalThis.fetch) {
  const signal = AbortSignal.timeout(PATIENCE);
  let url = new URL(address);
  for (let hop = 0; hop < HOPS; hop++) {
    if (url.protocol !== "https:" || url.port || url.username || !HOSTS.includes(url.hostname)) {
      throw new Error("It goes out of GitHub");
    }
    const answer = await fetch(url.href, { redirect: "manual", signal, headers: ALONE });
    const next = answer.headers.get("location");
    if (answer.status >= 300 && answer.status < 400 && next) {
      await answer.body?.cancel();
      url = new URL(next, url);
      continue;
    }
    if (answer.status !== 200) throw new Error(`GitHub answered ${answer.status}`);
    return read(answer, most);
  }
  throw new Error("It goes from one address to another");
}

async function read(answer, most) {
  // What it says it measures is not to be trusted: it is counted as it comes.
  const parts = [];
  let size = 0;
  for await (const part of answer.body) {
    size += part.length;
    if (size > most) throw new TooBig("It is too big");
    parts.push(part);
  }
  return Buffer.concat(parts);
}
