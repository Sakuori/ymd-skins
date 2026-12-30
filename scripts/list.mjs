// The list of the gallery: what ymd reads to know which characters there are. It is always written the
// same way for the same characters, since what is signed are its bytes.
import { LICENSE, SMALL_SIDE, drawn } from "./character.mjs";
import { measure } from "./png.mjs";
import { exactly, like, list as listOf, object, text, whole } from "./shape.mjs";

/** The limits that ymd has too: a list over them is refused by every ymd, so it is never signed. The
 * weight comes first: near 100 characters, since almost all of it are the small drawings. */
export const MOST = 500;
export const WEIGHT = 2_000_000;
/** Bytes of a sheet and of its small one. */
export const SHEET = 1_000_000;
export const SMALL = 300_000;

export const ID = /^(?=.{3,40}$)[a-z0-9]+(-[a-z0-9]+)*-[1-9][0-9]*$/;
const id = like(ID, "an id");

const small = (value, at) => {
  like(/^[A-Za-z0-9+/]+={0,2}$/, "a picture")(value, at);
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > SMALL || bytes.toString("base64") !== value)
    throw new Error("A wrong picture");
  measure(bytes, SMALL_SIDE);
  return value;
};

const entry = object({
  id,
  version: whole(1, 1_000_000),
  author: text,
  license: exactly(LICENSE),
  bytes: whole(1, SHEET),
  sha256: like(/^[0-9a-f]{64}$/, "a sum"),
  small,
  data: drawn,
});

const shape = object({
  version: exactly(1),
  number: whole(0, Number.MAX_SAFE_INTEGER - 1),
  characters: listOf(entry, 0, MOST, `a list of ${MOST} characters at most`),
  withdrawn: listOf(id, 0, Infinity),
});

export const EMPTY = { version: 1, number: 0, characters: [], withdrawn: [] };

/** The number of the proposal of a character. */
export const proposalOf = (id) => Number(id.slice(id.lastIndexOf("-") + 1));

const inOrder = (a, b) => proposalOf(a) - proposalOf(b);

function check(value) {
  const list = shape(value);
  // Each one gives only one character, so its number is enough to know it.
  const proposals = [...list.characters.map((one) => one.id), ...list.withdrawn].map(proposalOf);
  if (new Set(proposals).size !== proposals.length)
    throw new Error("A proposal is twice in the list");
  return list;
}

export const readList = (written) => check(JSON.parse(written));

/** The next list, with these characters. */
function next(list, characters, withdrawn) {
  return check({
    version: 1,
    number: list.number + 1,
    characters: characters.toSorted((a, b) => inOrder(a.id, b.id)),
    withdrawn: withdrawn.toSorted(inOrder),
  });
}

/** Adds a character, or a new version of one that is there. */
export function add(list, id, character) {
  if (list.withdrawn.includes(id)) throw new Error(`${id} was withdrawn: it needs a new proposal`);
  const before = list.characters.find((one) => one.id === id);
  const others = list.characters.filter((one) => one !== before);
  return next(
    list,
    [...others, { id, version: (before?.version ?? 0) + 1, ...character }],
    list.withdrawn,
  );
}

/** The same characters with another number, for another signature. */
export const again = (list) => next(list, list.characters, list.withdrawn);

export function withdraw(list, id) {
  if (!list.characters.some((one) => one.id === id))
    throw new Error(`There is no ${id} in the list`);
  return next(
    list,
    list.characters.filter((one) => one.id !== id),
    [...list.withdrawn, id],
  );
}

/** Room for the signature and what holds the two. */
const SIGNED = 1000;

const weigh = (written) => Buffer.byteLength(JSON.stringify(written)) + SIGNED;

/** What is signed. */
export function writeList(list) {
  const written = JSON.stringify(check(list));
  const weight = weigh(written);
  if (weight > WEIGHT) {
    throw new Error(
      `The list is full, so nothing changed: with this it would take ${weight} bytes, and ymd reads ${WEIGHT} at most. Withdraw a character or split the list: MAINTAINING.md says how`,
    );
  }
  return written;
}

/** How full the list is, from 0 to 100. */
export const fullness = (list) => Math.ceil((weigh(JSON.stringify(list)) / WEIGHT) * 100);

/** The file that ymd downloads: the list and its signature, that can't be of different moments. */
export const pack = (written, signature) => JSON.stringify({ list: written, signature });

const packed = object({ list: String, signature: String });
export const unpack = (file) => packed(JSON.parse(file));
