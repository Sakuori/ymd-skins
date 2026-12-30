import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Branch } from "../scripts/branch.mjs";
import { answer } from "../scripts/answer.mjs";
import { changeGallery, readGallery } from "../scripts/gallery.mjs";
import { WEIGHT, add, fullness, unpack } from "../scripts/list.mjs";
import { publish } from "../scripts/publish.mjs";
import { review } from "../scripts/review.mjs";
import { verify } from "../scripts/sign.mjs";
import { signAgain, withdrawFrom } from "../scripts/withdraw.mjs";
import { ADDRESS, ANA, BLAS, CLEAN, KARAOKE, body, entry } from "./support.mjs";
import { files, folder, gallery, git, github, keyPair, png, proposal, serve } from "./support.mjs";

const RUN = "77";

/** A gallery, its GitHub, and how a proposal gets from one to the other. */
async function world(t, ...issues) {
  const branch = gallery(t);
  const keys = keyPair();
  const { github: api, comments } = await github(t, { issues });
  const { fetch } = await files(t, { [ADDRESS]: png(2048, 1280) });
  const place = { ...keys, remote: branch.remote };
  const look = async (issue) => {
    const out = join(folder(t), "reviewed");
    const result = JSON.stringify(await review(issue, out, { command: KARAOKE, fetch }));
    const readList = () => readGallery(place);
    const where = { repository: "https://github.com/Sakuori/ymd-skins", run: RUN, page: "5" };
    const accepted = await answer(issue, result, { ...where, github: api, readList });
    return { result, out, accepted, said: comments.at(-1).body };
  };
  const accept = (issue, { result, out, accepted }, run = RUN) =>
    publish(issue.number, result, out, { run, accepted, github: api, gallery: place });
  const send = async (issue) => {
    const done = await accept(issue, await look(issue));
    issue.state = "closed";
    return done;
  };
  return { ...branch, keys, api, place, look, accept, send };
}

test("an accepted proposal is in the gallery, signed", async (t) => {
  const issue = proposal(12);
  const { send, list, paths, remote, keys } = await world(t, issue);
  assert.deepEqual(await send(issue), { id: "luna-12", version: 1, full: 1 });

  assert.deepEqual(paths(), ["gallery.json", "luna-12/1.png"]);
  const { number, characters } = list();
  assert.equal(number, 1);
  assert.deepEqual(characters, [{ id: "luna-12", version: 1, ...entry() }]);
  const file = unpack(git(remote, "show", "gallery:gallery.json"));
  verify(file.list, file.signature, keys.publicKey);
  assert.equal(git(remote, "cat-file", "-s", "gallery:luna-12/1.png").trim(), `${CLEAN.length}`);
});

test("a proposal that was edited after its review is not published", async (t) => {
  const issue = proposal(12);
  const { look, accept, list } = await world(t, issue);
  const seen = await look(issue);
  issue.body = body({ name: "Otra" });
  await assert.rejects(accept(issue, seen), /edited after its review/);
  issue.body = body();
  issue.state = "closed";
  await assert.rejects(accept(issue, seen), /closed/);
  assert.throws(list);
});

test("only the files that were reviewed are published", async (t) => {
  const issue = proposal(12);
  const { look, accept, list } = await world(t, issue);
  const seen = await look(issue);
  const { out } = seen;
  const other = { ...JSON.parse(seen.result), name: "Lana" };
  await assert.rejects(accept(issue, { ...seen, result: JSON.stringify(other) }), /not the ones/);
  writeFileSync(join(out, "sheet.png"), png(64, 65));
  await assert.rejects(accept(issue, seen), /not the ones that were reviewed/);
  writeFileSync(join(out, "sheet.png"), "x");
  await assert.rejects(accept(issue, seen), /Not a PNG/);
  const refused = '{"ok":false,"why":"data"}';
  await assert.rejects(accept(issue, { ...seen, result: refused }), /not accepted/);
  assert.throws(list);
});

