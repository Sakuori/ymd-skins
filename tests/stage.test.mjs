import assert from "node:assert/strict";
import { test } from "node:test";
import { PIECES } from "../scripts/fault.mjs";
import { readCleaned, writeStage } from "../scripts/stage.mjs";
import { stage } from "./support.mjs";

const SHEET = { w: 64, h: 64 };
const SMALL = { w: 32, h: 32 };

test("what the program reads has the name and the author, and nothing else of who proposes", () => {
  assert.deepEqual(writeStage({ name: "Arrecife", author: "Ana", address: "x", kind: "stage" }), {
    version: 1,
    name: "Arrecife",
    author: "Ana",
    license: "CC-BY-4.0",
  });
});

test("what ymd-karaoke leaves of a stage is what the list carries", () => {
  const { author, license, data } = readCleaned(stage(), SHEET, SMALL);
  assert.deepEqual({ ...data, author, license }, stage());
  // With its keys always in the same order.
  const turned = Object.fromEntries(Object.entries(stage()).toReversed());
  turned.pieces = Object.fromEntries(Object.entries(turned.pieces).toReversed());
  const read = readCleaned(turned, SHEET, SMALL);
  assert.equal(JSON.stringify(read), JSON.stringify(readCleaned(stage(), SHEET, SMALL)));
  assert.deepEqual(Object.keys(read.data.pieces), PIECES.stage);
});

test("a stage that makes no sense is not published", () => {
  for (const change of [
    (one) => (one.more = 1),
    (one) => (one.license = "MIT"),
    (one) => (one.name = " "),
    (one) => (one.pieces = []),
    (one) => delete one.pieces.petalB,
    (one) => (one.pieces.head = one.pieces.sky),
    (one) => (one.pieces.sky = { ...one.pieces.sky, x: 34 }),
    (one) => (one.pieces.sky = { ...one.pieces.sky, y: 50 }),
    (one) => (one.pieces.sky = { ...one.pieces.sky, w: 31 }),
    (one) => (one.pieces.sky = { ...one.pieces.sky, x: 0.5 }),
    (one) => (one.pieces.sky = { ...one.pieces.sky, x: null }),
  ]) {
    const made = stage();
    change(made);
    assert.throws(() => readCleaned(made, SHEET, SMALL), undefined, change.toString());
  }
});

test("the small one of a stage is half of its sheet, so that the same places are good for both", () => {
  for (const small of [
    { w: 32, h: 30 },
    { w: 30, h: 32 },
    { w: 64, h: 64 },
  ]) {
    assert.throws(() => readCleaned(stage(), SHEET, small), /not half/);
  }
  assert.throws(() => readCleaned(stage(), { w: 65, h: 64 }, SMALL), /not half/);
});
