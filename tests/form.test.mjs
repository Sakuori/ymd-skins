import assert from "node:assert/strict";
import { test } from "node:test";
import { Fault } from "../scripts/fault.mjs";
import * as form from "../scripts/form.mjs";
import { ADDRESS, DATA, STAGE, STAGE_SHEET, body, text } from "./support.mjs";

const { isProposal, kindOf, markOf, readForm } = form;
const LABELS = form.LABELS.character;
const RULES = form.RULES.character;
const formOf = (kind) => text(`../.github/ISSUE_TEMPLATE/${kind}.yml`);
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

test("each form asks for what is read from it", () => {
  for (const kind of ["character", "stage"]) {
    const labels = [...formOf(kind).matchAll(/^ {6}label: (.+)$/gm)].map((one) => one[1]);
    assert.deepEqual(labels, Object.values(form.LABELS[kind]));
    const rules = [...formOf(kind).matchAll(/^ {8}- label: (.+)$/gm)].map((one) => one[1]);
    assert.deepEqual(rules, form.RULES[kind]);
    assert.match(formOf(kind), new RegExp(`^labels: \\[${kind}\\]$`, "m"));
  }
});

test("ymd can fill the forms by the ids of their fields", () => {
  const ids = (kind) => [...formOf(kind).matchAll(/^ {4}id: (.+)$/gm)].map((one) => one[1]);
  assert.deepEqual(ids("character"), ["name", "author", "data", "sheet", "rules"]);
  assert.deepEqual(ids("stage"), ["name", "author", "sheet", "rules"]);
  // The one of a report is also for a stage: the ymd that are out there fill it by this name.
  assert.match(formOf("report"), /^ {4}id: character$/m);
});

test("the workflow knows a proposal by the same headings", () => {
  const workflow = text("../.github/workflows/propose.yml");
  for (const { sheet } of Object.values(form.LABELS)) {
    assert(workflow.includes(`contains(github.event.issue.body, '### ${sheet}')`), sheet);
  }
  assert(isProposal(body()) && isProposal(body(STAGE)));
  assert(!isProposal("### Personaje · Character\n\nluna-12"));
  assert(!isProposal(null));
});

test("a proposal is read as GitHub writes it", () => {
  const read = readForm(body());
  assert.deepEqual(
    { ...read, data: JSON.parse(read.data) },
    {
      kind: "character",
      name: "Luna",
      author: "Ana",
      data: JSON.parse(DATA),
      address: ADDRESS,
    },
  );
  // A stage has no data to write.
  assert.deepEqual(readForm(body(STAGE)), {
    kind: "stage",
    name: "Arrecife",
    author: "Ana",
    address: STAGE_SHEET,
  });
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

test("only the headings say of which kind a proposal is, and it is of one", () => {
  assert.deepEqual([kindOf(body()), kindOf(body(STAGE))], ["character", "stage"]);
  // What else is written in it says nothing: nor its name, nor a heading in the middle of a line.
  const other = `### ${form.LABELS.stage.sheet}`;
  assert.equal(kindOf(body({ name: `Luna ${other}` })), "character");
  const both = [body(), body(STAGE)];
  for (const written of [
    both.join("\n\n"),
    both.toReversed().join("\n\n"),
    `${body()}\n\n${other}\n\n${ADDRESS}`,
    body({ data: `{}\n${other}` }),
    "### Nombre · Name\n\nLuna",
    "",
    null,
  ]) {
    assert.equal(whyOf(written), "form");
    assert.throws(() => kindOf(written), { why: "form" });
  }
  // The heading of one with the fields of the other.
  const sheets = [form.LABELS.character.sheet, form.LABELS.stage.sheet];
  assert.equal(whyOf(body().replace(...sheets)), "form");
  assert.equal(whyOf(body(STAGE).replace(...sheets.toReversed())), "form");
  // And its rules.
  assert.equal(why({ ...STAGE, rules: RULES.map((rule) => `- [x] ${rule}`).join("\n") }), "rules");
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
  // Blanks and marks that are not seen, alone and after a name.
  for (const code of [
    0x34f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180e, 0x200c, 0x2800, 0x3164, 0xfe0f, 0xffa0, 0xfff9,
    0x1d173, 0x1d17a, 0xe0000, 0xe0001, 0xe0041, 0xe0fff, 0xe000, 0xfdd0,
  ]) {
    for (const name of [String.fromCodePoint(code), `Ana${String.fromCodePoint(code)}`]) {
      assert.equal(why({ name }), "text", code.toString(16));
    }
  }
  // Two of them after a letter that needs one.
  assert.equal(why({ name: "🌙\ufe0f\ufe0f" }), "text");
  assert.equal(why({ name: "👩\u200d\u200d🎤" }), "text");
  for (const name of [
    "ルナ 🌙",
    "👩\u200d🎤",
    "❤\ufe0f 1\ufe0f\u20e3",
    "می\u200cخواهم",
    "Nguye\u0302\u0303n",
    "क्\u200dष",
    "นํ้า",
    "\u1820\u180e\u1820",
    "葛\u{e0100}",
    "Zoë 太郎 달",
  ]) {
    assert.equal(readForm(body({ name })).name, name);
  }
  // Strange, but only a name: who shows it takes care of it.
  assert.equal(readForm(body({ name: "<img> @someone" })).name, "<img> @someone");
});

test("the mark of a proposal changes with any letter, and not with how its lines end", () => {
  assert.equal(markOf(body()), markOf(body().replaceAll("\n", "\r\n")));
  assert.notEqual(markOf(body()), markOf(body({ name: "Lunas" })));
});
