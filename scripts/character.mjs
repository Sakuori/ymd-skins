// The data of a character: as somebody writes it, and as `ymd-karaoke character` leaves it, which is
// what the list carries.
import { Fault, PIECES } from "./fault.mjs";
import { exactly, like, list, number, object, text, whole } from "./shape.mjs";

export const LICENSE = "CC-BY-4.0";
/** Bytes of what somebody writes. */
const WRITTEN = 8 * 1024;
/** The side of a sheet once it is clean, and of the small one, that is half of it. */
export const SHEET_SIDE = 1024;
export const SMALL_SIDE = 512;

const COLORS = ["ink", "white", "iris", "brow", "lips", "tongue"];
const JOINTS = ["neck", "shoulderL", "shoulderR", "hipL", "hipR"];
const names = (keys, value) => Object.fromEntries(keys.map((key) => [key, value]));

/** What can be written, by its name. What each thing is worth, `ymd-karaoke` checks. */
const KNOWN = {
  ...names(["version", "name", "author", "license"], null),
  face: names([...COLORS, "eye"], null),
  points: names(["eyes", "mouth", ...JOINTS, "elbow", "floor", "mic"], null),
};

function onlyKnown(value, known) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Fault("data");
  for (const [key, inside] of Object.entries(value)) {
    if (!Object.hasOwn(known, key)) throw new Fault("data");
    if (known[key]) onlyKnown(inside, known[key]);
  }
}

/** What somebody wrote. The name and the author are the ones of their fields in the form. */
export function readWritten(json, name, author) {
  if (Buffer.byteLength(json) > WRITTEN) throw new Fault("data");
  let written;
  try {
    written = JSON.parse(json);
  } catch {
    throw new Fault("data");
  }
  onlyKnown(written, KNOWN);
  return { ...written, name, author };
}

// One of them out of its limits, and ymd refuses the list with all the others. So these are never
// wider than the ones of ymd, in its core/src/karaoke/characters/data.rs.
const TALL = 1130;
const scale = number(0.1, 8);
const length = number(2, TALL);
const near = (far) => object({ x: number(-far, far), y: number(-far, far) });
const point = near(TALL);
const color = like(/^#[0-9a-f]{6}$/i, "a color");
const piece = object(
  {
    x: whole(0, SHEET_SIDE),
    y: whole(0, SHEET_SIDE),
    w: whole(1, SHEET_SIDE),
    h: whole(1, SHEET_SIDE),
    scale,
    pivot: near(SHEET_SIDE),
    flip: exactly(true),
  },
  ["flip"],
);

const FIELDS = {
  name: text,
  tall: exactly(TALL),
  pieces: object(names(PIECES, piece)),
  joints: object(names(JOINTS, point)),
  arm: length,
  leg: length,
  mic: point,
  face: object({
    scale,
    eyes: list(point, 2, 2),
    mouth: point,
    eye: object({ w: number(1, 256), h: number(1, 256) }),
    ...names(COLORS, color),
  }),
};

/** What draws it: `Character` in characters.ts of ymd. */
export const drawn = object(FIELDS);
const cleaned = object({ ...FIELDS, author: text, license: exactly(LICENSE) });

/** What `ymd-karaoke character` left, against the size of its sheet. */
export function readCleaned(value, { w, h }) {
  const { author, license, ...data } = cleaned(value);
  for (const [name, at] of Object.entries(data.pieces)) {
    if (at.x + at.w > w || at.y + at.h > h) throw new Error(`${name} is out of the sheet`);
    if (Math.max(at.w, at.h) * at.scale > TALL) throw new Error(`${name} is taller than its owner`);
  }
  length(Math.hypot(data.mic.x, data.mic.y), "the forearm");
  return { author, license, data };
}
