// What is answered in a proposal, in Spanish and in English. What somebody wrote only gets here
// through `quoted`.
import { writePlace } from "./place.mjs";
import { quoted } from "./text.mjs";

/** What is said the same of any drawing. */
const WHY = {
  missing: [
    "La hoja o los datos no se pueden leer. Guarda la hoja otra vez como PNG.",
    "The sheet or the data can't be read. Save the sheet as PNG again.",
  ],
  format: [
    "La hoja tiene que ser un PNG transparente de 8 bits por color, sin animación.",
    "The sheet has to be a transparent PNG with 8 bits per color and no animation.",
  ],
  size: [
    "La hoja tiene que medir 2048×1280 y pesar 4 MB como mucho.",
    "The sheet has to measure 2048×1280 and take 4 MB at most.",
  ],
  empty: ["Falta por pintar esta pieza.", "This piece is still to be painted."],
  edge: [
    "Esta pieza toca el borde de su casilla y saldría cortada. Hazla más pequeña o muévela.",
    "This piece touches the edge of its cell and would be cut. Make it smaller or move it.",
  ],
  outside: [
    "Hay algo pintado fuera de las casillas. ¿Se quedó puesta la guía?",
    "There is something painted out of the cells. Is the guide still there?",
  ],
  data: [
    "Los datos no se entienden, o traen algo que no se conoce. Copia otra vez tu character.json.",
    "The data can't be understood, or has something that is not known. Copy your character.json again.",
  ],
  text: [
    "El nombre y el autor hacen falta, con 40 caracteres como mucho.",
    "The name and the author are needed, with 40 characters at most.",
  ],
  point: [
    "Un punto de esta pieza está fuera de su casilla, o en un sitio imposible.",
    "A point of this piece is out of its cell, or in an impossible place.",
  ],
  gap: [
    "Esta pieza no llega a un borde de su casilla al que tiene que llegar, o deja ver lo de atrás. Mira en la guía hasta dónde va.",
    "This piece does not get to a border of its cell where it has to, or lets what is behind be seen. Look in the guide how far it goes.",
  ],
  form: [
    "Falta alguna parte del formulario, o sobra algo. Copia lo tuyo en una propuesta nueva.",
    "Some part of the form is missing, or there is something else. Copy yours to a new proposal.",
  ],
  rules: ["Hay que marcar todas las reglas.", "All the rules have to be ticked."],
  sheet: [
    "Arrastra tu sheet.png a su sitio: una sola imagen, y nada más.",
    "Drag your sheet.png to its place: only one image, and nothing else.",
  ],
  address: [
    "La hoja tiene que estar aquí: arrástrala a su sitio, en vez de poner un enlace.",
    "The sheet has to be here: drag it to its place, instead of a link.",
  ],
  heavy: [
    "La hoja limpia pesa más de 1 MB. Quita ruido o textura al dibujo.",
    "The clean sheet takes more than 1 MB. Take noise or texture out of the drawing.",
  ],
};

/** And what is another thing in a stage. Its data are only the name and the author. */
const WHY_STAGE = {
  missing: [
    "La hoja no se puede leer. Guárdala otra vez como PNG.",
    "The sheet can't be read. Save it as PNG again.",
  ],
  size: [
    "La hoja tiene que medir 2560×1600 y pesar 8 MB como mucho. Si ya es así, tiene demasiado ruido o textura para publicarse: quítale un poco.",
    "The sheet has to measure 2560×1600 and take 8 MB at most. If it already does, it has too much noise or texture to be published: take some out.",
  ],
  data: [
    "El nombre o el autor no se entienden. Escríbelos otra vez.",
    "The name or the author can't be understood. Write them again.",
  ],
};

