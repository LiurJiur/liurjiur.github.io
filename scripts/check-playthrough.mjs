// Optional browser regression. A fresh browser context owns every save and reset.
// All progress goes through the visible UI, including the game's command box.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { server } from "./dev-server.mjs";

const require = createRequire(import.meta.url);
const { PLAYWRIGHT_PATH, BROWSER_EXE } = process.env;
function playwright() {
  try {
    return require(PLAYWRIGHT_PATH ? resolve(PLAYWRIGHT_PATH) : "playwright");
  } catch (cause) {
    throw new Error("Set PLAYWRIGHT_PATH to a local Playwright package directory.", { cause });
  }
}

async function coverFallback(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  try {
    await page.route("**/case-001.jpg", (route) => route.abort());
    await page.route("**/sounds/*.wav", (route) => route.abort());
    await page.goto(url);
    await page.locator("[data-tutorial-dismiss]").click();
    await page.locator(".cover-fallback .cat-case-art").waitFor();
    await page.locator(".cover-art").press("Enter");
    assert.match(await page.locator(".pet-reply").innerText(), /铃声/);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.locator(".hero-actions .primary-button").click();
    await page.locator(".document-head").waitFor();
    console.log("Missing illustrations and sound, keyboard and system reduced motion passed");
  } finally {
    await page.close();
  }
}

