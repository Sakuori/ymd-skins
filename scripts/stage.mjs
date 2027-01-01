// The data of a stage: what `ymd-karaoke stage` reads, and what it leaves, which is what the list
// carries.
import { LICENSE } from "./character.mjs";
import { PIECES } from "./fault.mjs";
import { even, exactly, object, text } from "./shape.mjs";

/** Bytes of each file, and the side of each picture: the small one is half of the sheet. */
export const LIMITS = {
  sent: 8 * 1024 * 1024,
  sheet: { bytes: 1_000_000, side: 2048 },
  small: { bytes: 100_000, side: 1024 },
  data: 8 * 1024,
};

/** What is written for the program. The form asks for no data: there is nothing else to say. */
export const writeStage = ({ name, author }) => ({ version: 1, name, author, license: LICENSE });

// As with the characters, these are never wider than the ones of ymd. They are even so that in the
// small one each piece is in the same place, at half its size.
const { side } = LIMITS.sheet;
const box = object({ x: even(0, side), y: even(0, side), w: even(2, side), h: even(2, side) });
const FIELDS = {
  name: text,
  pieces: object(Object.fromEntries(PIECES.stage.map((name) => [name, box]))),
};

/** What draws it: `VenueData` of ymd. */
export const drawn = object(FIELDS);
const cleaned = object({ ...FIELDS, author: text, license: exactly(LICENSE) });

/** What `ymd-karaoke stage` left, against the size of its two pictures. */
export function readCleaned(value, sheet, small) {
  const { author, license, ...data } = cleaned(value);
  if (small.w * 2 !== sheet.w || small.h * 2 !== sheet.h) {
    throw new Error("The small one is not half of the sheet");
  }
  for (const [name, at] of Object.entries(data.pieces)) {
    if (at.x + at.w > sheet.w || at.y + at.h > sheet.h) {
      throw new Error(`${name} is out of the sheet`);
    }
  }
  return { author, license, data };
}
