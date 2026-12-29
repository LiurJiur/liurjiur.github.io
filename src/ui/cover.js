import { avatar, caseArt } from "../extras/index.js";

const prints = {
  "case-001": {
    cat: "小酒", sparkle: [171, 260], accent: [324, 228],
    replies: [["curious", "你也听见铃声了吗？", "mew"], ["happy", "呼噜……再摸一下。", "chirp"], ["surprised", "叮！是我的项圈。", "jingle"]],
  },
  "case-002": {
    cat: "小流儿", sparkle: [270, 206], accent: [398, 24],
    replies: [["sleepy", "唔……几点了？", "meow"], ["curious", "你闻到小鱼干了吗？", "chirp"], ["happy", "下巴也要摸。", "mew"]],
  },
  "case-003": {
    cat: "小流儿", sparkle: [312, 207], accent: [66, 293],
    replies: [["curious", "小心，别踩到爪印。", "chirp"], ["happy", "晒过太阳，好暖和。", "meow"], ["surprised", "咦，花又落了！", "mew"]],
  },
};

const symbols = {
  "🐈‍⬛": '<path fill="#4a4552" d="M4 13 3 4l6 3q3-1 6 0l6-3-1 9c3 11-19 11-16 0Z"/><path stroke="#ffe195" d="M8 12v1m8-1v1m-5 3h2"/>',
  "⌂": '<path fill="#ffe0a0" d="M5 10v11h14V10L12 4Z"/><path d="m2 11 10-8 10 8M10 21v-7h4v7"/>',
  "◌": '<path fill="#bfdccc" d="M3 11c0-10 18-10 18 0q0 7-9 7l-6 3 1-4q-4-2-4-6Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1"/>',
  "🌙": '<path fill="#ffce70" d="M14 3a9 9 0 1 0 7 12 8 8 0 0 1-7-12ZM18 4v5m-2-2h5"/>',
  "▣": '<path fill="#accfb7" d="M6 4h12l2 16H4z"/><path fill="#fff7dc" d="M9 7h6v4H9zM3 17h18l-2 4H5z"/>',
  "🐾": '<path fill="#e89160" d="M6 17q6-10 12 0c2 6-5 3-6 3s-8 3-6-3Z"/><ellipse cx="9" cy="6" rx="2" ry="3"/><ellipse cx="15" cy="6" rx="2" ry="3"/><circle cx="4" cy="11" r="2"/><circle cx="20" cy="11" r="2"/>',
  "◈": '<path fill="#e79562" d="M4 13h16l-2 8H6z"/><path fill="#b5d49e" d="M12 13Q2 13 3 5q8 0 9 8Zm0 0q0-10 9-10 0 10-9 10Z"/>',
};

export function illustration(icon) {
  if (!Object.hasOwn(symbols, icon)) return "";
  return `<svg viewBox="0 0 24 24" class="case-icon" stroke="#563c31" stroke-width="1.6" fill="#ffc881" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${symbols[icon]}</svg>`;
}

function windowLight(id, print) {
  // Match the image's 3:2 projection so a glint always catches the charm.
  const glint = ([x, y], delay) => `<g transform="translate(${x} ${y})"><path class="twinkle" style="animation-delay:${delay}s" d="M0-15Q2-2 11 0Q2 2 0 15Q-2 2-11 0Q-2-2 0-15Z" fill="#fffbe1"/></g>`;
  const scatter = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const air = id === "case-002"
    ? scatter(18, (i) => `<path class="pane-drop" stroke="#d8f5ff" stroke-width="1.25" stroke-linecap="round" d="M${298 + (i * 41) % 142} 0v${4 + i % 6}" style="animation-delay:-${i * .41}s;animation-duration:${1.1 + (i % 6) * .17}s"/>`)
      + '<circle class="feeder-light" cx="161" cy="182" r="3.5" fill="#adffe4"/>'
    : scatter(13, (i) => `<circle class="pollen" cx="${i * 101 % 450}" cy="${93 + i * 67 % 218}" r="${1 + i % 3 * .52}" fill="#fff9c0" style="animation-delay:-${i * .83}s"/>`);
  const blossoms = id !== "case-003" ? "" : scatter(4, (i) =>
    `<g transform="translate(${363 + i * 28} 16)"><path class="petal" style="animation-delay:-${i * 2.1}s" fill="#ffbc4c" d="M0 0C-8-5 1-10 3-4 10-6 10 3 3 1 1 10-6 5 0 0Z"/></g>`);
  return `<svg aria-hidden="true" class="window-light" viewBox="0 0 480 320" preserveAspectRatio="xMidYMid slice">${air}${blossoms}${glint(print.sparkle, -.7)}${glint(print.accent, -3.1)}</svg>`;
}

export function coverButton(id) {
  const print = prints[id];
  return `<button type="button" class="cover-art" aria-label="摸摸${print.cat}">
    <img class="cover-image" alt="" src="./pics/${id}.jpg" width="1080" height="720" draggable="false">
    ${windowLight(id, print)}
    <span class="pet-invite">${illustration("🐾")}摸摸${print.cat}</span>
    <span class="pet-reply" role="status" aria-live="polite"></span>
  </button>`;
}

// A cosmetic reaction only. Petting never changes an interview or a save.
export function bindCover(root, id, solved, playSound) {
  const button = root.querySelector(".cover-art");
  const image = button.querySelector("img");
  const fallback = () => {
    button.classList.add("cover-fallback");
    image.outerHTML = caseArt(id, solved);
  };
  if (image.complete && !image.naturalWidth) fallback();
  else image.addEventListener("error", fallback, { once: true });
  const print = prints[id];
  const response = button.querySelector(".pet-reply");
  let turn = 0;
  let clear;
  button.addEventListener("click", () => {
    clearTimeout(clear);
    const [mood, line, cue] = print.replies[turn++ % print.replies.length];
    playSound?.(cue);
    response.innerHTML = `<span class="pet-bubble">${avatar(print.cat, mood)}${line}<i aria-hidden="true">♥</i></span>`;
    clear = setTimeout(() => response.replaceChildren(), 2650);
  });
}
