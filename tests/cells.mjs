// The sheet where a character is painted, as docs/specs/personajes.md of ymd says it. `ymd-karaoke` is
// who checks it: here it is to see that the guide and the drawings of this repository follow it.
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
