import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY, add, withdraw } from "../scripts/list.mjs";
import { placeOf, readPlace, writePlace } from "../scripts/place.mjs";
import { entry } from "./support.mjs";

/** Who opened each proposal: the first ones Ana, and the last ones Blas. */
const github = { authorOf: async (number) => (number < 100 ? 7 : 8) };
const where = async (name, number, list = EMPTY) => {
  const place = await placeOf(name, number, number < 100 ? 7 : 8, list, github);
  return place && writePlace(place);
};
const withNames = (names) =>
  Object.entries(names).reduce((list, [id, name]) => add(list, id, entry(name)), EMPTY);

test("a character is replaced only by its author and with its name", async () => {
  const list = withNames({ "character-5": "ルナ", "luna-6": "Luna", "luna-101": "Luna" });
  for (const [name, number, place] of [
    ["ルナ", 9, "character-5/2"],
    ["太郎", 9, "character-9/1"],
    ["Luna", 9, "luna-6/2"],
    ["Luna", 102, "luna-101/2"],
    ["Luna!", 9, "luna-9/1"],
    ["Lüna", 9, "luna-9/1"],
    // Written in another way inside, but the same name for who reads it.
    ["LUNA", 9, "luna-6/2"],
    ["Ｌｕｎａ", 9, "luna-6/2"],
  ]) {
    assert.equal(await where(name, number, list), place, name);
  }
  const accents = withNames({ "lucia-5": "Luc\u00eda Paz" });
  assert.equal(await where("Luci\u0301a  Paz", 9, accents), "lucia-5/2");
});

test("a long name is cut the same with any number", async () => {
  const name = "Maximiliana de los Altos de Copán";
  for (const number of [9, 10, 12345678]) {
    assert.equal(await where(name, number), `maximiliana-de-los-altos-de-${number}/1`);
  }
  const list = withNames({ "maximiliana-de-los-altos-de-9": name });
  assert.equal(await where(name, 10, list), "maximiliana-de-los-altos-de-9/2");
  assert.equal(await where(`${name}.`, 10, list), "maximiliana-de-los-altos-de-10/1");
});

test("a proposal gives only one character", async () => {
  const list = withNames({ "character-5": "ルナ", "sol-6": "Sol" });
  assert.equal(await where("太郎", 5, list), null);
  assert.equal(await where("ルナ", 5, list), "character-5/2");
  assert.equal(await where("Sol", 6, withdraw(list, "sol-6")), null);
});

test("a place is told in one word, and nothing else is one", () => {
  assert.deepEqual(readPlace("luna-12/2"), { id: "luna-12", version: 2 });
  for (const text of [
    "",
    "luna-12",
    "luna-12/0",
    "../x-1/1",
    "luna-12/2/3",
    "Luna-12/1",
    "a-1/1\n",
  ]) {
    assert.throws(() => readPlace(text), /Not a place/, text);
  }
});