async function play(browser, url, width, height) {
  const mobile = width <= 720;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.setDefaultTimeout(6000);
  // Observe real media events while the browser handles loading and playback.
  await page.addInitScript(() => {
    window.cues = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const cue = { file: this.src.split("/").pop() };
      window.cues.push(cue);
      this.addEventListener("playing", () => { cue.started = true; }, { once: true });
      return play.call(this);
    };
  });
  const cues = () => page.evaluate(() => window.cues.map((item) => item.file));
  const audible = (file) => page.waitForFunction((name) =>
    window.cues.at(-1)?.file === name && window.cues.at(-1).started, file);
  const $ = (selector) => page.locator(selector);
  const tap = (selector) => mobile ? $(selector).first().tap() : $(selector).first().click();
  const nav = (view) => tap(`.nav-item[data-view="${view}"]`);
  const close = () => tap("#modal [data-close]");
  const solve = () => tap(mobile ? ".mobile-solve" : ".solve-button");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("cat-help-save-v2")));
  const current = async () => {
    const save = await saved();
    return save.cases[save.activeCaseId];
  };
  const message = (text) => console.log(`[${width}×${height}] ${text}`);

  async function checkWidth(view) {
    const overflow = await page.evaluate(() => {
      const selectors = "html, .app-shell, .workspace, .sidebar, .command-dock, .topbar, #modal[open], .extra-play, .case-task, .board-link, .trace-map, .trace-branch";
      return [...document.querySelectorAll(selectors)].filter((node) => {
        const box = node.getBoundingClientRect();
        return box.width && (box.left < -1 || box.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1);
      }).map((node) => node.className || node.tagName);
    });
    assert.deepEqual(overflow, [], `${view} overflowed at ${width} px`);
  }

  async function settings() {
    if (width <= 940) await tap('[data-action="more"]');
    await tap(`${width <= 940 ? "#modal" : ".top-actions"} [data-action="settings"]`);
  }

  async function checkCover(id) {
    const before = await current();
    const photo = $(".cover-image");
    assert.equal(await photo.getAttribute("src"), `./pics/${id}.jpg`);
    await photo.evaluate((image) => image.decode());
    assert.equal(await photo.evaluate((image) => image.naturalWidth / image.naturalHeight), 1.5);
    await tap(".cover-art");
    await audible({ "case-001": "mew.wav", "case-002": "meow.wav", "case-003": "chirp.wav" }[id]);
    const first = await $(".pet-bubble").innerText();
    const mood = () => $(".pet-bubble .cat-portrait").getAttribute("data-expression");
    const beforeMood = await mood();
    await tap(".cover-art");
    assert.notEqual(await $(".pet-bubble").innerText(), first);
    assert.equal(beforeMood, id === "case-002" ? "sleepy" : "curious");
    assert.equal(await mood(), id === "case-002" ? "curious" : "happy");
    assert.deepEqual(await current(), before, "petting must not change evidence or progress");
    await checkWidth(id);
  }

  async function investigate(route) {
    for (const lead of route.split(" ")) {
      const record = /^[A-Z]+-\d\d$/.test(lead);
      await $("#command-input").fill(`${record ? "open" : "search"} ${lead}`);
      await $("#command-input").press("Enter");
      if (record) assert.equal(await $(".document-meta > span:last-child").innerText(), lead);
    }
  }

  async function ask(id) {
    await nav("board");
    await tap(`#main-content [data-ask="${id}"]`);
  }
  async function exhibit(id) {
    await $('#interview-form [name="evidence"]').selectOption(id);
    await tap("#interview-form .primary-button");
  }
  async function supplement(id) {
    await tap(`#modal [data-open="${id}"]`);
    assert.equal(await $(".document-meta > span:last-child").innerText(), id);
  }
  async function question(id, evidence) {
    await ask(id);
    await exhibit(evidence);
    await supplement(id);
  }

  async function link(left, right, relation, note = "", action = "verify") {
    await $('#link-form [name="left"]').selectOption(left);
    await $('#link-form [name="right"]').selectOption(right);
    await tap(`#link-form [value="${relation}"]`);
    await $("#link-form textarea").fill(note);
    await tap(`#link-form button[value="${action}"]`);
  }

  async function proof(left, right, relation) {
    await nav("board");
    await tap("[data-new-link]");
    await link(left, right, relation);
    assert.equal(await $("#modal h2").innerText(), "关系已核实");
    assert.equal(await $(".review-result.verified .review-seal").count(), 1);
    await audible("stamp.wav");
    await checkWidth("proof");
    await close();
  }

  async function enterCode(id, answer) {
    await investigate(id);
    await $(".puzzle-submit input").fill(answer);
    await tap(".puzzle-submit button");
  }

  async function conclude(singles, multiple) {
    const state = await current();
    assert.equal(state.confirmedFacts.length, 5);
    const hasExtraLink = (await saved()).activeCaseId === "case-001";
    assert.equal(state.board.length, hasExtraLink ? 5 : 4);
    assert.equal(state.proofs.length, 4);
    if (hasExtraLink) assert.ok(state.board.some((edge) => edge.note === "同一句证词的两个细节"));
    await solve();
    assert.equal(await $("#modal h2").innerText(), "提交最终推理");
    await checkWidth("final deduction");
    for (const [id, answer] of Object.entries(singles)) {
      await $(`[data-question="${id}"]`).selectOption(answer);
    }
    for (const [id, answers] of Object.entries(multiple)) {
      for (const option of answers) await tap(`input[name="${id}"][value="${option}"]`);
    }
    // The opening order should fail. Move the last two cards back to the front.
    const submit = '#solve-form button[type="submit"]';
    const beforeSubmit = await cues();
    await tap(submit);
    assert.match(await $("#solve-feedback").innerText(), /矛盾/);
    assert.deepEqual(await cues(), beforeSubmit);
    const count = await $(".event-row").count();
    for (let to = 0; to < 2; ++to) {
      for (let index = count - 2 + to; index > to; --index) {
        await tap(`.event-row [data-index="${index}"][data-move="up"]`);
      }
    }
    await tap(submit);
    assert.equal((await current()).solved, true);
    await audible("closed.wav");
    assert.equal(await $("#modal .ending-icon .cat-case-art").count(), 1);
    message(`${(await saved()).activeCaseId} solved, ${state.read.length} records read`);
  }

  await page.goto(url);
  await tap("[data-tutorial-dismiss]");
  if (mobile) {
    await settings();
    await $("#font-scale").selectOption("1.25");
    await close();
    // A 125% font used to push the last tutorial action below the landscape viewport.
    await page.setViewportSize({ width: 800, height: 320 });
    await tap('[data-action="more"]');
    await tap('#modal [data-action="tutorial"]');
    await tap('[data-tutorial-start="home"]');
    for (let i = 1; i <= 3; ++i) {
      const next = $("[data-tutorial-next]");
      await next.waitFor();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
      const box = await next.boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= 320);
      await tap("[data-tutorial-next]");
    }
    assert.ok(!await $("#tutorial-card").isVisible());
    await page.setViewportSize({ width, height });
  }
  await checkWidth("home");
  assert.deepEqual(await cues(), []);
  await tap(".sound-toggle");
  await page.reload();
  assert.equal(await $(".sound-toggle").getAttribute("aria-pressed"), "false");
  await tap(".cover-art");
  assert.ok(await $(".pet-bubble").isVisible());
  assert.deepEqual(await cues(), []);
  await settings();
  assert.equal(await $("#sound-enabled").isChecked(), false);
  await $("#sound-enabled").check();
  await audible("bell-short.wav");
  await close();
  await page.reload();
  assert.equal(await $(".sound-toggle").getAttribute("aria-pressed"), "true");
  assert.deepEqual(await cues(), []);
  await checkCover("case-001");
  await settings();
  await $("#reduce-motion").check();
  await close();
  assert.equal(await $(".hero").evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  await settings();
  await $("#reduce-motion").uncheck();
  await close();
  await tap('.hero-actions [data-open="REQ-01"]');
  await audible("paper.wav");
  assert.equal(await $(".file-sticker .cat-case-art").count(), 1);
  await nav("records");
  await tap('.record-card[data-open="CHAT-01"]');
  assert.equal(await $(".chat-speaker").count(), 6);
  await nav("notes");
  assert.equal(await $(".profile-notes").count(), 0);
  await solve();
  assert.equal(await $("#solve-form").count(), 0);
  await close();

  await nav("board");
  await tap("[data-new-link]");
  const note = "H / <em>我的猜想</em>";
  await link("REQ-01", "CHAT-01", "关联", note, "save");
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.editLink), "0");
  await page.reload();
  await nav("board");
  assert.ok((await $(".board-note").innerText()).includes(note));
  await tap('[data-edit-link="0"]');
  await link("REQ-01", "CHAT-01", "关联", "重新核对");
  assert.equal(await $("#modal h2").innerText(), "猜想已保存");
  assert.equal(await $(".review-seal").count(), 0);
  assert.deepEqual(await cues(), [], "an unverified guess must stay quiet");
  await close();
  await $('[data-edit-link="0"]:focus').waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await tap('[data-remove-link="0"]');
  assert.deepEqual((await current()).board, []);
  assert.ok(await $("[data-new-link]:focus").isVisible());
  message("Spoiler controls and editable board passed");

  await investigate("CHAT-01");
  await tap('.chat-speaker[data-search="小酒"]');
  await audible("jingle.wav");
  await tap('.chat-speaker[data-search="小酒"]');
  await tap('.record-card[data-open="TEST-01"]');
  await investigate("客厅 REC-01 沙发底 REC-02");
  await question("TEST-03", "REC-01");
  await nav("board");
  await tap("[data-new-link]");
  await link("TEST-01", "REC-02", "印证", "同一句证词的两个细节", "save");
  await tap(".trace-button");
  assert.equal(await $("[data-trace-picker]").inputValue(), "TEST-01");
  assert.equal(await $(".trace-branch").count(), 2);
  assert.equal(await $(".trace-branch.verified").count(), 1);
  await checkWidth("trace");
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, "cat-trace-" + width + ".png") });
  await tap('[data-trace="REC-01"]');
  assert.equal(await $("[data-trace-picker]").inputValue(), "REC-01");
  assert.equal(await $(".trace-branch").count(), 1);
  await $("[data-trace-picker]").selectOption("REC-02");
  await tap('#modal [data-new-link="REC-02"]');
  assert.equal(await $('#link-form [name="left"]').inputValue(), "REC-02");
  assert.match(await $("#link-form .evidence-preview summary").first().innerText(), /沙发底压力传感摘要/);
  await link("REC-02", "REQ-01", "关联");
  await close();
  await $('[data-edit-link="0"]:focus').waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await tap('[data-remove-link="0"]');
  assert.ok(await $('[data-edit-link="0"]:focus').isVisible());
  assert.equal((await current()).board.length, 2);
  message("Branching evidence and follow-up links passed");
  await investigate("铁胆 TEST-04 厨房 REC-03 REC-04");
  await ask("TEST-05");
  await exhibit("TEST-01");
  assert.ok(await $(".reply-error").isVisible());
  await exhibit("REC-03");
  await tap('#modal [data-apologize="TEST-05"]');
  await exhibit("REC-04");
  await supplement("TEST-05");
  await investigate("小流儿 TEST-06 走廊 REC-06 蓝色影子 FILE-04");
  await ask("TEST-08");
  await exhibit("FILE-04");
  await page.reload();
  await ask("TEST-08");
  const decision = mobile ? "private" : "public";
  await tap(`#modal [data-reply="${decision}"]`);
  await supplement("TEST-08");
  await investigate("胡椒爷爷 TEST-09 楼梯口 REC-07 FILE-05 小扫 REC-08 REC-09");
  await proof("REC-07", "REC-09", "印证");
  await investigate("绿色丝带 REC-10 FILE-07 REC-11 SUM-03 SUM-04 OBS-01");
  await conclude({
    "last-player": "小酒", "first-taker": "小流儿", carrier: "小扫", location: "洗衣阳台的小扫后篮",
  }, { liars: ["铁胆", "小流儿"] });
  const ending = mobile ? /目录藏回蓝箱/ : /完整目录附在家庭记录里/;
  assert.match(await $("#modal").innerText(), ending);
  await tap('#modal [data-open="END-01"]');
  assert.match(await $(".document-body").innerText(), ending);
  await tap('[data-action="cases"]');
  await tap('#modal [data-case="case-002"]');
  await checkCover("case-002");

  await investigate("雷声 REC-01");
  await nav("notes");
  assert.match(await $(".profile-grid").innerText(), /66/);
  await investigate("REQ-01 CHAT-01 FILE-01 66 TEST-01 夜宵暗号");
  await enterCode("LOCK-01", "5763");
  await investigate("FILE-02 00:22 REC-02");
  await question("TEST-02", "FILE-02");
  await investigate("小酒 TEST-03");
  assert.match(await $("#record-inquiry").innerText(), /右爪/);
  await investigate("面板 REC-03 闪烁面板 FILE-03 扑击 REC-04");
  await question("TEST-04", "FILE-03");
  await investigate("标签架 FILE-04 访客牌 REC-06 小流儿 TEST-11");
  assert.match(await $("#record-inquiry").innerText(), mobile ? /私人便签/ : /目录已经给大家看过/);
  await investigate("睡眠舱 REC-09");
  await proof("REC-09", "REQ-01", "矛盾");
  await investigate("四只空食杯 FILE-05 暖垫 REC-07 铁胆 TEST-09 客厅 REC-08");
  await ask("TEST-10");
  await tap('#modal [data-apologize="TEST-10"]');
  await exhibit("REC-08");
  await supplement("TEST-10");
  await investigate("TEST-06 TEST-08 离架提醒 REC-10 第五份 FILE-06 TEST-12");
  await conclude({
    planner: "66", "extra-trigger": "小酒", "tag-collision": "糖心", "fifth-portion": "星星证物袋",
  }, { eaters: ["66", "小酒", "铁胆", "松花"] });
  await tap('#modal [data-case="case-003"]');
  await checkCover("case-003");

  await investigate("前后爪组合 LOCK-01");
  for (const id of ["C", "C", "A", "A", "D"]) {
    await tap(`[data-puzzle-card="${id}"] [data-puzzle-move="up"]`);
  }
  await tap(".puzzle-submit button");
  await investigate("FILE-04");
  await nav("notes");
  assert.match(await $(".profile-grid").innerText(), /香香/);
  await investigate("REQ-01 CHAT-01 FILE-01 彩色陶粒 FILE-02 院门 REC-01 FILE-03");
  await proof("FILE-02", "REC-01", "印证");
  await investigate("香香 TEST-02 喷嚏 REC-02 湿巾 REC-03");
  await question("TEST-03", "REC-03");
  await investigate("臭臭 TEST-04 吃饭要摸摸 REC-04 白衬衫 FILE-05 阳台外门");
  await enterCode("LOCK-02", "6984");
  await investigate("REC-05");
  await question("TEST-05", "FILE-05");
  await investigate("屁屁 TEST-07 重新布置 REC-07 猫草盆 REC-06 REC-08 小酒儿 TEST-06 FILE-07 TEST-08");
  await investigate("安全锁 TEST-09 吸水垫 FILE-08 重新扣合 REC-09 地图路线 LOCK-03");
  await tap('.route-option input[value="路线 C"]');
  await tap(".puzzle-submit button");
  await investigate("FILE-09");
  await question("TEST-10", "FILE-08");
  await conclude({
    intruder: "没有陌生猫", "door-opener": "臭臭", "planter-mover": "小酒儿", "planter-order": "屁屁", "scene-changer": "屁屁",
  }, { footprints: ["主人是香香", "系统只按最大前爪宽度做通用体型分类"] });
  await tap('#modal [data-view="extras"]');

  const beforeExtras = (await saved()).cases;
  const adventures = {
    feeder: [["short", "long", "short"], ["15"]],
    door: [["臭臭", "香香", "屁屁"], ["star", "moon", "fish"]],
    scale: [["松花", "小酒儿", "box"], ["松花"]],
    "case-007": [["P9", "B2", "H7"], ["小酒儿"], ["mute"], ["13", "9", "10", "6", "7", "3"], ["return"]],
  };
  for (const [id, stages] of Object.entries(adventures)) {
    const start = `[data-extra="open"][value="${id}"]`;
    await tap(start);
    if (id === "feeder") {
      await tap('[data-action="hint"]');
      assert.equal((await saved()).extras.runs.feeder.hints, 1);
    }
    for (const answers of stages) {
      await checkWidth(id);
      const clues = await $('[data-extra="read"]').count();
      assert.ok(clues > 0);
      for (let i = 0; i < clues; ++i) await tap(`[data-extra="read"][value="${i}"]`);
      if (id === "feeder" && answers === stages[0]) await audible("paper.wav");
      for (const answer of answers) {
        await tap(`[data-extra="pick"][value="${answer}"]`);
        if (id === "feeder" && answers === stages[0]) await audible(`bell-${answer}.wav`);
        if (id === "case-007" && answer === "9") await audible("bell-short.wav");
        if (id === "case-007" && answer === "7") await audible("bell-long.wav");
      }
      if (id === "feeder" && answers === stages[0]) {
        await page.reload();
        await tap('.home-desk [data-view="extras"]');
        await tap(start);
      }
      await tap('[data-extra="submit"]');
      if (answers !== stages.at(-1)) await audible("stamp.wav");
    }
    assert.equal((await saved()).extras.runs[id].completed, true);
    assert.ok(await $(".extra-postcard").isVisible());
    await audible("closed.wav");
    if (id === "case-007") assert.equal(await $(".extra-reply strong").innerText(), "红球归家");
    await tap('[data-extra="hub"]');
  }
  assert.deepEqual((await saved()).cases, beforeExtras);
  await tap('[data-extra="exit"]');
  await settings();
  page.once("dialog", (dialog) => dialog.accept());
  await tap('[data-action="reset-case"]');
  assert.equal(await $("#progress-text").textContent(), "0%");
  await tap('.home-desk [data-view="extras"]');
  assert.ok(await $('[data-extra="open"][value="case-007"]').isVisible());
  await tap('[data-extra="exit"]');
  await tap(".sound-toggle");
  await settings();
  page.once("dialog", (dialog) => dialog.accept());
  await tap('[data-action="reset-all"]');
  await tap("[data-tutorial-dismiss]");
  assert.equal(await $(".sound-toggle").getAttribute("aria-pressed"), "false");
  assert.equal(await $("#case-number").textContent(), "CASE #001");
  await tap('.home-desk [data-view="extras"]');
  const phrase = $('.extra-unlock [name="phrase"]');
  await phrase.pressSequentially("H/");
  assert.equal(await phrase.inputValue(), "H/");
  await phrase.press("Enter");
  assert.match(await $(".extra-feedback").innerText(), /口令/);
  await phrase.fill("铃响两次");
  await phrase.press("Enter");
  assert.ok((await saved()).extras.unlocked);
  assert.ok(await $(".extra-play").isVisible());
  assert.deepEqual(errors, []);
  await page.close();
  message("All three daily stories and both CASE #007 unlock paths passed");
}

