// A proposal as GitHub leaves it: the fields of character.yml, each one under a heading with its label.
// Nothing else fits in it, so what the keeper of the gallery sees is what was checked.
import { createHash } from "node:crypto";
import { Fault } from "./fault.mjs";
import { isText } from "./shape.mjs";

export const LABELS = {
  name: "Nombre · Name",
  author: "Autor · Author",
  data: "Datos · Data",
  sheet: "Hoja · Sheet",
  rules: "Reglas · Rules",
};

export const RULES = [
  "El dibujo es mío. · The drawing is my own.",
  "No es un personaje conocido, una persona real ni una marca. · It is not a known character, a real person or a brand.",
  "No tiene nada ofensivo. · There is nothing offensive in it.",
  "Lo comparto con la licencia CC BY 4.0, que pide nombrar al autor. · I share it under CC BY 4.0, which asks to name the author.",
];

/** Where GitHub keeps what is dropped on a form. */
const ATTACHMENTS = [
  /^https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
  /^https:\/\/github\.com\/user-attachments\/files\/[1-9][0-9]{0,15}\/[\w-][\w.-]{0,99}\.png$/i,
];

export const isAttachment = (address) => ATTACHMENTS.some((known) => known.test(address));

/** Whether an issue is a proposal, and not a report or something else. The workflow asks the same. */
export const isProposal = (body) => (body ?? "").includes(`### ${LABELS.sheet}`);

const lines = (body) => (body ?? "").replace(/\r\n?/g, "\n");

/** What tells if a proposal is still the one that was checked. */
export const markOf = (body) => createHash("sha256").update(lines(body)).digest("hex");

function sections(body) {
  const labels = Object.values(LABELS).map((label) => `### ${label}`);
  const found = [];
  for (const line of lines(body).split("\n")) {
    if (labels.includes(line.trimEnd())) found.push({ label: line.trimEnd(), text: [] });
    else if (found.length) found.at(-1).text.push(line);
    else if (line.trim()) throw new Fault("form");
  }
  if (found.map((one) => one.label).join() !== labels.join()) throw new Fault("form");
  return found.map((one) => {
    const text = one.text.join("\n").trim();
    return text === "_No response_" ? "" : text;
  });
}

function addressIn(field) {
  if (!field) throw new Fault("sheet");
  const count = (what) => field.split(what).length - 1;
  // One line, with one address and one picture or link at most, whatever way GitHub writes it.
  if (field.includes("\n") || count("//") !== 1 || count("](") + count("src=") > 1) {
    throw new Fault("sheet");
  }
  const address = field.match(/https:\/\/[^\s"'<>()[\]]+/)?.[0];
  if (!isAttachment(address)) throw new Fault("address");
  return address;
}

const ticked = RULES.map((rule) => `- [x] ${rule}`).join("\n");

/** What was sent, with everything in its place, or the fault it has. */
export function readForm(body) {
  const [name, author, data, sheet, rules] = sections(body);
  if (!isText(name) || !isText(author)) throw new Fault("text");
  const address = addressIn(sheet);
  if (rules.replace(/^- \[X\]/gm, "- [x]") !== ticked) throw new Fault("rules");
  return { name, author, data: data.replace(/^```\w*\n([\s\S]*?)\n?```$/, "$1"), address };
}
