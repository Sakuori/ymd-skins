// What is in a text and nobody sees. The rule is the one of ymd-karaoke, in its
// src/characters/data.rs: a name that it takes and this one does not, or the other way around, would
// be a proposal that nobody can fix.

/** They have no place in a name: what Unicode does not show, what changes the direction or breaks the
 * line, the blanks that are not spaces, and what has no shape of its own. */
const NEVER =
  /[\u{34f}\u{17b4}\u{17b5}\p{Cc}\p{Cs}\p{Co}\p{Noncharacter_Code_Point}\u{ad}\u{61c}\u{70f}\u{115f}-\u{1160}\u{200b}\u{200e}\u{200f}\u{2028}-\u{202e}\u{2060}-\u{206f}\u{2800}\u{3164}\u{feff}\u{ffa0}\u{fff0}-\u{fffb}\u{13430}-\u{1343f}\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e00ff}\u{e01f0}-\u{10ffff}]/u;
/** They choose another shape of the letter before them. */
const SHAPE = /[\u{180b}-\u{180d}\u{180f}\u{fe00}-\u{fe0f}\u{e0100}-\u{e01ef}]/u;
/** They join the letters around them, or keep them apart. */
const JOINER = /[\u{180e}\u{200c}\u{200d}]/u;

/** Which letters each one does something to. After any other it is only a way to hide something. */
const FITS = [
  // Mongolian.
  [/[\u{180b}-\u{180f}]/u, /[\u{1800}-\u{18aa}]/u],
  // The emojis, some of which are a digit or a sign.
  [/[\u{fe0e}\u{fe0f}]/u, /[#*0-9©®\u{203c}-\u{3299}\u{1f000}-\u{1faff}]/u],
  // Myanmar, and the ideographs.
  [/[\u{fe00}-\u{fe0d}]/u, /[\u{1000}-\u{109f}]/u],
  [
    /[\u{fe00}-\u{fe0d}\u{e0100}-\u{e01ef}]/u,
    /[\u{3400}-\u{9fff}\u{f900}-\u{faff}\u{20000}-\u{3ffff}]/u,
  ],
  // From the Arabic script on, and the emojis.
  [/[\u{200c}\u{200d}]/u, /[\u{600}-\u{10ffff}]/u],
];
const fits = (letter, next) =>
  FITS.some(([these, those]) => these.test(next) && those.test(letter));

/** Whether there is something hidden in it. After each letter there can be one that chooses its shape
 * and then one that joins it. */
export function hasHidden(text) {
  let letter = "";
  let last = "";
  for (const next of text) {
    if (NEVER.test(next)) return true;
    const kind = SHAPE.test(next) ? "shape" : JOINER.test(next) ? "joiner" : "";
    if (!kind) letter = /\s/u.test(next) ? "" : next;
    else if ((kind === "shape" && last) || last === "joiner" || !fits(letter, next)) return true;
    last = kind;
  }
  return false;
}

/** Whether there is something to see. */
export const isSeen = (text) =>
  [...text].some((one) => ![/\s/u, NEVER, SHAPE, JOINER].some((not) => not.test(one)));