async function twoTabs(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const a = await context.newPage();
  const b = await context.newPage();
  const errors = [];
  for (const page of [a, b]) {
    page.setDefaultTimeout(4000);
    page.on("pageerror", (error) => errors.push(error.message));
  }
  await a.goto(url);
  await a.locator("[data-tutorial-dismiss]").click();
  await b.goto(url);
  await b.locator('[data-action="settings"]:visible').first().click();
  await a.locator(".sound-toggle").click();
  await b.locator('.sound-toggle[aria-pressed="false"]').waitFor();
  assert.equal(await b.locator("#sound-enabled").isChecked(), false);
  await b.locator("#sound-enabled").check();
  await a.locator('.sound-toggle[aria-pressed="true"]').waitFor();
  await b.locator("#modal [data-close]").click();
  await b.locator('.nav-item[data-view="records"]').click();
  await a.locator('.hero-actions [data-open="REQ-01"]').click();
  await b.locator('.record-card[data-open="CHAT-01"]').click();
  const read = () => b.evaluate(() => JSON.parse(localStorage.getItem("cat-help-save-v2")).cases["case-001"].read);
  assert.deepEqual(await read(), ["REQ-01", "CHAT-01"]);
  for (const command of ["search 小酒", "open TEST-01", "search 客厅", "open REC-01", "search 沙发底", "open REC-02"]) {
    await b.locator("#command-input").fill(command);
    await b.locator("#command-input").press("Enter");
  }
  await b.locator('.nav-item[data-view="board"]').click();
  async function saveLink(left, right, relation) {
    await b.locator("[data-new-link]").first().click();
    await b.locator('#link-form [name="left"]').selectOption(left);
    await b.locator('#link-form [name="right"]').selectOption(right);
    await b.locator(`#link-form [value="${relation}"]`).click();
    await b.locator('#link-form button[value="save"]').click();
  }
  await saveLink("TEST-01", "REC-02", "印证");
  await a.locator('.nav-item[data-view="board"]').click();
  await a.locator(".trace-button").click();
  await a.locator("[data-trace-picker]").selectOption("REC-02");
  assert.equal(await a.locator(".trace-branch.verified").count(), 0);
  await b.locator('[data-verify="0"]').click();
  await a.locator(".trace-branch.verified").waitFor();
  assert.equal(await a.locator("[data-trace-picker]").inputValue(), "REC-02");
  for (const page of [a, b]) await page.locator("#modal [data-close]").click();
  await a.locator(".trace-button:focus").waitFor();
  await b.locator('[data-edit-link="0"]:focus').waitFor();
  assert.equal(await a.locator(".board-link.verified").count(), 1);
  await a.locator('[data-edit-link="0"]').click();
  await a.locator("#link-form textarea").fill("保留正在编辑的备注");
  await saveLink("REQ-01", "CHAT-01", "关联");
  await a.locator('#link-form[data-index="1"]').waitFor();
  await a.locator('#link-form button[value="save"]').click();
  const board = await a.evaluate(() => JSON.parse(localStorage.getItem("cat-help-save-v2")).cases["case-001"].board);
  assert.deepEqual(board.map(({ left, note }) => [left, note]), [["REQ-01", ""], ["TEST-01", "保留正在编辑的备注"]]);
  await a.locator('[data-action="settings"]:visible').first().click();
  a.once("dialog", (dialog) => dialog.accept());
  await a.locator('[data-action="reset-case"]').click();
  await b.locator('.hero-actions [data-open="REQ-01"]').click();
  assert.deepEqual(await read(), ["REQ-01"]);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("Two tabs keep records, verification, draft ownership and case resets in sync");
}

const { chromium } = playwright();
const browser = await chromium.launch({ executablePath: BROWSER_EXE, headless: true });
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/`;
  const entry = process.env.GAME_FILE ? pathToFileURL(resolve(process.env.GAME_FILE)).href : url;
  await coverFallback(browser, entry);
  await twoTabs(browser, entry);
  await play(browser, entry, 320, 568);
  await play(browser, entry, 1366, 768);
} finally {
  await browser.close();
  server.close();
}
