// The job `answer`: says in the proposal what is wrong, or that it only needs somebody to look at it.
// It can write in the proposals, so it touches nothing of what was sent.
import { readFileSync } from "node:fs";
import { isProposal } from "./form.mjs";
import { GitHub } from "./github.mjs";
import { readResult } from "./reviewed.mjs";
import { hand, main, need, say } from "./run.mjs";
import { another, good, stuck, wrong } from "./words.mjs";

/** Whether it can be published. `result` is empty if the review could not finish. */
export async function answer(issue, result, { github, run }) {
  const others = await github.openOf(issue.user.login);
  // The oldest one is the one that counts.
  const first = others.find((one) => one.number < issue.number && isProposal(one.body));
  const checked = result ? readResult(result) : null;
  let text;
  if (first) text = another(first.number);
  else if (!checked) text = stuck();
  else text = checked.ok ? good(checked, run) : wrong(checked);
  await github.comment(issue.number, text);
  return !first && checked?.ok === true;
}

await main(import.meta.url, async () => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const run = `${need("GITHUB_SERVER_URL")}/${need("GITHUB_REPOSITORY")}/actions/runs/${need("GITHUB_RUN_ID")}`;
  const ready = await answer(issue, process.env.RESULT, { github: GitHub.ofThisJob(), run });
  hand("ready", String(ready));
  say(ready ? "It waits for who keeps the gallery" : "It is not ready");
});
