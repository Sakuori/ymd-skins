// A stage as ymd puts it together, in its scenery.ts, for the page where it is looked at: with the
// lights off and on, when it blooms and behind its curtain. Nothing moves here.

/** The scene, and what ymd gives to each part of the theater in one like this: its layout.ts. */
const [W, H] = [1200, 520];
const VALANCE = Math.min(46, H * 0.1);
const FLOOR = Math.min(96, H * 0.22);
const SIDE = Math.min(92, W * 0.075);

/** The night and the light of the lamps: `--sing-ground` and `--sing-focus` in its tokens.css. */
export const NIGHT = "#1c1138";
const LAMP = "#ffd36b";
/** Where the lamps hang, in parts of the width. */
const LAMPS = { lampA: 0.095, lampB: 0.292 };
/** How much of the night there is with the lights off. */
const DARK = 0.4;
/** Where some of what falls is, and how turned: in the middle, where nothing hides it. */
const FALLING = [
  [400, 120, 10],
  [470, 300, 70],
  [540, 190, 140],
  [610, 90, 200],
  [650, 330, 250],
  [720, 220, 310],
  [790, 130, 30],
  [860, 280, 100],
];

const short = (number) => Number(number.toFixed(2));

/** A piece of the sheet in its place of the scene. Half a pixel of its border stays out: a browser mixes
 * it with what is next to the piece in the sheet, and there would be a line where two of them join. */
function put({ x, y, w, h }, [left, top, wide, high]) {
  const [a, b, c, d] = [left, top, wide, high].map(short);
  return `<svg x="${a}" y="${b}" width="${c}" height="${d}" viewBox="${x + 0.5} ${y + 0.5} ${w - 1} ${h - 1}" preserveAspectRatio="none"><use href="#sheet"/></svg>`;
}

/** What is at the left, and the same at the right in a mirror. */
const twice = (half) => `${half}${mirror(half)}`;
const mirror = (what) => `<g transform="translate(${W} 0) scale(-1 1)">${what}</g>`;

function sky({ sky }) {
  const cover = Math.max(W / sky.w, H / sky.h);
  const high = sky.h * cover;
  return put(sky, [0, Math.min(0, (H - high) * 0.16), sky.w * cover, high]);
}

function bloom({ bloom }) {
  const high = ((W / 2) * bloom.h) / bloom.w;
  return twice(put(bloom, [0, H - FLOOR * 0.62 - high * 0.86, W / 2, high]));
}

function floor({ floor }) {
  const wide = (floor.w * FLOOR) / floor.h;
  const tiles = Array.from({ length: Math.ceil(W / wide) }, (_, i) =>
    put(floor, [i * wide, H - FLOOR, wide + 0.5, FLOOR]),
  );
  return tiles.join("");
}

function valance({ valance }) {
  const many = Math.max(1, Math.round(W / ((valance.w * VALANCE) / valance.h)));
  const tiles = Array.from({ length: many }, (_, i) =>
    put(valance, [(i * W) / many, 0, W / many + 0.6, VALANCE]),
  );
  return tiles.join("");
}

function branches({ branch }) {
  const one = (size, down) => {
    const wide = Math.min(330, W * 0.3) * size;
    const high = (wide * branch.h) / branch.w;
    return put(branch, [SIDE * 0.45 - 10, H * down - high * 0.72, wide, high]);
  };
  return `${one(1, 0.42)}${mirror(one(0.78, 0.8))}`;
}

function lamps(pieces, lit) {
  const high = Math.min(118, H * 0.25);
  const each = Object.entries(LAMPS).map(([name, across]) => {
    const wide = (high * pieces[name].w) / pieces[name].h;
    const lamp = put(pieces[name], [W * across - wide / 2, VALANCE - 8, wide, high]);
    const light = `<circle cx="${short(W * across)}" cy="${short(VALANCE - 8 + high * 0.52)}" r="${high}" fill="url(#light)" style="mix-blend-mode: plus-lighter"/>`;
    return lit ? lamp + light : lamp;
  });
  return each.join("");
}

function petals(pieces) {
  const each = FALLING.map(([x, y, turn], i) => {
    const piece = i % 3 ? pieces.petalA : pieces.petalB;
    const wide = 16 + i;
    const high = (wide * piece.h) / piece.w;
    const drawn = put(piece, [-wide / 2, -high / 2, wide, high]);
    return `<g transform="translate(${x} ${y}) rotate(${turn})">${drawn}</g>`;
  });
  return each.join("");
}

function curtain({ curtain }) {
  const wide = Math.max((curtain.w * H) / curtain.h, W / 2);
  // What is left over is out of the scene, or behind the other half.
  return twice(put(curtain, [W / 2 - wide, 0, wide, H]));
}

function scene(pieces, { lit = true, blooms = false, closed = false }) {
  const night = `<rect width="${W}" height="${H}" fill="${NIGHT}" opacity="${DARK}"/>`;
  const parts = [
    sky(pieces),
    blooms && bloom(pieces),
    !lit && night,
    floor(pieces),
    blooms && branches(pieces),
    lamps(pieces, lit),
    blooms && petals(pieces),
    twice(put(pieces.side, [0, 0, SIDE, H - FLOOR * 0.28])),
    closed && curtain(pieces),
    valance(pieces),
  ];
  return `<svg width="${W}" height="${H}">${parts.filter(Boolean).join("")}</svg>`;
}

/** Three of them in a row and at twice their size, to see how each end goes on. */
function seams({ valance, floor }) {
  const row = (piece, top) =>
    [0, 1, 2].map((i) => put(piece, [i * piece.w * 2, top, piece.w * 2, piece.h * 2])).join("");
  const width = Math.max(valance.w, floor.w) * 6;
  const height = (valance.h + floor.h) * 2 + 40;
  return `<svg width="${width}" height="${height}">${row(valance, 0)}${row(floor, valance.h * 2 + 40)}</svg>`;
}

/** What gives its shape to the light of a lamp. */
export const LIGHT = `<radialGradient id="light"><stop offset="0" stop-color="${LAMP}" stop-opacity="0.62"/><stop offset="0.4" stop-color="${LAMP}" stop-opacity="0.22"/><stop offset="1" stop-color="${LAMP}" stop-opacity="0"/></radialGradient>`;

/** The scenes, and then what is repeated: each one with its title. */
export const scenesOf = ({ pieces }) => [
  ["A oscuras", scene(pieces, { lit: false })],
  ["Encendido", scene(pieces, {})],
  ["En flor", scene(pieces, { blooms: true })],
  ["Con el telón cerrado", scene(pieces, { closed: true })],
];
export const seamsOf = ({ pieces }) => ["La cenefa y el suelo, tres veces seguidas", seams(pieces)];
