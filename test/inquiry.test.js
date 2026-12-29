import assert from "node:assert/strict";
import test from "node:test";
import { replayCase } from "../scripts/replay-case.mjs";
import { caseCatalog, isCaseUnlocked } from "../src/content/case-catalog.js";
import { createCaseEngine } from "../src/engine/game-engine.js";
import { previousMood, profileNotes, proofStatus, reviewLink } from "../src/engine/inquiry.js";
import { createSave, loadSave, resetCase, SAVE_KEY, LEGACY_SAVE_KEY } from "../src/engine/save-store.js";
import { inquiryView } from "../src/ui/inquiry.js";
import { extrasSummary } from "../src/extras/engine.js";

const engines = new Map(caseCatalog.map((item) => [item.id, createCaseEngine(item)]));
const [first, second, third] = caseCatalog;
const one = engines.get(first.id);
const two = engines.get(second.id);

function reload(save) {
  return loadSave({ getItem: (key) => key === SAVE_KEY ? JSON.stringify(save) : null }, engines);
}

function play(engine, steps, state = engine.createInitialState()) {
  for (const step of steps) {
    if (!/^[A-Z]+-\d\d$/.test(step)) state = engine.search(state, step).state;
    else {
      const result = engine.openRecord(state, step);
      assert.ok(result.opened, "locked " + step);
      state = result.state;
    }
  }
  return state;
}

function currentView(save, current) {
  return inquiryView(caseCatalog, current, engines.get(current.id), save.cases);
}

test("opening chats reveals only stable portraits and traits, never later profile conclusions", () => {
  for (const chapter of caseCatalog) {
    const engine = engines.get(chapter.id);
    const save = createSave(engines);
    save.cases[chapter.id] = play(engine, ["CHAT-01"]);
    const view = currentView(save, chapter);
    const cards = chapter.profiles.map(view.profileCard).join("");
    assert.doesNotMatch(cards, /项圈定位|补充证词|秘密宝物馆|偷吃|标签架|不在场|触发者|足迹主人|抢先清理|破口/);
    assert.match(cards, /cat-portrait/);
    for (const profile of chapter.profiles) {
      assert.deepEqual(profileNotes(profile, save.cases[chapter.id]), []);
      for (const observation of profile.observations) {
        assert.deepEqual(profileNotes(profile, { read: [observation.record] }), [observation]);
      }
    }
  }
});

test("nonlinear investigations unlock observed profiles even if group chat was skipped", () => {
  for (const [chapter, steps, name] of [
    [second, ["雷声", "REC-01"], "66"],
    [third, ["前后爪组合", "LOCK-01", "CADB", "FILE-04"], "香香"],
  ]) {
    const save = createSave(engines);
    const state = play(engines.get(chapter.id), steps);
    save.cases[chapter.id] = state;
    assert.ok(state.discovered.includes(name));
    // Simulate an old save in which this record did not include the speaker.
    state.discovered = state.discovered.filter((entry) => entry !== name);
    const view = currentView(reload(save), chapter);
    const profile = view.visibleProfiles.find((entry) => entry.name === name);
    assert.ok(profile);
    assert.equal(profileNotes(profile, state)[0].record, steps.at(-1));
  }
});

test("guessing part of a password or a route never suggests or collects the solution", () => {
  for (const chapter of [second, third]) {
    const engine = engines.get(chapter.id);
    for (const { puzzle } of chapter.records.filter((item) => item.puzzle)) {
      const incorrect = engine.search(engine.createInitialState(), puzzle.answer.slice(0, -1));
      assert.notEqual(incorrect.concept, puzzle.answer);
      assert.equal(incorrect.state.unlocked.includes(puzzle.unlocks[0]), false);
      assert.ok(!engine.suggest(puzzle.answer, engine.createInitialState(), 999).includes(puzzle.answer));
    }
  }
});

test("the progress checklist asks questions without naming suspects, and counts proof as a separate requirement", () => {
  for (const chapter of caseCatalog) {
    const engine = engines.get(chapter.id);
    const state = engine.createInitialState();
    for (const fact of chapter.facts) {
      assert.match(fact.question, /？$/);
      assert.ok(!chapter.profiles.some(({ name }) => fact.question.includes(name)));
      const initial = engine.factProgress(state, fact);
      assert.equal(initial.count, 0);
      assert.equal(initial.total, fact.requires.length + Number(chapter.proof.id === fact.id));
      const ready = { ...state, read: chapter.records.map(({ id }) => id), confirmedFacts: ["FACT-04"] };
      const info = engine.factProgress(ready, fact);
      assert.equal(info.count, fact.requires.length);
      const confirmed = engine.factProgress({ ...ready, proofs: [chapter.proof.id] }, fact);
      assert.equal(confirmed.count, confirmed.total);
    }
  }
});

