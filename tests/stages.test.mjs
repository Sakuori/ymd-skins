// The same way as in publish.test.mjs, for the stages, and for the two kinds in the same gallery.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { changeGallery, readGallery } from "../scripts/gallery.mjs";
import { KINDS } from "../scripts/kinds.mjs";
import { unpack } from "../scripts/list.mjs";
import { codeOf } from "../scripts/reviewed.mjs";
import { verify } from "../scripts/sign.mjs";
import { withdrawFrom } from "../scripts/withdraw.mjs";
import { BLAS, CLEAN, SMALL_STAGE, STAGE, body, entry } from "./support.mjs";
import { git, proposal, stageEntry } from "./support.mjs";
import { RUN, only, world } from "./world.mjs";

const { add } = KINDS.character.list;

/** The order in which the two kinds of a gallery are published should not matter. */
const pair = () => [proposal(12), proposal(31, STAGE, BLAS)];
for (const turn of [(all) => all, (all) => all.toReversed()]) {
  const [first] = turn(["a character", "a stage"]);
  test(`each kind goes to its own list: ${first} first`, async (t) => {
    const [character, stage] = pair();
    const { look, send, list, paths, remote, keys } = await world(t, character, stage);
    const done = {};
    for (const issue of turn([character, stage])) done[issue.number] = await send(issue);
    assert.deepEqual(done[12], { id: "luna-12", version: 1, full: 1 });
    assert.deepEqual(done[31], { id: "arrecife-31", version: 1, full: 1 });
    assert.deepEqual(paths(), [
      "gallery.json",
      "luna-12/1.png",
      "stages.json",
      "stages/arrecife-31/1-small.png",
      "stages/arrecife-31/1.png",
    ]);
    // Each one with its own number, and nothing of the other one in it.
    const characters = [{ id: "luna-12", version: 1, ...entry() }];
    assert.deepEqual(list(), { version: 1, number: 1, characters, withdrawn: [] });
    const stages = [{ id: "arrecife-31", version: 1, ...stageEntry() }];
    assert.deepEqual(list("stages.json"), {
      version: 1,
      kind: "stages",
      number: 1,
      stages,
      withdrawn: [],
    });
    const file = unpack(git(remote, "show", "gallery:stages.json"));
    verify(file.list, file.signature, keys.publicKey);
    const size = (path) => git(remote, "cat-file", "-s", `gallery:${path}`).trim();
    assert.equal(size("stages/arrecife-31/1.png"), `${CLEAN.length}`);
    assert.equal(size("stages/arrecife-31/1-small.png"), `${SMALL_STAGE.length}`);

    // And another version of it is of the stage, and the first one stays.
    stage.state = "open";
    const { said } = await look(stage);
    assert.match(said, /Reemplaza a `arrecife-31`\*\* con la versión 2/);
    assert(said.includes("/blob/gallery/stages/arrecife-31/1.png"));
    assert.deepEqual(await send(stage), { id: "arrecife-31", version: 2, full: 1 });
    assert.equal(list().number, 1);
    assert.equal(list("stages.json").stages[0].version, 2);
    assert.equal(paths().length, 7);
  });
}

test("a proposal that is edited into the other form gives nothing more", async (t) => {
  const [character, stage] = pair();
  const { look, send, place } = await world(t, character, stage);
  await send(character);
  await send(stage);
  // Also when what it gave is no longer there.
  for (const withdrawn of [false, true]) {
    for (const [issue, fields] of [
      [character, { ...STAGE, name: "Azotea" }],
      [stage, { name: "Sol" }],
    ]) {
      if (withdrawn) await withdrawFrom(place, issue === stage ? "arrecife-31" : "luna-12");
      issue.state = "open";
      issue.body = body(fields);
      const { accepted, said } = await look(issue);
      assert.equal(accepted, null);
      assert.match(said, /already gave a character or a stage/);
      issue.state = "closed";
    }
  }
});

test("what was accepted of a kind is not published as the other", async (t) => {
  const [character, stage] = pair();
  const { look, accept, list, place } = await world(t, character, stage);
  const seen = await look(stage);
  assert.equal(seen.accepted.place, "stages/arrecife-31/1");
  // Edited into the other form while it waits.
  const { body: before } = stage;
  stage.body = body({ name: "Arrecife" });
  await assert.rejects(accept(stage, seen), /edited after its review/);
  stage.body = before;
  // In the other place, or with the other kind in the result: then neither its files fit.
  const other = { ...seen.accepted, place: "arrecife-31/1" };
  await assert.rejects(accept(stage, { ...seen, accepted: other }), /edit the proposal/);
  const result = JSON.stringify({ ...JSON.parse(seen.result), kind: "character" });
  await assert.rejects(accept(stage, { ...seen, result }), /not known|has no/);

  // A review that lies about all of it: the form is asked again before anything is published.
  const lie = await look(character);
  const { body: mark } = JSON.parse(lie.result);
  const forged = JSON.stringify({ ...JSON.parse(seen.result), body: mark });
  const code = codeOf(JSON.parse(forged), RUN);
  const accepted = { code, place: "stages/arrecife-12/1" };
  await assert.rejects(accept(character, { ...seen, result: forged, accepted }), /of another kind/);
  assert.throws(list);
  assert.deepEqual(readGallery(place).stage.stages, []);
});

test("a character and a stage that are accepted at once are both published", async (t) => {
  const [character, stage] = pair();
  const { send, place, list } = await world(t, character, stage);
  let first = true;
  await changeGallery(place, async (last) => {
    if (first) await send(stage);
    first = false;
    // It is done again over what the other one left.
    return only(add(last.character, "mar-14", entry("Mar")), { message: "Publish mar-14" });
  });
  await send(character);
  assert.deepEqual([list().number, list().characters.length], [2, 2]);
  assert.deepEqual([list("stages.json").number, list("stages.json").stages.length], [1, 1]);
});

test("a stage is withdrawn by its id, with its two files", async (t) => {
  const [character, stage] = pair();
  const { send, place, list, paths } = await world(t, character, stage);
  await send(character);
  await send(stage);
  await withdrawFrom(place, "arrecife-31");
  const { number, stages, withdrawn } = list("stages.json");
  assert.deepEqual([number, stages, withdrawn], [2, [], ["arrecife-31"]]);
  // Nothing of the characters changed.
  assert.equal(list().number, 1);
  assert.deepEqual(paths(), ["gallery.json", "luna-12/1.png", "stages.json"]);
  for (const id of ["arrecife-31", "azotea-32"]) {
    await assert.rejects(withdrawFrom(place, id), /There is no .+ in the gallery/);
  }
});

test("a list that somebody took away is not begun again", async (t) => {
  const [character, stage] = pair();
  const { send, place, remote } = await world(t, character, stage);
  await send(character);
  await send(stage);
  for (const file of ["gallery.json", "stages.json"]) {
    // The same branch without that file, and with its drawings.
    const before = git(remote, "rev-parse", "gallery").trim();
    const left = git(remote, "ls-tree", "gallery").split("\n");
    const tree = spawnSync("git", ["mktree"], {
      cwd: remote,
      input: left.filter((one) => !one.endsWith(`\t${file}`)).join("\n"),
      encoding: "utf8",
    }).stdout.trim();
    const who = ["-c", "user.name=x", "-c", "user.email=x@x.example"];
    const without = git(remote, ...who, "commit-tree", tree, "-p", before, "-m", "x").trim();
    git(remote, "update-ref", "refs/heads/gallery", without);
    assert.throws(() => readGallery(place), new RegExp(`There is no ${file}`));
    git(remote, "update-ref", "refs/heads/gallery", before);
  }
});
