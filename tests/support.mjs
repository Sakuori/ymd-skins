// What the tests share: pictures, a proposal, and a GitHub and a gallery of this computer. Nothing
// connects to the real ones.
import { spawnSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { LABELS, RULES } from "../scripts/form.mjs";
import { sha256 } from "../scripts/download.mjs";
import { GitHub } from "../scripts/github.mjs";

export const here = (path) => fileURLToPath(new URL(path, import.meta.url));
export const text = (path) => readFileSync(here(path), "utf8");

/** A folder that goes away with the test. */
export function folder(t) {
  const path = mkdtempSync(join(tmpdir(), "ymd-skins-test-"));
  t.after(() => rmSync(path, { recursive: true, force: true, maxRetries: 5 }));
  return path;
}

// ---- pictures

export function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const bytes = Buffer.alloc(body.length + 8);
  bytes.writeUInt32BE(data.length);
  body.copy(bytes, 4);
  bytes.writeUInt32BE(crc32(body), body.length + 4);
  return bytes;
}

/** A PNG of one color, with more chunks after its header if they are given. */
export function png(w, h, { extra = [], depth = 8, rows } = {}) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w);
  head.writeUInt32BE(h, 4);
  head[8] = depth;
  head[9] = 6;
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", head),
    ...extra,
    chunk("IDAT", deflateSync(rows ?? Buffer.alloc((w * 4 + 1) * h))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** The pixels of a PNG of 8 bits with transparency. */
export function pixels(bytes) {
  const [w, h] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  const data = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString("latin1", at + 4, at + 8) === "IDAT") {
      data.push(bytes.subarray(at + 8, at + 8 + length));
    }
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const line = w * 4;
  const rgba = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) {
    const kind = raw[y * (line + 1)];
    for (let i = 0; i < line; i++) {
      const at = y * line + i;
      const a = i >= 4 ? rgba[at - 4] : 0;
      const b = y ? rgba[at - line] : 0;
      const c = i >= 4 && y ? rgba[at - line - 4] : 0;
      const guess = [0, a, b, (a + b) >> 1, paeth(a, b, c)][kind];
      rgba[at] = raw[y * (line + 1) + 1 + i] + guess;
    }
  }
  return { w, h, rgba, alpha: (x, y) => rgba[(y * w + x) * 4 + 3] };
}