test("the alternative route investigation still allows the player to solve the third puzzle", () => {
  const engine = engines.get(third.id);
  const state = play(engine, ["屁屁", "TEST-07", "安全锁", "TEST-09", "重新扣合", "REC-09", "吸水垫", "FILE-08", "FILE-09"]);
  assert.ok(!state.discovered.includes("路线 C"));
  assert.ok(!state.searched.includes("路线 C"));
  assert.ok(engine.search(state, "路线C").state.searched.includes("路线 C"));
});

test("older route records remain readable without exposing unearned answers in saved keywords", () => {
  const engine = engines.get(third.id);
  const save = createSave(engines);
  const state = play(engine, ["屁屁", "TEST-07", "安全锁", "TEST-09", "重新扣合", "REC-09", "吸水垫", "FILE-08", "FILE-09"]);
  state.discovered.push("路线 C");
  save.cases[third.id] = state;
  const migrated = reload(save).cases[third.id];
  assert.ok(migrated.read.includes("FILE-09"));
  assert.ok(!migrated.discovered.includes("路线 C"));
  assert.ok(!migrated.searched.includes("路线 C"));
  save.cases[third.id] = engine.search(migrated, "路线C").state;
  assert.ok(reload(save).cases[third.id].discovered.includes("路线 C"));
});

test("legacy progress remains playable in memory when local storage is full", () => {
  const state = play(one, ["REQ-01", "CHAT-01", "铁胆", "TEST-04"]);
  const error = new Error("quota");
  const storage = {
    getItem: (key) => key === LEGACY_SAVE_KEY ? JSON.stringify(state) : null,
    setItem() { throw error; },
  };
  let reported;
  const save = loadSave(storage, engines, (reason) => { reported = reason; });
  assert.equal(reported, error);
  assert.deepEqual(save.cases[first.id].read, state.read);
  assert.deepEqual(loadSave(storage, engines).cases[first.id].searched, state.searched);
  assert.ok(one.openRecord(save.cases[first.id], "TEST-04").opened);
});

test("reading every lead alone no longer grants witness confessions or a key proof", () => {
  for (const engine of engines.values()) {
    const chapter = engine.caseData;
    const state = replayCase(engine, { conversations: false, links: false });
    for (const item of chapter.interviews) {
      assert.ok(!state.unlocked.includes(item.id));
      assert.equal(engine.openRecord(state, item.id).opened, null);
    }
    assert.ok(!state.confirmedFacts.includes(chapter.proof.id));
    const noProof = replayCase(engine, { links: false });
    assert.equal(proofStatus(chapter, noProof), "ready");
    assert.ok(!noProof.confirmedFacts.includes(chapter.proof.id));
    const link = engine.putLink(noProof, { ...chapter.proof, relation: "关联" });
    const mismatch = engine.verifyLink(link.state, link.index);
    assert.equal(mismatch.review.status, "mismatch");
    assert.ok(!mismatch.state.confirmedFacts.includes(chapter.proof.id));
    const edited = engine.putLink(mismatch.state, {
      left: chapter.proof.right, right: chapter.proof.left, relation: chapter.proof.relation,
    }, link.index);
    assert.ok(!edited.state.confirmedFacts.includes(chapter.proof.id));
    const verified = engine.verifyLink(edited.state, link.index);
    assert.equal(verified.review.status, "verified");
    assert.ok(verified.state.confirmedFacts.includes(chapter.proof.id));
    assert.equal(proofStatus(chapter, verified.state), "done");
    const deleted = engine.removeLink(verified.state, link.index);
    assert.ok(deleted.state.confirmedFacts.includes(chapter.proof.id));
    assert.ok(deleted.state.proofs.includes(chapter.proof.id));
  }
});

