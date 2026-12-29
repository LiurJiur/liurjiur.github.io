import { dailies, special } from "./stories.js";

const stories = [...dailies, special];
const fullArchive = (cases) => ["case-001", "case-002", "case-003"]
  .every((id) => cases?.[id]?.solved === true || cases?.[id]?.wasSolved === true);
const within = (n, max) => Number.isInteger(n) && n >= 0 && n <= max ? n : 0;

function stepError(stage, selected, item) {
  if (stage.kind !== "path") return "";
  const from = Number(selected.at(-1) ?? stage.start);
  const to = Number(item.id);
  if (item.label === "K-7") return "这块地砖下是空的。选另一格。";
  if (item.id === stage.start || selected.includes(item.id)) return "这格已经经过了。可以撤销上一步。";
  if (Math.abs((from % 4) - (to % 4)) + Math.abs(Math.floor(from / 4) - Math.floor(to / 4)) !== 1) {
    return "只能走到相邻一格，不能斜走或跳格。";
  }
  return "";
}

function cleanSelection(stage, selection) {
  const result = [];
  if (!stage || !Array.isArray(selection)) return result;
  for (const id of selection.slice(0, stage.answer.length)) {
    const option = stage.options.find((item) => item.id === id);
    if (!option || (!stage.repeat && result.includes(id)) || stepError(stage, result, option)) break;
    result.push(id);
  }
  return result;
}

function normalizeRun(story, input) {
  const step = within(input?.step, story.stages.length);
  const stage = story.stages[step];
  return {
    step,
    completed: step === story.stages.length || input?.completed === true,
    read: stage ? stage.clues.map((_, index) => index).filter((i) => Array.isArray(input?.read) && input.read.includes(i)) : [],
    selected: cleanSelection(stage, input?.selected),
    hints: within(input?.hints, stage?.hints.length ?? 0),
  };
}

// Keep only authored IDs and bounded step counters. Never store the passphrase,
// rendered text or any answer from a different page of the investigation.
export function normalizeExtras(input) {
  const stored = input?.version === 1 ? input : null;
  const unlocked = stored?.unlocked === true;
  const runs = Object.fromEntries(stories.map((story) => [
    story.id,
    normalizeRun(story, story === special && !unlocked ? null : stored?.runs?.[story.id]),
  ]));
  return { version: 1, unlocked, runs };
}

export function extrasSummary(input, cases) {
  const state = normalizeExtras(input);
  const count = dailies.filter(({ id }) => state.runs[id].completed).length;
  const total = dailies.length;
  const unlocked = state.unlocked || fullArchive(cases);
  const solved = state.runs[special.id].completed;
  const label = `日常 ${count}/${total}${solved ? " · 特别篇已结案" : unlocked ? " · 特别篇已解锁" : ""}`;
  return { count, total, unlocked, solved, label };
}

export function isReady(stage, run) {
  return run.read.length === stage.clues.length && run.selected.length === stage.answer.length;
}

function select(stage, run, id) {
  const item = stage.options.find((option) => option.id === id);
  if (!item) return "没有这条线索。";
  const selected = run.selected;
  if (stage.answer.length === 1) {
    run.selected = [id];
    return "";
  }
  if (stage.kind === "weight" && selected.includes(id)) {
    selected.splice(selected.indexOf(id), 1);
    return "";
  }
  if (selected.length >= stage.answer.length) return "已经选满了。请先撤销一步，或重新选择。";
  const error = stepError(stage, selected, item);
  if (error) return error;
  if (!stage.repeat && selected.includes(id)) return "已经选过了。请选下一项，或撤销一步。";
  selected.push(id);
  return "";
}

export function playExtra(input, cases, action) {
  const state = normalizeExtras(input);
  const result = (status, message = "") => ({ state, status, message });
  if (action?.type === "unlock") {
    if (!fullArchive(cases) && !state.unlocked && String(action.code ?? "").replace(/\s/g, "") !== "铃响两次") {
      return result("error", "口令没有对上。可以回看《角色逃脱》第七章的结案记录，也可以在这里完成三个主案。");
    }
    state.unlocked = true;
    return result("unlocked", "夜间来信已拆封。");
  }
  const story = stories.find((item) => item.id === action?.id);
  if (!story || (story === special && !state.unlocked && !fullArchive(cases))) return result("error", "这封信还没有拆开。");
  if (story === special) state.unlocked = true;
  const run = state.runs[story.id];
  if (action.step !== run.step) return result("error", "页面已更新，请重新选择。");
  if (action.type === "restart") {
    state.runs[story.id] = normalizeRun(story, { completed: run.completed });
    return result("restarted");
  }
  const stage = story.stages[run.step];
  if (!stage) return result("error", "这件事已经调查完了。");
  switch (action.type) {
    case "read":
      if (!Number.isInteger(action.index) || !stage.clues[action.index]) return result("error", "没有这条线索。");
      if (!run.read.includes(action.index)) run.read.push(action.index);
      return result("read");
    case "pick": {
      const error = select(stage, run, action.value);
      return error ? result("error", error) : result("picked");
    }
    case "undo":
      run.selected.pop();
      return result("picked");
    case "clear":
      run.selected = [];
      return result("picked");
    case "hint":
      run.hints = Math.min(run.hints + 1, stage.hints.length);
      return result("hint");
    case "submit": {
      if (!isReady(stage, run)) return result("error", "先查完这页的线索，再选完答案。");
      const correct = stage.answer.every((id, i) => stage.kind === "weight" ? run.selected.includes(id) : id === run.selected[i]);
      if (!correct) return result("wrong", stage.error);
      const next = normalizeRun(story, { step: run.step + 1, completed: run.completed });
      state.runs[story.id] = next;
      return result(next.step === story.stages.length ? "ending" : "solved", stage.result);
    }
    default: return result("error", "请重新选择操作。");
  }
}
