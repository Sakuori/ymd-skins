import assert from "node:assert/strict";
import { test } from "node:test";
import { readCleaned, readWritten } from "../scripts/character.mjs";
import { object } from "../scripts/shape.mjs";
import { measure } from "../scripts/png.mjs";
import { DATA, character, chunk, png } from "./support.mjs";

const SHEET = { w: 64, h: 64 };
const wrong = (data) =>
  assert.throws(() => readWritten({ data, name: "Luna", author: "Ana" }), { why: "data" }, data);

test("the data that ymd writes are read, with the name and the author of the form", () => {
  const read = readWritten({ data: DATA, name: "Luna", author: "Ana" });
  assert.deepEqual(read, { ...JSON.parse(DATA), name: "Luna", author: "Ana" });
});

test("data with something that is not known are refused", () => {
  const change = (key, value, inside) => {
    const data = JSON.parse(DATA);
    (inside ? data[inside] : data)[key] = value;
    return JSON.stringify(data);
  };
  wrong(change("script", "alert(1)"));
  wrong(change("onload", "x", "face"));
  wrong(change("tail", [1, 2], "points"));
  wrong('{"version":1,"__proto__":{"name":"x"}}');
  wrong('{"version":1,"constructor":1}');
});

test("data that are not data are refused", () => {
  for (const data of ["", "Luna", "[]", "null", "3", '{"face":[]}', '{"points":null}', "{,}"]) {
    wrong(data);
  }
  wrong(JSON.stringify({ name: "x".repeat(9000) }));
});

test("what ymd-karaoke leaves is what the list carries", () => {
  const { author, license, data } = readCleaned(character(), SHEET);
  assert.deepEqual({ ...data, author, license }, character());
  // With its keys always in the same order.
  const turned = Object.fromEntries(Object.entries(character()).toReversed());
  assert.equal(
    JSON.stringify(readCleaned(turned, SHEET)),
    JSON.stringify(readCleaned(character(), SHEET)),
  );
});

test("a character that makes no sense is not published", () => {
  for (const change of [
    (one) => (one.more = 1),
    (one) => (one.tall = 1131),
    (one) => (one.arm = 0),
    (one) => (one.joints.neck = { x: 0, y: -1131 }),
    (one) => (one.mic = { x: 1, y: 1 }),
    (one) => (one.mic = { x: 1000, y: 1000 }),
    (one) => (one.face.scale = 9),
    (one) => (one.pieces.head = { ...one.pieces.head, pivot: { x: 1025, y: 0 } }),
    (one) => (one.arm = "175"),
    (one) => (one.mic = null),
    (one) => (one.mic = { x: 1 }),
    (one) => (one.name = "a\nb"),
    (one) => (one.license = "MIT"),
    (one) => (one.face.ink = "url(x)"),
    (one) => one.face.eyes.push({ x: 1, y: 1 }),
    (one) => (one.pieces.tail = one.pieces.head),
    (one) => delete one.pieces.head,
    (one) => (one.pieces.head = { ...one.pieces.head, w: 65 }),
    (one) => (one.pieces.head = { ...one.pieces.head, h: 65 }),
    (one) => (one.pieces.head = { ...one.pieces.head, x: 0.5 }),
    (one) => (one.pieces.head = { ...one.pieces.head, flip: "yes" }),
  ]) {
    const one = structuredClone(character());
    change(one);
    assert.throws(() => readCleaned(one, SHEET), Error, String(change));
  }
});

test("a sheet is only a picture", () => {
  assert.deepEqual(measure(png(20, 10), 1024), { w: 20, h: 10 });
  const text = chunk("tEXt", Buffer.from("Comment\0hello"));
  const moves = chunk("acTL", Buffer.alloc(8));
  const good = png(20, 10);
  const damaged = Buffer.from(good);
  damaged[20] ^= 1;
  /** With another header: it goes from its byte 16, and its sum after it. */
  const headed = (at, value) => {
    const head = Buffer.from(good.subarray(16, 29));
    head[at] = value;
    return Buffer.concat([good.subarray(0, 8), chunk("IHDR", head), good.subarray(33)]);
  };
  const longer = Buffer.from(good);
  longer.writeUInt32BE(1000, 33);
  const wide = chunk("IHDR", Buffer.concat([good.subarray(16, 29), Buffer.alloc(1)]));
  for (const [picture, why] of [
    [Buffer.from("<svg/>"), /Not a PNG/],
    [png(20, 10, { extra: [text] }), /more than the picture/],
    [png(20, 10, { extra: [moves] }), /more than the picture/],
    [Buffer.concat([good, Buffer.from("PK\x03\x04")]), /cut/],
    [Buffer.concat([good, chunk("IDAT", Buffer.alloc(0))]), /out of order/],
    [good.subarray(0, -4), /cut/],
    [Buffer.concat([good, Buffer.from("PK")]), /cut/],
    [longer, /cut/],
    [Buffer.concat([good.subarray(0, 8), wide, good.subarray(33)]), /wrong header/],
    // Another compression, another filter, interlaced, and a kind of color that there is not.
    ...[10, 11, 12].map((at) => [headed(at, 1), /not used/]),
    [headed(9, 5), /not used/],
    [headed(3, 0), /wrong size/],
    [headed(7, 0), /wrong size/],
    [damaged, /damaged/],
    [png(2000, 10), /wrong size/],
    [png(10, 2000), /wrong size/],
    [png(20, 10, { depth: 16 }), /not used/],
    [png(20, 10, { rows: Buffer.alloc(5) }), /cut/],
    [png(20, 10, { rows: Buffer.alloc(1e6) }), /larger/],
  ]) {
    assert.throws(() => measure(picture, 1024), why);
  }
});

test("what is not an object is not looked into", () => {
  for (const value of [null, [], "text", 5, undefined]) {
    assert.throws(() => object({})(value), /is not an object/);
  }
});

test("a piece can't be larger than who has it", () => {
  const one = structuredClone(character());
  const wide = { w: 1024, h: 1024 };
  one.pieces.torso = { ...one.pieces.torso, ...wide, scale: 1.1 };
  readCleaned(one, wide);
  one.pieces.torso.scale = 1.2;
  assert.throws(() => readCleaned(one, wide), /taller than its owner/);
});
