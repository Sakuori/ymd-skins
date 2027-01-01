import assert from "node:assert/strict";
import { test } from "node:test";
import { pageOf } from "../scripts/page.mjs";
import { CLEAN, SMALL, SMALL_STAGE, character, stage } from "./support.mjs";

const CODE = "0123456789ab";
const sheet = { bytes: CLEAN, w: 64, h: 64 };
const small = { bytes: SMALL, w: 16, h: 16 };
const characterPage = (name = "Luna", author = "Ana") => {
  const { author: who, license, ...data } = character(name, author);
  return pageOf({
    number: 12,
    code: CODE,
    kind: "character",
    sheet,
    small,
    drawing: { author: who, license, data },
  });
};
const stagePage = (name = "Arrecife", author = "Ana") => {
  const { author: who, license, ...data } = stage(name, author);
  return pageOf({
    number: 31,
    code: CODE,
    kind: "stage",
    sheet,
    small: { bytes: SMALL_STAGE, w: 32, h: 32 },
    drawing: { author: who, license, data },
  });
};
const count = (text, what) => text.split(what).length - 1;

test("the page has what is published, over the stage of ymd and over a light ground", () => {
  const html = characterPage();
  assert.equal(count(html, CLEAN.toString("base64")), 1);
  assert.equal(count(html, SMALL.toString("base64")), 1);
  for (const ground of ["#1c1138", "#ffffff"]) {
    // Together, the sheet and the small one.
    assert.equal(count(html, `<div style="background:${ground}">`), 3);
  }
  // Once in each sheet, and once for each piece of the whole character.
  assert.equal(count(html, '<use href="#sheet"/>'), 2 + 2 * 8);
  assert.equal(count(html, '<use href="#small"/>'), 2);
  assert(html.includes(CODE) && html.includes("Propuesta 12"));
  assert(html.includes("&#34;license&#34;&#58; &#34;CC&#45;BY&#45;4&#46;0&#34;"));
});

test("a stage is seen in the dark, lit, in bloom, closed, and where it repeats", () => {
  const html = stagePage();
  const parts = html.split("<h2>").slice(1);
  assert.deepEqual(
    parts.map((part) => part.split("</h2>")[0]),
    [
      "A oscuras",
      "Encendido",
      "En flor",
      "Con el telón cerrado",
      "La cenefa y el suelo, tres veces seguidas",
      "La hoja que se publica",
      "El dibujo pequeño, el de la ventana de escenarios",
      "Los datos",
    ],
  );
  const [dark, lit, blooms, closed, seams, whole, small] = parts;
  const DARK = 'fill="#1c1138" opacity="0.4"';
  assert.deepEqual(
    [dark, lit, blooms, closed].map((part) => count(part, DARK)),
    [1, 0, 0, 0],
  );
  assert.deepEqual(
    [dark, lit, blooms, closed].map((part) => count(part, "<circle")),
    [0, 2, 2, 2],
  );
  // What blooms and the branch, at each side, and what falls; and the two halves of the curtain.
  const pieces = [dark, lit, blooms, closed].map((part) => count(part, '<use href="#sheet"/>'));
  assert.deepEqual(pieces, [pieces[1], pieces[1], pieces[1] + 4 + 8, pieces[1] + 2]);
  // Over the two grounds.
  assert.equal(count(seams, '<use href="#sheet"/>'), 2 * 2 * 3);
  assert.deepEqual([count(whole, "<div"), count(small, '<use href="#small"/>')], [2, 2]);
  // Each picture is once in the file.
  assert.equal(count(html, CLEAN.toString("base64")), 1);
  assert.equal(count(html, SMALL_STAGE.toString("base64")), 1);
  assert(html.includes(CODE) && html.includes("Propuesta 31"));
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
});

/** Without anything from outside: what is pointed at is in the same file. */
const OUTSIDE = /\son\w+=|https?:|url\((?!#light\))|@import|javascript:|<script|<foreignObject/i;

for (const [kind, page] of Object.entries({ character: characterPage, stage: stagePage }))
  test(`the page of a ${kind} runs nothing and asks for nothing`, () => {
    for (const name of [
      "<script>alert(1)</script>",
      '"><img src=x onerror=alert(1)>',
      "</title><style>*{display:none}",
      "</pre><a href='//evil.example'>",
      "&lt;b&gt; @someone",
    ]) {
      const html = page(name, name);
      const tags = new Set([...html.matchAll(/<\/?([a-z][\w]*)/gi)].map((one) => one[1]));
      const drawn = "svg defs image use g path ellipse circle rect radialGradient stop";
      const known = `html head meta title style body section div ${drawn}`;
      for (const tag of tags) {
        assert(`${known} h1 h2 p b br bdi code pre`.split(" ").includes(tag), tag);
      }
      // Every one that there is goes in the page with any name.
      assert.equal(count(html, "<"), count(page(), "<"));
      assert.doesNotMatch(html, OUTSIDE);
      for (const [, to] of html.matchAll(/href="([^"]*)"/g))
        assert.match(to, /^(#|data:image\/png;)/);
      assert.match(html, /content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"/);
    }
  });

test("what looks like another letter is told apart in the data", () => {
  // The first letter is Greek, and there is an accent apart.
  assert(characterPage("Αna\u0301").includes("&#92;u0391na&#92;u0301"));
});
