import assert from "node:assert/strict";
import test from "node:test";
import { caseCatalog } from "../src/content/case-catalog.js";
import { createCaseEngine } from "../src/engine/game-engine.js";
import { createSave, createSaveSession, resetCase, SAVE_KEY } from "../src/engine/save-store.js";

const engines = new Map(caseCatalog.map((record) => [record.id, createCaseEngine(record)]));
const id = "case-001";
const first = engines.get(id);
function memory() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}
function read(save, key) {
  save.cases[id] = first.openRecord(save.cases[id], key).state;
  return save;
}

test("a stale CAT HELP tab cannot overwrite another investigation", () => {
  const storage = memory();
  const a = createSaveSession(storage, engines);
  const b = createSaveSession(storage, engines);
  assert.ok(a.write(read(a.initial, "REQ-01")));
  assert.equal(b.write(read(b.initial, "CHAT-01")), false);
  const newer = b.poll();
  assert.deepEqual(newer.cases[id].read, ["REQ-01"]);
  assert.ok(b.write(read(newer, "CHAT-01")));
  assert.deepEqual(a.poll().cases[id].read, ["REQ-01", "CHAT-01"]);
  assert.equal(a.poll(), null);
});

test("a reset and deleted evidence stay cleared after resuming in an older tab", () => {
  const storage = memory();
  const a = createSaveSession(storage, engines);
  const save = read(read(a.initial, "REQ-01"), "CHAT-01");
  save.cases[id].wasSolved = true;
  save.extras.unlocked = true;
  save.cases[id].board = [{ left: "REQ-01", right: "CHAT-01", relation: "关联", note: "先听猫说" }];
  a.write(save);
  const b = createSaveSession(storage, engines);
  a.write(resetCase(save, id, first));
  assert.equal(b.write(b.initial), false);
  const reset = b.poll();
  assert.deepEqual(reset.cases[id].board, []);
  assert.deepEqual(reset.cases[id].read, []);
  assert.ok(reset.cases[id].wasSolved && reset.extras.unlocked);
  a.write(createSave(engines));
  assert.equal(b.write(reset), false);
  const fresh = b.poll();
  assert.ok(!fresh.cases[id].wasSolved && !fresh.extras.unlocked);
  storage.removeItem(SAVE_KEY);
  assert.equal(a.write(save), false);
  assert.deepEqual(a.poll().cases[id].read, []);
});

test("unreadable stored data is never overwritten, and writes can recover from a quota failure", () => {
  let reported = false;
  const blocked = createSaveSession({ getItem() { throw new Error("denied"); }, setItem: assert.fail }, engines, () => { reported = true; });
  assert.ok(reported);
  assert.throws(() => blocked.write(blocked.initial), /本地进度/);
  const storage = memory();
  const session = createSaveSession(storage, engines);
  const put = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  assert.throws(() => session.write(read(session.initial, "REQ-01")), /quota/);
  assert.equal(session.poll(), null);
  storage.setItem = put;
  assert.ok(session.write(session.initial));
  assert.deepEqual(createSaveSession(storage, engines).initial.cases[id].read, ["REQ-01"]);
});

test("the first render is tied to the exact revision that was read", () => {
  const storage = memory();
  const updated = read(createSave(engines), "REQ-01");
  const getItem = storage.getItem;
  storage.getItem = (key) => {
    const data = getItem(key);
    if (key === SAVE_KEY && data === null) storage.setItem(key, JSON.stringify(updated));
    return data;
  };
  const session = createSaveSession(storage, engines);
  assert.deepEqual(session.initial.cases[id].read, []);
  assert.equal(session.write(session.initial), false);
  assert.deepEqual(session.poll().cases[id].read, ["REQ-01"]);
});

test("a migration cannot replace a new investigation from a second page", () => {
  const storage = memory();
  const current = read(createSave(engines), "REQ-01");
  const getItem = storage.getItem;
  storage.getItem = (key) => {
    if (key === SAVE_KEY) return getItem(key);
    storage.setItem(SAVE_KEY, JSON.stringify(current));
    return JSON.stringify({ read: ["CHAT-01"] });
  };
  const session = createSaveSession(storage, engines);
  assert.equal(session.write(session.initial), false);
  assert.deepEqual(session.poll().cases[id].read, ["REQ-01"]);
});
