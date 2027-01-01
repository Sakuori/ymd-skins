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

/** What a condition of a workflow says, with these values. */
function holds(condition, { github, vars = {}, needs = {}, cancelled = false }) {
  const code = condition
    .replace(/^\$\{\{|\}\}$/g, "")
    .replaceAll("labels.*.name", "labels.map((label) => label.name)")
    .replace(/(?<![!=])==(?!=)/g, "===");
  const known = {
    github,
    vars,
    needs,
    cancelled: () => cancelled,
    contains: (all, one) => (all ?? "").includes(one),
  };
  return new Function(...Object.keys(known), `return ${code}`)(...Object.values(known));
}
const conditionOf = (job) =>
  JOBS[job]
    .match(/^ {4}if: (?:>-\n((?: {6}.+\n)+)|(.+)\n)/m)
    .slice(1)
    .find(Boolean)
    .replace(/\s+/g, " ")
    .trim();

test("only its author and the keeper have a proposal reviewed", () => {
  const ana = { id: 7, login: "ana" };
  const event = (sender, issue) => ({
    github: {
      event: {
        sender,
        issue: { state: "open", user: ana, labels: [{ name: "character" }], body: "", ...issue },
      },
    },
    vars: { KEEPER: "keeper" },
  });
  const reviewed = (...of) => holds(conditionOf("propose.yml review"), event(...of));
  const others = { id: 8, login: "blas" };
  assert(reviewed(ana));
  assert(reviewed({ id: 1, login: "keeper" }));
  assert(!reviewed(others));
  assert(reviewed(ana, { labels: [], body: "### Hoja · Sheet\n" }));
  assert(reviewed(ana, { labels: [], body: "### Hoja del escenario · Stage sheet\n" }));
  assert(reviewed(ana, { labels: [{ name: "stage" }] }));
  assert(!reviewed(ana, { labels: [{ name: "report" }], body: "Hi" }));
  assert(!reviewed(ana, { state: "closed" }));
  // Without the variable nobody else is the keeper.
  const without = { ...event(others), vars: { KEEPER: "" } };
  assert(!holds(conditionOf("propose.yml review"), without));
});

test("a person is only asked for what is ready, and has its code there", () => {
  const publish = JOBS["propose.yml publish"];
  const condition = conditionOf("propose.yml publish");
  for (const [ready, asked] of [
    ["true", true],
    ["false", false],
    ["", false],
  ]) {
    assert.equal(holds(condition, { needs: { answer: { outputs: { ready } } } }), asked);
  }
  // It is the only thing in its name, and `answer` only gives a code or nothing.
  assert.equal(publish.match(/^ {4}name: (.+)$/m)[1], "Publish ${{ needs.answer.outputs.code }}");
  assert.match(JOBS["propose.yml answer"], /^ {6}code: \$\{\{ steps\.answer\.outputs\.code \}\}$/m);
  for (const [name, job] of Object.entries(JOBS)) {
    if (name !== "propose.yml publish") assert.doesNotMatch(job, /^ {4}name:/m);
  }
});

test("the page is only made of what was accepted in the review", () => {
  for (const [ok, made] of [
    ["true", true],
    ["false", false],
    ["", false],
  ]) {
    const needs = { review: { outputs: { ok } } };
    assert.equal(holds(conditionOf("propose.yml show"), { needs }), made);
  }
  const { text } = WORKFLOWS.find((one) => one.name === "propose.yml");
  assert(text.includes("if: steps.review.outputs.ok == 'true'"));
  assert.match(JOBS["propose.yml show"], /^ {4}permissions: \{\}$/m);
  // The one that is replaced is the one that is uploaded, whose name is the one of its file.
  const [, name, path] = JOBS["propose.yml show"].match(/ name: (page\S+)\n +path: (.+)/);
  assert(path.endsWith(`/${name}`));
  // In a zip the browser would not open it.
  assert.match(JOBS["propose.yml show"], /^ {10}archive: false$/m);
});

test("whoever proposes gets an answer, also when something fails", () => {
  const answered = (review, more) =>
    holds(conditionOf("propose.yml answer"), { needs: { review: { result: review } }, ...more });
  assert(answered("success") && answered("failure"));
  assert(!answered("skipped"));
  assert(!answered("success", { cancelled: true }));

  const ended = (ready, publish, more) => {
    const needs = { answer: { outputs: { ready } }, publish: { result: publish } };
    return holds(conditionOf("propose.yml close"), { needs, ...more });
  };
  assert(ended("true", "success") && ended("true", "failure"));
  assert(!ended("false", "skipped") && !ended("true", "skipped"));
  // Another review took its place, and says its own.
  assert(!ended("true", "cancelled", { cancelled: true }));
});

test("a drawing is only withdrawn with what is in main", () => {
  const condition = conditionOf("withdraw.yml withdraw");
  assert(holds(condition, { github: { ref: "refs/heads/main" } }));
  for (const ref of ["refs/heads/other", "refs/tags/main", "refs/heads/main2"]) {
    assert(!holds(condition, { github: { ref } }));
  }
});

test("no job leaves its token where another program finds it", () => {
  for (const [name, job] of Object.entries(JOBS)) {
    const steps = job
      .split(/^ {6}- /m)
      .filter((step) => step.startsWith("uses: actions/checkout@"));
    assert.equal(steps.length, 1, name);
    assert.match(steps[0], /^ {8}with:\n {10}persist-credentials: false$/m, name);
  }
});

test("what is reviewed lasts as long as an approval can wait, and no job hangs", () => {
  for (const [name, job] of Object.entries(JOBS)) {
    assert.match(job, /^ {4}timeout-minutes: (5|10)$/m, name);
    for (const step of job
      .split(/^ {6}- /m)
      .filter((one) => one.includes("actions/upload-artifact@"))) {
      for (const line of ["retention-days: 30", "overwrite: true", "if-no-files-found: error"]) {
        assert(step.includes(`          ${line}\n`), `${name}: ${line}`);
      }
    }
  }
});

test("the real programs are also tried", () => {
  // Without them, their tests are skipped and nobody would notice.
  for (const name of ["MINISIGN", "YMD_KARAOKE"]) {
    assert.match(
      JOBS["check.yml check"],
      new RegExp(`^ {10}${name}: \\$\\{\\{ runner\\.temp \\}\\}/tools/`, "m"),
    );
  }
});

test("nothing that somebody writes gets into a command", () => {
  for (const { name, text } of WORKFLOWS) {
    const commands = commandsOf(text);
    assert.equal(commands.length, text.match(/\brun: /g).length, name);
    for (const command of commands) assert(!command.includes("${{"), command);
    for (const line of text.split("\n")) {
      if (/github\.event\.issue\.(body|title)/.test(line)) assert.match(line, /contains\(/);
    }
  }
});

test("an edited proposal takes the place of the one that waits", () => {
  const propose = WORKFLOWS.find((one) => one.name === "propose.yml").text;
  assert.match(
    propose,
    /^concurrency:\n {2}group: proposal-\$\{\{ github\.event\.issue\.number \}\}\n {2}cancel-in-progress: true$/m,
  );
});
