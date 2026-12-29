import { avatar } from "./avatars.js";
import { cover, familyPhoto, icon, sealName } from "./art.js";
import { extrasSummary, isReady } from "./engine.js";
import { dailies, special } from "./stories.js";

// All text comes from the story catalog. Values from saves only select
// catalog entries, and the passphrase field is never echoed in the markup.
function portrait(name, mood) {
  return `<span class="extra-portrait">${avatar(name, mood)}</span>`;
}

function progressLabel(story, run) {
  if (run.step === story.stages.length) return "查看明信片";
  if (run.step || run.read.length || run.selected.length) return `继续 · ${run.step + 1}/${story.stages.length}`;
  return "开始调查";
}

function progressBar(story, run) {
  return `<span class="extra-steps" aria-label="已完成 ${run.step} 页，共 ${story.stages.length} 页">${story.stages.map((_, index) => `<i class="${index < run.step ? "done" : index === run.step ? "here" : ""}"></i>`).join("")}</span>`;
}

function nightLetter(run, unlocked) {
  return `<section class="extra-night">
    ${cover(special.id)}
    <div class="extra-letter">
      <span class="extra-kicker">${unlocked ? "CASE #007  /  联动特别篇" : "K-7  /  未拆的夜间来信"}</span>
      ${unlocked ? `
        <h2>${special.title}</h2>
        <p>${special.teaser} · ${special.duration}</p>
        <button type="button" class="extra-primary" data-extra="open" value="${special.id}">${progressLabel(special, run)} →</button>
      ` : `
        <h2>有一封信寄到了第七站</h2>
        <p>完成三个主案即可拆信。也可以提前输入《角色逃脱》第七章的四字口令。</p>
        <form class="extra-unlock" autocomplete="off">
          <input name="phrase" aria-label="四字口令" placeholder="四字口令" maxlength="16" required/>
          <button class="extra-primary" type="submit">拆信</button>
        </form>
        <p class="extra-feedback" role="status"></p>`}
    </div>
  </section>`;
}

export function hub(state, cases) {
  const { count, total, unlocked } = extrasSummary(state, cases);
  const replaying = [...dailies, special].filter(({ id, stages }) =>
    state.runs[id].completed && state.runs[id].step < stages.length
  );
  return `
    <div class="extra-top">
      <button type="button" class="extra-link" data-extra="exit">← 返回主案</button>
      <span class="extra-count">已收下 ${count} / ${total} 张日常明信片</span>
    </div>
    <header class="extra-head">
      <h1 tabindex="-1">猫宅日常</h1>
      <p>任选一件小事，每件都会单独保存进度。</p>
    </header>
    <div class="extra-shelf">${dailies.map((story) => {
      const run = state.runs[story.id];
      return `<button type="button" class="extra-card" data-extra="open" value="${story.id}">
        ${cover(story.id, run.completed)}
        <span class="extra-card-copy">
          <span class="extra-kicker">${story.time} · ${story.duration}</span>
          <strong>${story.title}</strong>
          <span>${story.teaser}</span>
        </span>
        <span class="extra-card-cta">${progressLabel(story, run)} <span aria-hidden="true">→</span></span>
      </button>`;
    }).join("")}</div>
    ${nightLetter(state.runs[special.id], unlocked)}
    ${replaying.map((story) => `<details class="extra-review">
      <summary>重看明信片 · ${story.title}</summary>${postcard(story, true)}
    </details>`).join("")}`;
}

function sceneHeader(story, run) {
  const specialCase = story === special;
  return `<div class="extra-top">
    <button type="button" class="extra-link" data-extra="hub">← 猫宅日常</button>
    ${progressBar(story, run)}
  </div>
  <header class="extra-head ${specialCase ? "extra-dark" : ""}">
    <div>
      <span class="extra-kicker">${specialCase ? "CASE #007" : "日常 " + story.number} · ${story.title}</span>
      <h1 tabindex="-1">${story.stages[run.step]?.title || (specialCase ? "六张回家票" : "收到一张明信片")}</h1>
    </div>
    ${specialCase && run.step === 2 ? familyPhoto(true) : ""}
  </header>`;
}

