import assert from "node:assert/strict";
import test from "node:test";
import { replayCase } from "../scripts/replay-case.mjs";
import { caseCatalog, isCaseUnlocked } from "../src/content/case-catalog.js";
import { createCaseEngine, normalize } from "../src/engine/game-engine.js";
import { createSave, LEGACY_SAVE_KEY, loadSave, resetCase, SAVE_KEY } from "../src/engine/save-store.js";
import { validateSolution } from "../src/engine/solution-engine.js";

const engines = new Map(caseCatalog.map((item) => [item.id, createCaseEngine(item)]));
const [case001, case002, case003] = caseCatalog;

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key), values };
}

test("every case exposes its five documented starting records", () => {
  for (const engine of engines.values()) assert.deepEqual([...engine.startIds].sort(), ["CHAT-01", "FILE-01", "MAP-01", "REQ-01", "SYS-00"]);
});

test("aliases and punctuation resolve inside the active case only", () => {
  assert.equal(engines.get("case-001").resolveConcept("  扫地机！"), "小扫");
  assert.equal(engines.get("case-001").resolveConcept("小酒儿"), "小酒");
  assert.equal(engines.get("case-002").resolveConcept("六六"), "66");
  assert.equal(engines.get("case-002").resolveConcept("轻拍三下"), "夜宵暗号");
  assert.equal(engines.get("case-002").resolveConcept("三拍捷径"), "夜宵暗号");
  assert.equal(engines.get("case-002").resolveConcept("五七六三"), "5763");
  assert.equal(engines.get("case-003").resolveConcept("巨大泥爪印"), "大爪印");
  assert.equal(engines.get("case-003").resolveConcept("路线C"), "路线 C");
  assert.equal(engines.get("case-001").resolveConcept("六六"), null);
  assert.equal(normalize("蓝色 纸箱。"), "蓝色纸箱");
});

test("collecting a concept unlocks records without counting as a search", () => {
  const engine = engines.get("case-002");
  const opened = engine.openRecord(engine.createInitialState(), "CHAT-01").state;
  const collected = engine.collectConcept(opened, "66");
  assert.equal(collected.collected, true);
  assert.ok(!collected.state.searched.includes("66"));
  assert.ok(collected.state.unlocked.includes("TEST-01"));
  assert.deepEqual(collected.newIds, ["TEST-01"]);

  const searched = engine.search(collected.state, "66");
  assert.ok(searched.state.searched.includes("66"));
  assert.ok(searched.results.some((item) => item.id === "TEST-01"));
});

test("chapter two's symbol-code puzzle gates the night-snack record", () => {
  const engine = engines.get("case-002");
  const opened = engine.openRecord(engine.createInitialState(), "FILE-01").state;
  const collected = engine.collectConcept(opened, "轻拍三下");
  assert.equal(collected.concept, "夜宵暗号");
  assert.ok(collected.state.unlocked.includes("LOCK-01"));
  assert.ok(!collected.state.unlocked.includes("FILE-02"));

  const wrong = engine.search(collected.state, "4758");
  assert.ok(!wrong.state.unlocked.includes("FILE-02"));
  const correct = engine.search(collected.state, "5763");
  assert.ok(correct.state.unlocked.includes("FILE-02"));

  const existingSave = structuredClone(opened);
  existingSave.collected.push("4785");
  assert.ok(engine.recompute(existingSave).unlocked.includes("FILE-02"));
});

test("all investigation records and required facts are reachable in every case", () => {
  for (const caseData of caseCatalog) {
    const state = replayCase(engines.get(caseData.id));
    const expected = caseData.records.filter((item) => item.id !== "END-01").map((item) => item.id).sort();
    assert.deepEqual(state.unlocked.filter((id) => id !== "END-01").sort(), expected, caseData.id);
    assert.deepEqual(state.confirmedFacts.sort(), caseData.facts.map((item) => item.id).sort(), caseData.id);
  }
});

test("case states with identical record IDs remain isolated", () => {
  const save = createSave(engines);
  save.cases["case-001"] = engines.get("case-001").openRecord(save.cases["case-001"], "REQ-01").state;
  assert.ok(save.cases["case-001"].read.includes("REQ-01"));
  assert.ok(!save.cases["case-002"].read.includes("REQ-01"));
});

test("chapter two unlocks only after chapter one is solved", () => {
  const save = createSave(engines);
  assert.equal(isCaseUnlocked(case002, save.cases), false);
  save.cases["case-001"].solved = true;
  assert.equal(isCaseUnlocked(case002, save.cases), true);
});

test("chapter three unlocks only after chapter two is solved", () => {
  const save = createSave(engines);
  save.cases["case-001"].solved = true;
  assert.equal(isCaseUnlocked(case003, save.cases), false);
  save.cases["case-002"].solved = true;
  assert.equal(isCaseUnlocked(case003, save.cases), true);
});

test("chapter three uses exactly the five documented characters", () => {
  assert.deepEqual(case003.profiles.map((item) => item.name).sort(), ["小流儿", "小酒儿", "屁屁", "臭臭", "香香"].sort());
});

