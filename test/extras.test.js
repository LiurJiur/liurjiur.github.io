import assert from "node:assert/strict";
import test from "node:test";
import { caseCatalog } from "../src/content/case-catalog.js";
import { createCaseEngine } from "../src/engine/game-engine.js";
import { createSave, loadSave, resetCase, saveGame } from "../src/engine/save-store.js";
import { avatar, caseArt, extrasSummary, normalizeExtras } from "../src/extras/index.js";
import { playExtra } from "../src/extras/engine.js";
import { dailies, special } from "../src/extras/stories.js";
import { hub, investigation } from "../src/extras/views.js";

const cases = Object.fromEntries(caseCatalog.map(({ id }) => [id, { solved: true }]));
const roundTrip = (state) => normalizeExtras(JSON.parse(JSON.stringify(state)));
const start = (story, state = normalizeExtras()) => {
  let current = state;
  const act = (type, args = {}) => {
    const payload = { id: story.id, step: current.runs[story.id].step, type, ...args };
    const result = playExtra(current, cases, payload);
    current = roundTrip(result.state);
    assert.deepEqual(current, result.state);
    return result;
  };
  return {
    act,
    read: (stage) => stage.clues.forEach((_, index) => act("read", { index })),
    pick: (ids) => ids.forEach((value) => assert.equal(act("pick", { value }).status, "picked")),
    get state() { return current; },
    get run() { return current.runs[story.id]; },
  };
};

test("all three case covers have distinct initial and ending scenes", () => {
  const scenes = caseCatalog.flatMap(({ id }) => [caseArt(id), caseArt(id, true)]);
  assert.equal(new Set(scenes).size, 6);
  for (const scene of scenes) {
    assert.match(scene, /^<svg class="cat-case-art"/);
    assert.doesNotMatch(scene, /undefined|NaN|<script|https?:/i);
  }
  assert.ok(!caseArt("case-003").includes(avatar("香香")));
});

test("each resident has a distinct inline portrait and expressive variants", () => {
  const names = new Set(caseCatalog.flatMap((item) => item.profiles.map(({ name }) => name === "小酒" ? "小酒儿" : name)));
  assert.equal(names.size, 12);
  const portraits = [...names].map((name) => avatar(name));
  assert.equal(new Set(portraits).size, names.size);
  for (const name of names) {
    assert.notEqual(avatar(name), avatar("未知角色"));
    const variants = ["neutral", "wary", "happy", "curious", "sad", "sleepy", "surprised"].map((mood) => avatar(name, mood));
    assert.equal(new Set(variants).size, variants.length, name);
    for (const svg of variants) {
      assert.match(svg, /^<svg .*aria-hidden="true"/);
      assert.doesNotMatch(svg, /undefined|NaN|<script|https?:|\bonload\s*=/i);
    }
  }
  assert.equal(avatar("小酒"), avatar("小酒儿"));
  assert.equal(avatar("六六"), avatar(66));
  assert.equal(avatar("__proto__", "<script>"), avatar("未登记"));
});

test("the sealed envelope requires three solved main cases or the exact offline reply", () => {
  const initial = normalizeExtras();
  const subset = { ...cases, "case-002": { solved: false } };
  const replay = { ...cases, "case-002": { solved: false, wasSolved: true } };
  assert.equal(extrasSummary(initial, subset).unlocked, false);
  assert.equal(extrasSummary(initial, cases).unlocked, true);
  assert.equal(extrasSummary(initial, replay).unlocked, true);
  assert.doesNotMatch(hub(initial, subset), /家里多了一只猫|铃响两次|红球归家/);
  assert.match(hub(initial, replay), /家里多了一只猫/);
  for (const code of ["", "红球归家", "铃响两次再来", "!!", undefined]) {
    const result = playExtra(initial, {}, { type: "unlock", code });
    assert.equal(result.status, "error");
    assert.deepEqual(result.state, initial);
  }
  for (const type of ["read", "pick", "submit", "restart"]) {
    const result = playExtra(initial, subset, { type, id: special.id, step: 0, index: 0 });
    assert.equal(result.status, "error");
    assert.deepEqual(result.state, initial);
  }
  const opened = playExtra(initial, {}, { type: "unlock", code: " 铃响 两次 " });
  assert.equal(opened.status, "unlocked");
  assert.equal(extrasSummary(roundTrip(opened.state), {}).unlocked, true);
  assert.doesNotMatch(JSON.stringify(opened.state), /铃响|红球归家/);
  assert.equal(initial.unlocked, false);
});

