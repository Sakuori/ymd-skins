// The job `publish`, once who keeps the gallery accepts it: puts exactly the copy that was reviewed in
// the gallery, in the place that was said.
//
//   node scripts/publish.mjs folder
import { readFileSync } from "node:fs";
import { changeGallery, ofThisJob } from "./gallery.mjs";
import { kindOf, markOf } from "./form.mjs";
import { GitHub } from "./github.mjs";
import { kindNamed } from "./kinds.mjs";
import { placeOf, readPlace, writePlace } from "./place.mjs";
import { codeOf, readChecked, readResult } from "./reviewed.mjs";
import { hand, main, need, say } from "./run.mjs";

/** Fails if the proposal is not the one that was reviewed: it could be edited while it waited. */
async function stillTheSame(number, { kind, body }, github) {
  const issue = await github.issue(number);
  if (issue.state !== "open") throw new Error("The proposal is closed");
  if (markOf(issue.body) !== body) throw new Error("The proposal was edited after its review");
  // What opened the drawing said it: it is not believed about where the drawing goes.
  if (kindOf(issue.body) !== kind) throw new Error("The proposal is of another kind");
  return issue.user.id;
}

/** `accepted` is what was read before accepting it: the code of the review, and the place. */
export async function publish(number, result, folder, { run, accepted, github, gallery }) {
  const checked = readResult(result);
  const { sheet, small, drawing } = readChecked(folder, checked);
  if (codeOf(checked, run) !== accepted.code)
    throw new Error("It is not the one that was accepted");
  const { id, version } = readPlace(accepted.place);
  const kind = kindNamed(checked.kind);

  const lists = await changeGallery(gallery, async (last) => {
    const person = await stillTheSame(number, checked, github);
    const place = await placeOf(kind, drawing.data.name, number, person, last, github);
    if (!place || writePlace(place) !== accepted.place) {
      throw new Error(
        "The gallery changed since the answer: edit the proposal to look at it again",
      );
    }
    const { listed, file } = kind.small(small.bytes, checked.files["small.png"]);
    const entry = { ...drawing, ...checked.files["sheet.png"], small: listed };
    return {
      lists: { [kind.name]: kind.list.add(last[kind.name], id, entry) },
      files: {
        [`${accepted.place}.png`]: sheet.bytes,
        ...(file && { [`${accepted.place}-small.png`]: file }),
      },
      message: `Publish ${id}, version ${version}`,
    };
  });
  return { id, version, full: kind.list.fullness(lists[kind.name]) };
}

await main(import.meta.url, async (folder) => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const { id, version, full } = await publish(issue.number, need("RESULT"), folder, {
    run: need("GITHUB_RUN_ID"),
    accepted: { code: need("CODE"), place: need("PLACE") },
    github: GitHub.ofThisJob(),
    gallery: ofThisJob(),
  });
  hand("id", id);
  hand("version", String(version));
  say(`Published ${id}, version ${version}. The list is at ${full} % of what ymd reads`);
});
