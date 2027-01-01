// The two kinds of drawings of the gallery, characters and stages. What is different between them is
// said here, and everything else does the same with any of them.
import * as character from "./character.mjs";
import { ID, apart, inside, listsOf } from "./list.mjs";
import * as stage from "./stage.mjs";

/** What `ymd-karaoke` leaves. The name of a kind is also the order of the program for it. */
const filesOf = (name) => ["sheet.png", "small.png", `${name}.json`];

export const KINDS = {
  character: {
    name: "character",
    files: filesOf("character"),
    limits: character.LIMITS,
    write: character.readWritten,
    read: character.readCleaned,
    /** Its list, in the branch `gallery`. */
    file: "gallery.json",
    list: listsOf({
      many: "characters",
      weight: 2_000_000,
      sheet: character.LIMITS.sheet,
      small: inside(character.LIMITS.small),
      data: character.drawn,
    }),
    /** Where each one has its folder, and what of the root of the branch is of this kind. */
    folder: "",
    holds: (name) => ID.test(name),
    /** What the list says of the small drawing, that goes in it. */
    small: (bytes) => ({ listed: bytes.toString("base64") }),
  },
  stage: {
    name: "stage",
    files: filesOf("stage"),
    limits: stage.LIMITS,
    write: stage.writeStage,
    read: stage.readCleaned,
    file: "stages.json",
    list: listsOf({
      // So that none of the two is taken for the other: they are signed with the same key.
      head: { kind: "stages" },
      many: "stages",
      weight: 1_000_000,
      sheet: stage.LIMITS.sheet,
      small: apart(stage.LIMITS.small),
      data: stage.drawn,
    }),
    folder: "stages/",
    holds: (name) => name === "stages",
    /** Here it is another file, and the list only has its sum. */
    small: (bytes, sums) => ({ listed: sums, file: bytes }),
  },
};

export const ALL = Object.values(KINDS);

/** One of them by its name, as a job tells it to another. */
export function kindNamed(name) {
  if (!Object.hasOwn(KINDS, name)) throw new Error("A kind of drawing that is not known");
  return KINDS[name];
}
