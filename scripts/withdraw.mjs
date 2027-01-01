// The job of withdraw.yml: takes a character or a stage out of the gallery. ymd no longer offers it,
// and doesn't delete it from who already has it. Without an id it only signs the lists again, for a new
// key.
import { changeGallery, ofThisJob } from "./gallery.mjs";
import { ALL } from "./kinds.mjs";
import { ID } from "./list.mjs";
import { main, say } from "./run.mjs";

export async function withdrawFrom(gallery, id) {
  if (!ID.test(id)) throw new Error("That is not an id: they are like luna-12");
  await changeGallery(gallery, (last) => {
    const kind = ALL.find(({ name, list }) => list.has(last[name], id));
    if (!kind) throw new Error(`There is no ${id} in the gallery`);
    const { name, list, folder } = kind;
    return {
      lists: { [name]: list.withdraw(last[name], id) },
      without: `${folder}${id}`,
      message: `Withdraw ${id}`,
    };
  });
}

/** Both at once, so that the old key is not needed any more. One that has nothing yet is also signed:
 * ymd finds an empty gallery, and not one that is missing. */
export const signAgain = (gallery) =>
  changeGallery(gallery, (last) => ({
    lists: Object.fromEntries(ALL.map(({ name, list }) => [name, list.again(last[name])])),
    message: "Sign the lists again",
  }));

await main(import.meta.url, async () => {
  const id = process.env.ID?.trim();
  if (id) await withdrawFrom(ofThisJob(), id);
  else await signAgain(ofThisJob());
  say(id ? `Withdrawn ${id}` : "Signed again");
});
