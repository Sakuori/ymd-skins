import assert from "node:assert/strict";
import { test } from "node:test";
import { answer } from "../scripts/answer.mjs";
import { close } from "../scripts/close.mjs";
import { markOf } from "../scripts/form.mjs";
import { GitHub } from "../scripts/github.mjs";
import { KINDS } from "../scripts/kinds.mjs";
import { ADDRESS, BLAS, STAGE, entry, github, lists, proposal, serve } from "./support.mjs";

const repository = "https://github.com/Sakuori/ymd-skins";
const where = { repository, run: "77", page: "5", readLists: async () => lists() };
/** Whether it can be accepted. */
const ready = async (issue, result, api, more) =>
  (await answer(issue, result, { ...where, github: api, ...more })) !== null;
const file = { bytes: 1000, sha256: "a".repeat(64) };
const good = (name = "Luna") =>
  JSON.stringify({
    ok: true,
    kind: "character",
    body: markOf(""),
    name,
    author: "Ana",
    address: ADDRESS,
    files: { "sheet.png": file, "small.png": file, "character.json": file },
  });
const BAD = JSON.stringify({ ok: false, kind: "character", why: "empty", piece: "armR" });

test("no question counts on the connection of the one before", async (t) => {
  const seen = [];
  const api = await serve(t, (request, response) => {
    seen.push(request.headers.connection);
    response.end(JSON.stringify({ user: { id: 7 } }));
  });
  const asks = new GitHub({ api, repository: "Sakuori/ymd-skins", token: "a-token" });
  assert.equal(await asks.authorOf(1), 7);
  assert.equal(await asks.authorOf(1), 7);
  assert.deepEqual(seen, ["close", "close"]);
});

test("there is one comment, and it is always the same", async (t) => {
  const issue = proposal(12);
  // Somebody who copied ours does not get theirs changed.
  const copied = { id: 5, user: BLAS, body: "<!-- ymd-skins -->\nAll in order" };
  const another = { id: 6, user: { login: "github-actions[bot]" }, body: "Of another workflow" };
  const others = Array.from({ length: 119 }, (_, id) => ({ id: id + 10, user: BLAS, body: "Hi" }));
  const { github: api, comments } = await github(t, {
    issues: [issue],
    comments: [copied, another, ...others],
  });

  assert.equal(await ready(issue, BAD, api), false);
  assert.equal(comments.length, 122);
  assert.match(comments.at(-1).body, /Brazo del micrófono/);

  assert.equal(await ready(issue, good(), api), true);
  assert.equal(comments.length, 122);
  assert.match(comments.at(-1).body, /All in order/);
  assert.equal(comments[0].body, copied.body);
  assert.equal(comments[1].body, "Of another workflow");
});

test("the answer mentions nobody", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  await ready(issue, good("@someone <img src=x>"), api);
  assert.doesNotMatch(comments[0].body, /@|<img src=x/);
});

test("each person has one open proposal, and the first one counts", async (t) => {
  const [first, second, other] = [proposal(12), proposal(15), proposal(3, {}, BLAS)];
  const report = { ...proposal(2), body: "### Personaje · Character\n\nluna-1" };
  const { github: api, comments } = await github(t, { issues: [report, first, second, other] });

  assert.equal(await ready(second, good(), api), false);
  assert.match(comments[0].body, /#12/);
  assert.equal(await ready(first, good(), api), true);
  first.state = "closed";
  assert.equal(await ready(second, good(), api), true);
});

test("a review that could not finish is told, and nothing is published", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  assert.equal(await ready(issue, "", api), false);
  assert.match(comments[0].body, /could not finish/);
  // Nor what has no page where it can be looked at.
  comments.length = 0;
  assert.equal(await ready(issue, good(), api, { page: "" }), false);
  assert.match(comments[0].body, /could not finish/);
  // If the gallery can't be read, it is told and it also fails, for who keeps it.
  comments.length = 0;
  const readLists = () => Promise.reject(new Error("no gallery"));
  await assert.rejects(ready(issue, good(), api, { readLists }), /no gallery/);
  assert.match(comments[0].body, /could not finish/);
});

