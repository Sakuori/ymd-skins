// The scripts as the workflows call them, one after the other: each one with the variables that its
// step gives it and nothing else.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { markOf } from "../scripts/form.mjs";
import { codeOf, sumsOf } from "../scripts/reviewed.mjs";
import { ADDRESS, CLEAN, SMALL, character } from "./support.mjs";
import { folder, git, github, here, proposal, text } from "./support.mjs";

const { MINISIGN } = process.env;

/** The scripts in a folder of their own, where there can be a key. */
function checkedOut(t) {
  const at = folder(t);
  cpSync(here("../scripts"), join(at, "scripts"), { recursive: true });
  return at;
}

test("the secrets of the job are not where another program can see them", async (t) => {
  const at = checkedOut(t);
  writeFileSync(join(at, "gallery.pub"), "the public one");
  const set = {
    GALLERY_KEY: "a key",
    GALLERY_KEY_PASSWORD: "a password",
    GITHUB_TOKEN: "a token",
    MINISIGN: "minisign",
    GITHUB_SERVER_URL: "https://github.com",
    GITHUB_REPOSITORY: "Sakuori/ymd-skins",
  };
  Object.assign(process.env, set);
  t.after(() => Object.keys(set).forEach((name) => delete process.env[name]));
  t.after(() => MINISIGN && (process.env.MINISIGN = MINISIGN));
  const { ofThisJob } = await import(pathToFileURL(join(at, "scripts", "gallery.mjs")));
  const { key, password, token, publicKey } = ofThisJob();
  assert.deepEqual(
    [key, password, token, publicKey],
    ["a key", "a password", "a token", "the public one"],
  );
  for (const name of ["GALLERY_KEY", "GALLERY_KEY_PASSWORD", "GITHUB_TOKEN"]) {
    assert(!(name in process.env), name);
  }
  assert(!Object.values(process.env).some((value) => /^a (key|password|token)$/.test(value)));
});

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
    const at = checkedOut(t);
    const issue = proposal(12);
    const { api, comments } = await github(t, { issues: [issue] });

    // The key of this test, and the gallery.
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
      GITHUB_RUN_ID: "77",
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

    const page = join(at, "character.html");
    await call("propose.yml", "show.mjs", {}, reviewed, page);
    const code = codeOf(result, "77");
    assert(readFileSync(page, "utf8").includes(`<b><code>${code}</code></b>`));
    const answered = await call("propose.yml", "answer.mjs", { PAGE: "5" });
    assert.equal(answered, `ready=true\ncode=${code}\nplace=luna-12/1\n`);
    assert.match(comments[0].body, /All in order/);
    const accepted = { CODE: code, PLACE: "luna-12/1" };
    const published = await call("propose.yml", "publish.mjs", accepted, reviewed);
    assert.equal(published, "id=luna-12\nversion=1\n");
    await call("propose.yml", "close.mjs", { ID: "luna-12", VERSION: "1" });
    assert.equal(issue.state, "closed");
    await call("withdraw.yml", "withdraw.mjs", { ID: "" });
    assert.deepEqual([list().number, list().characters.length], [2, 1]);
    await call("withdraw.yml", "withdraw.mjs", { ID: "luna-12" });
    assert.deepEqual([list().number, list().withdrawn], [3, ["luna-12"]]);
  },
);