test("only what was accepted is published, and where it was said", async (t) => {
  const issues = [proposal(12), proposal(20)];
  const { look, accept, send, place, list } = await world(t, ...issues);
  const seen = await look(issues[0]);
  // The same files in another run are another review.
  await assert.rejects(accept(issues[0], seen, "78"), /not the one that was accepted/);
  const other = { ...seen.accepted, place: "sol-3/1" };
  await assert.rejects(accept(issues[0], { ...seen, accepted: other }), /edit the proposal/);
  assert.throws(list);

  // It was going to be a new version of one that is withdrawn while it waits.
  await send(issues[0]);
  const waits = await look(issues[1]);
  assert.equal(waits.accepted.place, "luna-12/2");
  await withdrawFrom(place, "luna-12");
  await assert.rejects(accept(issues[1], waits), /The gallery changed since the answer/);
  assert.deepEqual(list().characters, []);
});

test("the same person with the same name makes a new version", async (t) => {
  const issues = [proposal(12), proposal(20), proposal(21, { name: "Sol" })];
  const { look, send, paths, commits } = await world(t, ...issues);
  assert.match((await look(issues[0])).said, /Personaje nuevo · New character: `luna-12`/);
  await send(issues[0]);
  const { said } = await look(issues[1]);
  assert.match(said, /Reemplaza a `luna-12`\*\* con la versión 2 · Replaces it with version 2/);
  assert(said.includes("https://github.com/Sakuori/ymd-skins/blob/gallery/luna-12/1.png"));
  assert.deepEqual(await send(issues[1]), { id: "luna-12", version: 2, full: 1 });
  assert.deepEqual(await send(issues[2]), { id: "sol-21", version: 1, full: 1 });
  // The first sheet stays for who still has the list that asks for it.
  assert.deepEqual(paths(), ["gallery.json", "luna-12/1.png", "luna-12/2.png", "sol-21/1.png"]);
  assert.deepEqual(commits(), [
    "Publish sol-21, version 1",
    "Publish luna-12, version 2",
    "Publish luna-12, version 1",
  ]);
});

test("another name of the same person is another character", async (t) => {
  // The first two have no letter that an id can have, and the next ones the same letters.
  const issues = ["ルナ", "太郎", "Luna", "Luna!", "luna"].map((name, i) =>
    proposal(5 + i, { name }),
  );
  const { send, list } = await world(t, ...issues);
  const ids = [];
  for (const issue of issues) ids.push((await send(issue)).id);
  assert.deepEqual(ids, ["character-5", "character-6", "luna-7", "luna-8", "luna-7"]);
  assert.deepEqual(
    list().characters.map((one) => one.data.name),
    ["ルナ", "太郎", "luna", "Luna!"],
  );
});

test("the same name of somebody else is another character", async (t) => {
  const issues = [proposal(12, {}, ANA), proposal(20, {}, BLAS)];
  const { send, list, api } = await world(t, ...issues);
  await send(issues[0]);
  assert.deepEqual(await send(issues[1]), { id: "luna-20", version: 1, full: 1 });
  assert.equal(list().characters.length, 2);
  assert.equal(await api.authorOf(99), null);
});

test("a withdrawn character is not offered, and can't come back with its proposal", async (t) => {
  const issues = [proposal(12), proposal(13, { name: "Sol" }, BLAS)];
  const { look, send, place, list, paths } = await world(t, ...issues);
  await send(issues[0]);
  await send(issues[1]);
  await withdrawFrom(place, "luna-12");
  const { number, characters, withdrawn } = list();
  assert.deepEqual(
    [number, characters.map((one) => one.id), withdrawn],
    [3, ["sol-13"], ["luna-12"]],
  );
  assert.deepEqual(paths(), ["gallery.json", "sol-13/1.png"]);

  issues[0].state = "open";
  const again = await look(issues[0]);
  assert.equal(again.accepted, null);
  assert.match(again.said, /already gave a character/);
  await assert.rejects(withdrawFrom(place, "luna-12"), /There is no/);
  for (const id of ["../x-1", "sol", "-1"]) {
    await assert.rejects(withdrawFrom(place, id), /not an id/);
  }
});

test("two that are accepted at once are both published", async (t) => {
  const issues = [proposal(12), proposal(13, { name: "Sol" }, BLAS)];
  const { send, place, list } = await world(t, ...issues);
  await send(issues[0]);
  let first = true;
  await changeGallery(place, async (last) => {
    // While this one is being prepared, the other one gets there.
    if (first) await send(issues[1]);
    first = false;
    return { list: add(last, "mar-14", entry("Mar")), message: "Publish mar-14" };
  });
  const { number, characters } = list();
  assert.deepEqual([number, characters.map((one) => one.id)], [3, ["luna-12", "sol-13", "mar-14"]]);
});

