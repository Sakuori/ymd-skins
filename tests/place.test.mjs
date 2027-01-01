import assert from "node:assert/strict";
import { test } from "node:test";
import { KINDS } from "../scripts/kinds.mjs";
import { placeOf, readPlace, writePlace } from "../scripts/place.mjs";
import { entry, lists, stageEntry } from "./support.mjs";

const { EMPTY, add, withdraw } = KINDS.character.list;

/** Who opened each proposal: the first ones Ana, and the last ones Blas. */
const github = { authorOf: async (number) => (number < 100 ? 7 : 8) };
const placed = async (kind, name, number, all) => {
  const place = await placeOf(KINDS[kind], name, number, number < 100 ? 7 : 8, all, github);
  return place && writePlace(place);
};
const where = (name, number, list = EMPTY) =>
  placed("character", name, number, lists({ character: list }));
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

test("a name is only of its kind, and a proposal too", async () => {
  const stages = KINDS.stage.list;
  const reefs = stages.add(stages.EMPTY, "luna-31", stageEntry("Luna"));
  const both = lists({ character: withNames({ "luna-6": "Luna", "sol-7": "Sol" }), stage: reefs });
  for (const [kind, name, number, place] of [
    ["stage", "Luna", 40, "stages/luna-31/2"],
    ["character", "Luna", 40, "luna-6/2"],
    // One with the same name is not replaced by something else.
    ["stage", "Sol", 40, "stages/sol-40/1"],
    ["stage", "歌", 40, "stages/stage-40/1"],
    // Nobody else can replace it.
    ["stage", "Luna", 140, "stages/luna-140/1"],
    // These proposals already gave something of the other kind: neither a new one nor another version.
    ["stage", "Mar", 6, null],
    ["stage", "Luna", 6, null],
    ["character", "Mar", 31, null],
    ["character", "Luna", 31, null],
  ]) {
    assert.equal(await placed(kind, name, number, both), place, `${kind} ${name} ${number}`);
  }
  // Also once it is withdrawn.
  const gone = {
    character: withdraw(both.character, "luna-6"),
    stage: stages.withdraw(reefs, "luna-31"),
  };
  assert.equal(await placed("stage", "Mar", 6, gone), null);
  assert.equal(await placed("character", "Mar", 31, gone), null);
  assert.equal(await placed("stage", "Luna", 31, gone), null);
});

test("a place is told in one word, and nothing else is one", () => {
  const { character, stage } = KINDS;
  assert.deepEqual(readPlace("luna-12/2"), { kind: character, id: "luna-12", version: 2 });
  assert.deepEqual(readPlace("stages/reef-31/1"), { kind: stage, id: "reef-31", version: 1 });
  for (const text of [
    "stages/1",
    "stage/reef-31/1",
    "stages/stages/reef-31/1",
    "stages/../x-1/1",
    "/luna-12/1",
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
