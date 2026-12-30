// Answers as `ymd-karaoke character`: it looks at the header of the sheet and nothing else. The name of
// the character asks for something strange.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLEAN, SMALL, character, png } from "../support.mjs";

const args = process.argv.slice(2);
const after = (name) => args[args.indexOf(name) + 1];
const say = (line) => console.log(JSON.stringify(line));
const wrong = (why, piece) => {
  say({ type: "error", kind: "character", why, piece, detail: "…" });
  process.exit(1);
};

if (args[0] !== "character" || after("--protocol") !== "1") process.exit(2);
say({ type: "ready", protocol: 1 });
const { name, author } = JSON.parse(readFileSync(join(after("--in"), "character.json"), "utf8"));
const sheet = readFileSync(join(after("--in"), "sheet.png"));
if (sheet.toString("latin1", 1, 4) !== "PNG") wrong("format");
if (sheet.readUInt32BE(16) !== 2048 || sheet.readUInt32BE(20) !== 1280) wrong("size");
if (name === "Sin brazo") wrong("empty", "armR");
if (name === "Se cae") process.exit(3);
if (name === "Se cuelga") await new Promise((done) => setTimeout(done, 60_000));

const leave = (file, bytes) => writeFileSync(join(after("--out"), file), bytes);
leave("sheet.png", name === "Con más" ? png(2048, 2048) : CLEAN);
leave("small.png", SMALL);
leave("character.json", JSON.stringify(character(name, author)));
if (name === "Otro archivo") leave("run.sh", "…");
if (process.env.GITHUB_TOKEN) leave("stolen", process.env.GITHUB_TOKEN);
say({ type: "done" });
