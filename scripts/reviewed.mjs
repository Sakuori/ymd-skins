// What the job `review` leaves for the next ones: three files and a result that says their sums. The
// others look at it again before believing it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { sha256 } from "./download.mjs";
import { Fault, PIECES, WHYS } from "./fault.mjs";
import { isAttachment } from "./form.mjs";
import { kindNamed } from "./kinds.mjs";
import { measure } from "./png.mjs";
import { exactly, object, sum, text, whole } from "./shape.mjs";

const one = (names) => (value, at) => {
  if (!names.includes(value)) throw new Error(`${at} is not known`);
  return value;
};

function good({ name, files, limits }) {
  const most = [limits.sheet.bytes, limits.small.bytes, limits.data];
  const sums = files.map((file, i) => [file, object({ bytes: whole(1, most[i]), sha256: sum })]);
  return object({
    ok: exactly(true),
    kind: exactly(name),
    body: sum,
    name: text,
    author: text,
    address: (value) => {
      if (!isAttachment(value)) throw new Error("The address is not of GitHub");
      return value;
    },
    files: object(Object.fromEntries(sums)),
  });
}
/** Without a kind, if that is what was wrong. Then it is not of a piece either. */
const unknown = object({ ok: exactly(false), why: one(WHYS) });
const bad = ({ name }) =>
  object({ ok: exactly(false), kind: exactly(name), why: one(WHYS), piece: one(PIECES[name]) }, [
    "piece",
  ]);

/** The result, as another job hands it. */
export function readResult(json) {
  const value = JSON.parse(json);
  if (!value?.ok && value?.kind === undefined) return unknown(value);
  const kind = kindNamed(value.kind);
  return (value.ok ? good : bad)(kind)(value);
}

export const sumsOf = (folder, { files }) =>
  Object.fromEntries(
    files.map((name) => {
      const bytes = readFileSync(join(folder, name));
      return [name, { bytes: bytes.length, sha256: sha256(bytes) }];
    }),
  );

/** What tells this review from any other, to be compared by eye: it is in the page where the drawing is
 * looked at and in the name of the job that is accepted. The number of the run is in it since nobody
 * can choose it: with only the files, somebody could look for two drawings with the same code. */
export const codeOf = ({ kind, body, files }, run) =>
  sha256(
    [run, kind, body, ...kindNamed(kind).files.map((name) => files[name].sha256)].join(" "),
  ).slice(0, 12);

const upTo = (path, most) => {
  if (statSync(path).size > most) throw new Fault("heavy");
  return readFileSync(path);
};

/** The three files, if they are what they should. */
export function readFolder(folder, { name, files, limits, read }) {
  if (readdirSync(folder).toSorted().join() !== files.toSorted().join()) {
    throw new Error("There are other files");
  }
  const picture = (file, most) => {
    const bytes = upTo(join(folder, file), most.bytes);
    return { bytes, ...measure(bytes, most.side) };
  };
  const sheet = picture("sheet.png", limits.sheet);
  const small = picture("small.png", limits.small);
  const data = JSON.parse(upTo(join(folder, `${name}.json`), limits.data).toString("utf8"));
  return { sheet, small, drawing: read(data, sheet, small) };
}

/** The same, if they are also the ones that were reviewed. */
export function readChecked(folder, { ok, kind: itsKind, name, author, files }) {
  if (!ok) throw new Error("It was not accepted in its review");
  const kind = kindNamed(itsKind);
  const read = readFolder(folder, kind);
  const inside = [read.drawing.data.name, read.drawing.author, sumsOf(folder, kind)];
  if (!isDeepStrictEqual(inside, [name, author, files])) {
    throw new Error("The files are not the ones that were reviewed");
  }
  return read;
}