test("a gallery that nobody signed is not continued", async (t) => {
  const issues = [proposal(12), proposal(13, { name: "Sol" }, BLAS)];
  const { send, place, remote, list } = await world(t, ...issues);
  await send(issues[0]);
  const before = list();

  const branch = new Branch(remote);
  const forged = JSON.parse(branch.read("gallery.json"));
  forged.list = forged.list.replace("Luna", "Lana");
  branch.commit("Not ours", { "gallery.json": JSON.stringify(forged) });
  branch.close();
  await assert.rejects(send(issues[1]), /not of this list/);
  await assert.rejects(withdrawFrom(place, "luna-12"), /not of this list/);
  assert.notDeepEqual(list(), before);
});

test("a wrong key publishes nothing", async (t) => {
  const { place, list } = await world(t);
  const { key } = keyPair();
  const change = (last) => ({ list: add(last, "mar-14", entry("Mar")), message: "x" });
  await assert.rejects(changeGallery({ ...place, key }, change), /another key/);
  assert.throws(list);
});

test("a full gallery takes no more, and stays as it was", async (t) => {
  const issue = proposal(900);
  const { send, place, list, paths, commits } = await world(t, issue);
  // Noise, that can't be compressed: each one takes a tenth of the list, and the new one nothing.
  const small = png(192, 192, { rows: randomBytes((192 * 4 + 1) * 192) }).toString("base64");
  await changeGallery(place, (last) => {
    let next = last;
    for (let i = 1; fullness(next) < 90; i++) next = add(next, `sol-${i}`, { ...entry(), small });
    // And the last of the room, with characters as the one that is to come.
    for (let i = 100; ; i++) {
      const more = add(next, `luz-${i}`, entry());
      if (JSON.stringify(JSON.stringify(more)).length + 1000 > WEIGHT) break;
      next = more;
    }
    return { list: next, message: "Fill it" };
  });
  const before = list();
  await assert.rejects(send(issue), /The list is full, so nothing changed/);
  assert.deepEqual(list(), before);
  assert.deepEqual([paths(), commits()], [["gallery.json"], ["Fill it"]]);
});

test("a new key continues the gallery of the old one", async (t) => {
  const issues = [proposal(12)];
  const { send, place, list, remote, keys } = await world(t, ...issues);
  await send(issues[0]);
  const fresh = keyPair();
  await assert.rejects(signAgain({ ...place, ...fresh }), /another key/);
  assert.throws(() => readGallery({ ...place, publicKey: null }), /no gallery\.pub/);
  await signAgain({ ...place, ...fresh, oldKey: keys.publicKey });
  assert.deepEqual([list().number, list().characters.length], [2, 1]);
  const file = unpack(git(remote, "show", "gallery:gallery.json"));
  verify(file.list, file.signature, fresh.publicKey);
  // And from then on the old one is not needed, nor in the way.
  await signAgain({ ...place, ...fresh, oldKey: keys.publicKey });
  assert.equal(list().number, 3);
});

test("the token goes to its server, and is not in what fails", async (t) => {
  const seen = [];
  const remote = await serve(t, (request, response) => {
    seen.push(request.headers.authorization);
    response.writeHead(500).end();
  });
  // In another process: here nobody would answer git while it is waited for.
  const script = `import { Branch } from ${JSON.stringify(new URL("../scripts/branch.mjs", import.meta.url).href)};
    try { new Branch(${JSON.stringify(`${remote}/x.git`)}, "a-token") } catch (error) { console.log(error.message) }`;
  const at = folder(t);
  mkdirSync(join(at, "tmp"));
  const env = {
    ...process.env,
    TMPDIR: join(at, "tmp"),
    TEMP: join(at, "tmp"),
    TMP: join(at, "tmp"),
  };
  const run = spawn(process.execPath, ["--input-type=module", "-e", script], { env });
  let out = "";
  run.stdout.on("data", (part) => (out += part));
  await new Promise((done) => run.on("close", done));
  assert.match(out, /git ls-remote failed/);
  assert.equal(seen[0], `basic ${btoa("x-access-token:a-token")}`);
  assert(!out.includes("a-token") && !out.includes(btoa("x-access-token:a-token")));
  assert.deepEqual(readdirSync(join(at, "tmp")), []);
});
