// The job of withdraw.yml: takes a character out of the gallery. ymd no longer offers it, and doesn't
// delete it from who already has it. Without an id it only signs the list again, for a new key.
import { changeGallery, ofThisJob } from "./gallery.mjs";
import { ID, again, withdraw } from "./list.mjs";
import { main, say } from "./run.mjs";

export async function withdrawFrom(gallery, id) {
  if (!ID.test(id)) throw new Error("That is not an id: they are like luna-12");
  await changeGallery(gallery, (last) => ({
    list: withdraw(last, id),
    without: id,
    message: `Withdraw ${id}`,
  }));
}

export const signAgain = (gallery) =>
  changeGallery(gallery, (last) => ({ list: again(last), message: "Sign the list again" }));

await main(import.meta.url, async () => {
  const id = process.env.ID?.trim();
  if (id) await withdrawFrom(ofThisJob(), id);
  else await signAgain(ofThisJob());
  say(id ? `Withdrawn ${id}` : "Signed again");
});
