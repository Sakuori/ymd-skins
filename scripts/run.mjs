// What the scripts need from the job that runs them.
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** One line of the log. GitHub obeys the ones that start with `::`, and here there can be words of
 * somebody else. */
export const say = (text) =>
  console.log(
    String(text)
      .replace(/[\r\n]+/g, " ")
      .replace(/::|##\[/g, "··"),
  );

export function need(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** What another program sees of all that there is here: how to find what it needs. */
export function littleEnv() {
  const { PATH, SystemRoot } = process.env;
  return { PATH, ...(SystemRoot && { SystemRoot }) };
}

/** Leaves something for the next jobs. */
export function hand(name, value) {
  if (/[\r\n]/.test(value)) throw new Error("It has more than one line");
  appendFileSync(need("GITHUB_OUTPUT"), `${name}=${value}\n`);
}

/** Runs a script that was called by its name, and not the one that a test or another imports. */
export async function main(url, work) {
  if (!process.argv[1] || url !== pathToFileURL(process.argv[1]).href) return;
  try {
    await work(...process.argv.slice(2));
  } catch (error) {
    say(`Error: ${error.message}`);
    process.exitCode = 1;
  }
}