test("free links are editable, chapter-local, safely displayed and distinct from formal conclusions", () => {
  const save = createSave(engines);
  const read = play(one, ["REQ-01", "CHAT-01", "FILE-01"]);
  const draft = { left: "CHAT-01", right: "REQ-01", relation: "关联", note: "<img src=x onerror=alert(1)>" };
  for (const invalid of [{ left: "TEST-03" }, { left: "REQ-01" }, { relation: "unknown" }, { note: "1".repeat(181) }]) {
    assert.ok(one.putLink(read, { ...draft, ...invalid }).error);
  }
  const created = one.putLink(read, draft);
  assert.equal(created.index, 0);
  assert.deepEqual(read.board, []);
  assert.equal(one.putLink(created.state, { ...draft, left: draft.right, right: draft.left }).duplicate, 0);
  assert.equal(one.verifyLink(created.state, 0).review.status, "open");
  save.cases[first.id] = created.state;
  const loaded = reload(save);
  assert.deepEqual(loaded.cases[first.id].board, [draft]);
  assert.deepEqual(loaded.cases[second.id].board, []);
  const html = currentView(loaded, first).board();
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img/);
  const changed = one.putLink(created.state, { ...draft, right: "FILE-01", note: "留给下一次" }, 0);
  assert.equal(changed.state.board[0].note, "留给下一次");
  assert.ok(one.putLink(changed.state, draft, 5).error);
  assert.ok(one.removeLink(changed.state, 2).error);
  assert.equal(one.removeLink(changed.state, 0).state.board.length, 0);
  assert.ok(one.verifyLink(changed.state, 8).error);
});

test("a correct relationship still needs its corroborating evidence before a fact is granted", () => {
  const state = play(two, ["REQ-01", "小流儿", "TEST-11", "睡眠舱", "REC-09"]);
  const added = two.putLink(state, second.proof);
  const verified = two.verifyLink(added.state, added.index);
  assert.ok(verified.state.proofs.includes("FACT-03"));
  assert.ok(!verified.state.confirmedFacts.includes("FACT-03"));
  const confirmed = play(two, ["FILE-01", "访客牌", "REC-06", "标签架", "FILE-04"], verified.state);
  assert.ok(confirmed.confirmedFacts.includes("FACT-03"));
  assert.ok(confirmed.unlocked.includes("SUM-03"));
});

test("two distinct mistakes upset 铁胆, apology recovers the route, and he remembers next chapter", () => {
  const witness = "TEST-05";
  let state = play(one, ["CHAT-01", "REQ-01", "铁胆", "TEST-04", "厨房", "REC-04"]);
  assert.equal(one.interviewStatus(state, witness), "waiting");
  assert.ok(one.interview(state, witness, "present", "REC-04").error);
  state = play(one, ["REC-03"], state);
  assert.equal(one.interviewStatus(state, witness), "ready");
  assert.ok(one.interview(state, witness, "present", "REC-05").error);
  assert.ok(one.interview(state, witness, "present", "TEST-04").error);
  for (const id of ["CHAT-01", "CHAT-01", "REQ-01"]) state = one.interview(state, witness, "present", id).state;
  assert.deepEqual(state.interviews[witness].misses, ["CHAT-01", "REQ-01"]);
  assert.equal(one.interviewStatus(state, witness), "paused");
  assert.ok(one.interview(state, witness, "present", "REC-04").error);
  state = one.interview(state, witness, "apologize").state;
  const success = one.interview(state, witness, "present", "REC-04");
  assert.deepEqual(success.newIds, [witness]);
  assert.equal(success.state.impressions["铁胆"], "wary");
  assert.ok(!success.state.read.includes(witness));
  assert.ok(!success.state.confirmedFacts.includes("FACT-02"));
  assert.equal(reviewLink(first, success.state, success.state.board[0]).status, "verified");
  assert.ok(one.interview(success.state, witness, "present", "REC-04").error);
  const save = createSave(engines);
  save.cases[first.id] = play(one, [witness], success.state);
  assert.ok(save.cases[first.id].confirmedFacts.includes("FACT-02"));
  const mood = previousMood(caseCatalog, reload(save).cases, second.id, "铁胆");
  assert.equal(mood, "wary");
  const follow = play(two, ["铁胆", "TEST-09", "客厅", "REC-08"]);
  assert.equal(two.interviewStatus(follow, "TEST-10", mood), "paused");
  const after = two.interview(follow, "TEST-10", "apologize", null, mood).state;
  assert.equal(two.interviewStatus(after, "TEST-10", mood), "ready");
  assert.ok(two.interview(after, "TEST-10", "present", "REC-08", mood).state.unlocked.includes("TEST-10"));
});

