// A proposal as GitHub leaves it: the fields of character.yml or of stage.yml, each one under a heading
// with its label. Nothing else fits in it, so what the keeper of the gallery sees is what was checked.
import { createHash } from "node:crypto";
import { Fault } from "./fault.mjs";
import { isText } from "./shape.mjs";

const [name, author, rules] = ["Nombre · Name", "Autor · Author", "Reglas · Rules"];

/** The one of the sheet is what says of which kind a proposal is, and it is another one in each form. */
export const LABELS = {
  character: { name, author, data: "Datos · Data", sheet: "Hoja · Sheet", rules },
  stage: { name, author, sheet: "Hoja del escenario · Stage sheet", rules },
};

/** What is different in them is what can't be drawn. */
const rulesWith = (known) => [
  "El dibujo es mío. · The drawing is my own.",
  known,
  "No tiene nada ofensivo. · There is nothing offensive in it.",
  "Lo comparto con la licencia CC BY 4.0, que pide nombrar al autor. · I share it under CC BY 4.0, which asks to name the author.",
];

export const RULES = {
  character: rulesWith(
    "No es un personaje conocido, una persona real ni una marca. · It is not a known character, a real person or a brand.",
  ),
  stage: rulesWith(
    "No es el escenario de un juego, serie o película, ni tiene marcas o personas reales. · It is not the stage of a game, a series or a film, and it has no brands or real people.",
  ),
};

/** Where GitHub keeps what is dropped on a form. */
const ATTACHMENTS = [
  /^https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
  /^https:\/\/github\.com\/user-attachments\/files\/[1-9][0-9]{0,15}\/[\w-][\w.-]{0,99}\.png$/i,
];

export const isAttachment = (address) => ATTACHMENTS.some((known) => known.test(address));

const heading = (label) => `### ${label}`;
const SHEETS = Object.entries(LABELS).map(([kind, { sheet }]) => [kind, heading(sheet)]);

/** Whether an issue is a proposal, and not a report or something else. The workflow asks the same. */
export const isProposal = (body) => SHEETS.some(([, sheet]) => (body ?? "").includes(sheet));

const lines = (body) => (body ?? "").replace(/\r\n?/g, "\n");
const linesOf = (body) => lines(body).split("\n");

/** Of which kind a proposal is. Only its headings say it: one with those of the two forms, or of none,
 * is of no kind. */
export function kindOf(body) {
  const written = linesOf(body).map((line) => line.trimEnd());
  const kinds = SHEETS.filter(([, sheet]) => written.includes(sheet));
  if (kinds.length !== 1) throw new Fault("form");
  return kinds[0][0];
}

/** What tells if a proposal is still the one that was checked. */
export const markOf = (body) => createHash("sha256").update(lines(body)).digest("hex");

/** The headings of any form: one of the other form is not taken for a text of this one. */
const HEADINGS = Object.values(LABELS).flatMap(Object.values).map(heading);

/** What is under each heading, by the name of its field. */
function sections(body, labels) {
  const found = [];
  for (const line of linesOf(body)) {
    if (HEADINGS.includes(line.trimEnd())) found.push({ heading: line.trimEnd(), text: [] });
    else if (found.length) found.at(-1).text.push(line);
    else if (line.trim()) throw new Fault("form");
  }
  const asked = Object.values(labels).map(heading);
  if (found.map((one) => one.heading).join() !== asked.join()) throw new Fault("form");
  return Object.fromEntries(
    Object.keys(labels).map((field, i) => {
      const text = found[i].text.join("\n").trim();
      return [field, text === "_No response_" ? "" : text];
    }),
  );
}

function addressIn(field) {
  const count = (what) => field.split(what).length - 1;
  // One line, with one address and one picture or link at most, whatever way GitHub writes it.
  if (field.includes("\n") || count("//") !== 1 || count("](") + count("src=") > 1) {
    throw new Fault("sheet");
  }
  const address = field.match(/https:\/\/[^\s"'<>()[\]]+/)?.[0];
  if (!isAttachment(address)) throw new Fault("address");
  return address;
}

const ticked = (rules) => rules.map((rule) => `- [x] ${rule}`).join("\n");

/** What was sent, with everything in its place, or the fault it has. Only a character has data. */
export function readForm(body) {
  const kind = kindOf(body);
  const { name, author, data, sheet, rules } = sections(body, LABELS[kind]);
  if (!isText(name) || !isText(author)) throw new Fault("text");
  const address = addressIn(sheet);
  if (rules.replace(/^- \[X\]/gm, "- [x]") !== ticked(RULES[kind])) throw new Fault("rules");
  const sent = { kind, name, author, address };
  if (data === undefined) return sent;
  return { ...sent, data: data.replace(/^```\w*\n([\s\S]*?)\n?```$/, "$1") };
}