function conversation(stage, relationship) {
  const { speaker, mood, line } = stage;
  const past = relationship?.(speaker)?.mood;
  const greeting = past === "happy" ? "还是你来啦！" : past === "wary" ? "这次先听我说完，好吗？" : "";
  return `<div class="extra-talk">
    ${portrait(speaker, greeting ? past : mood)}
    <div><b>${speaker}</b><p>${greeting}${line}</p></div>
  </div>`;
}

function cluesPanel(stage, run, folded) {
  return `<section class="extra-clues">
    <div class="extra-section-title"><h2>点开线索</h2><span>已读 ${run.read.length} / ${stage.clues.length}</span></div>
    ${stage.clues.map((clue, i) => {
      const read = run.read.includes(i);
      const open = read && !folded.has(i);
      return `<article>
        <button type="button" data-extra="read" value="${i}" aria-expanded="${open}">
          <span class="extra-clue-mark ${read ? "seen" : ""}">${read ? "✓" : i + 1}</span>
          <b>${clue.title}</b><span aria-hidden="true">${open ? "−" : "+"}</span>
        </button>
        ${open ? `<p>${clue.body}</p>` : ""}
      </article>`;
    }).join("")}
  </section>`;
}

function pathGrid(stage, selected) {
  const path = [stage.start, ...selected];
  const cells = stage.options.map((option) => {
    const number = path.indexOf(option.id);
    const mark = number >= 0 ? (number === 0 ? "起" : number) : "";
    const occupied = number >= 0;
    const state = occupied ? "visited" : option.label === "K-7" ? "station" : option.label === "红球" ? "goal" : option.label.endsWith("铃") ? "bell" : "";
    const symbol = state === "station" ? "×" : state === "goal" ? "●" : state === "bell" ? "♪" : "·";
    return `<button type="button" data-extra="pick" value="${option.id}" class="${state}"
      aria-pressed="${occupied}" aria-label="${option.label}，第 ${Math.floor(Number(option.id) / 4) + 1} 行，第 ${Number(option.id) % 4 + 1} 列${mark ? "，" + mark : ""}">
      <i aria-hidden="true">${mark || symbol}</i>${option.label}
    </button>`;
  }).join("");
  return `<div class="extra-track">${cells}</div>`;
}

function optionText(option, kind, index) {
  if (kind === "ticket") {
    return `${portrait(option.character)}<span class="extra-ticket-holder">0${index + 1} · ${option.label}</span>
      <span class="extra-seals">${option.seals.map((key) => `<span>${icon(key)}${sealName[key]}</span>`).join("")}</span>`;
  }
  const mark = option.character ? portrait(option.character) : icon(option.id);
  return `${mark}<span>${option.label}${option.weight ? `<small>${(option.weight / 10).toFixed(1)} 公斤</small>` : ""}</span>`;
}

function optionGrid(stage, selected) {
  if (stage.kind === "path") return pathGrid(stage, selected);
  return `<div class="extra-options extra-${stage.kind}">${stage.options.map((option, index) => {
    const checked = selected.includes(option.id);
    const badge = stage.kind === "sequence" ? "" : ` aria-pressed="${checked}"`;
    return `<button type="button" data-extra="pick" value="${option.id}"${badge}>
      ${optionText(option, stage.kind, index)}
    </button>`;
  }).join("")}</div>`;
}

function selectedSummary(stage, selected) {
  const entries = selected.map((id) => stage.options.find((option) => option.id === id));
  if (stage.kind === "weight") {
    const sum = entries.reduce((total, entry) => total + entry.weight, 0);
    const cats = entries.filter((entry) => entry.character).length;
    return `<div class="extra-meter" aria-live="polite"><span>${cats} 只猫 · ${entries.length - cats} 件物品</span><strong>${(sum / 10).toFixed(1)} 公斤</strong></div>`;
  }
  if (stage.kind === "sequence" || stage.kind === "path") {
    return `<p class="extra-selection" aria-live="polite"><b>${selected.length} / ${stage.answer.length}</b> ${entries.map((entry) => entry.label).join(" → ") || "等待点选"}</p>`;
  }
  return "";
}

