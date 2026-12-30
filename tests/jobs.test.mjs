// The scripts as the workflows call them, one after the other: each one with the variables that its
// step gives it and nothing else.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { markOf } from "../scripts/form.mjs";
import { sumsOf } from "../scripts/reviewed.mjs";
import { ADDRESS, CLEAN, SMALL, character } from "./support.mjs";
import { folder, git, github, here, proposal, text } from "./support.mjs";

const { MINISIGN } = process.env;

/** The names of the variables of the step that calls a script. */
function given(workflow, script) {
  const steps = text(`../.github/workflows/${workflow}`).split(/^ {6}- /m);
  const step = steps.find((one) => one.includes(`node scripts/${script}`));
  return [...step.matchAll(/^ {10}([A-Z_]+): /gm)].map((one) => one[1]);
}

test(
  "a proposal goes from its answer to the gallery, and out of it",
  { skip: !MINISIGN && "there is no MINISIGN: check.yml has it" },
  async (t) => {
    const at = folder(t);
    const issue = proposal(12);
    const { api, comments } = await github(t, { issues: [issue] });

    // The repository as it is checked out, with the key of this test, and the one of the gallery.
    cpSync(here("../scripts"), join(at, "scripts"), { recursive: true });
    const [key, pub] = [join(at, "key"), join(at, "gallery.pub")];
    spawnSync(MINISIGN, ["-G", "-E", "-s", key, "-p", pub], { input: "one two\none two\n" });
    const remote = join(at, "server", "Sakuori", "ymd-skins.git");
    mkdirSync(remote, { recursive: true });
    git(remote, "init", "--quiet", "--bare");
    git(remote, "config", "uploadpack.allowFilter", "true");
    git(remote, "config", "uploadpack.allowAnySHA1InWant", "true");

    const reviewed = join(at, "reviewed");
    mkdirSync(reviewed);
    writeFileSync(join(reviewed, "sheet.png"), CLEAN);
    writeFileSync(join(reviewed, "small.png"), SMALL);
    writeFileSync(join(reviewed, "character.json"), JSON.stringify(character()));
    const said = { ok: true, body: markOf(issue.body), name: "Luna", author: "Ana" };
    const result = { ...said, address: ADDRESS, files: sumsOf(reviewed) };

    const [event, output] = [join(at, "event.json"), join(at, "output")];
    writeFileSync(event, JSON.stringify({ issue }));
    const { PATH, SystemRoot = "" } = process.env;
    const always = {
      PATH,
      SystemRoot,
      TMPDIR: at,
      TEMP: at,
      GITHUB_API_URL: api,
      GITHUB_EVENT_PATH: event,
      GITHUB_OUTPUT: output,
      GITHUB_REPOSITORY: "Sakuori/ymd-skins",
      GITHUB_RUN_ID: "1",
      GITHUB_SERVER_URL: pathToFileURL(join(at, "server")).href,
    };
    const values = {
      GALLERY_KEY: readFileSync(key, "utf8"),
      GALLERY_KEY_PASSWORD: "one two",
      GITHUB_TOKEN: "a-token",
      MINISIGN,
      RESULT: JSON.stringify(result),
    };
    const call = async (workflow, script, more = {}, ...args) => {
      writeFileSync(output, "");
      const all = { ...values, ...more };
      const own = Object.fromEntries(given(workflow, script).map((name) => [name, all[name]]));
      const run = spawn(process.execPath, [join(at, "scripts", script), ...args], {
        env: { ...always, ...own },
      });
      let log = "";
      run.stdout.on("data", (part) => (log += part));
      run.stderr.on("data", (part) => (log += part));
      const status = await new Promise((done) => run.on("close", done));
      assert.equal(status, 0, log);
      return readFileSync(output, "utf8");
    };
    const list = () => JSON.parse(JSON.parse(git(remote, "show", "gallery:gallery.json")).list);

    assert.equal(await call("propose.yml", "answer.mjs"), "ready=true\n");
    assert.match(comments[0].body, /All in order/);
    const published = await call("propose.yml", "publish.mjs", {}, reviewed);
    assert.equal(published, "id=luna-12\nversion=1\n");
    await call("propose.yml", "close.mjs", { ID: "luna-12", VERSION: "1" });
    assert.equal(issue.state, "closed");
    await call("withdraw.yml", "withdraw.mjs", { ID: "" });
    assert.deepEqual([list().number, list().characters.length], [2, 1]);
    await call("withdraw.yml", "withdraw.mjs", { ID: "luna-12" });
    assert.deepEqual([list().number, list().withdrawn], [3, ["luna-12"]]);
  },
);
