// The job `answer`: says in the proposal what is wrong, or that it only needs somebody to look at it.
// It can write in the proposals, so it touches nothing of what was sent.
import { readFileSync } from "node:fs";
import { isProposal } from "./form.mjs";
import { readGallery, readable } from "./gallery.mjs";
import { GitHub } from "./github.mjs";
import { kindNamed } from "./kinds.mjs";
import { placeOf, writePlace } from "./place.mjs";
import { codeOf, readResult } from "./reviewed.mjs";
import { hand, main, need, say } from "./run.mjs";
import { another, good, spent, stuck, wrong } from "./words.mjs";

/** What can be accepted: the code of the review and its place in the gallery, or null if there is
 * nothing. `result` is empty if the review could not finish, and `page` if there is nowhere to look. */
export async function answer(issue, result, { github, readLists, ...where }) {
  if (where.page && !/^[1-9][0-9]*$/.test(where.page)) throw new Error("Not the number of a page");
  const others = await github.openOf(issue.user.login);
  // The oldest one is the one that counts.
  const first = others.find((one) => one.number < issue.number && isProposal(one.body));
  const checked = result ? readResult(result) : null;
  let said = null;
  let text = stuck();
  try {
    if (first) text = another(first.number);
    else if (checked && !checked.ok) text = wrong(checked);
    else if (checked && where.page) {
      const lists = await readLists();
      const kind = kindNamed(checked.kind);
      const { name } = checked;
      const place = await placeOf(kind, name, issue.number, issue.user.id, lists, github);
      const code = codeOf(checked, where.run);
      text = place ? good(checked, { ...where, code, place }) : spent();
      said = place && { code, place: writePlace(place) };
    }
  } finally {
    // Also if the gallery could not be read: somebody waits for an answer.
    await github.comment(issue.number, text);
  }
  return said;
}

await main(import.meta.url, async () => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const { PAGE: page, RESULT: result } = process.env;
  const said = await answer(issue, result, {
    repository: `${need("GITHUB_SERVER_URL")}/${need("GITHUB_REPOSITORY")}`,
    run: need("GITHUB_RUN_ID"),
    page,
    github: GitHub.ofThisJob(),
    readLists: () => readGallery(readable()),
  });
  hand("ready", String(said !== null));
  hand("code", said?.code ?? "");
  hand("place", said?.place ?? "");
  say(said ? `${said.code} waits for who keeps the gallery` : "It is not ready");
});
