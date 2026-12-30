// What the job `review` leaves for the next ones: three files and a result that says their sums. The
// others look at it again before believing it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SHEET_SIDE, SMALL_SIDE, readCleaned } from "./character.mjs";
import { sha256 } from "./download.mjs";
import { Fault, PIECES, WHYS } from "./fault.mjs";
import { isAttachment } from "./form.mjs";
import { SHEET, SMALL } from "./list.mjs";
import { measure } from "./png.mjs";
import { exactly, like, object, text, whole } from "./shape.mjs";

export const FILES = ["sheet.png", "small.png", "character.json"];
const DATA = 64 * 1024;

const sum = like(/^[0-9a-f]{64}$/, "a sum");
const file = object({ bytes: whole(1, SHEET), sha256: sum });
const one = (names) => (value, at) => {
  if (!names.includes(value)) throw new Error(`${at} is not known`);
  return value;
};

const good = object({
  ok: exactly(true),
  body: sum,
  name: text,
  author: text,
  address: (value) => {
    if (!isAttachment(value)) throw new Error("The address is not of GitHub");
    return value;
  },
  files: object(Object.fromEntries(FILES.map((name) => [name, file]))),
});
const bad = object({ ok: exactly(false), why: one(WHYS), piece: one(PIECES) }, ["piece"]);

/** The result, as another job hands it. */
export function readResult(json) {
  const value = JSON.parse(json);
  return value?.ok ? good(value) : bad(value);
}

export const sumsOf = (folder) =>
  Object.fromEntries(
    FILES.map((name) => {
      const bytes = readFileSync(join(folder, name));
      return [name, { bytes: bytes.length, sha256: sha256(bytes) }];
    }),
  );

const upTo = (path, most) => {
  if (statSync(path).size > most) throw new Fault("heavy");
  return readFileSync(path);
};

/** The three files, if they are what they should. */
export function readFolder(folder) {
  if (readdirSync(folder).toSorted().join() !== FILES.toSorted().join()) {
    throw new Error("There are other files");
  }
  const sheet = upTo(join(folder, "sheet.png"), SHEET);
  const small = upTo(join(folder, "small.png"), SMALL);
  measure(small, SMALL_SIDE);
  const data = JSON.parse(upTo(join(folder, "character.json"), DATA).toString("utf8"));
  const character = readCleaned(data, measure(sheet, SHEET_SIDE));
  return { sheet, small, character };
}
