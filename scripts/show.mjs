// The job `show`: leaves the page where the drawing is looked at. It is another computer than the one
// that opened what somebody sent, and makes the page from the files that would be published.
//
//   node scripts/show.mjs folder page.html
import { readFileSync, writeFileSync } from "node:fs";
import { pageOf } from "./page.mjs";
import { codeOf, readChecked, readResult } from "./reviewed.mjs";
import { main, need, say } from "./run.mjs";

await main(import.meta.url, async (folder, page) => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const result = readResult(need("RESULT"));
  const code = codeOf(result, need("GITHUB_RUN_ID"));
  const { kind } = result;
  const read = readChecked(folder, result);
  writeFileSync(page, pageOf({ number: issue.number, code, kind, ...read }));
  say(`This is ${code}`);
});
