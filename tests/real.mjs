// Whether the real `ymd-karaoke` is here, and what it knows.
import { spawnSync } from "node:child_process";
import { here } from "./support.mjs";

/** Why the tests with the real `ymd-karaoke` are not done: false if they are. Without the order of the
 * stages, that it has since 0.4.0, only the ones of the stages are left out. */
export const NO_KARAOKE = !process.env.YMD_KARAOKE && "there is no YMD_KARAOKE: check.yml has it";
export const NO_STAGES = NO_KARAOKE || (!knowsStages() && "this ymd-karaoke has no order `stage`");

function knowsStages() {
  // In a folder with nothing it says that the stage is missing, and not that it doesn't know the word.
  const nothing = here("fakes/nothing");
  const args = ["stage", "--protocol", "1", "--in", nothing, "--out", nothing];
  const run = spawnSync(process.env.YMD_KARAOKE, args, { encoding: "utf8" });
  return run.stdout.includes('"kind":"stage"');
}