const PIECE = {
  head: ["Cabeza", "Head"],
  torso: ["Cuerpo", "Body"],
  armL: ["El otro brazo", "The other arm"],
  foreL: ["El otro antebrazo", "The other forearm"],
  armR: ["Brazo del micrófono", "Arm of the microphone"],
  foreR: ["Antebrazo con el micrófono", "Forearm with the microphone"],
  legL: ["La otra pierna", "The other leg"],
  legR: ["Pierna del lado del micrófono", "Leg on the side of the microphone"],
  sky: ["Cielo", "Sky"],
  curtain: ["Telón", "Curtain"],
  side: ["Lado", "Side"],
  valance: ["Cenefa", "Valance"],
  floor: ["Suelo", "Floor"],
  bloom: ["Lo que florece", "What blooms"],
  branch: ["Rama", "Branch"],
  lampA: ["Farol 1", "Lamp 1"],
  lampB: ["Farol 2", "Lamp 2"],
  petalA: ["Pétalo 1", "Petal 1"],
  petalB: ["Pétalo 2", "Petal 2"],
};

const KIND = {
  character: { es: "Personaje", en: "Character" },
  stage: { es: "Escenario", en: "Stage" },
};

const both = (es, en) => `${es}\n\n_${en}_`;

export function wrong({ kind, why, piece }) {
  const [es, en] = (kind === "stage" && WHY_STAGE[why]) || WHY[why];
  const of = (i) => (piece ? `**${PIECE[piece][i]}.** ` : "");
  return both(
    `${of(0)}${es} Corrígelo editando la propuesta, y se revisa otra vez.`,
    `${of(1)}${en} Fix it by editing the proposal, and it is checked again.`,
  );
}

export const another = (number) =>
  both(
    `Ya tienes otra propuesta abierta, la #${number}. Cuando se publique o la cierres, edita esta y se revisa.`,
    `You already have another open proposal, #${number}. Once it is published or you close it, edit this one and it is checked.`,
  );

export const stuck = () =>
  both(
    "La revisión no pudo terminar, y no es culpa tuya. Edita la propuesta para probar otra vez.",
    "The review could not finish, and it is not your fault. Edit the proposal to try again.",
  );

export const spent = () =>
  both(
    "Esta propuesta ya dio un personaje o un escenario, que tiene otro nombre o se retiró. Cada una sirve para uno: abre una propuesta nueva para este.",
    "This proposal already gave a character or a stage, that has another name or was withdrawn. Each one is for only one: open a new proposal for this one.",
  );

/** Which one it will be, or which one goes away. */
function placed({ kind, id, version }, repository) {
  const { es, en } = KIND[kind.name];
  if (version === 1) return `${es} nuevo · New ${en.toLowerCase()}: \`${id}\``;
  const last = `${repository}/blob/gallery/${writePlace({ kind, id, version: version - 1 })}.png`;
  return `**Reemplaza a \`${id}\`** con la versión ${version} · Replaces it with version ${version}. [Como está ahora · As it is now](${last})`;
}

/** The drawing is only behind a link: a picture here would be what was sent, and not what is published. */
export function good({ name, author }, { repository, run, page, code, place }) {
  const here = `${repository}/actions/runs/${run}`;
  const { es, en } = KIND[place.kind.name];
  return `${both(
    "**Todo en orden.** Falta que quien cuida la galería mire el dibujo. Si editas la propuesta, se revisa otra vez.",
    "All in order. Now who keeps the gallery has to look at the drawing. If you edit the proposal, it is checked again.",
  )}

| | |
| --- | --- |
| ${es} · ${en} | ${quoted(name)} |
| Autor · Author | ${quoted(author)} |
| En la galería · In the gallery | ${placed(place, repository)} |
| Lo que se publica · What is published | [**Ver la copia limpia · See the clean copy**](${here}/artifacts/${page}) |
| Código · Code | [\`${code}\`](${here}) |

${both(
  "La imagen de la propuesta es el archivo que se envió, y puede verse distinta de la copia que se publica.",
  "The picture in the proposal is the file that was sent, and can look different from the copy that is published.",
)}`;
}

export const published = (id, version) =>
  both(
    `**Publicado** como \`${id}\`, versión ${version}. En unos minutos sale en ymd. ¡Gracias!`,
    `Published as \`${id}\`, version ${version}. In a few minutes it is in ymd. Thank you!`,
  );

export const unpublished = () =>
  both(
    "No se ha publicado. Quien cuida la galería te dirá aquí por qué.",
    "It was not published. Who keeps the gallery will tell you here why.",
  );
