// What can be wrong in a proposal. Whoever proposed it reads why; anything else that fails is an
// Error, and is for who keeps the gallery.

/** The ones of `ymd-karaoke character`, and then the ones of a proposal. */
export const WHYS = [
  "missing",
  "format",
  "size",
  "empty",
  "edge",
  "outside",
  "data",
  "text",
  "point",
  "form",
  "rules",
  "sheet",
  "address",
  "heavy",
];

export const PIECES = ["head", "torso", "armL", "foreL", "armR", "foreR", "legL", "legR"];

export class Fault extends Error {
  constructor(why, piece) {
    super(piece ? `${why}: ${piece}` : why);
    if (!WHYS.includes(why)) throw new Error("A fault that does not exist");
    this.why = why;
    if (PIECES.includes(piece)) this.piece = piece;
  }
}
