import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { TooBig, download, sha256 } from "../scripts/download.mjs";
import { getTool } from "../scripts/tool.mjs";
import { ADDRESS, files, folder, text } from "./support.mjs";

const STORE =
  "https://github-production-user-asset-6210df.s3.amazonaws.com/1/2.png?X-Amz-Algorithm=x";

test("GitHub sends to its own servers, and it is followed", async (t) => {
  const github = await files(t, { [ADDRESS]: STORE, [STORE]: Buffer.from("a picture") });
  assert.equal(String(await download(ADDRESS, 100, github.fetch)), "a picture");
  assert.deepEqual(github.asked, [ADDRESS, STORE]);
  assert.deepEqual(github.left, ["close", "close"]);
});

test("a redirect to somewhere else is not followed", async (t) => {
  for (const other of [
    "https://evil.example/sheet.png",
    "http://github.com/sheet.png",
    "https://github.com:8443/sheet.png",
    "https://github.com@evil.example/sheet.png",
    "https://another-bucket.s3.amazonaws.com/sheet.png",
    "file:///etc/passwd",
  ]) {
    const github = await files(t, { [ADDRESS]: other, [other]: Buffer.from("no") });
    await assert.rejects(download(ADDRESS, 100, github.fetch), /out of GitHub/, other);
    assert.deepEqual(github.asked, [ADDRESS]);
  }
});

test("a redirect that never ends is left", async (t) => {
  const github = await files(t, { [ADDRESS]: ADDRESS });
  await assert.rejects(download(ADDRESS, 100, github.fetch), /one address to another/);
  const nowhere = async () => new Response(null, { status: 302 });
  await assert.rejects(download(ADDRESS, 100, nowhere), /answered 302/);
});

test("a file that is too big is not read whole", async (t) => {
  const github = await files(t, { [ADDRESS]: Buffer.alloc(5000) });
  await assert.rejects(download(ADDRESS, 4999, github.fetch), TooBig);
  assert.equal((await download(ADDRESS, 5000, github.fetch)).length, 5000);
});

test("a file that is not there is an error", async (t) => {
  const github = await files(t, {});
  await assert.rejects(download(ADDRESS, 100, github.fetch), /404/);
});

test("the programs are pinned", () => {
  for (const [name, tool] of Object.entries(JSON.parse(text("../scripts/tools.json")))) {
    // `ymd-karaoke` has no release with `character` yet, and until then nothing can be reviewed.
    if (name === "ymd-karaoke" && tool.url === null && tool.sha256 === null) continue;
    assert.match(
      tool.url,
      /^https:\/\/github\.com\/[\w/.-]+\/releases\/download\/[\w/.-]+\.tar\.gz$/,
    );
    assert.match(tool.sha256, /^[0-9a-f]{64}$/, name);
  }
});

test("a program that is not the pinned one is not used", async (t) => {
  const here = folder(t);
  const url = "https://github.com/a/b/releases/download/v1/tool.tar.gz";
  spawnSync("tar", ["-czf", "tool.tar.gz", "-C", import.meta.dirname, "./cells.mjs"], {
    cwd: here,
  });
  const packed = readFileSync(join(here, "tool.tar.gz"));
  const { fetch } = await files(t, { [url]: packed });

  const from = { tool: { url, sha256: sha256(packed), file: "./cells.mjs" } };
  const path = await getTool("tool", join(here, "good"), { from, fetch });
  assert.equal(readFileSync(path, "utf8"), text("cells.mjs"));

  from.tool.sha256 = sha256("another");
  await assert.rejects(getTool("tool", join(here, "bad"), { from, fetch }), /not the one/);
  assert(!existsSync(join(here, "bad")));
  from.tool.sha256 = null;
  await assert.rejects(getTool("tool", here, { from, fetch }), /not pinned/);
  await assert.rejects(getTool("toString", here, { from, fetch }), /There is no/);
});