test("malformed saves keep only known story choices, reachable steps and bounded hints", () => {
  const fresh = normalizeExtras();
  for (const input of [null, [], "bad", { version: 99, unlocked: true }, { version: 1, unlocked: "false" }]) {
    assert.deepEqual(normalizeExtras(input), fresh);
  }
  const state = normalizeExtras({ version: 1, runs: {
    "case-007": { completed: true, step: 5 },
    feeder: { read: [0, 0, 5, "1"], hints: -1, step: 99, selected: ["long", "<iframe>", "short"] },
    scale: { selected: ["box", "box", "松花"] },
    unknown: { step: 1 },
  } });
  assert.deepEqual(state.runs[special.id], fresh.runs[special.id]);
  assert.equal(extrasSummary(state, {}).solved, false);
  assert.deepEqual(state.runs.feeder, { step: 0, completed: false, read: [0], hints: 0, selected: ["long"] });
  assert.deepEqual(state.runs.scale.selected, ["box"]);
  assert.doesNotMatch(JSON.stringify(state), /unknown|iframe/);
  assert.deepEqual(roundTrip(state), state);
  assert.equal(playExtra(state, cases, { id: "__proto__", type: "read" }).status, "error");
});

test("repeated bells, undo, toggle and clearing do not consume progress or leak across stories", () => {
  const bells = start(dailies[0]);
  bells.pick(["short", "short"]);
  assert.deepEqual(bells.run.selected, ["short", "short"]);
  bells.act("undo");
  assert.deepEqual(bells.run.selected, ["short"]);
  assert.equal(bells.act("pick", { value: "invalid" }).status, "error");
  bells.act("clear");
  assert.deepEqual(bells.run.selected, []);
  bells.act("read", { index: 1 });
  bells.act("read", { index: 1 });
  assert.deepEqual(bells.run.read, [1]);
  const doors = start(dailies[1], bells.state);
  doors.pick(["香香"]);
  assert.equal(doors.act("pick", { value: "香香" }).status, "error");
  const scale = start(dailies[2], doors.state);
  scale.pick(["66", "松花", "66"]);
  assert.deepEqual(scale.run.selected, ["松花"]);
  assert.deepEqual(scale.state.runs.door.selected, ["香香"]);
  assert.deepEqual(scale.state.runs.feeder.read, [1]);
});

for (const story of [...dailies, special]) {
  test(`${story.title}: each page checks evidence, persists progress, accepts its solution and replays`, () => {
    const game = start(story);
    const isSpecial = story === special;
    for (const [step, stage] of story.stages.entries()) {
      assert.equal(game.run.step, step);
      assert.equal(game.run.completed, false);
      assert.equal(game.run.hints, 0);
      assert.deepEqual(game.run.selected, []);
      assert.deepEqual(game.run.read, []);
      const visible = investigation(story, game.run, new Set());
      assert.ok(visible.includes(stage.title));
      assert.ok(!visible.includes(stage.result));
      assert.ok(!visible.includes(stage.clues[0].body));
      assert.doesNotMatch(visible, /红球归家/);
      assert.equal(game.act("read", { index: -1 }).status, "error");
      assert.equal(game.act("read", { index: 0, step: step - 1 }).status, "error");
      assert.equal(stage.hints.length, 2);
      for (let i = 0; i < 3; i++) game.act("hint");
      assert.equal(game.run.hints, 2);
      game.pick(stage.answer);
      assert.equal(game.act("submit").status, "error", "read all evidence before submitting");
      game.act("clear");
      game.read(stage);
      assert.equal(game.act("submit").status, "error", "an empty selection cannot solve a page");
      let wrong = [...stage.answer].reverse();
      if (stage.answer.length === 1) wrong = [stage.options.find((item) => item.id !== stage.answer[0]).id];
      if (stage.repeat) wrong = ["long", "short", "long"];
      if (stage.kind === "weight") wrong = ["小酒儿", "66", "blanket"];
      if (stage.kind === "path") wrong = ["13", "14", "10", "6", "7", "3"];
      game.pick(wrong);
      const failed = game.act("submit");
      assert.equal(failed.status, "wrong");
      assert.equal(failed.message, stage.error);
      assert.equal(game.run.step, step);
      game.act("clear");
      game.pick(stage.kind === "weight" ? [...stage.answer].reverse() : stage.answer);
      const solved = game.act("submit");
      assert.equal(solved.status, step + 1 === story.stages.length ? "ending" : "solved");
      assert.equal(solved.message, stage.result);
      assert.equal(game.run.step, step + 1);
    }
    assert.equal(game.act("submit").status, "error");
    assert.equal(game.run.completed, true);
    assert.equal(extrasSummary(game.state, {}).count, isSpecial ? 0 : 1);
    assert.equal(extrasSummary(game.state, {}).solved, isSpecial);
    const letter = investigation(story, game.run, new Set());
    assert.ok(letter.includes(story.postcard));
    assert.equal(letter.includes("红球归家"), isSpecial);
    assert.equal(game.act("restart").status, "restarted");
    assert.equal(game.run.step, 0);
    assert.equal(game.run.completed, true, "replay retains the postcard");
    assert.ok(hub(game.state, {}).includes(story.postcard));
    assert.equal(hub(game.state, {}).includes("红球归家"), isSpecial);
    game.read(story.stages[0]);
    game.pick(story.stages[0].answer);
    assert.equal(game.act("submit").status, "solved");
  });
}

