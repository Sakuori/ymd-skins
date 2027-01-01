// The page where who keeps the gallery looks at a character or a stage: exactly what would be published,
// over the dark ground of ymd and over a light one, since what is not seen on one is seen on the other.
// It is one file that brings nothing from outside and runs nothing.
import { inert, quoted } from "./text.mjs";
import { LIGHT, NIGHT, scenesOf, seamsOf } from "./theater.mjs";

/** The one of ymd, and a page. */
const GROUNDS = [NIGHT, "#ffffff"];

const turned = ({ x, y }, by) => {
  const [sin, cos] = [Math.sin((by * Math.PI) / 180), Math.cos((by * Math.PI) / 180)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
};
const plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const angleOf = ({ x, y }) => (Math.atan2(y, x) * 180) / Math.PI;

/** Where each piece goes, from the one behind to the one in front, with the hips at the origin: the
 * pose of rest of ymd, in its skeleton.ts. */
function assembled({ joints, face, arm, mic }) {
  const { shoulderL, shoulderR } = joints;
  const mouth = { x: face.mouth.x * face.scale, y: face.mouth.y * face.scale };
  const to = plus(plus(joints.neck, mouth), { x: 52 - shoulderR.x, y: 44 - shoulderR.y });
  const forearm = Math.hypot(mic.x, mic.y);
  const least = Math.abs(arm - forearm) + 2;
  const far = Math.min(Math.max(Math.hypot(to.x, to.y), least), arm + forearm - 2);
  const cos = (arm ** 2 + far ** 2 - forearm ** 2) / (2 * arm * far);
  const upper = angleOf(to) + (Math.acos(Math.min(Math.max(cos, -1), 1)) * 180) / Math.PI;
  const elbow = turned({ x: arm, y: 0 }, upper);
  const reach = turned({ x: far, y: 0 }, angleOf(to));
  const lower = angleOf({ x: reach.x - elbow.x, y: reach.y - elbow.y });
  return [
    ["armL", shoulderL, 14],
    ["foreL", plus(shoulderL, turned({ x: 0, y: arm }, 14)), 24],
    ["legL", joints.hipL, 5],
    ["legR", joints.hipR, -5],
    ["torso", { x: 0, y: 0 }, 0],
    ["head", joints.neck, 0],
    ["armR", shoulderR, upper - 90],
    ["foreR", plus(shoulderR, elbow), lower - angleOf(mic)],
  ];
}

const line = (color, width, d) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const oval = (color, x, y, w, h) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${color}"/>`;

/** The eyes and the mouth, that ymd draws: almost as it does. */
function drawnFace({ scale, eyes, mouth, eye: { w, h }, ...color }) {
  const eye = [
    oval(color.white, 0, 1, w * 1.08, h * 1.02),
    oval(color.iris, 2, 1, w * 0.8, h * 0.94),
    oval(color.ink, 2, 0, w * 0.5, h * 0.66),
    oval(color.white, 6, h * -0.36, w * 0.27, w * 0.27),
    line(color.ink, 7, `M${w * -1.18} ${h * -0.42}Q0 ${h * -1.38} ${w * 1.16} ${h * -0.5}`),
    line(color.brow, 6, `M${w * -0.9} ${-h - 13}q${w * 0.9} -6 ${w * 1.8} 0`),
  ].join("");
  const at = ({ x, y }, what) => `<g transform="translate(${x} ${y})">${what}</g>`;
  const lips = line(color.lips, 6, "M-14 -2Q1 9 16 -3");
  return `<g transform="scale(${scale})">${eyes.map((one) => at(one, eye)).join("")}${at(mouth, lips)}</g>`;
}

/** The whole character, with its feet on the floor. */
function whole({ pieces, face, ...body }, image, tall) {
  const drawn = assembled({ face, ...body }).map(([name, at, turn]) => {
    const { x, y, w, h, scale, pivot, flip } = pieces[name];
    const size = `scale(${flip ? -scale : scale} ${scale}) translate(${-pivot.x} ${-pivot.y})`;
    return `<g transform="translate(${at.x} ${at.y}) rotate(${turn})"><g transform="${size}"><svg width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${image}</svg></g>${name === "head" ? drawnFace(face) : ""}</g>`;
  });
  return `<svg width="${tall * 0.82}" height="${tall}" viewBox="-700 -1600 1400 1700"><g transform="translate(0 ${-body.leg})">${drawn.join("")}</g></svg>`;
}

const base64 = (bytes) => `data:image/png;base64,${bytes.toString("base64")}`;

/** A picture under its title, over each ground. */
const figure = ([title, picture], grounds = GROUNDS) => {
  const each = grounds.map((ground) => `<div style="background:${ground}">${picture}</div>`);
  return `<h2>${title}</h2>\n<section>${each.join("")}</section>`;
};

/** Each kind put together as ymd shows it, and what its small drawing is for. */
const SHOWN = {
  character: {
    mounted: (data) => [figure(["Montado", whole(data, `<use href="#sheet"/>`, 700)])],
    small: "El dibujo pequeño, el de la lista",
    defs: "",
  },
  stage: {
    // A scene has no ground to be seen over: the sky fills it.
    mounted: (data) => [
      ...scenesOf(data).map((one) => figure(one, [NIGHT])),
      figure(seamsOf(data)),
    ],
    small: "El dibujo pequeño, el de la ventana de escenarios",
    defs: `${LIGHT}\n`,
  },
};

/** `sheet` and `small` are the two pictures, each one with its size. */
export function pageOf({ number, code, kind, sheet, small, drawing }) {
  const { author, license, data } = drawing;
  const shown = SHOWN[kind];
  const flat = ({ w, h }, id) => `<svg width="${w}" height="${h}"><use href="#${id}"/></svg>`;
  const figures = [
    ...shown.mounted(data),
    figure(["La hoja que se publica", flat(sheet, "sheet")]),
    figure([shown.small, flat(small, "small")]),
  ];
  // What is not a plain letter goes as its number, so that nothing in it can look like something else.
  const written = JSON.stringify({ author, license, ...data }, null, 2).replace(
    /[^\n -~]/g,
    (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width">
<title>${code} · Propuesta ${number}</title>
<style>
body { margin: 2rem; font: 1rem/1.5 system-ui, sans-serif; color: #1c1138; background: #e9e6f0; }
section { display: flex; flex-wrap: wrap; gap: 1rem; }
section div { padding: 1rem; }
svg { display: block; max-width: none; }
code, pre { font-family: ui-monospace, monospace; }
b code { font-size: 1.5rem; }
</style>
</head>
<body>
<svg width="0" height="0"><defs>
<image id="sheet" width="${sheet.w}" height="${sheet.h}" href="${base64(sheet.bytes)}"/>
<image id="small" width="${small.w}" height="${small.h}" href="${base64(small.bytes)}"/>
${shown.defs}</defs></svg>
<h1>Propuesta ${number}</h1>
<p>Código: <b><code>${code}</code></b>. Tiene que ser el mismo en la respuesta y en la tarea que aceptas.</p>
<p>Nombre: <bdi>${quoted(data.name)}</bdi><br>Autor: <bdi>${quoted(author)}</bdi></p>
${figures.join("\n")}
<h2>Los datos</h2>
<pre>${inert(written)}</pre>
</body>
</html>
`;
}
