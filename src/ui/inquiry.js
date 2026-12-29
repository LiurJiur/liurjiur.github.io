import { residentName } from "../content/residents.js";
import { noteLimit, previousMood, profileNotes, proofStatus, relations, reviewLink } from "../engine/inquiry.js";
import { avatar } from "../extras/avatars.js";
import { escapeHtml } from "./format.js";

const readyPhases = new Set(["ready", "paused", "choice"]);
const statusLabels = { waiting: "找线索", ready: "可对质", paused: "等你回应", choice: "等你回应", done: "已对质" };
const relationshipCaptions = {
  happy: "记得你上次认真听完了证词，愿意多说几句。",
  wary: "还记着上次的小误会，需要一点耐心。",
};

export function inquiryView(catalog, chapter, engine, cases) {
  const state = cases[chapter.id];
  const { proof, interviews } = chapter;
  const record = (id) => chapter.records.find((item) => item.id === id);
  const prior = (name) => previousMood(catalog, cases, chapter.id, name);
  const phase = (item) => engine.interviewStatus(state, item.id, prior(item.witness));
  const linkPhase = proofStatus(chapter, state);
  const available = interviews.filter((item) => phase(item) !== "hidden");
  // Saves created before the staged profiles can lack a speaker's keyword.
  const visibleProfiles = chapter.profiles.filter((profile) =>
    state.discovered.includes(profile.name) || profileNotes(profile, state).length > 0);
  const ready = available.filter((item) => readyPhases.has(phase(item)) || (phase(item) === "done" && !state.read.includes(item.id))).length
    + Number(linkPhase === "ready");
  const recordButton = (id) => `<button type="button" data-open="${id}" class="link-record"><small>${id}</small><b>${escapeHtml(record(id).title)}</b></button>`;

  function relationship(name) {
    const current = interviews.find((item) => residentName(item.witness) === residentName(name) && phase(item) === "done");
    const mood = state.impressions[residentName(name)] || prior(name);
    const currentLabel = mood === "happy" ? "这次谈话让你们更亲近了。" : mood === "wary" ? "还是有点在意刚才的事。" : "";
    return { mood, detail: current ? currentLabel : relationshipCaptions[mood] || "" };
  }

  function profileCard(profile) {
    const notes = profileNotes(profile, state);
    const { mood, detail } = relationship(profile.name);
    const item = available.find((entry) => entry.witness === profile.name);
    return `<article class="profile-card">
      <span class="profile-avatar">${avatar(profile.name, mood)}</span><span><h3>${profile.name}</h3><small>${profile.role}</small></span>
      <p>${profile.detail}</p>
      ${detail ? `<p class="memory-tag">${detail}</p>` : ""}
      ${notes.length ? `<ul class="profile-notes">${notes.map((entry) => `<li><button data-open="${entry.record}">${entry.record}</button> ${entry.text}</li>`).join("")}</ul>` : ""}
      ${item && phase(item) !== "waiting" ? interviewButton(item) : ""}
    </article>`;
  }

  function interviewButton(item) {
    const status = phase(item);
    if (status === "done" && !state.read.includes(item.id)) return `<button type="button" class="primary-button" data-open="${item.id}">读新证词</button>`;
    const label = { ready: "出示证据", paused: "解释一下", choice: "回应请求", done: "回看对话" };
    return `<button type="button" class="${status === "done" ? "secondary" : "primary"}-button" data-ask="${item.id}">${label[status]}</button>`;
  }

  function interviewCard(item) {
    const status = phase(item);
    const mood = status === "paused" ? "wary" : status === "ready" ? "curious" : relationship(item.witness).mood;
    return `<article class="case-task status-${status}">
      <span class="witness-face">${avatar(item.witness, mood)}</span>
      <div><small>${statusLabels[status]} · ${item.source}</small><h3>${item.witness}</h3>
        <p>${status === "waiting" ? item.lead : `“${item.quote}”`}</p></div>
      ${status === "waiting" ? `<button class="secondary-button" data-open="${item.source}">查看原话</button>` : interviewButton(item)}
    </article>`;
  }

  function proofCard() {
    if (linkPhase === "hidden") return "";
    const done = linkPhase === "done";
    const saved = state.board.findIndex((entry) => reviewLink(chapter, state, entry)?.id === proof.id);
    return `<article class="case-task proof-task status-${linkPhase}">
      <span class="thread-mark" aria-hidden="true">●─●</span>
      <div><small>${done ? "已核实" : linkPhase === "ready" ? "待核实" : "找线索"} · 关键连线</small><h3>${proof.title}</h3>
      <p>${done ? proof.finding : linkPhase === "ready" ? proof.prompt : proof.lead}</p></div>
      ${linkPhase === "ready" ? (saved >= 0
        ? `<button class="primary-button" data-verify="${saved}">核实连线</button>`
        : `<button class="primary-button" data-new-link="">建立连线</button>`) : ""}
    </article>`;
  }

  function recordActions(item) {
    const memory = chapter.memories?.[item.id];
    const mood = memory ? prior(memory.witness) : "neutral";
    const aside = memory?.[mood] ? `<aside class="witness-note"><span class="witness-face">${avatar(memory.witness, mood)}</span>
      <div><b>${memory.witness} 记得你</b><p>${memory[mood]}</p>${memory.hint && mood === "happy" ? `<button data-search="${memory.hint}" class="chip">${memory.hint}</button>` : ""}</div></aside>` : "";
    const relevant = available.filter((question) => {
      if (question.id === item.id || question.source === item.id) return true;
      return readyPhases.has(phase(question)) && (question.evidence === item.id
        || record(question.id).unlock.flat().includes(`READ:${item.id}`));
    });
    const relates = [proof.left, proof.right].includes(item.id);
    return `${aside}${relevant.map(interviewCard).join("")}${relates ? proofCard() : ""}
      <div class="record-tools">
        <button class="secondary-button" data-new-link="${item.id}">＋ 用这条记录连线</button>
        <button class="text-button" data-view="board">推理板${ready ? ` · ${ready} 项可继续` : ""} →</button>
      </div>`;
  }

  function linkCard(link, index) {
    const review = reviewLink(chapter, state, link);
    const verified = review.status === "verified";
    return `<article class="board-link ${verified ? "verified" : ""}">
      <div class="link-pair">${recordButton(link.left)}<span class="thread"><b>${link.relation}</b></span>${recordButton(link.right)}</div>
      ${link.note ? `<p class="board-note"><b>我的猜想</b> ${escapeHtml(link.note)}</p>` : ""}
      ${verified ? `<p class="link-finding"><b>✓ 关系已核实</b> ${review.feedback}</p>` : ""}
      <div class="link-tools">
        ${!verified ? `<button class="secondary-button" data-verify="${index}">核实关系</button>` : ""}
        <button class="text-button" data-edit-link="${index}">编辑</button><button class="text-button" data-remove-link="${index}">删除</button>
      </div>
    </article>`;
  }

  // Derive the map solely from the player's links. An answer key must never
  // suggest a missing record or mark an untested hypothesis as true.
  function trace(start) {
    const neighbors = new Map();
    for (const link of state.board) {
      for (const id of [link.left, link.right]) {
        if (!neighbors.has(id)) neighbors.set(id, []);
        neighbors.get(id).push(link);
      }
    }
    const ids = [...neighbors.keys()].sort((a, b) => neighbors.get(b).length - neighbors.get(a).length);
    const root = start || ids[0];
    if (!neighbors.has(root)) return "";
    const branches = neighbors.get(root).map((link) => {
      const other = link.left === root ? link.right : link.left;
      const verified = reviewLink(chapter, state, link).status === "verified";
      return `<li class="trace-branch ${verified ? "verified" : ""}">
        <span class="trace-relation">${link.relation}<small>${verified ? "已核实" : "猜想"}</small></span>
        <button type="button" class="link-record" data-trace="${other}">
          <small>${other} · ${neighbors.get(other).length} 条线</small><b>${escapeHtml(record(other).title)}</b>
        </button>
        ${link.note ? `<p class="trace-note">我的猜想　${escapeHtml(link.note)}</p>` : ""}
      </li>`;
    });
    return `<div class="modal-inner inquiry-modal">${dialogHead("CASE #" + chapter.number, "沿线追查")}
      <label class="evidence-field">从哪份记录出发？
        <select data-trace-picker>${ids.map((id) => `<option value="${id}" ${id === root ? "selected" : ""}>${id} · ${escapeHtml(record(id).title)}</option>`).join("")}</select>
      </label>
      <p class="trace-help">点相连的记录继续查。虚线是猜想，实线已核实。</p>
      <div class="trace-map">
        <div class="trace-source"><small>${root} · ${branches.length} 条连线</small><b>${escapeHtml(record(root).title)}</b>
          <div class="evidence-preview">${preview(root, false)}</div></div>
        <ul>${branches.join("")}</ul>
      </div>
      <button type="button" class="primary-button" data-new-link="${root}">＋ 从这份记录连线</button>
    </div>`;
  }

  function board() {
    const tasks = available.filter((item) => phase(item) !== "done" || !state.read.includes(item.id));
    const history = available.filter((item) => phase(item) === "done" && state.read.includes(item.id));
    const pending = tasks.length || ["ready", "waiting"].includes(linkPhase);
    const progress = history.length + Number(linkPhase === "done");
    return `<div class="page-head"><div><p class="eyebrow-dark">CASE #${chapter.number} / EVIDENCE</p><h1>推理板</h1></div>
      <button class="primary-button" data-new-link="">＋ 新建连线</button></div>
      <section class="board-section"><div class="board-heading"><h2>当面对质与核实</h2><span>${ready ? `${ready} 项可继续` : `已完成 ${progress} / ${interviews.length + 1} 项`}</span></div>
      ${pending ? `${tasks.map(interviewCard).join("")}${linkPhase !== "done" ? proofCard() : ""}`
        : `<div class="board-empty"><p>${history.length === interviews.length && linkPhase === "done" ? "已核实关键连线，也听完了大家的补充说明。" : progress ? "暂时没有能继续的对质。回记录库找一份新证词，或点提示寻找下一条线索。" : "先读一份证词，再找能证实或推翻它的记录。这里会出现可以追问的猫和需要你核实的关系。"}</p><button class="secondary-button" data-view="records">打开记录库</button></div>`}
      ${history.length || linkPhase === "done" ? `<details class="board-archive"><summary>已完成的调查 · ${history.length + Number(linkPhase === "done")}</summary>${history.map(interviewCard).join("")}${linkPhase === "done" ? proofCard() : ""}</details>` : ""}</section>
      <section class="board-section"><div class="board-heading"><h2>我的连线 · ${state.board.length}</h2>
        ${state.board.length ? '<button type="button" class="trace-button" data-trace="">沿线追查 ↗</button>' : ""}
        <button class="text-button" data-new-link="">＋ 添加</button></div>
        ${state.board.map(linkCard).join("") || `<div class="board-empty blank-board"><span class="twine" aria-hidden="true"><svg viewBox="0 0 105 56" fill="none" stroke="#8d634b" stroke-width="1.8"><rect x="6" y="9" width="32" height="40" rx="4" transform="rotate(-8 22 29)" fill="#fffdf5"/><rect x="68" y="9" width="32" height="40" rx="4" transform="rotate(7 84 29)" fill="#fffdf5"/><path d="m13 29 16-2m-15 9 10-2m51-7 17 2m-18 4 12 2"/><path class="draw-thread" stroke="#b8482b" d="M20 12Q52 35 85 12"/><circle cx="20" cy="12" r="4" fill="#ef7946"/><circle cx="85" cy="12" r="4" fill="#ef7946"/></svg></span><p>可以自由连接任意两份已读记录，写下猜想。核实时只判断证据关系，笔记始终属于你。</p></div>`}
      </section>`;
  }

  function picker(name, label, selected = "", omit = "") {
    const options = [...state.read].reverse().filter((id) => id !== omit);
    return `<label class="evidence-field">${label}<select required name="${name}" data-evidence>
      <option value="">选择已读记录</option>${options.map((id) => `<option value="${id}" ${selected === id ? "selected" : ""}>${id} · ${escapeHtml(record(id).title)}</option>`).join("")}
    </select></label><div class="evidence-preview">${preview(selected)}</div>`;
  }

  const documentText = (item) => item.id === "END-01" ? engine.endingText(state, item.body) : item.body;

  function preview(id, showTitle = true) {
    if (!id || !state.read.includes(id)) return "";
    const item = record(id);
    const body = documentText(item).trim().replace(/[\[\]*]/g, "");
    const label = showTitle ? `重读《${escapeHtml(item.title)}》` : "重读这条记录";
    return `<details><summary>${label}</summary><p>${escapeHtml(body)}</p></details>`;
  }

  function dialogHead(kicker, title) {
    return `<div class="modal-head"><div><p class="eyebrow-dark">${kicker}</p><h2>${title}</h2></div><button type="button" class="close-button" data-close aria-label="关闭">×</button></div>`;
  }

  function editor(index, left) {
    const draft = state.board[index] || { left, right: "", note: "", relation: "" };
    const key = linkPhase === "ready" ? `<p class="editor-prompt"><b>关键连线 · ${proof.title}</b><br>${proof.prompt}</p>` : "";
    return `<div class="modal-inner inquiry-modal">${dialogHead("EVIDENCE / LINK", index < 0 ? "建立连线" : "编辑连线")}
      ${state.read.length < 2 ? `<p>至少读过两份记录才能连线。先找一份和当前线索有关的证词或日志。</p><button class="secondary-button" data-view="records">选读记录</button>` :
        `${key}<form id="link-form" data-index="${index}">
          ${picker("left", "记录 A", draft.left)}${picker("right", "记录 B", draft.right)}
          <fieldset class="relation-field"><legend>两份记录有什么关系？</legend>${relations.map((value) => `<label><input name="relation" type="radio" required value="${value}" ${value === draft.relation ? "checked" : ""}>${value}</label>`).join("")}</fieldset>
          <small class="relation-guide">互相支持选印证，无法同时成立选矛盾，只能说明有联系选关联。核实时只检查记录关系。</small>
          <label class="evidence-field">我的猜想（选填）<textarea name="note" rows="2" maxlength="${noteLimit}" placeholder="记录一条你觉得可疑的细节">${escapeHtml(draft.note)}</textarea></label>
          <p class="form-message" role="status"></p><div class="inquiry-actions"><button class="primary-button" value="verify">保存并核实</button><button class="secondary-button" value="save">只保存</button></div>
        </form>`}
      </div>`;
  }

  function verification(index, review) {
    const success = review.status === "verified";
    const link = state.board[index];
    const item = interviews.find((entry) => entry.id === review.id);
    const followUp = item && readyPhases.has(phase(item)) ? interviewButton(item) : "";
    const fact = review.id === proof.id && chapter.facts.find((entry) => entry.id === proof.id);
    const nextStep = fact && success ? (state.confirmedFacts.includes(fact.id)
      ? `<p class="link-finding">已写入时间线 · ${fact.title}</p>`
      : `<p class="link-finding">关系已保存。还需要补读旁证，才能写入时间线。</p>`) : "";
    return `<div class="modal-inner inquiry-modal review-result${success ? " verified" : ""}">${dialogHead("EVIDENCE / REVIEW", success ? "关系已核实" : "猜想已保存")}
      <div class="link-pair">${recordButton(link.left)}<span class="thread"><b>${link.relation}</b></span>${recordButton(link.right)}</div>
      ${success ? '<span class="review-seal" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17" stroke-width="2"/><path d="m11 20 6 6 12-13" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></svg></span>' : ""}
      <p>${review.feedback}</p>${nextStep}
      <div class="inquiry-actions">${followUp}${success ? "" : `<button class="primary-button" data-edit-link="${index}">调整连线</button>`}<button class="secondary-button" data-view="board">查看推理板</button></div></div>`;
  }

  function conversation(id, wrong = false) {
    const item = interviews.find((entry) => entry.id === id);
    if (!item || !available.includes(item)) return "";
    const status = phase(item);
    const memo = state.interviews[id] || {};
    const choice = item.choices?.find((entry) => entry.id === memo.choice);
    const mood = status === "paused" || wrong ? "wary" : status === "done" ? relationship(item.witness).mood : "curious";
    let body = "";
    if (status === "waiting") body = `<p>${item.lead}</p><button class="secondary-button" data-view="records">找线索</button>`;
    if (status === "paused") body = `<p>“${prior(item.witness) === "wary" ? "上次的事我还记得……这次你会先听我说吗？" : "你已经猜错两次了。我有点不想说了。"}”</p>
      <button class="primary-button" data-apologize="${id}">对不起，我会先核对记录</button>`;
    if (status === "ready") body = `<form id="interview-form" data-id="${id}">
      ${wrong ? `<p class="reply-error" role="status">“${item.wrong}”</p>` : memo.apologized ? "<p>“好，那我们重新开始吧。”</p>" : ""}
      <p class="editor-prompt">${item.prompt}</p>${picker("evidence", "选择要出示的证据", "", item.source)}
      <p class="form-message" role="status"></p><button class="primary-button">出示并追问</button></form>`;
    if (status === "choice" || status === "done") body = memo.migrated
      ? "<p>上次调查已经拿到证词。旧档案里没有保存当时的谈话。</p>"
      : `<p class="shown-evidence">你出示了 ${record(item.evidence).title}</p><p>“${item.reply}”</p>${choice ? `<p class="shown-evidence">你选择了 ${choice.text}</p><p>“${choice.reply}”</p>` : ""}`;
    if (status === "choice") body += `<div class="inquiry-actions">${item.choices.map((option) => `<button class="secondary-button" data-reply="${option.id}" data-id="${id}">${option.text}</button>`).join("")}</div>`;
    if (status === "done") body += `<div class="inquiry-actions"><button class="primary-button" data-open="${id}">${state.read.includes(id) ? "重读证词" : "阅读补充证词"}</button><button class="secondary-button" data-view="board">查看推理板</button></div>`;
    return `<div class="modal-inner inquiry-modal conversation" data-mood="${mood}">${dialogHead("INTERVIEW / " + item.source, "和" + item.witness + "对质")}
      <div class="witness-note"><span class="witness-face">${avatar(item.witness, mood)}</span><div><b>${item.witness}的原话</b><p>“${item.quote}”</p></div></div>${body}</div>`;
  }

  return { board, trace, conversation, editor, verification, phase, prior, ready, visibleProfiles, profileCard, recordActions, relationship, preview, documentText };
}
