// The signature of the list. minisign makes it, with the key that only exists in the environment
// `gallery`; it is checked here with the public one before anybody downloads it.
import { spawnSync } from "node:child_process";
import { createHash, createPublicKey, verify as verifyEd25519 } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { littleEnv } from "./run.mjs";

/** `command` is minisign, with what goes before its arguments in the tests. */
export function sign(text, { key, password, comment, command }) {
  const folder = mkdtempSync(join(tmpdir(), "ymd-skins-"));
  const [file, secret, signature] = ["list.json", "key", "list.sig"].map((name) =>
    join(folder, name),
  );
  try {
    writeFileSync(file, text);
    writeFileSync(secret, `${key.trim()}\n`, { mode: 0o600 });
    const [program, ...before] = command;
    const run = spawnSync(
      program,
      [
        ...before,
        "-S",
        "-s",
        secret,
        "-m",
        file,
        "-x",
        signature,
        "-c",
        "ymd-skins",
        "-t",
        comment,
      ],
      { input: `${password}\n`, env: littleEnv(), encoding: "utf8" },
    );
    if (run.error) throw run.error;
    if (run.status !== 0)
      throw new Error("minisign did not sign: is it the key, and its password?");
    return readFileSync(signature, "utf8");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const COMMENT = "trusted comment: ";

/** The key of a `.pub` file: what it is, its number and the 32 bytes. */
function openKey(file) {
  const bytes = Buffer.from(file.trim().split(/\r?\n/).at(-1), "base64");
  if (bytes.length !== 42 || bytes.toString("latin1", 0, 2) !== "Ed") {
    throw new Error("Not an Ed25519 key of minisign: it is made with `minisign -G -E`");
  }
  const x = bytes.subarray(10).toString("base64url");
  return {
    id: bytes.subarray(2, 10),
    key: createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" }),
  };
}

/** Whether a signature says that it is of that key. It still has to be true. */
export const isOf = (signature, publicKey) =>
  Buffer.from(signature.split(/\r?\n/)[1] ?? "", "base64")
    .subarray(2, 10)
    .equals(openKey(publicKey).id);

/** Fails if the text is not the one that was signed with that key. */
export function verify(text, signature, publicKey) {
  const { id, key } = openKey(publicKey);
  const [untrusted, first, trusted, second] = signature.split(/\r?\n/);
  const signed = Buffer.from(first ?? "", "base64");
  const whole =
    untrusted.startsWith("untrusted comment: ") &&
    signed.length === 74 &&
    signed.toString("latin1", 0, 2) === "ED" &&
    trusted?.startsWith(COMMENT) &&
    second;
  if (!whole) throw new Error("Not a signature of minisign");
  if (!signed.subarray(2, 10).equals(id)) throw new Error("It is signed with another key");

  const seal = signed.subarray(10);
  const sum = createHash("blake2b512").update(text).digest();
  const comment = Buffer.concat([seal, Buffer.from(trusted.slice(COMMENT.length))]);
  if (
    !verifyEd25519(null, sum, key, seal) ||
    !verifyEd25519(null, comment, key, Buffer.from(second, "base64"))
  ) {
    throw new Error("The signature is not of this list");
  }
}
