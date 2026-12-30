import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { sign, verify } from "../scripts/sign.mjs";
import { folder, keyPair } from "./support.mjs";

/** Made by minisign 2.0.1 with a key that was thrown away. */
const REAL = {
  publicKey: `untrusted comment: minisign public key 10300F6B2EF28829\nRWQpiPIuaw8wEDuF17cRfaRVDu51lYbDE4gIdOlIeAdhgYUO2PVbEjK8\n`,
  text: '{"a":1}',
  signature:
    "untrusted comment: ymd-skins\n" +
    "RUQpiPIuaw8wEOuANN3QKUUhkk7G9zyaow1TSQ4L06tpWV+O8rHRrrcADEDBCMtqMCROio0KMt9t5PMKC2itIEAawJWAki4Q9As=\n" +
    "trusted comment: number:1\n" +
    "9VRUqSGCV/vsAxdeBV73OxLpUZleQHjcCKR1PnyU0h1zToRq1Yu6UQjc8NmvjMZlGgcN43zJgVy8vAf6/wwpAA==\n",
};

test("a signature of minisign is understood", () => {
  verify(REAL.text, REAL.signature, REAL.publicKey);
  assert.throws(() => verify('{"a":2}', REAL.signature, REAL.publicKey), /not of this list/);
  const comment = REAL.signature.replace("number:1", "number:2");
  assert.throws(() => verify(REAL.text, comment, REAL.publicKey), /not of this list/);
  for (const other of ["", "x", REAL.signature.split("\n").slice(0, 3).join("\n")]) {
    assert.throws(() => verify(REAL.text, other, REAL.publicKey), /Not a signature/);
  }
});

test("a key of another kind is refused with how to make a good one", () => {
  // The one of minisign itself, of the kind that it makes by default.
  const other = "U0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks";
  assert.throws(() => verify(REAL.text, REAL.signature, other), /minisign -G -E/);
});

test("the list is signed, and only that key is good", () => {
  const keys = keyPair();
  const signature = sign("a list", { ...keys, comment: "ymd-skins 7" });
  verify("a list", signature, keys.publicKey);
  assert.match(signature, /^trusted comment: ymd-skins 7$/m);
  assert.throws(() => verify("a list", signature, keyPair().publicKey), /another key/);
  assert.throws(() => sign("a list", { ...keys, password: "no", comment: "x" }), /its password/);
});

test(
  "minisign signs as it is called here",
  { skip: !process.env.MINISIGN && "there is no MINISIGN: check.yml has it" },
  (t) => {
    const command = [process.env.MINISIGN];
    const here = folder(t);
    const [key, pub] = [join(here, "key"), join(here, "pub")];
    const made = spawnSync(command[0], ["-G", "-E", "-s", key, "-p", pub], {
      input: "one two\none two\n",
    });
    assert.equal(made.status, 0);
    const keys = { command, key: readFileSync(key, "utf8"), password: "one two" };
    const text = JSON.stringify({ name: "Ñandú" });
    verify(text, sign(text, { ...keys, comment: "ymd-skins 7" }), readFileSync(pub, "utf8"));
    assert.throws(() => sign(text, { ...keys, password: "no", comment: "x" }), /its password/);
  },
);
