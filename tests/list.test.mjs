import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { KINDS } from "../scripts/kinds.mjs";
import { ID, pack, unpack } from "../scripts/list.mjs";
import { entry, png, stageEntry } from "./support.mjs";

const { EMPTY, add, fullness, readList, withdraw, writeList } = KINDS.character.list;
const SMALL = 300_000;
const WEIGHT = 2_000_000;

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

const stages = KINDS.stage.list;
const reef = stageEntry("Arrecife", "Ana");

test("the list of the characters is written as always, and the one of the stages says what it is", () => {
  assert.equal(writeList(EMPTY), '{"version":1,"number":0,"characters":[],"withdrawn":[]}');
  const written = JSON.parse(writeList(add(EMPTY, "luna-9", luna)));
  const keys = "id version author license bytes sha256 small data";
  assert.equal(Object.keys(written.characters[0]).join(" "), keys);

  const empty = '{"version":1,"kind":"stages","number":0,"stages":[],"withdrawn":[]}';
  assert.equal(stages.writeList(stages.EMPTY), empty);
  const list = stages.add(stages.EMPTY, "reef-31", reef);
  assert.deepEqual(list.stages, [{ id: "reef-31", version: 1, ...reef }]);
  assert.equal(Object.keys(JSON.parse(stages.writeList(list)).stages[0]).join(" "), keys);
  assert.equal(stages.writeList(stages.readList(stages.writeList(list))), stages.writeList(list));
  assert.deepEqual(stages.withdraw(list, "reef-31").withdrawn, ["reef-31"]);
});

test("a list of one kind is not taken for the other", () => {
  const [ours, theirs] = [add(EMPTY, "luna-9", luna), stages.add(stages.EMPTY, "reef-31", reef)];
  const { kind, ...silent } = theirs;
  assert.equal(kind, "stages");
  for (const list of [
    theirs,
    stages.EMPTY,
    { ...ours, kind },
    { ...ours, kind: "characters" },
    { ...ours, stages: [] },
  ]) {
    assert.throws(() => readList(JSON.stringify(list)), /not known/);
  }
  for (const list of [
    ours,
    EMPTY,
    silent,
    { ...theirs, kind: "characters" },
    { ...theirs, characters: [] },
  ]) {
    assert.throws(() => stages.readList(JSON.stringify(list)), /not known|has no|another value/);
  }
  assert.throws(() => add(EMPTY, "reef-31", reef), /is not a picture/);
  assert.throws(() => stages.add(stages.EMPTY, "luna-9", luna), /is not an object/);
});

test("a stage that ymd would refuse is not in a list", () => {
  const list = stages.add(stages.EMPTY, "reef-31", reef);
  const [one] = list.stages;
  const { sky, ...others } = one.data.pieces;
  const withSky = (change) => ({
    stages: [{ ...one, data: { ...one.data, pieces: { ...others, sky: { ...sky, ...change } } } }],
  });
  for (const [change, why] of [
    [{ stages: Array(501).fill(one) }, /500 stages/],
    [{ stages: [one, one] }, /twice/],
    [{ withdrawn: ["reef-31"] }, /twice/],
    [{ stages: [{ ...one, bytes: 1_000_001 }] }, /number/],
    [{ stages: [{ ...one, small: { ...one.small, bytes: 100_001 } }] }, /number/],
    [{ stages: [{ ...one, small: { ...one.small, sha256: "x" } }] }, /a sum/],
    [{ stages: [{ ...one, license: "MIT" }] }, /another value/],
    // ymd makes the addresses: a list has none.
    [{ stages: [{ ...one, url: "https://evil.example/x.png" }] }, /not known/],
    [{ stages: [{ ...one, data: { ...one.data, pieces: others } }] }, /has no sky/],
    [{ stages: [{ ...one, data: { ...one.data, lights: "#fff" } }] }, /not known/],
    [withSky({ x: 1 }), /even/],
    [withSky({ x: -2 }), /number/],
    [withSky({ w: 0 }), /number/],
    [withSky({ h: 2050 }), /number/],
    [withSky({ w: "16" }), /number/],
    [withSky({ scale: 2 }), /not known/],
  ]) {
    assert.throws(() => stages.writeList({ ...list, ...change }), why);
  }
});

test("all the stages that there can be fit in their list, and no more", () => {
  const name = "W".repeat(40);
  const box = { x: 2046, y: 2046, w: 2048, h: 2048 };
  const pieces = Object.fromEntries(Object.keys(reef.data.pieces).map((one) => [one, box]));
  // The longest ones, but for what has more bytes than letters.
  const longest = {
    ...reef,
    author: name,
    bytes: 1_000_000,
    small: { ...reef.small, bytes: 100_000 },
    data: { name, pieces },
  };
  const of = (count) => ({
    ...stages.EMPTY,
    stages: Array.from({ length: count }, (_, i) => ({
      id: `${"a".repeat(28)}-${i + 1}`,
      version: 1,
      ...longest,
    })),
  });
  const whole = pack(stages.writeList(of(500)), "s".repeat(400));
  assert(Buffer.byteLength(whole) < 1_000_000, `it takes ${whole.length}`);
  // It says that it is full, though there is room in weight.
  assert.equal(stages.fullness(of(500)), 100);
  assert.throws(() => stages.writeList(of(501)), /500 stages at most/);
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
