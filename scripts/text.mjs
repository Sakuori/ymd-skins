// The words of a stranger: in an address, and in a comment of ours.

/** As it is in an id: small letters, numbers and hyphens. `without` is for a name that has none. */
export function slug(name, most, without) {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return trimmed(trimmed(plain).slice(0, most)) || without;
}

const trimmed = (text) => text.replace(/^-+|-+$/g, "");

/** Without a sign that means something in a page or in a comment: each one goes as its number. */
export const inert = (text) =>
  text.replace(/[^\p{L}\p{N} ]/gu, (sign) => `&#${sign.codePointAt(0)};`);

/** To be read as it is. GitHub finds no format, link, mention nor command in it, since nobody is
 * mentioned in code. */
export const quoted = (text) => `<code>${inert(text)}</code>`;
