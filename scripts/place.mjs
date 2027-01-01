// Where a drawing goes in the gallery: a new one, or a new version of one that its author has there.
// Who keeps the gallery reads it before accepting, and `publish` does that and nothing else.
import { ALL } from "./kinds.mjs";
import { ID, proposalOf } from "./list.mjs";
import { slug } from "./text.mjs";

/** Letters of the name that an id has. Always the same ones, however long the number is. */
const LETTERS = 28;

/** A name as it is compared: neither how it is written inside nor its capitals make another one. */
const compared = (name) => name.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");

/** The id and the version that it will have. Null if its proposal already gave a drawing, that was
 * withdrawn, has another name or is of the other kind: each one gives only one. `lists` has the one of
 * each kind, and both are looked at, since a proposal can be edited into the other form. */
export async function placeOf(kind, name, number, person, lists, github) {
  const gave = ({ name, list }) => list.idsOf(lists[name]).some((id) => proposalOf(id) === number);
  if (ALL.some((other) => other !== kind && gave(other))) return null;
  const drawings = kind.list.of(lists[kind.name]);
  const sameName = drawings.filter((one) => compared(one.data.name) === compared(name));
  for (const { id, version } of sameName.toReversed()) {
    if ((await github.authorOf(proposalOf(id))) === person) {
      return { kind, id, version: version + 1 };
    }
  }
  if (gave(kind)) return null;
  return { kind, id: `${slug(name, LETTERS, kind.name)}-${number}`, version: 1 };
}

/** In one word, as a job tells it to another: `luna-12/2`, or `stages/reef-31/1`. It is also where its
 * sheet is. */
export const writePlace = ({ kind, id, version }) => `${kind.folder}${id}/${version}`;

export function readPlace(text) {
  const [, folder = "", id, version] = /^(stages\/)?([^/]+)\/([1-9][0-9]{0,5})$/.exec(text) ?? [];
  if (!ID.test(id)) throw new Error("Not a place of the gallery");
  return { kind: ALL.find((kind) => kind.folder === folder), id, version: Number(version) };
}