test("chapter three puzzle answers unlock all three trace records", () => {
  const engine = engines.get("case-003");
  let state = engine.createInitialState();
  for (const id of engine.startIds) state = engine.openRecord(state, id).state;

  state = engine.search(state, "香香").state;
  state = engine.openRecord(state, "TEST-02").state;
  state = engine.search(state, "前后爪组合").state;
  assert.ok(state.unlocked.includes("LOCK-01"));
  assert.ok(!state.unlocked.includes("FILE-04"));
  state = engine.search(state, "C-A-D-B").state;
  assert.ok(state.unlocked.includes("FILE-04"));

  state = engine.search(state, "白色纤维").state;
  state = engine.openRecord(state, "FILE-05").state;
  state = engine.search(state, "外门").state;
  assert.ok(state.unlocked.includes("LOCK-02"));
  assert.ok(!state.unlocked.includes("REC-05"));
  state = engine.search(state, "6984").state;
  assert.ok(state.unlocked.includes("REC-05"));

  state = engine.search(state, "小流儿").state;
  state = engine.openRecord(state, "TEST-01").state;
  state = engine.search(state, "湿巾").state;
  state = engine.openRecord(state, "REC-03").state;
  state = engine.search(state, "臭臭").state;
  state = engine.openRecord(state, "TEST-04").state;
  state = engine.search(state, "吃饭要摸摸").state;
  state = engine.openRecord(state, "REC-04").state;
  state = engine.search(state, "地图路线").state;
  assert.ok(state.unlocked.includes("LOCK-03"));
  state = engine.search(state, "路线C").state;
  assert.ok(state.unlocked.includes("FILE-09"));
});

test("chapter three route comparison also has a non-puzzle unlock path", () => {
  const engine = engines.get("case-003");
  const progressed = replayCase(engine);
  const withoutRouteAnswer = structuredClone(progressed);
  withoutRouteAnswer.collected = withoutRouteAnswer.collected.filter((item) => item !== "路线 C");
  withoutRouteAnswer.searched = withoutRouteAnswer.searched.filter((item) => item !== "路线 C");
  withoutRouteAnswer.unlocked = withoutRouteAnswer.unlocked.filter((item) => item !== "FILE-09");
  assert.ok(engine.recompute(withoutRouteAnswer).unlocked.includes("FILE-09"));
});

test("legacy saves migrate chapter progress and global preferences", () => {
  const legacy = { ...engines.get("case-001").createInitialState(), version: 1, read: ["REQ-01"], searched: ["客厅"], settings: { fontScale: 1.25, reducedMotion: true }, tutorial: { automatic: false, seen: ["home"] } };
  delete legacy.collected;
  const storage = memoryStorage({ [LEGACY_SAVE_KEY]: JSON.stringify(legacy) });
  const loaded = loadSave(storage, engines);
  assert.ok(loaded.cases["case-001"].read.includes("REQ-01"));
  assert.deepEqual(loaded.cases["case-001"].collected, ["客厅"]);
  assert.deepEqual(loaded.preferences.settings, { ...legacy.settings, soundEnabled: true });
  assert.deepEqual(loaded.preferences.tutorial, legacy.tutorial);
  assert.equal("settings" in loaded.cases["case-001"], false);
  assert.equal("tutorial" in loaded.cases["case-001"], false);
  assert.ok(storage.values.has(SAVE_KEY));
  assert.ok(storage.values.has(LEGACY_SAVE_KEY));
});

test("a muted save stays muted on reload and reset, pre-audio saves retain their progress", () => {
  const save = createSave(engines);
  save.cases["case-001"].read = ["REQ-01"];
  const restore = () => loadSave(memoryStorage({ [SAVE_KEY]: JSON.stringify(save) }), engines);
  delete save.preferences.settings.soundEnabled;
  assert.equal(restore().preferences.settings.soundEnabled, true);
  assert.ok(restore().cases["case-001"].read.includes("REQ-01"));
  save.preferences.settings.soundEnabled = false;
  assert.equal(restore().preferences.settings.soundEnabled, false);
  assert.equal(resetCase(restore(), "case-001", engines.get("case-001")).preferences.settings.soundEnabled, false);
  save.preferences.settings.soundEnabled = "bad";
  assert.equal(restore().preferences.settings.soundEnabled, true);
});

test("resetting one chapter preserves other chapter progress and preferences", () => {
  const save = createSave(engines);
  save.preferences.settings.fontScale = 1.25;
  save.cases["case-001"].solved = true;
  save.cases["case-002"] = engines.get("case-002").openRecord(save.cases["case-002"], "REQ-01").state;
  const reset = resetCase(save, "case-002", engines.get("case-002"));
  assert.equal(reset.cases["case-001"].solved, true);
  assert.deepEqual(reset.cases["case-002"].read, []);
  assert.equal(reset.preferences.settings.fontScale, 1.25);
});

test("data-driven solutions ignore multiple-choice order but enforce event order", () => {
  const solution = case002.solution;
  const answer = Object.fromEntries(solution.questions.map((item) => [item.id, Array.isArray(item.answer) ? [...item.answer] : item.answer]));
  answer.eaters.reverse();
  assert.equal(validateSolution(solution, answer).correct, true);
  answer["event-order"].reverse();
  assert.equal(validateSolution(solution, answer).correct, false);
});

test("first chapter solution remains valid after conversion to questions", () => {
  const answer = Object.fromEntries(case001.solution.questions.map((item) => [item.id, Array.isArray(item.answer) ? [...item.answer] : item.answer]));
  assert.deepEqual(validateSolution(case001.solution, answer), { correct: true, errors: [] });
});
