import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { caseCatalog } from "../src/content/case-catalog.js";
import { coverButton, illustration } from "../src/ui/cover.js";
import { avatar, caseArt } from "../src/extras/index.js";

test("each case has a local cover, an accessible pet action and an illustration per starting lead", () => {
  const scenes = new Set();
  for (const { id, presentation } of caseCatalog) {
    const cover = coverButton(id);
    const file = cover.match(/src="\.\/pics\/([^"]+)"/)[1];
    const bytes = readFileSync(new URL("../pics/" + file, import.meta.url));
    assert.equal(bytes.readUInt16BE(), 0xffd8);
    assert.match(cover, /aria-label="摸摸/);
    assert.match(cover, /aria-live="polite"/);
    assert.doesNotMatch(cover, /data-(search|open|reply|view)|<script|https?:|undefined|NaN/);
    for (const card of presentation.starterCards) assert.match(illustration(card.icon), /<svg /);
    scenes.add(file);
  }
  assert.equal(scenes.size, caseCatalog.length);
  assert.equal(illustration("__proto__"), "");
});

test("mood changes animate the open eyes only and case props stay distinct", () => {
  assert.equal(avatar("小酒", "curious").match(/class="cat-blink"/g).length, 2);
  for (const mood of ["happy", "sleepy"]) assert.doesNotMatch(avatar("松花", mood), /cat-blink/);
  assert.match(avatar("小扫"), /feeder-light/);
  assert.match(caseArt("case-001"), /ball-roll/);
  assert.doesNotMatch(caseArt("case-001", true), /ball-roll/);
  assert.match(caseArt("case-002"), /feeder-light/);
  assert.match(caseArt("case-003"), /mud-print/);
});
