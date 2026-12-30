// The few things that are asked to GitHub about a proposal.
import { need } from "./run.mjs";

const OURS = "<!-- ymd-skins -->";
const BOT = "github-actions[bot]";
const PAGE = 100;

export class GitHub {
  constructor({ api, repository, token }) {
    this.base = `${api}/repos/${repository}`;
    this.token = token;
  }

  static ofThisJob() {
    return new GitHub({
      api: need("GITHUB_API_URL"),
      repository: need("GITHUB_REPOSITORY"),
      token: need("GITHUB_TOKEN"),
    });
  }

  async #ask(path, method = "GET", body) {
    const answer = await fetch(this.base + path, {
      method,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${this.token}`,
        "x-github-api-version": "2022-11-28",
        "user-agent": "ymd-skins",
        // While git works nothing else does, and an open connection can be closed on the other side
        // without anybody noticing until the next question fails.
        connection: "close",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status} to ${method} ${path}`);
    return answer.json();
  }

  async *#all(path) {
    for (let page = 1; ; page++) {
      const some = await this.#ask(`${path}per_page=${PAGE}&page=${page}`);
      yield* some;
      if (some.length < PAGE) return;
    }
  }

  issue = (number) => this.#ask(`/issues/${number}`);

  /** Null if it is no longer there. */
  async authorOf(number) {
    const answer = await this.issue(number).catch((error) => {
      if (/ (404|410) /.test(error.message)) return null;
      throw error;
    });
    return answer?.user?.id ?? null;
  }

  async openOf(login) {
    const open = [];
    for await (const issue of this.#all(
      `/issues?state=open&creator=${encodeURIComponent(login)}&`,
    )) {
      if (!issue.pull_request) open.push(issue);
    }
    return open;
  }

  /** Writes the only comment of ours in a proposal, or puts this in its place. */
  async comment(number, text) {
    const body = `${OURS}\n${text}`;
    for await (const one of this.#all(`/issues/${number}/comments?`)) {
      if (one.user?.login === BOT && one.body?.startsWith(OURS)) {
        return this.#ask(`/issues/comments/${one.id}`, "PATCH", { body });
      }
    }
    return this.#ask(`/issues/${number}/comments`, "POST", { body });
  }

  close = (number) =>
    this.#ask(`/issues/${number}`, "PATCH", { state: "closed", state_reason: "completed" });
}
