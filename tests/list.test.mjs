import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import {
  EMPTY,
  ID,
  SMALL,
  WEIGHT,
  add,
  fullness,
  pack,
  readList,
  unpack,
  withdraw,
  writeList,
} from "../scripts/list.mjs";
import { entry, png } from "./support.mjs";

const luna = entry("Luna", "Ana");
const sol = entry("Sol", "Blas");
const ids = (list) => list.characters.map((one) => `${one.id} v${one.version}`);

test("a character is added with the next number, and the last ones go last", () => {
  const one = add(EMPTY, "sol-12", sol);
  const two = add(one, "luna-9", luna);
  assert.equal(two.number, 2);
  assert.deepEqual(ids(two), ["luna-9 v1", "sol-12 v1"]);
  assert.deepEqual(two.characters[0], { id: "luna-9", version: 1, ...luna });
  // The one that there was is as it was.
  assert.deepEqual(ids(one), ["sol-12 v1"]);
  assert.deepEqual(EMPTY.characters, []);
});

test("the same id is a new version", () => {
  const list = add(add(EMPTY, "luna-9", luna), "luna-9", { ...luna, bytes: 5 });
  assert.deepEqual(ids(list), ["luna-9 v2"]);
  assert.equal(list.characters[0].bytes, 5);
});

test("one that is withdrawn leaves the list, and its id does not come back", () => {
  const list = withdraw(add(add(EMPTY, "luna-9", luna), "sol-12", sol), "luna-9");
  assert.deepEqual([ids(list), list.withdrawn, list.number], [["sol-12 v1"], ["luna-9"], 3]);
  assert.throws(() => add(list, "luna-9", luna), /withdrawn/);
  assert.throws(() => withdraw(list, "luna-9"), /There is no/);
});

test("the list is always written the same way", () => {
  const one = writeList(add(add(EMPTY, "luna-9", luna), "sol-12", sol));
  const turned = JSON.parse(one, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).toReversed())
      : value,
  );
  assert.equal(writeList(turned), one);
  assert.equal(writeList(readList(one)), one);
  assert.deepEqual(unpack(pack(one, "a signature\n")), { list: one, signature: "a signature\n" });
});

test("a list that ymd would refuse is not written", () => {
  const list = add(EMPTY, "luna-9", luna);
  const [one] = list.characters;
  const heavy = png(300, 300, { rows: randomBytes((300 * 4 + 1) * 300) });
  assert(heavy.length > SMALL);
  const loose = [16, 17, 18]
    .map((side) => png(side, side).toString("base64"))
    .find((one) => one.endsWith("="));
  for (const [change, why] of [
    [{ characters: Array(501).fill(one) }, /500 characters/],
    [{ characters: [one, one] }, /twice/],
    [{ withdrawn: ["luna-9"] }, /twice/],
    [{ withdrawn: ["sol-9"] }, /twice/],
    [{ number: -1 }, /number/],
    [{ number: 1.5 }, /number/],
    [{ version: 2 }, /version/],
    [{ more: 1 }, /not known/],
    [{ characters: [{ ...one, id: "Luna" }] }, /an id/],
    [{ characters: [{ ...one, author: "x".repeat(41) }] }, /short text/],
    [{ characters: [{ ...one, bytes: 1_000_001 }] }, /number/],
    [{ characters: [{ ...one, sha256: "x" }] }, /a sum/],
    [{ characters: [{ ...one, small: "data:image/png;base64,AAAA" }] }, /a picture/],
    [{ characters: [{ ...one, small: heavy.toString("base64") }] }, /wrong picture/],
    // The same bytes written in another way: the list has to be only one text.
    [{ characters: [{ ...one, small: loose.replace(/.(=+)$/, "/$1") }] }, /wrong picture/],
    [{ characters: [{ ...one, small: png(600, 10).toString("base64") }] }, /wrong size/],
  ]) {
    assert.throws(() => writeList({ ...list, ...change }), why);
  }
});

test("a list over 2 MB is not signed", () => {
  // Noise, that can't be compressed.
  const rows = randomBytes((200 * 4 + 1) * 200);
  const small = png(200, 200, { rows }).toString("base64");
  let list = EMPTY;
  const fill = () => {
    for (let i = 1; i < 30; i++) list = add(list, `luna-${i}`, { ...luna, small });
  };
  fill();
  assert.throws(() => writeList(list), /The list is full, so nothing changed.+ 2000000 at most/);
  const fits = { ...list, characters: list.characters.slice(0, 8) };
  const weight = Buffer.byteLength(pack(writeList(fits), "s".repeat(400)));
  assert(weight <= WEIGHT);
  assert(Math.abs(fullness(fits) - (weight / WEIGHT) * 100) < 2);
  assert(fullness(list) > 100 && fullness(EMPTY) === 1);
});

test("an id says which proposal it is of", () => {
  for (const id of ["luna-9", "a-1", "luna-2-12", `${"a".repeat(38)}-1`]) assert.match(id, ID);
  for (const id of [
    "luna",
    "luna-09",
    "Luna-9",
    "-luna-9",
    "lu--na-9",
    "../x-9",
    "luna-9\n",
    `${"a".repeat(39)}-1`,
  ]) {
    assert.doesNotMatch(id, ID);
  }
});
