import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { here, text } from "./support.mjs";

const WORKFLOWS = readdirSync(here("../.github/workflows")).map((name) => ({
  name,
  text: text(`../.github/workflows/${name}`),
}));

/** The text of each job, by its workflow and its name. */
const JOBS = Object.fromEntries(
  WORKFLOWS.flatMap(({ name, text }) =>
    text
      .split("\njobs:\n")[1]
      .split(/^(?= {2}[\w-]+:$)/m)
      .map((job) => [`${name} ${job.match(/^ {2}([\w-]+):$/m)[1]}`, job]),
  ),
);
const those = (test) => Object.keys(JOBS).filter((name) => test(JOBS[name]));
const PRIVILEGED = ["propose.yml publish", "withdraw.yml withdraw"];

test("every action is pinned by its commit", () => {
  for (const { name, text } of WORKFLOWS) {
    const uses = [...text.matchAll(/uses: (.+)/g)].map((one) => one[1]);
    assert(uses.length, name);
    for (const one of uses) assert.match(one, /^actions\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  }
});

test("no job has more permissions than the ones it asks for", () => {
  for (const { name, text } of WORKFLOWS) assert.match(text, /^permissions: \{\}$/m, name);
  for (const [name, job] of Object.entries(JOBS)) assert.match(job, /^ {4}permissions:/m, name);
  assert.match(JOBS["propose.yml review"], /^ {4}permissions: \{\}$/m);
  assert.deepEqual(
    those((job) => job.includes("contents: write")),
    PRIVILEGED,
  );
  assert.deepEqual(
    those((job) => job.includes("issues: write")),
    ["propose.yml answer", "propose.yml close"],
  );
});

test("the key is only where a person has to accept", () => {
  assert.deepEqual(
    those((job) => job.includes("secrets.")),
    PRIVILEGED,
  );
  assert.deepEqual(
    those((job) => /^ {4}environment: gallery$/m.test(job)),
    PRIVILEGED,
  );
  assert.doesNotMatch(WORKFLOWS.map((one) => one.text).join(), /pull_request_target|workflow_run/);
});

/** Each command, with the lines that are deeper than its `run:`. */
function commandsOf(text) {
  const lines = text.split("\n");
  return lines.flatMap((line, i) => {
    const column = line.match(/^( *(?:- )?)run: /)?.[1].length;
    if (column === undefined) return [];
    const rest = lines.slice(i + 1);
    const end = rest.findIndex((next) => next.trim() && next.search(/\S/) <= column);
    return [[line, ...rest.slice(0, end < 0 ? undefined : end)].join("\n")];
  });
}

test("nothing that somebody writes gets into a command", () => {
  for (const { name, text } of WORKFLOWS) {
    const commands = commandsOf(text);
    assert.equal(commands.length, text.match(/\brun: /g).length, name);
    for (const command of commands) assert(!command.includes("${{"), command);
    for (const line of text.split("\n")) {
      if (/github\.event\.issue\.(body|title)/.test(line)) assert.match(line, /contains\(/);
    }
  }
  assert.doesNotMatch(WORKFLOWS.map((one) => one.text).join(), /persist-credentials: true/);
});

test("an edited proposal takes the place of the one that waits", () => {
  const propose = WORKFLOWS.find((one) => one.name === "propose.yml").text;
  assert.match(
    propose,
    /^concurrency:\n {2}group: proposal-\$\{\{ github\.event\.issue\.number \}\}\n {2}cancel-in-progress: true$/m,
  );
});
