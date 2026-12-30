import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { sha256 } from "../scripts/download.mjs";
import { markOf } from "../scripts/form.mjs";
import { readFolder, readResult } from "../scripts/reviewed.mjs";
import { review } from "../scripts/review.mjs";
import { ADDRESS, CLEAN, DATA, KARAOKE, SMALL } from "./support.mjs";
import { files, folder, here, png, proposal } from "./support.mjs";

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

test("the log has no orders for GitHub", () => {
  const word = "::error::x\n::set-env name=x::y ##[command]x";
  const run = spawnSync(process.execPath, [here("../scripts/tool.mjs"), word, "none"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /^Error: There is no .+\n$/);
  assert.doesNotMatch(run.stdout, /::|##\[/);
});
