import { caseCatalog, casesById, isCaseUnlocked } from "./content/case-catalog.js";
import { createCaseEngine, normalize } from "./engine/game-engine.js";
import { createSave, createSaveSession, resetCase, SAVE_KEY } from "./engine/save-store.js";
import { avatar, caseArt, extrasSummary, mountExtras } from "./extras/index.js";
import { bindCover, coverButton, illustration } from "./ui/cover.js";
import { inquiryView } from "./ui/inquiry.js";
import { escapeHtml } from "./ui/format.js";
import { createSoundPlayer } from "./ui/sound.js";
import { validateSolution } from "./engine/solution-engine.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const workspace = $("#main-content");
const modal = $("#modal");
const modalContent = $("#modal-content");
const commandInput = $("#command-input");
const tutorialLayer = $("#tutorial-layer");
const tutorialFocus = $("#tutorial-focus");
const tutorialCard = $("#tutorial-card");
const engines = new Map(caseCatalog.map((caseData) => [caseData.id, createCaseEngine(caseData)]));
let storage;
try { storage = localStorage; } catch { /* Some private windows deny storage altogether. */ }
const saveSession = createSaveSession(storage, engines, flagStorageFailure);
let save = saveSession.initial;
const sound = createSoundPlayer();
window.addEventListener("pagehide", sound.stop);
document.addEventListener("visibilitychange", () => { if (document.hidden) sound.stop(); });
const investigation = () => inquiryView(caseCatalog, caseData, engine, save.cases);
const extrasInfo = () => extrasSummary(save.extras, save.cases);
let caseData;
let engine;
let state;
let records;
let facts;
let profiles;
let locations;
let hintStages;
let eventCards;
let solution;
function bindCase(caseId) {
  save.activeCaseId = caseId;
  caseData = casesById.get(caseId);
  engine = engines.get(caseId);
  state = save.cases[caseId];
  ({ records, facts, profiles, locations, hintStages, eventCards, solution } = caseData);
}
bindCase(save.activeCaseId);
let currentView = "inbox";
let currentFilter = "全部";
let historyIndex = state.history.length;
let currentRecordId = null;
const scrambledEvents = () => [...eventCards.slice(2), ...eventCards.slice(0, 2)];
let solveOrder = scrambledEvents();
let tutorialSession = null;
let tutorialTimer = null;
let tutorialReturnFocus = null;
let inquiryReturnFocus = null;

const tutorials = {
  home: [
    { selector: ".hero-actions .primary-button", title: "先读调查委托", copy: "从本章委托开始。打开记录后，系统会自动标记已读，并展示其中可收集的调查概念。" },
    { selector: ".starter-grid", title: "选择调查方向", copy: "角色、地点和证词都能成为入口。点击卡片会收集概念并解锁相关记录；再次点击同一概念即可检索。" },
    { selector: "#command-form", title: "也可以直接输入", copy: "输入名字、地点、时间或物品进行检索。按 / 可快速聚焦输入框，↑↓ 可以翻阅命令历史。" },
  ],
  records: [
    { selector: ".filters", title: "按类型筛选", copy: "记录多起来后，可以只看证词、设备日志或现场记录。筛选不会改变调查进度。" },
    { selector: ".record-grid", title: "优先查看未读", copy: "带“未读”标记的卡片可能解锁新线索。点击任意卡片即可打开全文。" },
  ],
  record: [
    { selector: ".document-body", title: "阅读并交叉核对", copy: "首次打开会自动记录阅读进度。正文中的高亮概念首次点击会收集并解锁记录，再点一次便会检索。" },
    { selector: ".concept-strip", title: "收集调查概念", copy: "文末汇总了本记录涉及的人物、地点、物品和时间。首次点击收集并解锁，第二次点击检索，沿着线索继续追查。" },
  ],
  search: [
    { selector: ".page-head", title: "查看检索反馈", copy: "系统会把别名和近似说法归到标准概念；没有命中时，也会给出可尝试的相近词。" },
    { selector: ".record-grid, .empty-state", title: "打开检索结果", copy: "这里只展示当前已解锁的相关记录。随着阅读和收集推进，同一个概念可能出现更多结果。" },
  ],
  map: [
    { selector: ".map-wrap", title: "点击地点调查", copy: "地图上的地点都可以收集和检索，也能帮助你理解本章事件的移动路线。" },
  ],
  timeline: [
    { selector: ".timeline, .empty-state", title: "只看已确认事实", copy: "时间线只收录被多条证据互相印证的事实。空白时继续阅读证词、现场和设备日志即可。" },
  ],
  notes: [
    { selector: ".profile-grid, .empty-state", title: "档案随调查更新", copy: "档案起初只介绍性格。读到新线索后，档案会补充带编号的观察，点击编号可重读原文。" },
  ],
  board: [
    { selector: ".board-section", title: "听猫把话说完", copy: "读过证词和相关记录后，选择证据当面追问。记得读新的证词，才会写进调查笔记。" },
    { selector: "[data-new-link]", title: "连起两份记录", copy: "挑选两条已读记录，标明关系，写下猜想。每案都有一条关键连线需要你亲自核实。" },
  ],
  hint: [
    { selector: "[data-action=\"hint\"]", title: "需要时再获取提示", copy: "每个调查阶段有方向、关键词和具体操作三层提示。使用提示不会影响结局。" },
  ],
  solve: [
    { selector: "[data-action=\"solve\"]", title: "提交最终推理", copy: "这里可以查看调查进度。收齐事实后，再选择答案并用 ↑↓ 排列事件。" },
  ],
  settings: [
    { selector: "[data-action=\"settings\"]", title: "调整游戏偏好", copy: "这里可以调整字号、音效和动画。点顶部的小喇叭也能随时静音。" },
  ],
};

const tutorialCatalog = [
  ["home", "开始调查", "阅读委托、选择入口和使用检索框"],
  ["records", "记录库", "筛选记录、识别未读内容"],
  ["record", "阅读记录", "收集高亮概念并继续追查"],
  ["search", "检索", "理解结果、别名和相近词"],
  ["map", "宅邸地图", "点击房间并理解移动路线"],
  ["timeline", "已知时间线", "区分证词和已确认事实"],
  ["notes", "调查笔记", "查看角色和已发现概念"],
  ["board", "推理板", "当面对质、建立连线与核实关系"],
  ["hint", "渐进提示", "每个阶段有三层提示，可重复获取"],
  ["solve", "最终推理", "选择答案并用箭头排列事件"],
  ["settings", "设置", "调整字号、音效和动画"],
];

const getRecord = (id) => records.find((item) => item.id === id);
const unlockedRecords = () => records.filter((item) => state.unlocked.includes(item.id));
const unreadRecords = () => state.unlocked.filter((id) => !state.read.includes(id) && id !== "SYS-00");
const isConceptCollected = (concept) => state.collected.includes(engine.resolveConcept(concept));
const conceptStateClass = (concept) => isConceptCollected(concept) ? " collected" : "";

function flagStorageFailure() {
  const status = $("#save-status");
  if (!status.dataset.failed) toast("浏览器未能保存进度，关闭页面后本次调查可能丢失。");
  status.dataset.failed = "1";
  status.textContent = "本次进度仅保留在当前页面";
}

function persist() {
  save.cases[caseData.id] = state;
  const status = $("#save-status");
  try {
    if (!saveSession.write(save)) {
      // A second tab wrote between the input event and this commit.
      queueMicrotask(() => receiveProgress(true));
      return;
    }
    delete status.dataset.failed;
    status.textContent = "● 进度已自动保存";
  } catch {
    flagStorageFailure();
  }
}

