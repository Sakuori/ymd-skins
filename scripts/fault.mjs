// What can be wrong in a proposal. Whoever proposed it reads why; anything else that fails is an
// Error, and is for who keeps the gallery.

/** The ones of `ymd-karaoke`: `point` is only of a character, and `gap` of a stage. Then, the ones of a
 * proposal. */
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
  "gap",
  "form",
  "rules",
  "sheet",
  "address",
  "heavy",
];

/** What each kind of drawing is made of. */
export const PIECES = {
  character: ["head", "torso", "armL", "foreL", "armR", "foreR", "legL", "legR"],
  stage: [
    "sky",
    "curtain",
    "side",
    "valance",
    "floor",
    "bloom",
    "branch",
    "lampA",
    "lampB",
    "petalA",
    "petalB",
  ],
};

export class Fault extends Error {
  constructor(why, piece) {
    super(piece ? `${why}: ${piece}` : why);
    if (!WHYS.includes(why)) throw new Error("A fault that does not exist");
    this.why = why;
    if (Object.values(PIECES).flat().includes(piece)) this.piece = piece;
  }
}
