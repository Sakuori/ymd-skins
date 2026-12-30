// The words of a stranger: in an address, and in a comment of ours.

/** As it is in an id: small letters, numbers and hyphens. */
export function slug(name, most) {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return trimmed(trimmed(plain).slice(0, most)) || "character";
}

const trimmed = (text) => text.replace(/^-+|-+$/g, "");

/** To be read as it is. GitHub finds no format, link, mention nor command in it: each sign goes as its
 * number, and all of it as code, where nobody is mentioned. */
export const quoted = (text) =>
  `<code>${text.replace(/[^\p{L}\p{N} ]/gu, (sign) => `&#${sign.codePointAt(0)};`)}</code>`;
