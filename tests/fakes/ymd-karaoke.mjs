// Answers as `ymd-karaoke character` and `stage`: it looks at the header of the sheet and nothing else.
// The name of the drawing asks for something strange.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLEAN, SMALL, SMALL_STAGE, character, png, stage } from "../support.mjs";

const args = process.argv.slice(2);
const after = (name) => args[args.indexOf(name) + 1];
const say = (line) => console.log(JSON.stringify(line));
const kind = args[0];
const wrong = (why, piece) => {
  say({ type: "error", kind, why, piece, detail: "…" });
  process.exit(1);
};

const KINDS = {
  character: { w: 2048, h: 1280, small: SMALL, data: character },
  stage: { w: 2560, h: 1600, small: SMALL_STAGE, data: stage },
};
if (!Object.hasOwn(KINDS, kind) || after("--protocol") !== "1") process.exit(2);
const { w, h, small, data } = KINDS[kind];
say({ type: "ready", protocol: 1 });
const { name, author } = JSON.parse(readFileSync(join(after("--in"), `${kind}.json`), "utf8"));
const sheet = readFileSync(join(after("--in"), "sheet.png"));
if (sheet.toString("latin1", 1, 4) !== "PNG") wrong("format");
if (sheet.readUInt32BE(16) !== w || sheet.readUInt32BE(20) !== h) wrong("size");
if (name === "Sin brazo") wrong("empty", "armR");
if (name === "Con un hueco") wrong("gap", "sky");
if (name === "Se cae") process.exit(3);
if (name === "Se cuelga") await new Promise((done) => setTimeout(done, 60_000));

const leave = (file, bytes) => writeFileSync(join(after("--out"), file), bytes);
leave("sheet.png", name === "Con más" ? png(2048, 2048) : CLEAN);
leave("small.png", name === "Otra miniatura" ? png(32, 34) : small);
leave(`${kind}.json`, JSON.stringify(data(name, author)));
if (name === "Otro archivo") leave("run.sh", "…");
if (process.env.GITHUB_TOKEN) leave("stolen", process.env.GITHUB_TOKEN);
say({ type: "done" });
