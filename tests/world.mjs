// The way of a proposal in the tests: from its review to a gallery of this computer.
import { join } from "node:path";
import { answer } from "../scripts/answer.mjs";
import { readGallery } from "../scripts/gallery.mjs";
import { publish } from "../scripts/publish.mjs";
import { review } from "../scripts/review.mjs";
import { ADDRESS, KARAOKE, STAGE_SHEET } from "./support.mjs";
import { files, folder, gallery, github, keyPair, png } from "./support.mjs";

export const RUN = "77";
/** What changes when it is only of the characters. */
export const only = (character, more) => ({ lists: { character }, ...more });

/** A gallery, its GitHub, and how a proposal gets from one to the other. */
export async function world(t, ...issues) {
  const branch = gallery(t);
  const keys = keyPair();
  const { github: api, comments } = await github(t, { issues });
  const sheets = { [ADDRESS]: png(2048, 1280), [STAGE_SHEET]: png(2560, 1600) };
  const { fetch } = await files(t, sheets);
  const place = { ...keys, remote: branch.remote };
  const look = async (issue) => {
    const out = join(folder(t), "reviewed");
    const result = JSON.stringify(await review(issue, out, { command: KARAOKE, fetch }));
    const readLists = () => readGallery(place);
    const where = { repository: "https://github.com/Sakuori/ymd-skins", run: RUN, page: "5" };
    const accepted = await answer(issue, result, { ...where, github: api, readLists });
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