function receiveProgress(conflict = false) {
  const next = saveSession.poll();
  if (!next) return false;
  const keepCase = isCaseUnlocked(caseData, next.cases);
  const incoming = next.cases[caseData.id];
  const reset = !keepCase || state.read.some((id) => !incoming.read.includes(id))
    || state.collected.some((id) => !incoming.collected.includes(id)) || (state.solved && !incoming.solved);
  const boardChanged = JSON.stringify(state.board) !== JSON.stringify(incoming.board)
    || JSON.stringify(state.proofs) !== JSON.stringify(incoming.proofs);
  const trace = modal.open && $("[data-trace-picker]", modalContent);
  const form = modal.open && $("#link-form", modalContent);
  const editing = form && state.board[Number(form.dataset.index)];
  const refreshExtras = currentView === "extras" && (
    JSON.stringify(save.extras) !== JSON.stringify(next.extras)
    || extrasInfo().unlocked !== extrasSummary(next.extras, next.cases).unlocked
    || caseCatalog.some(({ id }) => JSON.stringify(save.cases[id].impressions) !== JSON.stringify(next.cases[id].impressions))
  );
  save = next;
  bindCase(keepCase ? caseData.id : next.activeCaseId);
  historyIndex = state.history.length;
  updateChrome();
  if (!conflict && !reset && boardChanged && trace && state.board.length) {
    refreshInquiry();
    inquiryReturnFocus = $(".trace-button", workspace);
    const remains = state.board.some(({ left, right }) => left === trace.value || right === trace.value);
    followEvidence(remains ? trace.value : "");
    return true;
  }
  if (!conflict && !reset && boardChanged && form) {
    // Another tab can insert a link at the front. Never apply a draft to
    // whatever now happens to occupy its old index.
    const index = editing ? state.board.findIndex((link) => link.left === editing.left && link.right === editing.right
      && link.relation === editing.relation && link.note === editing.note) : -1;
    form.dataset.index = String(index);
    if (editing && index < 0) {
      $(".form-message", form).textContent = "另一页已更改或删除这条连线。草稿仍在，保存时会尝试新建连线。";
    }
    refreshInquiry();
    inquiryReturnFocus = linkAction(index);
    return false;
  }
  if (conflict || reset || refreshExtras || (boardChanged && (currentView === "board" || modal.open))) {
    tutorialSession = null;
    tutorialLayer.hidden = true;
    currentRecordId = null;
    solveOrder = scrambledEvents();
    setView(reset ? "inbox" : refreshExtras ? "extras" : "board");
    toast(conflict ? "另一页刚刚更新了进度，已同步。请重新执行刚才的操作。" : "已同步另一页的调查进度。");
    return true;
  }
  if (!modal.open && !tutorialSession) {
    if (currentView === "records") renderRecords();
    if (currentView === "inbox") renderHome();
    if (currentView === "notes") renderNotes();
    if (currentView === "timeline") renderTimeline();
    if (currentView === "board" || currentView === "record") refreshInquiry();
  }
  return false;
}

