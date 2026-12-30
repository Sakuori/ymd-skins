import assert from "node:assert/strict";
import { test } from "node:test";
import { pageOf } from "../scripts/page.mjs";
import { CLEAN, SMALL, character } from "./support.mjs";

const CODE = "0123456789ab";
const sheet = { bytes: CLEAN, w: 64, h: 64 };
const small = { bytes: SMALL, w: 16, h: 16 };
const page = (name = "Luna", author = "Ana") => {
  const { author: who, license, ...data } = character(name, author);
  return pageOf({
    number: 12,
    code: CODE,
    sheet,
    small,
    character: { author: who, license, data },
  });
};
const count = (text, what) => text.split(what).length - 1;

test("the page has what is published, over the stage of ymd and over a light ground", () => {
  const html = page();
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

test("the page runs nothing and asks for nothing", () => {
  for (const name of [
    "<script>alert(1)</script>",
    '"><img src=x onerror=alert(1)>',
    "</title><style>*{display:none}",
    "</pre><a href='//evil.example'>",
    "&lt;b&gt; @someone",
  ]) {
    const html = page(name, name);
    const tags = new Set([...html.matchAll(/<\/?([a-z][\w]*)/gi)].map((one) => one[1]));
    const known = "html head meta title style body section div svg defs image use g path ellipse";
    for (const tag of tags) {
      assert(`${known} h1 h2 p b br bdi code pre`.split(" ").includes(tag), tag);
    }
    // Every one that there is goes in the page with any name.
    assert.equal(count(html, "<"), count(page(), "<"));
    assert.doesNotMatch(html, /\son\w+=|https?:|url\(|@import|javascript:/i);
    assert.match(html, /content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"/);
  }
});

test("what looks like another letter is told apart in the data", () => {
  // The first letter is Greek, and there is an accent apart.
  assert(page("Αna\u0301").includes("&#92;u0391na&#92;u0301"));
});