test("the door rota, thirteen-kilogram reading and mirror ticket each have one consistent answer", () => {
  const [rota] = dailies[1].stages;
  const names = rota.options.map((item) => item.id);
  const orders = names.flatMap((a) => names.flatMap((b) => names.map((c) => [a, b, c])))
    .filter((items) => new Set(items).size === 3 && items[0] !== "屁屁" && items.indexOf("香香") === items.indexOf("臭臭") + 1);
  assert.deepEqual(orders, [rota.answer]);
  const [scale] = dailies[2].stages;
  const possible = [];
  for (const a of scale.options.filter((item) => item.character)) {
    for (const b of scale.options.filter((item) => item.character && item.weight < a.weight)) {
      for (const object of scale.options.filter((item) => !item.character)) {
        if (a.weight + b.weight + object.weight === 130) possible.push([a.id, b.id, object.id]);
      }
    }
  }
  assert.equal(possible.length, 2, "a correct sum still requires the window evidence");
  assert.deepEqual(possible.filter((set) => !set.includes("blanket")).map((items) => items.sort()), [[...scale.answer].sort()]);
  const ticket = special.stages[1];
  assert.deepEqual(ticket.options.filter((item) => [...item.seals].reverse().join() === "moon,star,fish").map((item) => item.id), ticket.answer);
});

test("the six-step route is unique, and the robot cannot teleport or step onto the ghost platform", () => {
  const stage = special.stages.find((item) => item.kind === "path");
  const routes = [];
  function walk(path) {
    if (path.length === 7) {
      const labels = path.map((cell) => stage.options[cell].label);
      if (labels.at(-1) === "红球" && labels.includes("短铃") && labels.indexOf("长铃") > labels.indexOf("短铃")) routes.push(path.slice(1).map(String));
      return;
    }
    const here = path.at(-1);
    for (const candidate of [here - 4, here - 1, here + 1, here + 4]) {
      if (!stage.options[candidate] || path.includes(candidate) || stage.options[candidate].label === "K-7") continue;
      if (Math.abs(here % 4 - candidate % 4) > 1) continue;
      walk([...path, candidate]);
    }
  }
  walk([Number(stage.start)]);
  assert.deepEqual(routes, [stage.answer]);
  const game = start(special, normalizeExtras({ version: 1, unlocked: true, runs: { [special.id]: { step: special.stages.indexOf(stage) } } }));
  for (const value of ["3", "8", "12", "7", "9"]) assert.equal(game.act("pick", { value }).status, "error");
  game.pick(["13", "9"]);
  assert.equal(game.act("pick", { value: "13" }).status, "error");
  assert.deepEqual(game.run.selected, ["13", "9"]);
});

test("extra progress survives save-store round trips and resetting a main investigation", () => {
  const engines = new Map(caseCatalog.map((story) => [story.id, createCaseEngine(story)]));
  const save = createSave(engines);
  const game = start(dailies[0]);
  game.read(dailies[0].stages[0]);
  game.pick(["short", "long"]);
  save.extras = game.state;
  const store = new Map();
  const storage = { getItem: (key) => store.get(key), setItem: (key, data) => store.set(key, data) };
  saveGame(storage, save);
  const loaded = loadSave(storage, engines);
  assert.deepEqual(loaded.extras, game.state);
  assert.deepEqual(resetCase(loaded, "case-001", engines.get("case-001")).extras, game.state);
});
