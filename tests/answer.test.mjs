import assert from "node:assert/strict";
import { test } from "node:test";
import { answer } from "../scripts/answer.mjs";
import { close } from "../scripts/close.mjs";
import { markOf } from "../scripts/form.mjs";
import { ADDRESS, BLAS, github, proposal } from "./support.mjs";

const run = "https://github.com/Sakuori/ymd-skins/actions/runs/1";
const file = { bytes: 1000, sha256: "a".repeat(64) };
const good = (name = "Luna") =>
  JSON.stringify({
    ok: true,
    body: markOf(""),
    name,
    author: "Ana",
    address: ADDRESS,
    files: { "sheet.png": file, "small.png": file, "character.json": file },
  });
const BAD = JSON.stringify({ ok: false, why: "empty", piece: "armR" });

test("there is one comment, and it is always the same", async (t) => {
  const issue = proposal(12);
  // Somebody who copied ours does not get theirs changed.
  const copied = { id: 5, user: BLAS, body: "<!-- ymd-skins -->\nAll in order" };
  const others = Array.from({ length: 120 }, (_, id) => ({ id: id + 10, user: BLAS, body: "Hi" }));
  const { github: api, comments } = await github(t, {
    issues: [issue],
    comments: [copied, ...others],
  });

  assert.equal(await answer(issue, BAD, { github: api, run }), false);
  assert.equal(comments.length, 122);
  assert.match(comments.at(-1).body, /Brazo del micrófono/);

  assert.equal(await answer(issue, good(), { github: api, run }), true);
  assert.equal(comments.length, 122);
  assert.match(comments.at(-1).body, /All in order/);
  assert.equal(comments[0].body, copied.body);
});

test("the answer mentions nobody", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  await answer(issue, good("@someone <img src=x>"), { github: api, run });
  assert.doesNotMatch(comments[0].body, /@|<img src=x/);
});

test("each person has one open proposal, and the first one counts", async (t) => {
  const [first, second, other] = [proposal(12), proposal(15), proposal(3, {}, BLAS)];
  const report = { ...proposal(2), body: "### Personaje · Character\n\nluna-1" };
  const { github: api, comments } = await github(t, { issues: [report, first, second, other] });

  assert.equal(await answer(second, good(), { github: api, run }), false);
  assert.match(comments[0].body, /#12/);
  assert.equal(await answer(first, good(), { github: api, run }), true);
  first.state = "closed";
  assert.equal(await answer(second, good(), { github: api, run }), true);
});

test("a review that could not finish is told, and nothing is published", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  assert.equal(await answer(issue, "", { github: api, run }), false);
  assert.match(comments[0].body, /could not finish/);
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
    await assert.rejects(answer(issue, strange, { github: api, run }));
  }
  assert.equal(comments.length, 0);
});

test("a published proposal is closed, and one that was not stays open", async (t) => {
  const issue = proposal(12);
  const { github: api, comments } = await github(t, { issues: [issue] });
  await close(12, { id: "", version: "" }, api);
  assert.equal(issue.state, "open");
  assert.match(comments[0].body, /was not published/);

  await assert.rejects(close(12, { id: "@someone", version: "1" }, api));
  await close(12, { id: "luna-12", version: "1" }, api);
  assert.deepEqual([issue.state, issue.state_reason], ["closed", "completed"]);
  assert.match(comments[0].body, /`luna-12`, version 1/);
});
