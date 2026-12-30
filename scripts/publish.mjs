// The job `publish`, once who keeps the gallery accepts it: puts exactly the copy that was reviewed in
// the gallery.
//
//   node scripts/publish.mjs folder
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { changeGallery, ofThisJob } from "./gallery.mjs";
import { markOf } from "./form.mjs";
import { GitHub } from "./github.mjs";
import { add, fullness, nameOf } from "./list.mjs";
import { readFolder, readResult, sumsOf } from "./reviewed.mjs";
import { hand, main, need, say } from "./run.mjs";
import { slug } from "./text.mjs";

/** As long as an id can be. */
const ID = 40;

/** Fails if the proposal is not the one that was reviewed: it could be edited while it waited. */
async function stillTheSame(number, mark, github) {
  const issue = await github.issue(number);
  if (issue.state !== "open") throw new Error("The proposal is closed");
  if (markOf(issue.body) !== mark) throw new Error("The proposal was edited after its review");
  return issue.user.id;
}

/** The id for a character: the one that it has if the same person already published it. */
async function idFor(name, number, person, list, github) {
  const own = `${slug(name, ID - 1 - String(number).length)}-${number}`;
  if (list.characters.some((one) => one.id === own)) return own;
  const sameName = list.characters.filter(({ id }) => nameOf(id) === nameOf(own));
  for (const { id } of sameName.toReversed()) {
    if ((await github.authorOf(id.slice(nameOf(id).length + 1))) === person) return id;
  }
  return own;
}

export async function publish(number, result, folder, { github, gallery }) {
  const checked = readResult(result);
  if (!checked.ok) throw new Error("It was not accepted in its review");
  const { sheet, small, character } = readFolder(folder);
  if (!isDeepStrictEqual(sumsOf(folder), checked.files)) {
    throw new Error("The files are not the ones that were reviewed");
  }

  let id;
  const list = await changeGallery(gallery, async (last) => {
    const person = await stillTheSame(number, checked.body, github);
    id = await idFor(character.data.name, number, person, last, github);
    const { bytes, sha256 } = checked.files["sheet.png"];
    const { author, license, data } = character;
    const entry = { author, license, bytes, sha256, small: small.toString("base64"), data };
    const next = add(last, id, entry);
    const { version } = next.characters.find((one) => one.id === id);
    const message = `Publish ${id}, version ${version}`;
    return { list: next, files: { [`${id}/${version}.png`]: sheet }, message };
  });
  const { version } = list.characters.find((one) => one.id === id);
  return { id, version, full: fullness(list) };
}

await main(import.meta.url, async (folder) => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const github = GitHub.ofThisJob();
  const { id, version, full } = await publish(issue.number, need("RESULT"), folder, {
    github,
    gallery: ofThisJob(),
  });
  hand("id", id);
  hand("version", String(version));
  say(`Published ${id}, version ${version}. The list is at ${full} % of what ymd reads`);
});