function challenge(stage, run) {
  const { selected, hints, read } = run;
  const notRead = stage.clues.length - read.length;
  const ready = isReady(stage, run);
  const submit = notRead ? `还有 ${notRead} 条线索未读` : !ready ? "请选完答案" : stage.kind === "path" ? "让小扫出发" : "核对答案";
  return `<section class="extra-play">
    <h2>${stage.prompt}</h2>
    ${optionGrid(stage, selected)}
    ${selectedSummary(stage, selected)}
    <div class="extra-actions">
      ${stage.answer.length > 1 ? `
        <button type="button" class="extra-link" data-extra="undo" ${selected.length ? "" : "disabled"}>撤销一步</button>
        <button type="button" class="extra-link" data-extra="clear" ${selected.length ? "" : "disabled"}>重选</button>` : ""}
      <button type="button" class="extra-primary" data-extra="submit" ${ready ? "" : "disabled"}>${submit}</button>
    </div>
    <p class="extra-feedback" role="status"></p>
    <div class="extra-help">
      <button type="button" data-extra="hint" class="extra-link" ${hints === stage.hints.length ? "disabled" : ""}>
        ${hints === 0 ? "给我一点提示" : hints === stage.hints.length ? "已展开全部提示" : "再看一条提示"} · ${hints}/${stage.hints.length}
      </button>
      ${stage.hints.slice(0, hints).map((line) => `<p>${line}</p>`).join("")}
    </div>
  </section>`;
}

function review(story, run) {
  if (!run.step) return "";
  return `<details class="extra-review">
    <summary>回看已完成的调查 · ${run.step} 页</summary>
    ${story.stages.slice(0, run.step).map((stage) => `
      <h3>${stage.title}</h3>
      ${stage.clues.map((clue) => `<p><b>${clue.title}</b>　${clue.body}</p>`).join("")}
      <p class="extra-proof"><b>${stage.answer.map((id) => stage.options.find((item) => item.id === id).label).join(stage.kind === "weight" ? " + " : " → ")}</b><br>${stage.result}</p>
    `).join("")}
  </details>`;
}

function postcard(story, archived = false) {
  return `<section class="extra-postcard">
    <div class="extra-stamp ${story === special ? "extra-dark" : ""}">${story === special ? familyPhoto() : cover(story.id, true)}</div>
    <div class="extra-message">
      <p>${story.stages.at(-1).result}</p>
      <p>${story.postcard}</p>
      <div>${portrait(story.sender, "happy")}<b>—— ${story.sender}</b></div>
    </div>
  </section>
  ${story === special ? `
    <div class="extra-reply">
      <span class="extra-kicker">寄往 K-7 的回信</span>
      <strong>红球归家</strong>
      <p>在《角色逃脱》第七章的「猫宅信箱」依次点这四个字，就能收到猫咪的回信。也可以留在这里，随时重看。</p>
    </div>` : ""}
  ${archived ? "" : `<div class="extra-actions">
    <button type="button" class="extra-link" data-extra="restart">再玩一次</button>
    <button type="button" class="extra-primary" data-extra="hub">回到猫宅日常</button>
  </div>`}`;
}

export function investigation(story, run, folded, relationship) {
  const stage = story.stages[run.step];
  return sceneHeader(story, run) + (stage ? `
    ${run.step ? `<p class="extra-result">${story.stages[run.step - 1].result}</p>` : ""}
    ${conversation(stage, relationship)}
    ${cluesPanel(stage, run, folded)}
    ${challenge(stage, run)}
  ` : postcard(story)) + review(story, run);
}
