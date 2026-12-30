// The job `close`: says how it ended, and closes the proposal if it was published.
import { readFileSync } from "node:fs";
import { GitHub } from "./github.mjs";
import { ID } from "./list.mjs";
import { main, need, say } from "./run.mjs";
import { published, unpublished } from "./words.mjs";

export async function close(number, { id, version }, github) {
  if (!id) return github.comment(number, unpublished());
  if (!ID.test(id) || !/^[1-9][0-9]*$/.test(version)) throw new Error("Not an id and its version");
  await github.comment(number, published(id, version));
  await github.close(number);
}

await main(import.meta.url, async () => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const { ID: id, VERSION: version } = process.env;
  await close(issue.number, { id, version }, GitHub.ofThisJob());
  say("Answered");
});
