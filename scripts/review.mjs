// The job `review`: turns what somebody sent into the files that would be published. It has no
// permissions and no secrets, and what comes in the proposal is only data.
//
//   node scripts/review.mjs ymd-karaoke folder
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TooBig, download } from "./download.mjs";
import { Fault } from "./fault.mjs";
import { kindOf, markOf, readForm } from "./form.mjs";
import { kindNamed } from "./kinds.mjs";
import { readFolder, sumsOf } from "./reviewed.mjs";
import { hand, littleEnv, main, need, say } from "./run.mjs";

const PATIENCE = 10_000;

/** Cleans the drawing of a folder. */
function clean({ command, patience = PATIENCE }, { name }, from, to) {
  const [program, ...before] = command;
  const run = spawnSync(program, [...before, name, "--protocol", "1", "--in", from, "--out", to], {
    env: littleEnv(),
    timeout: patience,
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
  });
  if (run.error) throw run.error;
  const last = JSON.parse(run.stdout.trim().split("\n").at(-1) || "null");
  if (run.status === 0 && last?.type === "done") return;
  if (last?.type === "error" && last.kind === name) {
    throw new Fault(last.why, last.piece);
  }
  throw new Error("ymd-karaoke did not finish");
}

const pieceOf = ({ piece }) => (piece ? { piece } : {});

/** Leaves the clean files in `folder`, and says what is in them, or what is wrong. Of which kind it is
 * is decided here, and the next jobs are told. */
export async function review(issue, folder, { fetch, ...program }) {
  const work = mkdtempSync(join(tmpdir(), "ymd-skins-"));
  let kind = null;
  try {
    kind = kindNamed(kindOf(issue.body));
    const sent = readForm(issue.body);
    const written = kind.write(sent);
    const sheet = await download(sent.address, kind.limits.sent, fetch);
    writeFileSync(join(work, "sheet.png"), sheet);
    writeFileSync(join(work, `${kind.name}.json`), JSON.stringify(written));
    mkdirSync(folder, { recursive: true });
    clean(program, kind, work, folder);
    const { drawing } = readFolder(folder, kind);
    return {
      ok: true,
      kind: kind.name,
      body: markOf(issue.body),
      name: drawing.data.name,
      author: drawing.author,
      address: sent.address,
      files: sumsOf(folder, kind),
    };
  } catch (error) {
    for (const file of kind?.files ?? []) rmSync(join(folder, file), { force: true });
    const wrong = { ok: false, ...(kind && { kind: kind.name }) };
    if (error instanceof Fault) return { ...wrong, why: error.why, ...pieceOf(error) };
    if (error instanceof TooBig) return { ...wrong, why: "size" };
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