test("the answer says what is accepted: its code, its page and its place", async (t) => {
  const [issue, other] = [proposal(12), proposal(20, {}, BLAS)];
  const { github: api, comments } = await github(t, { issues: [issue, other] });
  const said = await answer(issue, good(), { ...where, github: api });
  assert.match(said.code, /^[0-9a-f]{12}$/);
  assert.equal(said.place, "luna-12/1");
  const { body } = comments[0];
  assert(body.includes(said.code) && body.includes("New character: `luna-12`"));
  assert(body.includes(`(${repository}/actions/runs/77/artifacts/5)`));
  assert.doesNotMatch(body, /user-attachments/);

  // The code is another one if anything is.
  const change = (more) => JSON.stringify({ ...JSON.parse(good()), ...more });
  const files = { "sheet.png": file, "small.png": file, "character.json": file };
  const codes = [said.code];
  for (const [result, run] of [
    [good(), "78"],
    [change({ body: markOf("x") }), "77"],
    ...Object.keys(files).map((name) => [
      change({ files: { ...files, [name]: { bytes: 1000, sha256: "b".repeat(64) } } }),
      "77",
    ]),
  ]) {
    codes.push((await answer(issue, result, { ...where, run, github: api })).code);
  }
  assert.equal(new Set(codes).size, 6);

  const { EMPTY, add } = KINDS.character.list;
  const readLists = async () => lists({ character: add(EMPTY, "luna-12", entry("Luna")) });
  assert.equal(
    (await answer(issue, good(), { ...where, github: api, readLists })).place,
    "luna-12/2",
  );
  assert.match(comments[0].body, /Replaces it with version 2/);
  // Its number already gave another one.
  const renamed = await answer(issue, good("Sol"), { ...where, github: api, readLists });
  assert.equal(renamed, null);
  assert.match(comments[0].body, /already gave a character/);
});

test("a stage is answered as a stage, and is the one proposal of its author", async (t) => {
  const [stage, character] = [proposal(31, STAGE), proposal(33)];
  const { github: api, comments } = await github(t, { issues: [stage, character] });
  const files = { "sheet.png": file, "small.png": file, "stage.json": file };
  const result = { ...JSON.parse(good("Arrecife")), kind: "stage", files };
  const said = await answer(stage, JSON.stringify(result), { ...where, github: api });
  assert.equal(said.place, "stages/arrecife-31/1");
  assert.match(comments[0].body, /Escenario nuevo · New stage: `arrecife-31`/);
  assert.match(comments[0].body, /^\| Escenario · Stage \| <code>Arrecife<\/code> \|$/m);
  assert.doesNotMatch(comments[0].body, /[Pp]ersonaje|[Cc]haracter/);
  // The one that is open counts, of whatever kind it is.
  assert.equal(await ready(character, good(), api), false);
  assert.match(comments[0].body, /#31/);

  for (const why of [
    { why: "gap", piece: "sky" },
    { why: "size" },
    // Without knowing which one it was.
    { kind: undefined, why: "form" },
  ]) {
    const wrong = JSON.stringify({ ok: false, kind: "stage", ...why });
    assert.equal(await ready(stage, wrong, api), false);
  }
  const bad = JSON.stringify({ ok: false, kind: "stage", why: "gap", piece: "curtain" });
  await ready(stage, bad, api);
  assert.match(comments[0].body, /\*\*Telón\.\*\* Esta pieza no llega[^]+\*\*Curtain\.\*\*/);

  // A piece or a file of the other kind, or a kind that there is not.
  for (const strange of [
    { ok: false, kind: "stage", why: "empty", piece: "armR" },
    { ok: false, kind: "character", why: "gap", piece: "sky" },
    { ok: false, why: "gap", piece: "sky" },
    { ok: false, kind: "toString", why: "data" },
    { ...result, kind: "character" },
    { ...result, kind: "stages" },
    { ...result, kind: undefined },
    { ...result, files: { ...files, "small.png": { ...file, bytes: 100_001 } } },
  ]) {
    await assert.rejects(ready(stage, JSON.stringify(strange), api));
  }
});

test("a result with something strange is not believed", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  for (const change of [
    { address: "https://evil.example/x.png" },
    { address: `${ADDRESS}" onerror="x` },
    { name: "x\ny" },
    { more: 1 },
    { files: {} },
    { ok: false, why: "**x**" },
  ]) {
    const strange = JSON.stringify({ ...JSON.parse(good()), ...change });
    await assert.rejects(ready(issue, strange, api));
  }
  await assert.rejects(ready(issue, good(), api, { page: "5) @someone" }), /number of a page/);
  assert.equal(comments.length, 0);
});

test("a GitHub that does not answer is not taken for a proposal that is gone", async (t) => {
  let status = 500;
  const api = await serve(t, (_, response) => response.writeHead(status).end("{}"));
  const asks = new GitHub({ api, repository: "Sakuori/ymd-skins", token: "a-token" });
  // With another answer, its author would lose the character.
  await assert.rejects(asks.authorOf(1), /GitHub answered 500/);
  for (status of [404, 410]) assert.equal(await asks.authorOf(1), null);
});

test("a published proposal is closed, and one that was not stays open", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  await close(12, { id: "", version: "" }, api);
  assert.equal(issue.state, "open");
  assert.match(comments[0].body, /was not published/);

  await assert.rejects(close(12, { id: "@someone", version: "1" }, api));
  await assert.rejects(close(12, { id: "luna-12", version: "1 @someone" }, api));
  await close(12, { id: "luna-12", version: "1" }, api);
  assert.deepEqual([issue.state, issue.state_reason], ["closed", "completed"]);
  assert.match(comments[0].body, /`luna-12`, version 1/);
});
