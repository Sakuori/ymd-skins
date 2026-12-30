// Where a character goes in the gallery: a new one, or a new version of one that its author has there.
// Who keeps the gallery reads it before accepting, and `publish` does that and nothing else.
import { ID, proposalOf } from "./list.mjs";
import { slug } from "./text.mjs";

/** Letters of the name that an id has. Always the same ones, however long the number is. */
const LETTERS = 28;

/** A name as it is compared: neither how it is written inside nor its capitals make another one. */
const compared = (name) => name.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");

/** The id and the version that it will have. Null if its proposal already gave a character, that was
 * withdrawn or has another name: each one gives only one. */
export async function placeOf(name, number, person, list, github) {
  const sameName = list.characters.filter((one) => compared(one.data.name) === compared(name));
  for (const { id, version } of sameName.toReversed()) {
    if ((await github.authorOf(proposalOf(id))) === person) return { id, version: version + 1 };
  }
  const ids = [...list.characters.map((one) => one.id), ...list.withdrawn];
  if (ids.some((id) => proposalOf(id) === number)) return null;
  return { id: `${slug(name, LETTERS)}-${number}`, version: 1 };
}

/** In one word, as a job tells it to another: `luna-12/2`. It is also where its sheet is. */
export const writePlace = ({ id, version }) => `${id}/${version}`;

export function readPlace(text) {
  const [, id, version] = /^([^/]+)\/([1-9][0-9]{0,5})$/.exec(text) ?? [];
  if (!ID.test(id)) throw new Error("Not a place of the gallery");
  return { id, version: Number(version) };
}