function paeth(a, b, c) {
  const p = a + b - c;
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

// ---- a proposal

export const ADDRESS =
  "https://github.com/user-attachments/assets/0b8e0c51-3c3f-4b6e-9c55-6b1f8a4f2d10";
export const DATA = text("../characters/xolo/character.json");

/** The body of an issue as GitHub writes it from the form. */
export function body({
  name = "Luna",
  author = "Ana",
  data = DATA.trim(),
  sheet = `<img width="2048" height="1280" alt="sheet" src="${ADDRESS}" />`,
  rules = RULES.map((rule) => `- [X] ${rule}`).join("\n"),
} = {}) {
  return [
    [LABELS.name, name],
    [LABELS.author, author],
    [LABELS.data, `\`\`\`json\n${data}\n\`\`\``],
    [LABELS.sheet, sheet],
    [LABELS.rules, rules],
  ]
    .map(([label, value]) => `### ${label}\n\n${value}`)
    .join("\n\n");
}

export const ANA = { id: 7, login: "ana" };
export const BLAS = { id: 8, login: "blas" };
export const proposal = (number, fields, user = ANA) => ({
  number,
  user,
  state: "open",
  body: body(fields),
});

/** What the fake `ymd-karaoke` leaves for a name and an author. */
export const SMALL = png(16, 16);
export const CLEAN = png(64, 64);
export function character(name = "Luna", author = "Ana") {
  const piece = { x: 0, y: 0, w: 32, h: 32, scale: 2, pivot: { x: 8, y: 8 } };
  const at = { x: 40, y: -275.5 };
  const names = ["head", "torso", "armL", "foreL", "armR", "foreR", "legL", "legR"];
  return {
    name,
    tall: 1130,
    pieces: Object.fromEntries(names.map((one) => [one, piece])),
    joints: { neck: at, shoulderL: at, shoulderR: at, hipL: at, hipR: at },
    arm: 175,
    leg: 365,
    mic: at,
    face: {
      scale: 0.86,
      eyes: [at, at],
      mouth: at,
      eye: { w: 19, h: 27 },
      ink: "#2a1840",
      white: "#fffaf0",
      iris: "#6b3fb0",
      brow: "#3b2358",
      lips: "#5a1f3f",
      tongue: "#ee7f7a",
    },
    author,
    license: "CC-BY-4.0",
  };
}

/** What a character is in the list. */
export function entry(name, author) {
  const { author: who, license, ...data } = character(name, author);
  const small = SMALL.toString("base64");
  return { author: who, license, bytes: CLEAN.length, sha256: sha256(CLEAN), small, data };
}

export const KARAOKE = [process.execPath, here("fakes/ymd-karaoke.mjs")];

// ---- GitHub

/** A server of this computer, that is closed with the test. */
export async function serve(t, answer) {
  const server = createServer((request, response) => {
    const parts = [];
    request.on("data", (part) => parts.push(part));
    request.on("end", () => answer(request, response, Buffer.concat(parts).toString()));
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

/** The files of github.com and its other servers: `files` says what each address gives, its bytes or
 * the address it sends to. `asked` has the ones that were asked for, and `left` what each question said
 * to do with its connection. */
export async function files(t, files) {
  const [asked, left] = [[], []];
  const base = await serve(t, (request, response) => {
    const address = `https:/${request.url}`;
    asked.push(address);
    left.push(request.headers.connection);
    const file = files[address];
    if (typeof file === "string") response.writeHead(302, { location: file }).end();
    else if (file) response.writeHead(200).end(file);
    else response.writeHead(404).end();
  });
  const get = (address, options) => fetch(address.replace("https:/", base), options);
  return { asked, left, fetch: get };
}

const ROUTE =
  /^\/repos\/Sakuori\/ymd-skins\/issues(?:\/comments\/(?<comment>\d+)|\/(?<number>\d+)(?<of>\/comments)?)?$/;

/** The issues and their comments. */
export async function github(t, { issues = [], comments = [] } = {}) {
  const answer = (method, url, sent) => {
    const { comment, number, of } = url.pathname.match(ROUTE).groups;
    const from = (Number(url.searchParams.get("page")) - 1) * 100;
    const change = (one) => (one && method === "PATCH" ? Object.assign(one, sent) : one);
    if (comment) return change(comments.find((one) => one.id === Number(comment)));
    if (of && method === "GET") return comments.slice(from, from + 100);
    if (of) {
      const user = { login: "github-actions[bot]" };
      return comments[comments.push({ id: 1000 + comments.length, user, ...sent }) - 1];
    }
    if (number) return change(issues.find((one) => one.number === Number(number)));
    const who = url.searchParams.get("creator");
    const open = issues.filter((one) => one.state === "open" && one.user.login === who);
    return open.slice(from, from + 100);
  };
  const api = await serve(t, (request, response, sent) => {
    const url = new URL(request.url, "http://here");
    const value = answer(request.method, url, sent && JSON.parse(sent));
    response.writeHead(value ? 200 : 404).end(JSON.stringify(value ?? {}));
  });
  const real = new GitHub({ api, repository: "Sakuori/ymd-skins", token: "a-token" });
  return { github: real, api, issues, comments };
}

// ---- the gallery

export const git = (cwd, ...args) => {
  const run = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout;
};

/** A key as the ones of minisign, for the fake one. */
export function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const id = randomBytes(8);
  const raw = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url");
  const pub = Buffer.concat([Buffer.from("Ed"), id, raw]).toString("base64");
  const secret = { id: id.toString("hex"), key: privateKey.export({ format: "jwk" }) };
  const file = (what, line) => `untrusted comment: ${what}\n${line}\n`;
  return {
    publicKey: file("minisign public key", pub),
    key: file("a key of the tests", Buffer.from(JSON.stringify(secret)).toString("base64")),
    password: "secret",
    command: [process.execPath, here("fakes/minisign.mjs")],
  };
}

/** An empty repository, and what is in its branch `gallery`. */
export function gallery(t) {
  const remote = join(folder(t), "gallery.git");
  git(tmpdir(), "init", "--quiet", "--bare", remote);
  // As GitHub is.
  git(remote, "config", "uploadpack.allowFilter", "true");
  git(remote, "config", "uploadpack.allowAnySHA1InWant", "true");
  const list = () => JSON.parse(JSON.parse(git(remote, "show", "gallery:gallery.json")).list);
  const paths = () =>
    git(remote, "ls-tree", "-r", "--name-only", "gallery").trim().split("\n").toSorted();
  const commits = () => git(remote, "log", "--format=%s", "gallery").trim().split("\n");
  return { remote, list, paths, commits };
}