window.addEventListener("storage", (event) => {
  if (event.key === SAVE_KEY || event.key === null) receiveProgress();
});
// Storage events can arrive late when a background page was suspended.
for (const type of ["click", "submit", "change"]) {
  document.addEventListener(type, (event) => {
    if (receiveProgress()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

function setState(next) {
  state = next;
  persist();
  updateChrome();
}

const shouldShowTutorial = (topic) => save.preferences.tutorial.automatic && !save.preferences.tutorial.seen.includes(topic);
function markTutorialSeen(topic) {
  if (!save.preferences.tutorial.seen.includes(topic)) save.preferences.tutorial.seen.push(topic);
  persist();
}

function finishTutorial(topic, message) {
  clearTimeout(tutorialTimer);
  tutorialLayer.hidden = true;
  tutorialSession = null;
  if (!save.preferences.tutorial.seen.includes(topic)) markTutorialSeen(topic);
  if (message) toast(message);
  if (tutorialReturnFocus?.isConnected) tutorialReturnFocus.focus();
  tutorialReturnFocus = null;
}

function positionTutorial() {
  if (!tutorialSession) return;
  const step = tutorials[tutorialSession.topic][tutorialSession.index];
  const target = $(step.selector);
  if (!target) {
    tutorialFocus.hidden = true;
    tutorialCard.style.left = "50%";
    tutorialCard.style.top = "50%";
    tutorialCard.style.bottom = "auto";
    tutorialCard.style.transform = "translate(-50%, -50%)";
    return;
  }
  target.scrollIntoView({ block: "nearest", behavior: "instant" });
  requestAnimationFrame(() => {
    if (!tutorialSession || tutorials[tutorialSession.topic][tutorialSession.index] !== step) return;
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      tutorialFocus.hidden = true;
      tutorialCard.style.left = "50%";
      tutorialCard.style.top = "50%";
      tutorialCard.style.bottom = "auto";
      tutorialCard.style.transform = "translate(-50%, -50%)";
      return;
    }
    const padding = 7;
    tutorialFocus.hidden = false;
    tutorialFocus.style.left = `${Math.max(5, rect.left - padding)}px`;
    tutorialFocus.style.top = `${Math.max(5, rect.top - padding)}px`;
    tutorialFocus.style.width = `${Math.min(innerWidth - 10, rect.width + padding * 2)}px`;
    tutorialFocus.style.height = `${Math.min(innerHeight - 10, rect.height + padding * 2)}px`;
    tutorialCard.style.transform = "none";
    const card = tutorialCard.getBoundingClientRect();
    const left = Math.max(12, Math.min(rect.left, innerWidth - card.width - 12));
    const below = rect.bottom + 16;
    const above = rect.top - card.height - 16;
    const maxTop = innerHeight - card.height - 12;
    const preferred = below <= maxTop || (above < 12 && innerHeight - rect.bottom > rect.top) ? below : above;
    tutorialCard.style.left = `${left}px`;
    tutorialCard.style.top = `${Math.max(12, Math.min(preferred, maxTop))}px`;
    tutorialCard.style.bottom = "auto";
  });
}

function renderTutorialStep() {
  const steps = tutorials[tutorialSession.topic];
  const step = steps[tutorialSession.index];
  $("#tutorial-progress").textContent = `操作教学 ${tutorialSession.index + 1} / ${steps.length}`;
  $("#tutorial-title").textContent = step.title;
  $("#tutorial-copy").textContent = step.copy;
  $("[data-tutorial-prev]").hidden = tutorialSession.index === 0;
  $("[data-tutorial-next]").textContent = tutorialSession.index === steps.length - 1 ? "完成" : "下一步";
  positionTutorial();
  $("[data-tutorial-next]").focus();
}

function startTutorial(topic, force = false) {
  if (!tutorials[topic] || modal.open || (!force && !shouldShowTutorial(topic))) return;
  tutorialReturnFocus = document.activeElement;
  tutorialSession = { topic, index: 0 };
  tutorialLayer.hidden = false;
  renderTutorialStep();
}

function queueTutorial(topic) {
  clearTimeout(tutorialTimer);
  tutorialTimer = setTimeout(() => startTutorial(topic), 180);
}

function inlineTutorial(topic, title, copy) {
  if (!shouldShowTutorial(topic)) return "";
  markTutorialSeen(topic);
  return `<aside class="inline-tutorial"><span aria-hidden="true">✦</span><div><b>${escapeHtml(title)}</b><p>${escapeHtml(copy)}</p></div></aside>`;
}

function showTutorialCenter() {
  const completed = save.preferences.tutorial.seen.length;
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">LEARNING CENTER</p><h2>操作教学</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>
    <p class="modal-intro">每项操作在第一次使用时都会主动讲解，也可以从这里随时重看。已学习 ${completed} / ${tutorialCatalog.length} 项。</p>
    <div class="tutorial-list">${tutorialCatalog.map(([id, title, copy]) => `<article><span class="tutorial-status ${save.preferences.tutorial.seen.includes(id) ? "done" : ""}">${save.preferences.tutorial.seen.includes(id) ? "✓" : "·"}</span><span><b>${title}</b><small>${copy}</small></span><button type="button" class="secondary-button" data-tutorial-start="${id}">重看</button></article>`).join("")}</div>
    <label class="setting-row"><span><b>自动显示首次教学</b><br><small>关闭后仍可从教学中心重看</small></span><input id="automatic-tutorial" type="checkbox" ${save.preferences.tutorial.automatic ? "checked" : ""}></label>
    <button type="button" class="secondary-button" data-action="reset-tutorial">重置教学进度</button></div>`;
  modal.showModal();
}

function formatBody(body, chat = false) {
  const view = chat ? investigation() : null;
  return body.trim().split(/\n\n+/).map((paragraph) => {
    const speaker = chat && paragraph.match(/^\*\*(?:(\d\d:\d\d)\s+)?([^：*]+)：\*\*\s*([\s\S]+)$/);
    if (speaker && profiles.some((profile) => profile.name === speaker[2])) {
      const [, time, name, speech] = speaker;
      const { mood } = view.relationship(name);
      return `<div class="chat-line">
        <button type="button" class="chat-speaker${conceptStateClass(name)}" data-search="${escapeHtml(name)}">
          <span>${avatar(name, name === "松花" && mood === "neutral" ? "sleepy" : mood)}</span>${escapeHtml(name)}
        </button>
        <div>${time ? `<time>${time}</time>` : ""}${formatBody(speech)}</div>
      </div>`;
    }
    let output = escapeHtml(paragraph);
    output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/\[([^\]]+)\]/g, (_, concept) => `<button type="button" class="concept-link${conceptStateClass(concept)}" data-search="${escapeHtml(concept)}">${escapeHtml(concept)}</button>`);
    output = output.replace(/\n/g, "<br>");
    return `<p>${output}</p>`;
  }).join("");
}

function recordIcon(type) {
  return ({ "系统": "⌘", "委托": "✉", "群聊": "◌", "物品": "◆", "地图": "⌂", "密码": "⌗", "图形推理": "◇", "证词": "❝", "传感器": "⌁", "设备日志": "▦", "设备档案": "▣", "现场记录": "◎", "已确认事实": "✓", "结案": "★" })[type] || "▤";
}

function renderPuzzle(item) {
  if (!item.puzzle) return "";
  const puzzle = item.puzzle;
  const unlocked = puzzle.unlocks.every((id) => state.unlocked.includes(id));
  const solved = unlocked && state.searched.includes(puzzle.answer);
  if (solved) return `<section class="puzzle-panel solved"><p class="puzzle-kicker">TRACE CONFIRMED</p><h2>图形推理已经完成</h2><p>${escapeHtml(puzzle.success)}</p></section>`;
  const hints = puzzle.hints?.length ? `<details class="puzzle-hints"><summary>查看三级提示</summary><ol>${puzzle.hints.map((hint) => `<li>${escapeHtml(hint)}</li>`).join("")}</ol></details>` : "";
  let challenge = "";
  if (puzzle.type === "order") {
    const byId = new Map(puzzle.items.map((entry) => [entry.id, entry]));
    challenge = `<div class="trace-order" data-puzzle-order>${puzzle.initial.map((id, index) => {
      const entry = byId.get(id);
      const marks = entry.marks.map((mark) => `<i class="paw-mark ${mark === "前" ? "front" : "rear"}" aria-hidden="true">●</i>`).join("");
      return `<article class="trace-card" data-puzzle-card="${escapeHtml(id)}"><b>卡片 ${escapeHtml(id)}</b><div class="footprint-strip texture-${entry.texture}" aria-hidden="true"><small>${entry.texture}</small>${marks}</div><p>${escapeHtml(entry.text)}</p><span class="move-buttons"><button type="button" data-puzzle-move="up" aria-label="向前移动卡片 ${escapeHtml(id)}" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-puzzle-move="down" aria-label="向后移动卡片 ${escapeHtml(id)}" ${index === puzzle.initial.length - 1 ? "disabled" : ""}>↓</button></span></article>`;
    }).join("")}</div>`;
  } else if (puzzle.type === "choice") {
    const routeNodes = ["P", "G", "T", "M", "W"];
    challenge = `<p class="puzzle-legend">${escapeHtml(puzzle.legend)}</p><div class="route-grid">${puzzle.options.map((option) => {
      const routeMap = `<span class="route-map" aria-hidden="true">${routeNodes.map((node) => {
        const visits = option.path.flatMap((entry, visitIndex) => entry === node ? [visitIndex + 1] : []);
        return `<i class="route-node node-${node.toLocaleLowerCase()}"><b>${node}</b>${visits.length ? `<small>${visits.join(",")}</small>` : ""}</i>`;
      }).join("")}</span>`;
      return `<label class="route-option"><input type="radio" name="answer" value="${escapeHtml(option.value)}" required><b>${escapeHtml(option.value)}</b>${routeMap}<span>${escapeHtml(option.text)}</span><small>${escapeHtml(option.detail)}</small></label>`;
    }).join("")}</div>`;
  } else if (puzzle.type === "code") {
    const arrows = { "右": "→", "右上": "↗", "上": "↑", "左": "←" };
    challenge = `<div class="direction-layout"><div class="number-grid" aria-label="九宫格数字">${puzzle.grid.flat().map((number) => `<b>${escapeHtml(number)}</b>`).join("")}</div><p><span>受力顺序</span>${puzzle.directions.map((direction) => `<b><i aria-hidden="true">${arrows[direction]}</i>${escapeHtml(direction)}</b>`).join("<em>→</em>")}</p></div>`;
  } else {
    challenge = `<div class="puzzle-symbols" aria-label="密码图案">${puzzle.symbols.map((symbol) => `<span><b aria-hidden="true">${escapeHtml(symbol.icon)}</b><small>${escapeHtml(symbol.name)}</small></span>`).join("")}</div>
      <div class="puzzle-note"><b>${escapeHtml(puzzle.noteTitle)}</b><ol class="puzzle-clues">${puzzle.clues.map((clue) => `<li>${escapeHtml(clue)}</li>`).join("")}</ol></div>
      <p class="puzzle-order"><span>密码顺序</span>${puzzle.order.map((symbol) => `<b>${escapeHtml(symbol)}</b>`).join("<i>→</i>")}</p>`;
  }
  const textInput = ["order", "choice"].includes(puzzle.type) ? "" : `<label class="sr-only" for="puzzle-answer-${escapeHtml(item.id)}">输入答案</label><input id="puzzle-answer-${escapeHtml(item.id)}" name="answer" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="输入四位密码" required>`;
  return `<section class="puzzle-panel"><p class="puzzle-kicker">${escapeHtml(puzzle.kicker || "PAW-CODE LOCK")}</p><h2>${escapeHtml(puzzle.title || "解开四位密码")}</h2>
    ${unlocked ? "<p>这份记录已通过其他线索解锁。你仍可完成这道独立挑战。</p>" : ""}
    <form class="puzzle-form puzzle-form-${escapeHtml(puzzle.type || "code")}" data-puzzle="${escapeHtml(item.id)}">${challenge}<p>${escapeHtml(puzzle.prompt)}</p>${hints}<div class="puzzle-submit">${textInput}<button class="primary-button" type="submit">核对并解锁</button></div></form>
    <p class="puzzle-feedback" role="status" aria-live="polite"></p></section>`;
}

function updateChrome() {
  const confirmed = facts.filter((fact) => state.confirmedFacts.includes(fact.id));
  const progress = Math.round((confirmed.length / facts.length) * 100);
  $("#progress-text").textContent = `${progress}%`;
  $("#progress-bar").style.width = `${progress}%`;
  $("#case-stats").textContent = `已读 ${state.read.length} / ${records.length} 条记录`;
  $("#case-number").textContent = `CASE #${caseData.number}`;
  $("#case-title").textContent = caseData.title;
  const mascot = $(".case-illustration");
  if (mascot.dataset.case !== caseData.id || mascot.dataset.solved !== String(state.solved)) {
    mascot.innerHTML = avatar(caseData.presentation.mascot, state.solved ? "happy" : "curious");
    mascot.dataset.case = caseData.id;
    mascot.dataset.solved = String(state.solved);
  }
  const readyCount = investigation().ready;
  $("#board-badge").textContent = readyCount;
  $("#board-badge").hidden = !readyCount;
  $(".mobile-solve").classList.toggle("complete", !state.solved && confirmed.length === facts.length);
  commandInput.placeholder = caseData.presentation.placeholder;
  $("#case-status-copy").textContent = state.solved ? caseData.presentation.solvedCopy : caseData.presentation.activeCopy;
  $("#terminal-name").textContent = `${caseData.title} · 家庭终端`;
  $("#unread-badge").textContent = unreadRecords().length;
  $("#unread-badge").hidden = unreadRecords().length === 0;
  $("#facts-count").textContent = `${confirmed.length} / ${facts.length}`;
  $("#facts-list").innerHTML = facts.map((fact, index) => {
    const done = state.confirmedFacts.includes(fact.id);
    const { count, total } = engine.factProgress(state, fact);
    return `<li class="${done ? "done" : ""}"><i>${done ? "✓" : index + 1}</i><span><b>${escapeHtml(done ? fact.title : fact.question)}</b>${done ? escapeHtml(fact.detail) : `已满足 ${count} / ${total} 项条件`}</span></li>`;
  }).join("");
  const concepts = state.discovered.slice(-12).reverse();
  $("#recent-concepts").innerHTML = concepts.length ? concepts.map((concept) => `<button class="chip${conceptStateClass(concept)}" data-search="${escapeHtml(concept)}">${escapeHtml(concept)}</button>`).join("") : "<small>阅读记录后，关键词会出现在这里。</small>";
  const hintStage = hintStages.find((stage) => !state.confirmedFacts.includes(stage.until));
  $("#suggestion-text").textContent = state.solved ? caseData.presentation.suggestionSolved : (hintStage?.hints[0] || "证据已经齐全，可以提交最终推理了。");
  $("#concept-suggestions").innerHTML = state.discovered.map((concept) => `<option value="${escapeHtml(concept)}"></option>`).join("");
  document.documentElement.style.setProperty("--font-scale", save.preferences.settings.fontScale);
  document.body.classList.toggle("reduce-motion", save.preferences.settings.reducedMotion);
  const { soundEnabled } = save.preferences.settings;
  sound.setEnabled(soundEnabled);
  const toggle = $(".sound-toggle");
  toggle.setAttribute("aria-pressed", String(soundEnabled));
  toggle.title = soundEnabled ? "关闭音效" : "开启音效";
  const checkbox = $("#sound-enabled", modalContent);
  if (checkbox) checkbox.checked = soundEnabled;
}

function setSound(enabled) {
  save.preferences.settings.soundEnabled = enabled;
  persist();
  updateChrome();
  if (enabled) sound.play("shortBell");
}

function toast(message) {
  const element = document.createElement("div");
  element.className = "toast";
  element.textContent = message;
  const region = $("#toast-region");
  if (region.childElementCount >= 2) region.firstElementChild.remove();
  region.append(element);
  setTimeout(() => element.remove(), 3500);
}

function announceUnlocks(ids) {
  if (ids.length) sound.play("jingle");
  const visible = ids.filter((id) => !id.startsWith("SUM-"));
  if (visible.length) toast(`新解锁 ${visible.length} 条记录：${visible.map((id) => getRecord(id)?.title).join("、")}`);
  const summaries = ids.filter((id) => id.startsWith("SUM-"));
  if (summaries.length) toast(`证据互相印证，生成 ${summaries.length} 条阶段结论。`);
}

function changeView(view) {
  clearTimeout(tutorialTimer);
  currentView = view;
  $("#toast-region").replaceChildren();
  if ($("#save-status").dataset.failed) toast("浏览器未能保存进度，关闭页面后本次调查可能丢失。");
  document.body.classList.toggle("in-extras", view === "extras");
  const highlighted = view === "record" || view === "search" ? "records" : view;
  $$(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === highlighted);
    if (button.dataset.view === highlighted) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function activateCase(id) {
  bindCase(id);
  currentRecordId = null;
  currentFilter = "全部";
  commandInput.value = "";
  solveOrder = scrambledEvents();
  historyIndex = state.history.length;
  persist();
  updateChrome();
  setView("inbox");
}

function setView(view) {
  if (modal.open) modal.close();
  changeView(view);
  if (view === "inbox") renderHome();
  if (view === "records") renderRecords();
  if (view === "map") renderMap();
  if (view === "timeline") renderTimeline();
  if (view === "notes") renderNotes();
  if (view === "board") workspace.innerHTML = investigation().board();
  if (view === "extras") {
    workspace.replaceChildren();
    mountExtras(workspace, {
      state: save.extras, cases: save.cases,
      save: (next) => { save.extras = next; persist(); return save.extras; },
      exit: () => setView("inbox"), toast, relationship: investigation().relationship, playSound: sound.play,
    });
  }
  workspace.scrollTop = 0;
  queueTutorial(view === "inbox" ? "home" : view);
}

function renderHome() {
  const reqRead = state.read.includes("REQ-01");
  const presentation = caseData.presentation;
  const ready = investigation().ready;
  const closeable = facts.every((fact) => state.confirmedFacts.includes(fact.id));
  const lead = state.solved ? 'data-open="END-01"' : closeable ? 'data-action="solve"'
    : ready ? 'data-view="board"' : reqRead ? 'data-view="records"' : 'data-open="REQ-01"';
  const label = state.solved ? "重温结案记录" : closeable ? "提交最终推理" : ready ? "继续推理" : reqRead ? "继续调查" : "阅读调查委托";
  workspace.innerHTML = `
    <section class="hero" data-cover="${caseData.id}">
      ${coverButton(caseData.id)}
      <div class="hero-content">
        <p class="eyebrow-dark">${presentation.homeEyebrow}</p>
        <h1>${state.solved ? presentation.solvedTitle : presentation.homeTitle}</h1>
        <p>${state.solved ? presentation.solvedBody : presentation.homeBody}</p>
        <div class="hero-actions">
          <button class="primary-button" ${lead}>${label}</button>
          <button class="secondary-button" data-open="SYS-00">如何调查？</button>
        </div>
      </div>
    </section>
    <div class="starter-grid" aria-label="推荐调查入口">${presentation.starterCards.map((card) => `<button class="starter-card" ${card.search ? `data-search="${escapeHtml(card.search)}"` : `data-open="${card.open}"`}><span>${illustration(card.icon)}</span><span><b>${card.title}</b><small>${card.copy}</small></span></button>`).join("")}</div>
    <section class="home-desk" aria-label="调查工具">
      <button data-view="board"><b>推理板</b><small>${ready ? `${ready} 项调查等你继续` : "找证据 · 问猫咪 · 写猜想"}</small></button>
      <button data-view="extras"><b>猫宅日常</b><small>${extrasInfo().label}</small></button>
    </section>`;
  bindCover(workspace, caseData.id, state.solved, sound.play);
}

function renderRecords() {
  const types = ["全部", ...new Set(unlockedRecords().map((item) => item.type))];
  if (!types.includes(currentFilter)) currentFilter = "全部";
  const visible = unlockedRecords().filter((item) => currentFilter === "全部" || item.type === currentFilter);
  workspace.innerHTML = `
    <div class="page-head"><div><p class="eyebrow-dark">AUTHORIZED ARCHIVE</p><h1>已解锁记录</h1></div><p>打开记录会发现新的可检索概念。带“未读”标记的内容可能让证据链继续前进。</p></div>
    <div class="filters">${types.map((type) => `<button class="filter ${type === currentFilter ? "active" : ""}" data-filter="${escapeHtml(type)}">${escapeHtml(type)}</button>`).join("")}</div>
    <div class="record-grid">${visible.map((item) => `
      <button class="record-card ${state.read.includes(item.id) ? "" : "unread"}" data-open="${item.id}">
        <span class="record-icon">${recordIcon(item.type)}</span><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.type)}</small><code>${item.id}</code></span>
      </button>`).join("")}</div>`;
}

function renderRecord(id) {
  const result = engine.openRecord(state, id);
  if (!result.opened) return toast("该记录尚未解锁。");
  if (!state.read.includes(id) && !result.newIds.length) sound.play("paper");
  setState(result.state);
  changeView("record");
  announceUnlocks(result.newIds);
  currentRecordId = id;
  const item = result.opened;
  const endingSupport = item.id === "END-01" ? donationPanel() : "";
  const sticker = ["REQ-01", "END-01"].includes(item.id)
    ? `<span class="file-sticker">${caseArt(caseData.id, item.id === "END-01")}</span>` : "";
  workspace.innerHTML = `<article class="document">
    <button class="back-button" data-view="records">← 返回记录库</button>
    <header class="document-head">${sticker}<div class="document-meta"><span class="type-pill">${recordIcon(item.type)} ${escapeHtml(item.type)}</span><span>${item.id}</span></div><h1>${escapeHtml(item.title)}</h1></header>
    <div class="document-body">${formatBody(investigation().documentText(item), item.type === "群聊")}</div>
    ${renderPuzzle(item)}
    ${item.id === "SYS-00" ? '<aside class="inline-tutorial"><div><b>遇到说法不一致怎么办？</b><p>读过原话和相关证据后，到推理板向猫咪出示记录，读完补充证词。还可以自由连起两份记录，标明印证、矛盾或关联，保存你的猜想。每案有一条关键连线需要主动核实。</p><button class="text-button" data-view="board">打开推理板 →</button></div></aside>' : ""}
    <div id="record-inquiry">${!["系统", "结案"].includes(item.type) ? investigation().recordActions(item) : ""}</div>
    ${endingSupport}
    <footer class="concept-strip"><b>本记录涉及的概念 · 首次点击收集并解锁，再次点击检索</b><div class="chip-cloud">${engine.visibleConcepts(item.concepts, state).map((concept) => `<button class="chip${conceptStateClass(concept)}" data-search="${escapeHtml(concept)}">${escapeHtml(concept)}</button>`).join("")}</div></footer>
  </article>`;
  workspace.scrollTop = 0;
  queueTutorial("record");
}

function performSearch(rawQuery) {
  const sourceRecord = currentView === "record" ? getRecord(currentRecordId) : null;
  const result = engine.search(state, rawQuery);
  setState(result.state);
  changeView("search");
  announceUnlocks(result.newIds);
  const query = result.concept || rawQuery;
  workspace.innerHTML = `${sourceRecord ? `<button class="back-button" data-open="${sourceRecord.id}">← 返回《${escapeHtml(sourceRecord.title)}》</button>` : ""}<div class="page-head"><div><p class="eyebrow-dark">SEARCH RESULT</p><h1>检索：${escapeHtml(query)}</h1></div><p>${result.concept ? `找到 ${result.results.length} 条当前有权查看的相关记录。` : "没有识别出这个概念。试试下方建议，或从已发现关键词继续。"}</p></div>
    ${result.results.length ? `<div class="record-grid">${result.results.map((item) => `<button class="record-card ${state.read.includes(item.id) ? "" : "unread"}" data-open="${item.id}"><span class="record-icon">${recordIcon(item.type)}</span><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.type)}</small><code>${item.id}</code></span></button>`).join("")}</div>` : `<div class="empty-state"><span>⌕</span><p>${result.suggestions.length ? "你是不是想找：" : "先阅读已有记录，寻找新的名字、地点、物品或时间。"}</p><div class="chip-cloud" style="justify-content:center">${result.suggestions.map((item) => `<button class="chip${conceptStateClass(item)}" data-search="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join("")}</div></div>`}`;
  workspace.scrollTop = 0;
  queueTutorial("search");
}

function handleConceptClick(rawConcept) {
  const result = engine.collectConcept(state, rawConcept);
  if (!result.collected) return performSearch(rawConcept);
  setState(result.state);
  announceUnlocks(result.newIds);
  $$('[data-search]', workspace).forEach((button) => {
    if (engine.resolveConcept(button.dataset.search) === result.concept) button.classList.add("collected");
  });
  toast(`已收集概念：${result.concept}。再次点击即可检索。`);
}

function renderMap() {
  const presentation = caseData.presentation;
  workspace.innerHTML = `<div class="page-head"><div><p class="eyebrow-dark">${presentation.mapEyebrow}</p><h1>${presentation.mapTitle}</h1></div><p>${presentation.mapBody}</p></div>
    <div class="map-wrap" aria-label="${presentation.mapTitle}示意图">${locations.map((place) => `<button class="room" data-search="${place.name}" style="left:${place.x}%;top:${place.y}%;width:${place.w}%;height:${place.h}%"><span><b>${place.name}</b><small>${place.note}</small></span></button>`).join("")}</div>`;
}

function renderTimeline() {
  const confirmed = facts.filter((fact) => state.confirmedFacts.includes(fact.id));
  workspace.innerHTML = `<div class="page-head"><div><p class="eyebrow-dark">CONFIRMED EVENTS</p><h1>已知时间线</h1></div><p>这里只记录被多条证据互相印证的事实，单只猫的说法不会自动成为结论。</p></div>
    ${confirmed.length ? `<div class="timeline">${confirmed.map((fact) => `<article class="timeline-item"><time>${fact.time}</time><h3>${escapeHtml(fact.title)}</h3><p>${escapeHtml(fact.detail)}</p></article>`).join("")}</div>` : `<div class="empty-state"><span>◷</span>还没有确认事实。先打开记录并交叉核对证词与设备日志。</div>`}`;
}

function renderNotes() {
  const view = investigation();
  const { visibleProfiles } = view;
  workspace.innerHTML = `<div class="page-head"><div><p class="eyebrow-dark">INVESTIGATION NOTES</p><h1>调查笔记</h1></div><p>随着调查深入，档案会补充已经读到的线索。点击编号可重读原文。</p></div>
    <h2>角色档案</h2>
    ${visibleProfiles.length ? `<div class="profile-grid">${visibleProfiles.map(view.profileCard).join("")}</div>` : `<div class="empty-state">阅读家庭群聊后会出现角色档案。</div>`}
    <h2 style="margin-top:32px">已发现概念</h2><div class="chip-cloud">${state.discovered.map((concept) => `<button class="chip${conceptStateClass(concept)}" data-search="${escapeHtml(concept)}">${escapeHtml(concept)}</button>`).join("")}</div>`;
}

function refreshInquiry() {
  if (currentView === "board") workspace.innerHTML = investigation().board();
  if (currentView === "notes") renderNotes();
  const actions = $("#record-inquiry", workspace);
  const item = currentView === "record" && actions && getRecord(currentRecordId);
  if (item && !["系统", "结案"].includes(item.type)) actions.innerHTML = investigation().recordActions(item);
}

function showPanel(html) {
  if (!html) return;
  modalContent.innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $(".close-button", modalContent)?.focus({ preventScroll: true });
}

function followEvidence(id) {
  showPanel(investigation().trace(id));
  $("[data-trace-picker]", modalContent)?.focus({ preventScroll: true });
}

function linkAction(index) {
  return $('[data-edit-link="' + index + '"]', workspace) || $("[data-new-link]", workspace);
}

function talk(id, action, value) {
  const witness = caseData.interviews.find((item) => item.id === id)?.witness;
  if (!witness) return;
  const result = engine.interview(state, id, action, value, investigation().prior(witness));
  if (result.error && $(".form-message", modalContent)) {
    $(".form-message", modalContent).textContent = result.error;
    return;
  }
  setState(result.state);
  refreshInquiry();
  inquiryReturnFocus = $('[data-ask="' + id + '"]', workspace) || $('[data-open="' + id + '"]', workspace);
  showPanel(investigation().conversation(id, result.wrong));
}

function verify(index, base = state) {
  const result = engine.verifyLink(base, index);
  if (result.error) return toast(result.error);
  if (result.review.status === "verified" && !base.proofs.includes(result.review.id)) sound.play("stamp");
  setState(result.state);
  refreshInquiry();
  inquiryReturnFocus = linkAction(index);
  showPanel(investigation().verification(index, result.review));
}

function showMore() {
  showPanel(`<div class="modal-inner"><div class="modal-head"><h2>更多选项</h2><button class="close-button" data-close aria-label="关闭">×</button></div>
    <div class="more-actions"><button class="secondary-button" data-action="tutorial">操作教学</button>
    <button class="secondary-button" data-action="settings">终端设置</button>
    <button class="secondary-button" data-view="extras">猫宅日常</button>
    <button class="secondary-button support-button" data-action="donate">打赏支持 ♡</button></div>
    <p class="modal-intro">${escapeHtml($("#save-status").textContent)}</p></div>`);
}

function showHint() {
  if (currentView === "extras") {
    const hint = $('[data-extra="hint"]', workspace);
    if (hint && !hint.disabled) hint.click();
    else toast("可以在日常里打开线索，或查看这一幕的提示。");
    return;
  }
  if (state.solved) return toast("案件已经结案。辛苦了，调查员！");
  const stageIndex = hintStages.findIndex((stage) => !state.confirmedFacts.includes(stage.until));
  if (stageIndex < 0) return toast("证据已经齐全，可以提交最终推理了。");
  const key = hintStages[stageIndex].until;
  const level = Math.min(state.hints[key] || 0, 2);
  const next = structuredClone(state);
  next.hints[key] = level + 1;
  next.hintCount += 1;
  setState(next);
  const lesson = inlineTutorial("hint", "提示会逐层加强", "同一调查阶段共有方向、关键词和具体操作三层提示。使用提示不会影响结局。");
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">HINT LEVEL ${level + 1} / 3</p><h2>调查提示</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>${lesson}<p style="font-size:1.05rem;line-height:1.8">${hintStages[stageIndex].hints[level]}</p><button class="primary-button" data-close>继续调查</button></div>`;
  modal.showModal();
}

function showHelp() {
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">COMMAND GUIDE</p><h2>终端命令</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>
    <div class="document-body"><p><strong>inbox</strong> 调查首页　<strong>list</strong> 已解锁记录　<strong>open ID</strong> 打开记录</p><p><strong>search 关键词</strong> 检索概念　<strong>profile 名字</strong> 查看角色　<strong>map</strong> 地图</p><p><strong>board</strong> 推理板　<strong>extras</strong> 猫宅日常　<strong>timeline</strong> 时间线　<strong>notes</strong> 笔记　<strong>hint</strong> 提示　<strong>solve</strong> 最终推理　<strong>打赏</strong> 支持作者</p><p>也可直接输入任何名字、地点、时间或物品。所有核心操作都能点击完成。</p></div></div>`;
  modal.showModal();
}

function donationPanel() {
  return `<section class="donation-panel" aria-labelledby="donation-title">
    <p class="donation-kicker">觉得这个故事还不错？</p>
    <h3 id="donation-title">请创作者喝杯奶茶</h3>
    <p>感谢你的喜欢与支持。任选一种方式扫码即可，也可以点开图片后长按识别。</p>
    <div class="donation-grid">
      <figure class="donation-card wechat-pay">
        <a href="./pics/1751788324695_.pic_hd.jpg" target="_blank" rel="noopener" aria-label="打开微信收款码大图">
          <img src="./pics/1751788324695_.pic_hd.jpg" alt="微信收款码" loading="lazy">
        </a>
        <figcaption><b>微信支付</b><small>点击查看大图</small></figcaption>
      </figure>
      <figure class="donation-card alipay">
        <a href="./pics/1761788324696_.pic_hd.jpg" target="_blank" rel="noopener" aria-label="打开支付宝收款码大图">
          <img src="./pics/1761788324696_.pic_hd.jpg" alt="支付宝收款码" loading="lazy">
        </a>
        <figcaption><b>支付宝</b><small>点击查看大图</small></figcaption>
      </figure>
    </div>
  </section>`;
}

function showDonate() {
  modalContent.innerHTML = `<div class="modal-inner donation-modal"><div class="modal-head"><div><p class="eyebrow-dark">SUPPORT THE CREATOR</p><h2>打赏支持</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>${donationPanel()}<button class="secondary-button" data-close>暂时不用</button></div>`;
  modal.showModal();
}

function showSettings() {
  const lesson = inlineTutorial("settings", "按自己的习惯阅读", "字号、音效和减少动画会立即生效。教学开关与重置入口在教学中心，也可以单独重开当前章节。");
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">PREFERENCES</p><h2>终端设置</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>
    ${lesson}
    <label class="setting-row"><span><b>文字大小</b><br><small>立即应用到所有记录</small></span><select id="font-scale"><option value="0.9">较小</option><option value="1">标准</option><option value="1.12">较大</option><option value="1.25">特大</option></select></label>
    <label class="setting-row"><span><b>游戏音效</b><br><small>摸猫、发现线索和解谜时播放短音效</small></span><input id="sound-enabled" type="checkbox" ${save.preferences.settings.soundEnabled ? "checked" : ""}></label>
    <label class="setting-row"><span><b>减少动画</b><br><small>关闭移动与过渡效果</small></span><input id="reduce-motion" type="checkbox" ${save.preferences.settings.reducedMotion ? "checked" : ""}></label>
    <div class="reset-actions"><button class="danger-button" data-action="reset-case">重新开始当前章节</button><button class="danger-button" data-action="reset-all">清除全部章节进度</button></div></div>`;
  modal.showModal();
  $("#font-scale").value = String(save.preferences.settings.fontScale);
}

function showCases() {
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">CASE ARCHIVE</p><h2>选择章节</h2></div><button class="close-button" data-close aria-label="关闭">×</button></div>
    <p class="modal-intro">按顺序结案即可解锁下一章。猫咪会记住你们的谈话，证据和连线仅保存在当前章节。</p>
    <div class="case-picker">${caseCatalog.map((item) => {
      const unlocked = isCaseUnlocked(item, save.cases);
      const progress = save.cases[item.id];
      const status = !unlocked ? "尚未解锁" : progress.solved ? "已结案" : progress.read.length ? "调查中" : "新案件";
      return `<button type="button" class="case-option ${item.id === caseData.id ? "active" : ""}" data-case="${item.id}" ${unlocked ? "" : "disabled"}><span><small>CASE #${item.number} · ${item.duration}</small><b>${item.title}</b><em>${item.subtitle}</em></span><strong>${status}</strong></button>`;
    }).join("")}<button type="button" class="case-option" data-view="extras"><span><small>番外</small><b>猫宅日常</b><em>${extrasInfo().label}</em></span><strong>进入 →</strong></button></div></div>`;
  modal.showModal();
}

function showSolve() {
  const missing = solution.requiredFacts.filter((id) => !state.confirmedFacts.includes(id));
  if (state.solved) return renderRecord("END-01");
  solveOrder = scrambledEvents();
  const lesson = inlineTutorial("solve", "用全部证据完成复盘", "完成对质并核实关键连线，集齐核心事实后再选择答案、排列事件。");
  if (missing.length) {
    const view = investigation();
    const progress = facts.map((fact) => {
      const confirmed = state.confirmedFacts.includes(fact.id);
      const { count, total } = engine.factProgress(state, fact);
      return `<li class="${confirmed ? "confirmed" : ""}">${confirmed ? "✓ " + fact.title : `${fact.question} · ${count} / ${total} 项条件`}</li>`;
    }).join("");
    showPanel(`<div class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">CASE #${caseData.number}</p><h2>结案进度</h2></div><button type="button" class="close-button" data-close aria-label="关闭">×</button></div>${lesson}
      <p>还有 ${missing.length} 项事实需要确认。为了保留悬念，集齐后再展开完整题目和事件卡。</p>
      <ol class="case-checklist">${progress}</ol><div class="inquiry-actions">
      <button class="primary-button" data-view="board">推理板${view.ready ? ` · ${view.ready} 项可继续` : ""}</button>
      <button class="secondary-button" data-view="records">查看记录</button><button class="secondary-button" data-action="hint">提示</button></div></div>`);
    return;
  }
  const questionHtml = solution.questions.map((question, index) => {
    if (question.type === "order") return `<div class="question"><b>${index + 1}. ${question.prompt}</b><div id="event-order" class="event-order"></div></div>`;
    if (question.type === "multiple") return `<div class="question"><b>${index + 1}. ${question.prompt}</b><div class="check-grid">${question.options.map((option) => `<label class="check-option"><input type="checkbox" name="${question.id}" value="${escapeHtml(option)}"> ${escapeHtml(option)}</label>`).join("")}</div></div>`;
    return `<div class="question"><label for="question-${question.id}">${index + 1}. ${question.prompt}</label><select id="question-${question.id}" data-question="${question.id}" required><option value="">请选择</option>${question.options.map((option) => `<option>${escapeHtml(option)}</option>`).join("")}</select></div>`;
  }).join("");
  modalContent.innerHTML = `<form id="solve-form" class="modal-inner"><div class="modal-head"><div><p class="eyebrow-dark">FINAL DEDUCTION</p><h2>提交最终推理</h2></div><button type="button" class="close-button" data-close aria-label="关闭">×</button></div>
    ${lesson}
    ${questionHtml}
    <div id="solve-feedback"></div><button class="primary-button" type="submit">核对证据并结案</button></form>`;
  renderEventOrder();
  modal.showModal();
}

function renderEventOrder() {
  const container = $("#event-order");
  if (!container) return;
  container.innerHTML = solveOrder.map((event, index) => `<div class="event-row"><span>${index + 1}</span><span>${event.text}</span><span class="move-buttons"><button type="button" data-move="up" data-index="${index}" aria-label="向前移动" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-move="down" data-index="${index}" aria-label="向后移动" ${index === solveOrder.length - 1 ? "disabled" : ""}>↓</button></span></div>`).join("");
}

function finishGame() {
  sound.play("closed");
  const presentation = caseData.presentation;
  const unlockedNext = caseCatalog.find((item) => item.unlock.caseId === caseData.id);
  modal.scrollTop = 0;
  modalContent.innerHTML = `<div class="modal-inner ending"><div class="ending-icon">${caseArt(caseData.id, true)}</div><p class="eyebrow-dark">CASE CLOSED</p><h2>${presentation.endingTitle}</h2><blockquote>${presentation.endingQuote}</blockquote>${formatBody(engine.endingText(state, presentation.endingBody))}<p>使用提示：${state.hintCount} 次　·　已读记录：${state.read.length} 条</p>${unlockedNext ? `<p class="chapter-unlocked">新章节已解锁：CASE #${unlockedNext.number}《${unlockedNext.title}》</p>` : `<p class="chapter-unlocked">猫宅日常 · 特别篇 #007 已解锁</p><button class="secondary-button" data-view="extras">查看特别篇</button>`}${donationPanel()}<button class="primary-button" data-close data-open="END-01">阅读完整结案记录</button>${unlockedNext ? `<button class="secondary-button" data-case="${unlockedNext.id}">进入下一章</button>` : ""}</div>`;
}

function handleCommand(raw) {
  const value = raw.trim();
  if (!value) return;
  const next = structuredClone(state);
  next.history.push(value);
  if (next.history.length > 30) next.history.shift();
  setState(next);
  historyIndex = state.history.length;
  commandInput.value = "";
  const [command, ...rest] = value.split(/\s+/);
  const argument = rest.join(" ");
  const normalizedCommand = normalize(command);
  if (["help", "帮助", "?"].includes(normalizedCommand)) return showHelp();
  if (["inbox", "home", "首页"].includes(normalizedCommand)) return setView("inbox");
  if (["list", "记录", "记录库"].includes(normalizedCommand)) return setView("records");
  if (["map", "地图"].includes(normalizedCommand)) return setView("map");
  if (["timeline", "时间线"].includes(normalizedCommand)) return setView("timeline");
  if (["notes", "笔记"].includes(normalizedCommand)) return setView("notes");
  if (["board", "推理板", "对质", "连线"].includes(normalizedCommand)) return setView("board");
  if (["extras", "日常", "番外"].includes(normalizedCommand)) return setView("extras");
  if (["hint", "提示"].includes(normalizedCommand)) return showHint();
  if (["solve", "推理", "结案"].includes(normalizedCommand)) return showSolve();
  if (["donate", "support", "打赏", "赞助", "支持"].includes(normalizedCommand)) return showDonate();
  if (["open", "打开"].includes(normalizedCommand)) return renderRecord(argument.toUpperCase());
  if (["search", "搜索", "检索"].includes(normalizedCommand)) return performSearch(argument);
  if (["profile", "档案"].includes(normalizedCommand)) { setView("notes"); return; }
  performSearch(value);
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.tutorialNext !== undefined && tutorialSession) {
    const steps = tutorials[tutorialSession.topic];
    if (tutorialSession.index === steps.length - 1) finishTutorial(tutorialSession.topic, "本节教学已完成，可在“教学”中随时重看。");
    else { tutorialSession.index += 1; renderTutorialStep(); }
    return;
  }
  if (target.dataset.tutorialPrev !== undefined && tutorialSession) {
    tutorialSession.index = Math.max(0, tutorialSession.index - 1);
    renderTutorialStep();
    return;
  }
  if (target.dataset.tutorialDismiss !== undefined && tutorialSession) {
    save.preferences.tutorial.automatic = false;
    finishTutorial(tutorialSession.topic, "已关闭自动教学，随时可从教学中心重看。");
    return;
  }
  if (target.dataset.tutorialSkip !== undefined && tutorialSession) {
    finishTutorial(tutorialSession.topic, "已跳过本节教学。");
    return;
  }
  if (target.dataset.tutorialStart) {
    const topic = target.dataset.tutorialStart;
    const topicViews = { home: "inbox", records: "records", map: "map", timeline: "timeline", notes: "notes", board: "board" };
    modal.close();
    if (topicViews[topic]) setView(topicViews[topic]);
    clearTimeout(tutorialTimer);
    setTimeout(() => startTutorial(topic, true), 80);
    return;
  }
  if (target.dataset.puzzleMove) {
    const card = target.closest("[data-puzzle-card]");
    const container = card?.parentElement;
    if (!card || !container) return;
    const cards = [...container.children];
    const index = cards.indexOf(card);
    const sibling = target.dataset.puzzleMove === "up" ? cards[index - 1] : cards[index + 1];
    if (!sibling) return;
    if (target.dataset.puzzleMove === "up") container.insertBefore(card, sibling);
    else container.insertBefore(sibling, card);
    [...container.children].forEach((entry, entryIndex, entries) => {
      entry.querySelector('[data-puzzle-move="up"]').disabled = entryIndex === 0;
      entry.querySelector('[data-puzzle-move="down"]').disabled = entryIndex === entries.length - 1;
    });
    return;
  }
  if (target.dataset.view) return setView(target.dataset.view);
  if (target.dataset.action === "more") return showMore();
  if (target.dataset.ask) return showPanel(investigation().conversation(target.dataset.ask));
  if (target.dataset.apologize) return talk(target.dataset.apologize, "apologize");
  if (target.dataset.reply) return talk(target.dataset.id, "choose", target.dataset.reply);
  if (target.dataset.trace !== undefined) return followEvidence(target.dataset.trace);
  if (target.dataset.newLink !== undefined) return showPanel(investigation().editor(-1, target.dataset.newLink));
  if (target.dataset.editLink !== undefined) return showPanel(investigation().editor(Number(target.dataset.editLink)));
  if (target.dataset.verify !== undefined) return verify(Number(target.dataset.verify));
  if (target.dataset.removeLink !== undefined) {
    if (window.confirm("删除这条连线和个人猜想？已核实的事实会保留。")) {
      const index = Number(target.dataset.removeLink);
      setState(engine.removeLink(state, index).state);
      refreshInquiry();
      linkAction(Math.min(index, state.board.length - 1))?.focus();
    }
    return;
  }
  if (target.dataset.case) {
    const nextCase = casesById.get(target.dataset.case);
    if (!nextCase || !isCaseUnlocked(nextCase, save.cases)) return;
    activateCase(nextCase.id);
    toast(`已进入 CASE #${caseData.number}《${caseData.title}》。`);
    return;
  }
  if (target.dataset.open) {
    if (modal.open) modal.close();
    renderRecord(target.dataset.open);
  }
  if (target.dataset.search) handleConceptClick(target.dataset.search);
  if (target.dataset.filter) { currentFilter = target.dataset.filter; renderRecords(); }
  if (target.dataset.close !== undefined) modal.close();
  if (target.dataset.action === "home") setView("inbox");
  if (target.dataset.action === "sound") return setSound(!save.preferences.settings.soundEnabled);
  if (target.dataset.action === "hint") showHint();
  if (target.dataset.action === "cases") showCases();
  if (target.dataset.action === "donate") showDonate();
  if (target.dataset.action === "tutorial") showTutorialCenter();
  if (target.dataset.action === "settings") showSettings();
  if (target.dataset.action === "solve") showSolve();
  if (target.dataset.action === "reset-tutorial") {
    save.preferences.tutorial.seen = [];
    persist();
    modal.close();
    setView("inbox");
    toast("教学进度已重置，将重新显示首次教学。");
  }
  if (target.dataset.action === "reset-case") {
    if (window.confirm(`重新开始《${caseData.title}》会移除本章证据、连线和猜想。已解锁章节、猫咪印象与日常进度会保留。确定吗？`)) {
      save = resetCase(save, caseData.id, engine);
      activateCase(caseData.id);
      toast("当前章节已重新开始。");
    }
  }
  if (target.dataset.action === "reset-all") {
    if (window.confirm("确定清除全部主案、猫咪印象和日常进度吗？此操作无法撤销。")) {
      const { soundEnabled } = save.preferences.settings;
      save = createSave(engines);
      save.preferences.settings.soundEnabled = soundEnabled;
      activateCase("case-001");
      toast("全部章节进度已清除。");
    }
  }
  if (target.dataset.move) {
    const index = Number(target.dataset.index);
    const destination = target.dataset.move === "up" ? index - 1 : index + 1;
    [solveOrder[index], solveOrder[destination]] = [solveOrder[destination], solveOrder[index]];
    renderEventOrder();
  }
});

$("#command-form").addEventListener("submit", (event) => { event.preventDefault(); handleCommand(commandInput.value); });
workspace.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-puzzle]");
  if (!form) return;
  event.preventDefault();
  const item = getRecord(form.dataset.puzzle);
  const puzzle = item?.puzzle;
  let answer = form.elements.answer?.value ?? "";
  if (puzzle?.type === "order") answer = [...form.querySelectorAll("[data-puzzle-card]")].map((card) => card.dataset.puzzleCard).join("");
  if (!puzzle || normalize(answer) !== normalize(puzzle.answer)) {
    form.parentElement.querySelector(".puzzle-feedback").textContent = puzzle?.error || (puzzle?.type ? "答案不对，请重新核对题面线索。" : "密码不对。先核对四个图案代表的数字，再检查输入顺序。");
    if (form.elements.answer?.select) form.elements.answer.select();
    return;
  }
  const success = puzzle.success;
  performSearch(puzzle.answer);
  toast(success);
});
commandInput.addEventListener("keydown", (event) => {
  if (event.key === "ArrowUp" && state.history.length) { event.preventDefault(); historyIndex = Math.max(0, historyIndex - 1); commandInput.value = state.history[historyIndex] || ""; }
  if (event.key === "ArrowDown" && state.history.length) { event.preventDefault(); historyIndex = Math.min(state.history.length, historyIndex + 1); commandInput.value = state.history[historyIndex] || ""; }
});
document.addEventListener("keydown", (event) => {
  if (tutorialSession && event.key === "Tab") {
    const controls = $$('button:not([hidden]):not([disabled])', tutorialCard);
    const nextIndex = (controls.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
    event.preventDefault();
    controls[nextIndex].focus();
    return;
  }
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const editing = event.target.matches?.("input, textarea, select") || event.target.isContentEditable;
  if (event.key === "/" && !editing && !modal.open && !tutorialSession && currentView !== "extras") { event.preventDefault(); commandInput.focus(); }
  if ((event.key === "h" || event.key === "H") && !editing && !modal.open && !tutorialSession) showHint();
  if (event.key === "Escape" && tutorialSession) finishTutorial(tutorialSession.topic, "已跳过本节教学。");
  else if (event.key === "Escape" && modal.open) modal.close();
});
window.addEventListener("resize", positionTutorial);
modal.addEventListener("close", () => {
  if (modal.open) return;
  // A refreshed board replaces the button that opened the dialog.
  const focus = inquiryReturnFocus;
  inquiryReturnFocus = null;
  if (focus?.isConnected && (document.activeElement === document.body || modal.contains(document.activeElement))) focus.focus();
});
modal.addEventListener("click", (event) => { if (event.target === modal) modal.close(); });
modal.addEventListener("change", (event) => {
  if (event.target.matches("[data-trace-picker]")) return followEvidence(event.target.value);
  if (event.target.matches("[data-evidence]")) {
    event.target.closest("label").nextElementSibling.innerHTML = investigation().preview(event.target.value);
    return;
  }
  if (event.target.id === "font-scale") save.preferences.settings.fontScale = Number(event.target.value);
  if (event.target.id === "sound-enabled") return setSound(event.target.checked);
  if (event.target.id === "reduce-motion") save.preferences.settings.reducedMotion = event.target.checked;
  if (event.target.id === "automatic-tutorial") save.preferences.tutorial.automatic = event.target.checked;
  persist();
  updateChrome();
});
modal.addEventListener("submit", (event) => {
  const form = event.target;
  event.preventDefault();
  if (form.id === "interview-form") return talk(form.dataset.id, "present", form.elements.evidence.value);
  if (form.id === "link-form") {
    const result = engine.putLink(state, Object.fromEntries(new FormData(form)), Number(form.dataset.index));
    if (result.error) {
      const message = $(".form-message", form);
      message.textContent = result.error;
      if (result.duplicate !== undefined) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "text-button";
        edit.dataset.editLink = result.duplicate;
        edit.textContent = "编辑原连线";
        message.append(edit);
      }
      return;
    }
    if (event.submitter?.value === "verify") return verify(result.index, result.state);
    setState(result.state);
    refreshInquiry();
    modal.close();
    linkAction(result.index)?.focus();
    toast("连线已保存。可以在推理板上查看和核实。");
    return;
  }
  if (form.id !== "solve-form" || !solution.requiredFacts.every((id) => state.confirmedFacts.includes(id))) return;
  const answer = Object.fromEntries(solution.questions.map((question) => {
    if (question.type === "single") return [question.id, $(`[data-question="${question.id}"]`).value];
    if (question.type === "multiple") return [question.id, $$(`input[name="${question.id}"]:checked`).map((input) => input.value)];
    return [question.id, solveOrder.map((item) => item.id)];
  }));
  const result = validateSolution(solution, answer);
  if (!result.correct) {
    $("#solve-feedback").innerHTML = `<div class="solve-feedback"><b>还有矛盾：</b><ul>${result.errors.map((error) => `<li>${escapeHtml(error)}</li>`).join("")}</ul></div>`;
    return;
  }
  const next = structuredClone(state);
  next.solved = true;
  next.wasSolved = true;
  next.solvedAt = Date.now();
  setState(engine.recompute(next));
  if (currentView === "inbox") renderHome();
  finishGame();
});

updateChrome();
setView(state.solved ? "inbox" : currentView);
