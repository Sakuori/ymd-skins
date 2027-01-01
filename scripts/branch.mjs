// The branch `gallery`, where ymd downloads from: gallery.json and `<id>/<version>.png`, and of the
// stages stages.json, `stages/<id>/<version>.png` and `<version>-small.png`. Only its last moment is
// fetched, without the drawings. What is there is never rewritten: if somebody got first, the commit is
// refused and it is all done again.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REF = "refs/heads/gallery";
const WHO = "github-actions[bot]";
const MAIL = "41898282+github-actions[bot]@users.noreply.github.com";

/** Somebody else changed the branch in the meantime. */
export class Moved extends Error {}

export class Branch {
  #folder = mkdtempSync(join(tmpdir(), "ymd-skins-"));
  #env;

  /** The token goes in the environment of git, and not in its arguments nor in a file. */
  constructor(remote, token) {
    this.#env = {
      ...process.env,
      GIT_INDEX_FILE: join(this.#folder, "next"),
      GIT_TERMINAL_PROMPT: "0",
      GIT_AUTHOR_NAME: WHO,
      GIT_AUTHOR_EMAIL: MAIL,
      GIT_COMMITTER_NAME: WHO,
      GIT_COMMITTER_EMAIL: MAIL,
      ...(token && {
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: `http.${new URL("/", remote).href}.extraheader`,
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${btoa(`x-access-token:${token}`)}`,
      }),
    };
    try {
      this.#git(["init", "--quiet", "--bare"]);
      this.#git(["remote", "add", "origin", remote]);
      this.tip = this.#remoteTip();
      if (this.tip) {
        this.#git(["fetch", "--quiet", "--depth=1", "--filter=blob:none", "origin", REF]);
        this.tip = this.#git(["rev-parse", "FETCH_HEAD"]).trim();
      }
    } catch (error) {
      this.close();
      throw error;
    }
  }

  /** The names of what is in its root: none if the branch is still to be made. */
  root() {
    if (!this.tip) return [];
    return this.#git(["ls-tree", "--name-only", this.tip]).split("\n").filter(Boolean);
  }

  /** The text of a file that is there. */
  read(path) {
    return this.#git(["cat-file", "blob", `${this.tip}:${path}`]);
  }

  /** Puts these files, by their path, and takes away a whole folder. */
  commit(message, files, { without } = {}) {
    if (this.tip) this.#git(["read-tree", this.tip]);
    const changes = Object.entries(files).map(([path, bytes]) => {
      const blob = this.#git(["hash-object", "-w", "--stdin"], bytes).trim();
      return `100644 ${blob}\t${path}`;
    });
    if (without) {
      const paths = this.#git(["ls-files", "--", `${without}/`])
        .split("\n")
        .filter(Boolean);
      changes.push(...paths.map((path) => `0 ${"0".repeat(40)}\t${path}`));
    }
    this.#git(["update-index", "--index-info"], `${changes.join("\n")}\n`);
    const tree = this.#git(["write-tree", "--missing-ok"]).trim();
    const parent = this.tip ? ["-p", this.tip] : [];
    const commit = this.#git(["commit-tree", tree, ...parent, "-m", message]).trim();
    try {
      this.#git(["push", "--quiet", "origin", `${commit}:${REF}`]);
    } catch (error) {
      throw this.#remoteTip() === this.tip
        ? error
        : new Moved("The gallery changed in the meantime");
    }
  }

  close() {
    rmSync(this.#folder, { recursive: true, force: true });
  }

  #remoteTip() {
    return this.#git(["ls-remote", "origin", REF]).split("\t")[0];
  }

  #git(args, input) {
    const run = spawnSync("git", args, {
      cwd: this.#folder,
      env: this.#env,
      input,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (run.status !== 0) {
      throw run.error ?? new Error(`git ${args[0]} failed: ${run.stderr.trim()}`);
    }
    return run.stdout;
  }
}