test("a suspended request survives reload and privacy choices change the next conversation", () => {
  const save = createSave(engines);
  const initial = play(one, ["小流儿", "TEST-06", "走廊", "REC-06", "蓝色影子", "FILE-04"]);
  const pending = one.interview(initial, "TEST-08", "present", "FILE-04").state;
  assert.ok(!pending.unlocked.includes("TEST-08"));
  save.cases[first.id] = pending;
  const restored = reload(save).cases[first.id];
  assert.equal(one.interviewStatus(restored, "TEST-08"), "choice");
  assert.ok(one.interview(restored, "TEST-08", "choose", "typo").error);
  for (const [choice, mood] of [["private", "happy"], ["public", "wary"]]) {
    save.cases[first.id] = one.interview(restored, "TEST-08", "choose", choice).state;
    save.cases[second.id] = play(two, ["小流儿", "TEST-11"]);
    const view = currentView(reload(save), second);
    assert.equal(view.prior("小流儿"), mood);
    const gift = view.recordActions(second.records.find((item) => item.id === "TEST-11"));
    assert.equal(gift.includes("私人便签"), choice === "private");
  }
});

test("the report, ending and evidence preview respect the privacy decision, including a legacy save", () => {
  for (const choice of ["private", "public", undefined]) {
    const save = createSave(engines);
    const state = replayCase(one);
    state.solved = true;
    if (choice) state.interviews["TEST-08"].choice = choice;
    else delete state.interviews["TEST-08"];
    save.cases[first.id] = play(one, ["END-01"], one.recompute(state));
    const restored = reload(save);
    const view = currentView(restored, first);
    const ending = one.endingText(restored.cases[first.id], first.presentation.endingBody);
    const report = view.documentText(first.records.find((item) => item.id === "END-01"));
    for (const surface of [ending, report, view.preview("END-01")]) {
      assert.doesNotMatch(surface, /公开.*宝物馆/);
      assert.equal(surface.includes("目录藏回蓝箱"), choice === "private");
      assert.equal(surface.includes("把完整目录附在家庭记录里"), choice === "public");
      assert.equal(surface.includes("目录"), Boolean(choice));
    }
  }
});

test("the planter conclusion needs evidence about who carried it, in addition to the motion logs", () => {
  const engine = engines.get(third.id);
  let state = play(engine, ["屁屁", "TEST-07", "重新布置", "REC-07", "猫草盆", "REC-06", "6984", "REC-05", "REC-08"]);
  assert.ok(!state.confirmedFacts.includes("FACT-04"));
  assert.ok(!state.unlocked.includes("SUM-04"));
  state = play(engine, ["小酒儿", "TEST-06", "FILE-07"], state);
  assert.ok(!state.unlocked.includes("SUM-04"));
  state = play(engine, ["TEST-08"], state);
  assert.ok(state.confirmedFacts.includes("FACT-04"));
  assert.ok(state.unlocked.includes("SUM-04"));
});

test("an alias follows 小酒儿 across chapters, but evidence stays local", () => {
  const save = createSave(engines);
  save.cases[first.id] = play(one, ["小酒", "TEST-01", "沙发底", "REC-02", "客厅", "REC-01"]);
  save.cases[first.id] = one.interview(save.cases[first.id], "TEST-03", "present", "REC-01").state;
  assert.equal(currentView(save, first).relationship("小酒儿").mood, "happy");
  assert.equal(currentView(save, third).prior("小酒儿"), "happy");
  assert.deepEqual(save.cases[third.id].read, []);
  assert.deepEqual(save.cases[third.id].board, []);
  assert.deepEqual(save.cases[third.id].confirmedFacts, []);
});

test("old v2 cases retain earned records and facts without inventing a witness decision", () => {
  const save = createSave(engines);
  const state = save.cases[first.id];
  for (const key of ["impressions", "board", "interviews", "proofs", "wasSolved"]) delete state[key];
  state.unlocked.push("TEST-08");
  state.confirmedFacts.push("FACT-04");
  const restored = reload(save).cases[first.id];
  assert.equal(one.interviewStatus(restored, "TEST-08"), "done");
  assert.ok(restored.interviews["TEST-08"].migrated);
  assert.equal(restored.interviews["TEST-08"].choice, undefined);
  assert.deepEqual(restored.impressions, {});
  assert.equal(proofStatus(first, restored), "done");
  assert.ok(one.openRecord(restored, "TEST-08").opened);
});

