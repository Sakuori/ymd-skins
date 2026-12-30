// Gets one of the programs of tools.json, that are pinned by their sum:
//
//   node scripts/tool.mjs minisign folder      leaves folder/minisign
import { spawnSync } from "node:child_process";
import { copyFileSync, chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tools from "./tools.json" with { type: "json" };
import { download, sha256 } from "./download.mjs";
import { main, say } from "./run.mjs";

const MOST = 64 * 1024 * 1024;

export async function getTool(name, folder, { from = tools, fetch } = {}) {
  const tool = Object.hasOwn(from, name) ? from[name] : null;
  if (!tool) throw new Error(`There is no ${name} in tools.json`);
  if (!tool.url || !tool.sha256) {
    throw new Error(`${name} is not pinned yet in tools.json: MAINTAINING.md says how`);
  }
  const bytes = await download(tool.url, MOST, fetch);
  if (sha256(bytes) !== tool.sha256) throw new Error(`${name} is not the one that was pinned`);

  const work = mkdtempSync(join(tmpdir(), "ymd-skins-"));
  try {
    writeFileSync(join(work, "tool.tar.gz"), bytes);
    const tar = spawnSync("tar", ["-xzf", "tool.tar.gz", tool.file], { cwd: work });
    if (tar.status !== 0) throw new Error(`${name} could not be extracted`);
    mkdirSync(folder, { recursive: true });
    const path = join(folder, name);
    copyFileSync(join(work, tool.file), path);
    chmodSync(path, 0o755);
    return path;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

await main(import.meta.url, async (name, folder) => say(await getTool(name, folder)));
