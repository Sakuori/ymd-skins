import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { readWritten } from "../scripts/character.mjs";
import { isText } from "../scripts/shape.mjs";
import { writeStage } from "../scripts/stage.mjs";
import { KINDS } from "../scripts/kinds.mjs";
import { readFolder } from "../scripts/reviewed.mjs";
import { CELLS, POINTS, SHEET, STAGE_CELLS, STAGE_SIZE, wrongIn } from "./cells.mjs";
import { NO_KARAOKE, NO_STAGES } from "./real.mjs";
import { folder, here, pixels, stageSheet, text } from "./support.mjs";

const drawingsOf = (kind) => readdirSync(here(`../${kind}`)).filter((name) => !name.includes("."));
const sizeOf = (bytes) => ({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) });

test("the guide follows the table of the sheet", () => {
  const guide = readFileSync(here("../guide/guide.png"));
  assert.deepEqual(sizeOf(guide), SHEET);
  assert(guide.length < 80_000, "ymd-karaoke carries it inside");

  const source = text("../guide/guide.html");
  const all = (id) =>
    [...source.matchAll(new RegExp(`<use href="#${id}" x="(\\d+)" y="(\\d+)" />`, "g"))]
      .map((one) => `${one[1]},${one[2]}`)
      .toSorted();
  const joints = Object.values(CELLS).map(({ x, y, joint }) => `${x + joint[0]},${y + joint[1]}`);
  assert.deepEqual(all("joint"), joints.toSorted());
  const points = Object.values(POINTS).map(String);
  // The other elbow, that is in the same place of its cell; and the one that the legend explains.
  assert.deepEqual(all("point"), [...points, "600,905", "1650,1232"].toSorted());
});

test("the guide of a stage has the shape of its sheet, and is light to be read", () => {
  const guide = readFileSync(here("../guide/stage.png"));
  const { w, h } = sizeOf(guide);
  assert.deepEqual({ w: w * 2, h: h * 2 }, STAGE_SIZE);
  assert(guide.length < 200_000, `${guide.length}`);
});

test("the documents have the measures of each cell", () => {
  const all = Object.values(STAGE_CELLS).map(({ x, y, w, h }) => `${x}, ${y}, ${w}, ${h}`);
  for (const file of ["README.md", "README.es.md"]) {
    for (const cell of [...all, "2000, 1250, 560, 350"]) {
      assert(text(`../${file}`).includes(cell), `${file}: ${cell}`);
    }
  }
});

test("a sheet of a stage is known to be good or wrong", () => {
  const { sky, side, floor, lampB } = STAGE_CELLS;
  const CLEAR = [0, 0, 0, 0];
  for (const [more, wrong] of [
    [[], []],
    [[[sky.x + 700, 300, 1, 1, [9, 9, 9, 254]]], ["gap sky"]],
    [[[side.x, side.y, 4, side.h, CLEAR]], ["gap side"]],
    // Its last pixels are enough, and it is what the program also takes.
    [[[floor.x, floor.y, 3, floor.h, CLEAR]], []],
    [[[floor.x, floor.y, 4, floor.h, CLEAR]], ["gap floor"]],
    [[[lampB.x, lampB.y, lampB.w, lampB.h, CLEAR]], ["empty lampB"]],
    [[[lampB.x + 100, lampB.y + 3, 9, 30]], ["edge lampB"]],
    [[[2100, 1300, 1, 1]], ["outside"]],
  ]) {
    assert.deepEqual(wrongIn(pixels(stageSheet(...more))), wrong);
  }
});

for (const name of drawingsOf("stages")) {
  const path = (file) => here(`../stages/${name}/${file}`);
  const data = JSON.parse(readFileSync(path("stage.json"), "utf8"));

  test(`${name}: it is a stage, with its eleven pieces in place`, () => {
    assert(isText(data.name) && isText(data.author));
    assert.deepEqual(data, writeStage(data));
    const bytes = readFileSync(path("sheet.png"));
    assert(bytes.length <= KINDS.stage.limits.sent);
    assert.deepEqual(sizeOf(bytes), STAGE_SIZE);
    assert.deepEqual([bytes[24], bytes[25]], [8, 6]);
    assert.deepEqual(wrongIn(pixels(bytes)), []);
  });

  test(`${name}: ymd-karaoke takes it`, { skip: NO_STAGES }, (t) => {
    const out = folder(t);
    const args = ["stage", "--protocol", "1", "--in", here(`../stages/${name}`), "--out", out];
    const run = spawnSync(process.env.YMD_KARAOKE, args, { encoding: "utf8" });
    assert.equal(run.status, 0, run.stdout);
    const { drawing } = readFolder(out, KINDS.stage);
    assert.deepEqual([drawing.data.name, drawing.author], [data.name, data.author]);
  });
}

for (const name of drawingsOf("characters")) {
  const path = (file) => here(`../characters/${name}/${file}`);
  const data = JSON.parse(readFileSync(path("character.json"), "utf8"));

  test(`${name}: its data are good`, () => {
    assert(isText(data.name) && isText(data.author));
    readWritten({ ...data, data: JSON.stringify(data) });
    const within = ([x, y], { x: left, y: top, w, h }) =>
      x > left && y > top && x < left + w && y < top + h;
    const { eyes = [], mouth, elbow, floor, mic, ...torso } = data.points ?? {};
    const cells = [
      ...[...eyes, mouth].map((point) => [point, CELLS.head]),
      ...Object.values(torso).map((point) => [point, CELLS.torso]),
      [elbow, CELLS.armR],
      [floor, CELLS.legR],
      [mic, CELLS.foreR],
    ];
    for (const [point, cell] of cells) assert(!point || within(point, cell), String(point));
  });

  test(`${name}: each piece is in its cell, with its joint inside`, () => {
    const bytes = readFileSync(path("sheet.png"));
    assert(bytes.length < 4 * 1024 * 1024);
    assert.deepEqual(sizeOf(bytes), SHEET);
    assert.deepEqual([bytes[24], bytes[25]], [8, 6]);
    const { alpha } = pixels(bytes);
    let painted = 0;
    for (const { x, y, w, h, joint } of Object.values(CELLS)) {
      assert.equal(alpha(x + joint[0], y + joint[1]), 255);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          if (!alpha(x + i, y + j)) continue;
          painted++;
          assert(i > 0 && j > 0 && i < w - 1 && j < h - 1, "it touches the edge");
        }
      }
    }
    let all = 0;
    for (let y = 0; y < SHEET.h; y++) for (let x = 0; x < SHEET.w; x++) if (alpha(x, y)) all++;
    assert.equal(all, painted, "there is something out of the cells");
  });

  test(`${name}: ymd-karaoke takes it`, { skip: NO_KARAOKE }, (t) => {
    const out = folder(t);
    const args = ["character", "--protocol", "1", "--in", here(`../characters/${name}`)];
    const run = spawnSync(process.env.YMD_KARAOKE, [...args, "--out", out], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stdout);
    const { drawing } = readFolder(out, KINDS.character);
    assert.deepEqual([drawing.data.name, drawing.author], [data.name, data.author]);
  });
}
