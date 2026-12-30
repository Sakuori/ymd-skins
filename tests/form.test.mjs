import assert from "node:assert/strict";
import { test } from "node:test";
import { Fault } from "../scripts/fault.mjs";
import { LABELS, RULES, isProposal, markOf, readForm } from "../scripts/form.mjs";
import { ADDRESS, DATA, body, text } from "./support.mjs";

const FORM = text("../.github/ISSUE_TEMPLATE/character.yml");
const why = (fields) => whyOf(body(fields));
const whyOf = (written) => {
  try {
    readForm(written);
  } catch (error) {
    assert(error instanceof Fault, error);
    return error.why;
  }
  return null;
};

test("the form asks for what is read from it", () => {
  const labels = [...FORM.matchAll(/^ {6}label: (.+)$/gm)].map((one) => one[1]);
  assert.deepEqual(labels, Object.values(LABELS));
  const rules = [...FORM.matchAll(/^ {8}- label: (.+)$/gm)].map((one) => one[1]);
  assert.deepEqual(rules, RULES);
});

test("ymd can fill the form by the ids of its fields", () => {
  const ids = [...FORM.matchAll(/^ {4}id: (.+)$/gm)].map((one) => one[1]);
  assert.deepEqual(ids, ["name", "author", "data", "sheet", "rules"]);
  assert.match(text("../.github/ISSUE_TEMPLATE/report.yml"), /^ {4}id: character$/m);
});

test("the workflow knows a proposal by the same heading", () => {
  const workflow = text("../.github/workflows/propose.yml");
  assert(workflow.includes(`contains(github.event.issue.body, '### ${LABELS.sheet}')`));
  assert(isProposal(body()));
  assert(!isProposal("### Personaje · Character\n\nluna-12"));
  assert(!isProposal(null));
});

test("a proposal is read as GitHub writes it", () => {
  const read = readForm(body());
  assert.deepEqual(
    { ...read, data: JSON.parse(read.data) },
    {
      name: "Luna",
      author: "Ana",
      data: JSON.parse(DATA),
      address: ADDRESS,
    },
  );
  assert.deepEqual(readForm(body().replaceAll("\n", "\r\n")).address, ADDRESS);
});

test("the sheet can be written in the ways that GitHub has", () => {
  const file = "https://github.com/user-attachments/files/36928202/sheet.png";
  for (const [sheet, address] of [
    [`![sheet](${ADDRESS})`, ADDRESS],
    [`<img alt="sheet" src="${ADDRESS}">`, ADDRESS],
    [ADDRESS, ADDRESS],
    [`[sheet.png](${file})`, file],
  ]) {
    assert.equal(readForm(body({ sheet })).address, address);
  }
});

test("without exactly one image there is nothing to review", () => {
  const other = ADDRESS.replace("0b8e", "1c9f");
  for (const sheet of [
    "",
    "_No response_",
    "sheet.png",
    `![one](${ADDRESS})\n![two](${other})`,
    `![one](${ADDRESS}) ![two](${other})`,
    `${ADDRESS} <img src=/user-attachments/assets/x> ![](/x)`,
    `![one](${ADDRESS}) <img src="//evil.example/x.png">`,
  ]) {
    assert.equal(why({ sheet }), "sheet", sheet);
  }
});

test("a sheet of another site is not downloaded", () => {
  for (const address of [
    "https://evil.example/sheet.png",
    ADDRESS.replace("https:", "http:"),
    ADDRESS.replace("github.com", "github.com.evil.example"),
    ADDRESS.replace("github.com", "github.com@evil.example"),
    ADDRESS.replace("assets", "assets/../../evil"),
    `${ADDRESS}?x=1`,
    `${ADDRESS}/more`,
    "https://github.com/user-attachments/files/12/run.zip",
    "https://github.com/user-attachments/files/12/a/../sheet.png",
    "https://github.com/evil/repo/raw/main/sheet.png",
  ]) {
    assert.equal(why({ sheet: `![sheet](${address})` }), "address", address);
  }
});

test("nothing fits in a proposal but its fields", () => {
  const whole = body();
  const sheet = `### ${LABELS.sheet}`;
  assert.equal(whyOf(null), "form");
  assert.equal(whyOf(""), "form");
  assert.equal(whyOf(`Hello\n\n${whole}`), "form");
  assert.equal(whyOf(`${whole}\n\n${sheet}\n\n![](${ADDRESS})`), "form");
  assert.equal(whyOf(whole.replace(sheet, "### Sheet")), "form");
  assert.equal(why({ data: `{}\n${sheet}\n![](${ADDRESS})` }), "form");
  assert.equal(whyOf(`${whole}\n![this one](https://evil.example/nice.png)`), "rules");
});

test("all the rules have to be ticked", () => {
  const rules = RULES.map((rule) => `- [x] ${rule}`);
  assert.equal(why({ rules: rules.join("\n") }), null);
  assert.equal(why({ rules: rules.join("\n").replace("[x]", "[ ]") }), "rules");
  assert.equal(why({ rules: rules.slice(1).join("\n") }), "rules");
});

test("a name and an author are short texts with nothing hidden", () => {
  for (const name of [
    "",
    "_No response_",
    "x".repeat(41),
    "a\u202eb",
    "a\u200bb",
    "a\u0007b",
    "\u200d",
  ]) {
    assert.equal(why({ name }), "text", JSON.stringify(name));
    assert.equal(why({ author: name }), "text", JSON.stringify(name));
  }
  for (const name of ["ルナ 🌙", "👩‍🎤", "می‌خواهم"])
    assert.equal(readForm(body({ name })).name, name);
  // Strange, but only a name: who shows it takes care of it.
  assert.equal(readForm(body({ name: "<img> @someone" })).name, "<img> @someone");
});

test("the mark of a proposal changes with any letter, and not with how its lines end", () => {
  assert.equal(markOf(body()), markOf(body().replaceAll("\n", "\r\n")));
  assert.notEqual(markOf(body()), markOf(body({ name: "Lunas" })));
});
