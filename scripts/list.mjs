// The lists of the gallery: what ymd reads to know which drawings there are, one for each kind. A list
// is always written the same way for the same drawings, since what is signed are its bytes.
import { LICENSE } from "./character.mjs";
import { measure } from "./png.mjs";
import { exactly, like, list as listOf, object, sum, text, whole } from "./shape.mjs";

/** ymd has this limit too, and the ones of weight that each kind has: a list over them is refused by
 * every ymd, so it is never signed. */
export const MOST = 500;

export const ID = /^(?=.{3,40}$)[a-z0-9]+(-[a-z0-9]+)*-[1-9][0-9]*$/;
const id = like(ID, "an id");

/** The number of the proposal of a drawing. */
export const proposalOf = (id) => Number(id.slice(id.lastIndexOf("-") + 1));

const inOrder = (a, b) => proposalOf(a) - proposalOf(b);

/** A small drawing that goes in the list. */
export const inside = (most) => (value, at) => {
  like(/^[A-Za-z0-9+/]+={0,2}$/, "a picture")(value, at);
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > most.bytes || bytes.toString("base64") !== value)
    throw new Error("A wrong picture");
  measure(bytes, most.side);
  return value;
};

/** One that is another file: ymd asks for it when it is seen, and knows it by its sum. */
export const apart = (most) => object({ bytes: whole(1, most.bytes), sha256: sum });

/** Room for the signature and what holds the two. */
const SIGNED = 1000;
const weigh = (written) => Buffer.byteLength(JSON.stringify(written)) + SIGNED;

/** What is done with the lists of a kind. `many` is where the drawings are in it, and `head` what it
 * says of itself. */
export function listsOf({ many, head = {}, weight, sheet, small, data }) {
  const entry = object({
    id,
    version: whole(1, 1_000_000),
    author: text,
    license: exactly(LICENSE),
    bytes: whole(1, sheet.bytes),
    sha256: sum,
    small,
    data,
  });
  const shape = object({
    version: exactly(1),
    ...Object.fromEntries(Object.entries(head).map(([key, value]) => [key, exactly(value)])),
    number: whole(0, Number.MAX_SAFE_INTEGER - 1),
    [many]: listOf(entry, 0, MOST, `a list of ${MOST} ${many} at most`),
    withdrawn: listOf(id, 0, Infinity),
  });

  /** All the ids that it gave. */
  const idsOf = (list) => [...list[many].map((one) => one.id), ...list.withdrawn];

  function check(value) {
    const list = shape(value);
    // Each proposal gives only one drawing, so its number is enough to know it.
    const proposals = idsOf(list).map(proposalOf);
    if (new Set(proposals).size !== proposals.length)
      throw new Error("A proposal is twice in the list");
    return list;
  }

  /** The next list, with these drawings. */
  const next = (list, drawings, withdrawn) =>
    check({
      version: 1,
      ...head,
      number: list.number + 1,
      [many]: drawings.toSorted((a, b) => inOrder(a.id, b.id)),
      withdrawn: withdrawn.toSorted(inOrder),
    });

  const has = (list, id) => list[many].some((one) => one.id === id);

  return {
    EMPTY: { version: 1, ...head, number: 0, [many]: [], withdrawn: [] },
    /** The drawings that it offers. */
    of: (list) => list[many],
    idsOf,
    has,
    readList: (written) => check(JSON.parse(written)),

    /** Adds a drawing, or a new version of one that is there. */
    add(list, id, drawing) {
      if (list.withdrawn.includes(id))
        throw new Error(`${id} was withdrawn: it needs a new proposal`);
      const before = list[many].find((one) => one.id === id);
      const others = list[many].filter((one) => one !== before);
      const version = (before?.version ?? 0) + 1;
      return next(list, [...others, { id, version, ...drawing }], list.withdrawn);
    },

    /** The same drawings with another number, for another signature. */
    again: (list) => next(list, list[many], list.withdrawn),

    withdraw(list, id) {
      if (!has(list, id)) throw new Error(`There is no ${id} in the list`);
      const others = list[many].filter((one) => one.id !== id);
      return next(list, others, [...list.withdrawn, id]);
    },

    /** What is signed. */
    writeList(list) {
      const written = JSON.stringify(check(list));
      const takes = weigh(written);
      if (takes > weight) {
        throw new Error(
          `The list is full, so nothing changed: with this it would take ${takes} bytes, and ymd reads ${weight} at most. Withdraw one of its ${many} or split the list: MAINTAINING.md says how`,
        );
      }
      return written;
    },

    /** How full the list is, from 0 to 100: in weight, or in how many there are. */
    fullness: (list) =>
      Math.ceil(Math.max(weigh(JSON.stringify(list)) / weight, list[many].length / MOST) * 100),
  };
}

/** The file that ymd downloads: the list and its signature, that can't be of different moments. */
export const pack = (written, signature) => JSON.stringify({ list: written, signature });

const packed = object({ list: String, signature: String });
export const unpack = (file) => packed(JSON.parse(file));
