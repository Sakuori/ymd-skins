// Signs as minisign does, with a key of the tests. What minisign itself writes is in sign.test.mjs.
import { createHash, createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const after = (name) => args[args.indexOf(name) + 1];
if (readFileSync(0, "utf8") !== "secret\n") process.exit(2);

const secret = readFileSync(after("-s"), "utf8").split("\n")[1];
const { id, key } = JSON.parse(Buffer.from(secret, "base64").toString());
const seal = (bytes) => sign(null, bytes, createPrivateKey({ key, format: "jwk" }));

const signed = seal(
  createHash("blake2b512")
    .update(readFileSync(after("-m")))
    .digest(),
);
const first = Buffer.concat([Buffer.from("ED"), Buffer.from(id, "hex"), signed]);
const second = seal(Buffer.concat([signed, Buffer.from(after("-t"))]));
writeFileSync(
  after("-x"),
  `untrusted comment: ${after("-c")}\n${first.toString("base64")}\n` +
    `trusted comment: ${after("-t")}\n${second.toString("base64")}\n`,
);