test("resetting a solved chapter keeps unlocked cases, extras, and impressions while clearing its notes", () => {
  const save = createSave(engines);
  for (const data of Object.values(save.cases)) data.solved = true;
  save.cases[first.id].impressions["铁胆"] = "happy";
  save.cases[first.id].board.push({ left: "REQ-01", right: "CHAT-01", relation: "印证", note: "不再保留" });
  const before = extrasSummary(save.extras, save.cases);
  const reset = reload(resetCase(save, first.id, one));
  assert.ok(isCaseUnlocked(second, reset.cases));
  assert.equal(extrasSummary(reset.extras, reset.cases).unlocked, before.unlocked);
  assert.equal(reset.cases[first.id].solved, false);
  assert.deepEqual(reset.cases[first.id].board, []);
  assert.equal(previousMood(caseCatalog, reset.cases, second.id, "铁胆"), "happy");
  const view = currentView(reset, first);
  assert.equal(view.relationship("铁胆").mood, "happy");
  assert.match(view.relationship("铁胆").detail, /上次/);
});

test("damaged board and conversation entries cannot discard sound chapter data", () => {
  const save = createSave(engines);
  save.cases[second.id] = play(two, ["CHAT-01", "REQ-01"]);
  Object.assign(save.cases[first.id], {
    read: ["REQ-01", "NONEXISTENT"], hints: "invalid", proofs: ["bad"],
    board: [null, {}, { left: "REQ-01", right: "CHAT-01", note: "", relation: "矛盾" }],
    interviews: { "TEST-03": { misses: false, resolved: true }, unknown: { resolved: true } },
    impressions: { 铁胆: "forged" },
  });
  const loaded = reload(save);
  const state = loaded.cases[first.id];
  assert.deepEqual(state.read, ["REQ-01"]);
  assert.deepEqual(state.board, []);
  assert.deepEqual(state.proofs, []);
  assert.deepEqual(state.impressions, {});
  assert.equal(one.interviewStatus(state, "TEST-03"), "hidden");
  assert.deepEqual(loaded.cases[second.id].read, ["CHAT-01", "REQ-01"]);
});

test("all optional evidence pairs are independently verifiable and survive a reload", () => {
  const save = createSave(engines);
  for (const chapter of caseCatalog) {
    const engine = engines.get(chapter.id);
    let state = replayCase(engine);
    const facts = [...state.confirmedFacts];
    for (const pair of chapter.connections) {
      const added = engine.putLink(state, pair);
      const verified = engine.verifyLink(added.state, added.index);
      assert.equal(verified.review.status, "verified");
      assert.equal(verified.review.feedback, pair.finding);
      assert.deepEqual(verified.state.confirmedFacts, facts);
      state = verified.state;
    }
    save.cases[chapter.id] = state;
    const restored = reload(save).cases[chapter.id];
    assert.deepEqual(restored.proofs, state.proofs);
    assert.deepEqual(restored.board, state.board);
  }
});

test("tracing a record follows only current board edges in either direction and reveals no missing clues", () => {
  const save = createSave(engines);
  const view = () => currentView(save, first);
  assert.equal(view().trace(), "");
  let state = play(one, ["REQ-01", "CHAT-01", "FILE-01"]);
  state = one.putLink(state, { left: "CHAT-01", right: "REQ-01", relation: "矛盾", note: "<b>test</b>" }).state;
  state = one.putLink(state, { left: "FILE-01", right: "CHAT-01", relation: "关联" }).state;
  save.cases[first.id] = state;
  const both = view().trace();
  assert.match(both, /CHAT-01 · 2 条连线/);
  assert.match(both, /data-trace="REQ-01"/);
  assert.match(both, /data-trace="FILE-01"/);
  assert.match(both, /&lt;b&gt;test&lt;\/b&gt;/);
  assert.doesNotMatch(both, /<b>test|REC-04|TEST-05|trace-branch verified/);
  const next = view().trace("REQ-01");
  assert.match(next, /data-trace="CHAT-01"/);
  assert.doesNotMatch(next, /data-trace="FILE-01"/);
  assert.equal(view().trace("END-01"), "");
  assert.equal(currentView(save, second).trace(), "");
  save.cases[first.id] = one.removeLink(state, 0).state;
  assert.doesNotMatch(view().trace(), /data-trace="FILE-01"/);
});

test("an untested correct pair on the evidence map stays a guess until manually verified", () => {
  const save = createSave(engines);
  const pair = first.connections[1];
  const state = play(one, ["CHAT-01", "小酒", "TEST-01", "客厅", "REC-01", "沙发底", "REC-02"]);
  const draft = one.putLink(state, pair).state;
  save.cases[first.id] = draft;
  const before = currentView(save, first).trace();
  assert.match(before, /<small>猜想<\/small>/);
  assert.doesNotMatch(before, /trace-branch verified/);
  save.cases[first.id] = one.verifyLink(draft, 0).state;
  assert.match(currentView(save, first).trace(), /trace-branch verified/);
});
