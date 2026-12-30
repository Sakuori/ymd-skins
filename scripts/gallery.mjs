// Changes what is published: reads the last list, makes the next one, signs it and puts it in its
// branch, all at once or not at all.
import { existsSync, readFileSync } from "node:fs";
import { Branch, Moved } from "./branch.mjs";
import { EMPTY, pack, readList, unpack, writeList } from "./list.mjs";
import { need } from "./run.mjs";
import { isOf, sign, verify } from "./sign.mjs";

const FILE = "gallery.json";
const TRIES = 5;
const SECRETS = ["GALLERY_KEY", "GALLERY_KEY_PASSWORD", "GITHUB_TOKEN"];
const KEY = new URL("../gallery.pub", import.meta.url);
/** The one before, while the last list is still signed with it. */
const OLD_KEY = new URL("../gallery.old.pub", import.meta.url);

/** The gallery of this repository, for a job that only reads it. */
export const readable = () => ({
  token: need("GITHUB_TOKEN"),
  publicKey: existsSync(KEY) ? readFileSync(KEY, "utf8") : null,
  oldKey: existsSync(OLD_KEY) ? readFileSync(OLD_KEY, "utf8") : null,
  remote: `${need("GITHUB_SERVER_URL")}/${need("GITHUB_REPOSITORY")}.git`,
});

/** What a job of the environment `gallery` has. The secrets stay out of what other programs see. */
export function ofThisJob() {
  const signs = {
    key: need("GALLERY_KEY"),
    password: need("GALLERY_KEY_PASSWORD"),
    command: [need("MINISIGN")],
  };
  const gallery = { ...readable(), ...signs };
  for (const name of SECRETS) delete process.env[name];
  return gallery;
}

/** The list that is published now. */
export function readGallery({ remote, token, publicKey, oldKey }) {
  const branch = new Branch(remote, token);
  try {
    return readLast(branch, publicKey, oldKey);
  } finally {
    branch.close();
  }
}

/** `change` gets the last list, and gives the next one, what else changes in the branch and why.
 * Somebody can publish another one at the same time: then it is done again from the new list. */
export async function changeGallery({ remote, token, publicKey, oldKey, ...keys }, change) {
  for (let left = TRIES; ; left--) {
    const branch = new Branch(remote, token);
    try {
      const last = readLast(branch, publicKey, oldKey);
      const { list, files = {}, without, message } = await change(last);
      const written = writeList(list);
      const comment = `ymd-skins ${list.number}`;
      const signature = sign(written, { ...keys, comment });
      // With a wrong key in the environment, ymd would refuse what everybody else already has.
      verify(written, signature, publicKey);
      branch.commit(message, { ...files, [FILE]: pack(written, signature) }, { without });
      return list;
    } catch (error) {
      if (!(error instanceof Moved) || left <= 1) throw error;
    } finally {
      branch.close();
    }
  }
}

/** Only a gallery that was signed is continued: what somebody else put in the branch is not. */
function readLast(branch, publicKey, oldKey) {
  const file = branch.read(FILE);
  if (file === null) return EMPTY;
  if (!publicKey) throw new Error("There is no gallery.pub: MAINTAINING.md says how to make it");
  const { list, signature } = unpack(file);
  verify(list, signature, oldKey && isOf(signature, oldKey) ? oldKey : publicKey);
  return readList(list);
}
