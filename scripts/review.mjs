// The job `review`: turns what somebody sent into the files that would be published. It has no
// permissions and no secrets, and what comes in the proposal is only data.
//
//   node scripts/review.mjs ymd-karaoke folder
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TooBig, download } from "./download.mjs";
import { Fault, WHYS } from "./fault.mjs";
import { readWritten } from "./character.mjs";
import { markOf, readForm } from "./form.mjs";
import { FILES, readFolder, sumsOf } from "./reviewed.mjs";
import { hand, littleEnv, main, need, say } from "./run.mjs";

const HEAVIEST = 4 * 1024 * 1024;
const PATIENCE = 10_000;

/** Cleans the character of a folder. */
function clean({ command, patience = PATIENCE }, from, to) {
  const [program, ...before] = command;
  const run = spawnSync(
    program,
    [...before, "character", "--protocol", "1", "--in", from, "--out", to],
    { env: littleEnv(), timeout: patience, encoding: "utf8", maxBuffer: 1024 * 1024 },
  );
  if (run.error) throw run.error;
  const last = JSON.parse(run.stdout.trim().split("\n").at(-1) || "null");
  if (run.status === 0 && last?.type === "done") return;
  if (last?.type === "error" && last.kind === "character" && WHYS.includes(last.why)) {
    throw new Fault(last.why, last.piece);
  }
  throw new Error("ymd-karaoke did not finish");
}

const pieceOf = ({ piece }) => (piece ? { piece } : {});

/** Leaves the clean files in `folder`, and says what is in them, or what is wrong. */
export async function review(issue, folder, { fetch, ...program }) {
  const work = mkdtempSync(join(tmpdir(), "ymd-skins-"));
  try {
    const { name, author, data, address } = readForm(issue.body);
    const written = readWritten(data, name, author);
    const sheet = await download(address, HEAVIEST, fetch);
    writeFileSync(join(work, "sheet.png"), sheet);
    writeFileSync(join(work, "character.json"), JSON.stringify(written));
    mkdirSync(folder, { recursive: true });
    clean(program, work, folder);
    const { character } = readFolder(folder);
    return {
      ok: true,
      body: markOf(issue.body),
      name: character.data.name,
      author: character.author,
      address,
      files: sumsOf(folder),
    };
  } catch (error) {
    for (const file of FILES) rmSync(join(folder, file), { force: true });
    if (error instanceof Fault) return { ok: false, why: error.why, ...pieceOf(error) };
    if (error instanceof TooBig) return { ok: false, why: "size" };
    throw error;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

await main(import.meta.url, async (program, folder) => {
  const { issue } = JSON.parse(readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
  const result = await review(issue, folder, { command: [resolve(program)] });
  hand("ok", String(result.ok));
  hand("result", JSON.stringify(result));
  say(result.ok ? "All in order" : `Wrong: ${result.why} ${result.piece ?? ""}`);
});
