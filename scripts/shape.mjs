// Checks that a value has the shape it should, and gives a new one with only that, always in the same
// order. What is not expected is an error, not something to leave out.
import { hasHidden, isSeen } from "./unseen.mjs";

export class Senseless extends Error {}

const no = (at, what) => {
  throw new Senseless(`${at || "it"} ${what}`);
};

export const TEXT = 40;

export const isText = (value) =>
  typeof value === "string" &&
  isSeen(value) &&
  value === value.trim() &&
  [...value].length <= TEXT &&
  !hasHidden(value);

export const text = (value, at) => (isText(value) ? value : no(at, "is not a short text"));

export const exactly = (one) => (value, at) => (value === one ? one : no(at, "is another value"));

export const number = (least, most) => (value, at) =>
  typeof value === "number" && value >= least && value <= most
    ? value
    : no(at, `is not a number from ${least} to ${most}`);

export const whole = (least, most) => (value, at) =>
  Number.isSafeInteger(value) ? number(least, most)(value, at) : no(at, "is not a whole number");

/** Also whole, since half of any other has no end. */
export const even = (least, most) => (value, at) =>
  value % 2 === 0 ? number(least, most)(value, at) : no(at, "is not an even number");

export const like = (pattern, what) => (value, at) =>
  typeof value === "string" && pattern.test(value) ? value : no(at, `is not ${what}`);

/** The SHA-256 of a file. */
export const sum = like(/^[0-9a-f]{64}$/, "a sum");

export const list =
  (of, least, most, what = "a list of the right length") =>
  (value, at) =>
    Array.isArray(value) && value.length >= least && value.length <= most
      ? value.map((one, i) => of(one, `${at}[${i}]`))
      : no(at, `is not ${what}`);

export const object =
  (fields, optional = []) =>
  (value, at = "") => {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      no(at, "is not an object");
    const unknown = Object.keys(value).find((key) => !Object.hasOwn(fields, key));
    if (unknown !== undefined) no(at, "has something that is not known");
    const checked = {};
    for (const [key, check] of Object.entries(fields)) {
      if (Object.hasOwn(value, key)) checked[key] = check(value[key], at ? `${at}.${key}` : key);
      else if (!optional.includes(key)) no(at, `has no ${key}`);
    }
    return checked;
  };
