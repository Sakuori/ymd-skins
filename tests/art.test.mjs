import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readWritten } from "../scripts/character.mjs";
import { isText } from "../scripts/shape.mjs";
import { readFolder } from "../scripts/reviewed.mjs";
import { CELLS, POINTS, SHEET } from "./cells.mjs";
import { folder, here, pixels, text } from "./support.mjs";

const CHARACTERS = readdirSync(here("../characters")).filter((name) => !name.includes("."));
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

for (const name of CHARACTERS) {
  const path = (file) => here(`../characters/${name}/${file}`);
  const data = JSON.parse(readFileSync(path("character.json"), "utf8"));

  test(`${name}: its data are good`, () => {
    assert(isText(data.name) && isText(data.author));
    readWritten(JSON.stringify(data), data.name, data.author);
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

  test(
    `${name}: ymd-karaoke takes it`,
    { skip: !process.env.YMD_KARAOKE && "there is no YMD_KARAOKE: check.yml has it" },
    (t) => {
      const out = folder(t);
      const args = ["character", "--protocol", "1", "--in", here(`../characters/${name}`)];
      const run = spawnSync(process.env.YMD_KARAOKE, [...args, "--out", out], { encoding: "utf8" });
      assert.equal(run.status, 0, run.stdout);
      const { character } = readFolder(join(out));
      assert.deepEqual([character.data.name, character.author], [data.name, data.author]);
    },
  );
}
