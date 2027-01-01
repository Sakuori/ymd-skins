// The sheets where a character and a stage are painted, as docs/specs/personajes.md and escenarios.md of
// ymd say it. `ymd-karaoke` is who checks them: here they are to see that the guides and the drawings of
// this repository follow them.
export const SHEET = { w: 2048, h: 1280 };

/** Each cell, and where its piece turns, from the corner of the cell. */
export const CELLS = {
  head: { x: 0, y: 0, w: 640, h: 640, joint: [320, 540] },
  torso: { x: 640, y: 0, w: 512, h: 640, joint: [256, 500] },
  legR: { x: 1152, y: 0, w: 448, h: 640, joint: [200, 90] },
  legL: { x: 1600, y: 0, w: 448, h: 640, joint: [248, 90] },
  armR: { x: 0, y: 640, w: 400, h: 640, joint: [200, 90] },
  armL: { x: 400, y: 640, w: 400, h: 640, joint: [200, 90] },
  foreR: { x: 800, y: 640, w: 400, h: 640, joint: [200, 550] },
  foreL: { x: 1200, y: 640, w: 400, h: 640, joint: [200, 90] },
};

/** Where another piece joins, in the whole sheet, if the data say nothing else. */
export const POINTS = {
  neck: [900, 169],
  shoulderL: [797, 193],
  shoulderR: [999, 193],
  hipL: [836, 517],
  hipR: [954, 517],
  elbow: [200, 905],
  mic: [1042, 915],
};

export const STAGE_SIZE = { w: 2560, h: 1600 };

/** Each cell of a stage, and the sides that its paint has to reach: `all` is the whole cell, without
 * anything to be seen behind. Where there is none, it can't reach any. */
export const STAGE_CELLS = {
  sky: { x: 0, y: 0, w: 1600, h: 900, to: "all" },
  curtain: { x: 1600, y: 0, w: 720, h: 900, to: "all" },
  side: { x: 0, y: 900, w: 160, h: 700, to: "left bottom" },
  valance: { x: 1200, y: 1300, w: 400, h: 300, to: "left top right" },
  floor: { x: 1600, y: 1300, w: 400, h: 300, to: "left bottom right" },
  bloom: { x: 160, y: 900, w: 1040, h: 700, to: "left bottom" },
  branch: { x: 1200, y: 900, w: 800, h: 400 },
  lampA: { x: 2320, y: 0, w: 240, h: 450 },
  lampB: { x: 2320, y: 450, w: 240, h: 450 },
  petalA: { x: 2000, y: 900, w: 280, h: 350 },
  petalB: { x: 2280, y: 900, w: 280, h: 350 },
};

/** How near a side is to reach it. */
const NEAR = 4;

/** What is painted in a rectangle: how much, how much of it is opaque, and the sides that it reaches. */
function paintIn(alpha, { x, y, w, h }) {
  const seen = { painted: 0, opaque: 0, sides: new Set() };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const paint = alpha(x + i, y + j);
      if (!paint) continue;
      seen.painted++;
      if (paint === 255) seen.opaque++;
      if (i < NEAR) seen.sides.add("left");
      if (j < NEAR) seen.sides.add("top");
      if (i >= w - NEAR) seen.sides.add("right");
      if (j >= h - NEAR) seen.sides.add("bottom");
    }
  }
  return seen;
}

/** What is wrong in a sheet of a stage, as `ymd-karaoke` would say it. */
export function wrongIn({ w, h, alpha }) {
  const wrong = [];
  let inside = 0;
  for (const [name, { to, ...cell }] of Object.entries(STAGE_CELLS)) {
    const { painted, opaque, sides } = paintIn(alpha, cell);
    inside += painted;
    const gap =
      to === "all" ? opaque < cell.w * cell.h : to?.split(" ").some((side) => !sides.has(side));
    if (!painted) wrong.push(`empty ${name}`);
    else if (gap) wrong.push(`gap ${name}`);
    else if (!to && sides.size) wrong.push(`edge ${name}`);
  }
  const { painted } = paintIn(alpha, { x: 0, y: 0, w, h });
  return painted > inside ? [...wrong, "outside"] : wrong;
}
