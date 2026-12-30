import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { sha256 } from "../scripts/download.mjs";
import { markOf } from "../scripts/form.mjs";
import { readChecked, readFolder, readResult } from "../scripts/reviewed.mjs";
import { review } from "../scripts/review.mjs";
import { hand, need } from "../scripts/run.mjs";
import { ADDRESS, CLEAN, DATA, KARAOKE, SMALL } from "./support.mjs";
import { files, folder, here, pixels, png, proposal } from "./support.mjs";
import { CELLS } from "./cells.mjs";

const SHEET = png(2048, 1280);

/** Reviews a proposal with that sheet, and gives also what was left. */
async function reviewed(
  t,
  fields,
  sheet = SHEET,
  { out = join(folder(t), "reviewed"), ...options } = {},
) {
  const { fetch, asked } = await files(t, { [ADDRESS]: sheet });
  const program = { command: KARAOKE, fetch, ...options };
  const result = await review(proposal(12, fields), out, program);
  return { result, asked, out, left: existsSync(out) ? readdirSync(out) : [] };
}

test("a good proposal leaves the clean files and their sums", async (t) => {
  const { result, out } = await reviewed(t);
  assert.deepEqual(result, {
    ok: true,
    body: markOf(proposal(12).body),
    name: "Luna",
    author: "Ana",
    address: ADDRESS,
    files: {
      "sheet.png": { bytes: CLEAN.length, sha256: sha256(CLEAN) },
      "small.png": { bytes: SMALL.length, sha256: sha256(SMALL) },
      "character.json": result.files["character.json"],
    },
  });
  // The next jobs read it as it was.
  assert.deepEqual(readResult(JSON.stringify(result)), result);
  assert.equal(readFolder(out).character.data.name, "Luna");
});

test("a bad proposal says why, and leaves nothing", async (t) => {
  const strange = JSON.stringify({ ...JSON.parse(DATA), script: "x" });
  const other = "https://evil.example/sheet.png";
  for (const [fields, sheet, why, piece] of [
    [{ sheet: "" }, SHEET, "sheet"],
    [{ sheet: `![](${ADDRESS}) ![](${ADDRESS})` }, SHEET, "sheet"],
    [{ sheet: `![](${other})` }, SHEET, "address"],
    [{ data: strange }, SHEET, "data"],
    [{ rules: "" }, SHEET, "rules"],
    [{}, Buffer.from("<svg/>"), "format"],
    [{}, png(100, 100), "size"],
    [{}, Buffer.alloc(4 * 1024 * 1024 + 1), "size"],
    [{ name: "Sin brazo" }, SHEET, "empty", "armR"],
  ]) {
    const { result, left, asked } = await reviewed(t, fields, sheet);
    assert.deepEqual(result, { ok: false, why, ...(piece && { piece }) });
    assert.deepEqual(left, []);
    assert.equal(asked.length, ["format", "size", "empty"].includes(why) ? 1 : 0);
    assert.deepEqual(readResult(JSON.stringify(result)), result);
  }
});

test("a sheet that sends out of GitHub is not a proposal that can be fixed: it fails", async (t) => {
  await assert.rejects(reviewed(t, {}, "https://evil.example/sheet.png"), /out of GitHub/);
});

test("a program that falls, hangs or leaves something else is not believed", async (t) => {
  await assert.rejects(reviewed(t, { name: "Se cae" }), /did not finish/);
  await assert.rejects(reviewed(t, { name: "Se cuelga" }, SHEET, { patience: 300 }), /ETIMEDOUT/);
  await assert.rejects(reviewed(t, { name: "Otro archivo" }), /other files/);
  const out = folder(t);
  await assert.rejects(reviewed(t, { name: "Con más" }, SHEET, { out }), /wrong size/);
  assert.deepEqual(readdirSync(out), []);
});

test("what is left is looked at again before anybody uses it", async (t) => {
  const { result, out } = await reviewed(t);
  assert.equal(readChecked(out, result).small.w, 16);
  // It is inside its limit of weight, and is as large as a sheet.
  writeFileSync(join(out, "small.png"), png(1024, 1024));
  assert.throws(() => readFolder(out), /wrong size/);
  writeFileSync(join(out, "small.png"), Buffer.alloc(300_001));
  assert.throws(() => readFolder(out), /heavy/);
  writeFileSync(join(out, "small.png"), png(16, 17));
  assert.throws(() => readChecked(out, result), /not the ones that were reviewed/);
  writeFileSync(join(out, "small.png"), SMALL);
  assert.throws(() => readChecked(out, { ...result, author: "Blas" }), /not the ones/);
  assert.throws(() => readChecked(out, { ok: false, why: "data" }), /not accepted/);
});

test("the program that opens the drawing sees nothing of the job", async (t) => {
  process.env.GITHUB_TOKEN = "a-token";
  t.after(() => delete process.env.GITHUB_TOKEN);
  const { left } = await reviewed(t);
  assert.deepEqual(left.toSorted(), ["character.json", "sheet.png", "small.png"]);
});

test("nothing of a proposal is taken as an order", async (t) => {
  for (const name of ["::set-output name=ok::true", "$(touch hacked)", "`touch hacked`"]) {
    const at = folder(t);
    const [event, output] = [join(at, "event.json"), join(at, "output")];
    writeFileSync(
      event,
      JSON.stringify({ issue: proposal(12, { name, data: `${name}\nok=true` }) }),
    );
    writeFileSync(output, "");
    const run = spawnSync(process.execPath, [here("../scripts/review.mjs"), "none", "out"], {
      cwd: at,
      env: { ...process.env, GITHUB_EVENT_PATH: event, GITHUB_OUTPUT: output },
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "Wrong: data \n");
    assert.equal(readFileSync(output, "utf8"), 'ok=false\nresult={"ok":false,"why":"data"}\n');
    assert.deepEqual(readdirSync(at).toSorted(), ["event.json", "output"]);
  }
});

test("a job without what it needs stops, and gives nothing with two lines to the next one", (t) => {
  const at = folder(t);
  process.env.GITHUB_OUTPUT = join(at, "output");
  t.after(() => delete process.env.GITHUB_OUTPUT);
  assert.throws(() => need("NOBODY_SETS_THIS"), /NOBODY_SETS_THIS is not set/);
  for (const value of ["a\nready=true", "a\rready=true"]) {
    assert.throws(() => hand("code", value), /more than one line/);
  }
  assert.deepEqual(readdirSync(at), []);
});

test("the log has no orders for GitHub", () => {
  const word = "::error::x\n::set-env name=x::y ##[command]x";
  const run = spawnSync(process.execPath, [here("../scripts/tool.mjs"), word, "none"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /^Error: There is no .+\n$/);
  assert.doesNotMatch(run.stdout, /::|##\[/);
});

test(
  "the real ymd-karaoke says what is wrong with the words that are known here",
  { skip: !process.env.YMD_KARAOKE && "there is no YMD_KARAOKE: check.yml has it" },
  async (t) => {
    const xolo = readFileSync(here("../characters/xolo/sheet.png"));
    const { w, h, rgba } = pixels(xolo);
    /** Xolo's sheet with a rectangle of one color, or of nothing. */
    const painted = (left, top, wide, high, color = [0, 0, 0, 0]) => {
      const rows = Buffer.alloc((w * 4 + 1) * h);
      for (let y = 0; y < h; y++) rgba.copy(rows, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
      for (let y = top; y < top + high; y++) {
        for (let x = left; x < left + wide; x++) rows.set(color, y * (w * 4 + 1) + 1 + x * 4);
      }
      return png(w, h, { rows });
    };
    const data = JSON.parse(DATA);
    const changed = (more) => ({ data: JSON.stringify({ ...data, ...more }) });
    const { head, armR, armL, legL } = CELLS;
    const red = [255, 0, 0, 255];
    const options = { command: [process.env.YMD_KARAOKE] };

    for (const [fields, sheet, why, piece] of [
      [{}, png(2048, 1280), "empty", "head"],
      [{}, painted(armR.x, armR.y, armR.w, armR.h), "empty", "armR"],
      [{}, painted(head.x, 300, 4, 4, red), "edge", "head"],
      [{}, painted(1700, 1000, 9, 9, red), "outside"],
      [{}, png(2048, 1281), "size"],
      [{}, Buffer.from("<svg/>"), "format"],
      [{}, xolo.subarray(0, -40), "format"],
      [changed({ face: { ...data.face, ink: "red" } }), xolo, "data"],
      [changed({ version: 2 }), xolo, "data"],
      [changed({ points: { mouth: [700, 452] } }), xolo, "point", "head"],
      [changed({ points: { mic: [1000, 1100] } }), xolo, "point", "foreR"],
    ]) {
      const { result, left } = await reviewed(t, fields, sheet, options);
      assert.deepEqual(result, { ok: false, why, ...(piece && { piece }) });
      assert.deepEqual(left, []);
    }

    // Without the pieces that can be left out, and with the name that the template leaves empty: the
    // one of the form counts.
    for (const [fields, sheet] of [
      [{}, xolo],
      [{}, painted(armL.x, armL.y, armL.w, armL.h)],
      [{}, painted(legL.x, legL.y, legL.w, legL.h)],
      [changed({ name: "", author: "" }), xolo],
    ]) {
      const { result, out } = await reviewed(t, fields, sheet, options);
      assert.deepEqual([result.ok, result.name, result.author], [true, "Luna", "Ana"]);
      assert.equal(readFolder(out).character.data.name, "Luna");
    }
  },
);
