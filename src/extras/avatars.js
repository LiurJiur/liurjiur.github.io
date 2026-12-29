// A shared silhouette keeps the family legible at 32 px. Markings are part of
// the character, while gaze, ears and muzzle respond to the conversation.
const ink = "#382f32";
const coats = {
  桂花: {
    fur: "#fff4de", eye: "#89bd84", left: "#d87839", right: "#403d45",
    markings: '<path fill="#d87839" d="M14 41Q24 24 40 25Q44 43 29 48Q18 54 14 41"/><path fill="#403d45" d="M53 26Q73 22 82 41Q84 54 68 60Q56 63 58 45Z"/>',
    neck: "#b95736", accessory: "flower",
  },
  小酒儿: { fur: "#282936", eye: "#ffcf43", neck: "#db5044", accessory: "bell", dark: true },
  小流儿: { fur: "#fffefa", eye: "#68bcdf", otherEye: "#ffcf57", neck: "#6594bf", accessory: "star" },
  铁胆: {
    fur: "#d2d6da", eye: "#a6c979", left: "#78808b", right: "#78808b", round: true,
    markings: '<path fill="#929aa7" d="M22 31Q48 13 74 31L60 38L55 32L48 41L40 32L35 38Z"/><path fill="#f6f3ee" d="M23 67Q48 42 73 67Q51 89 23 67"/>',
    neck: "#3f8677",
  },
  糖心: { fur: "#efae53", eye: "#cf7727", stripe: "#ae5e31", neck: "#b64641", accessory: "heart", round: true },
  松花: { fur: "#a0775d", eye: "#d6c26c", stripe: "#553f3c", fluffy: true, bib: "#ffedd1", neck: "#e3b458" },
  胡椒爷爷: {
    fur: "#8d9397", eye: "#bcd3a7", neck: "#657477",
    markings: '<path fill="#efe5d6" d="M25 64Q37 53 48 60Q59 53 71 64Q50 89 25 64"/><path fill="none" stroke="#fff0d9" stroke-width="4" d="M24 39L34 37M62 37L72 39"/>',
    accessory: "glasses",
  },
  "66": {
    fur: "#fff2d9", eye: "#88c6ec", left: "#67514b", right: "#67514b", fluffy: true,
    markings: '<path fill="#80605a" d="M17 43Q17 32 34 36L48 42L62 36Q79 32 79 43L74 56Q67 68 48 61Q29 68 22 56Z"/><path fill="#fff5e2" d="M48 35L38 61L58 61Z"/>',
    neck: "#5682b7",
  },
  屁屁: { fur: "#7b8fae", eye: "#efb263", stripe: "#556585", fluffy: true, neck: "#805f89", accessory: "ribbon" },
  臭臭: {
    fur: "#fffbef", eye: "#b5c88d", left: "#b1aaa5", right: "#e9ae77", accessory: "shirt",
    markings: '<path fill="#b1aaa5" d="M14 44Q20 25 46 24L34 43L25 57Z"/><path fill="#dd9c63" d="M54 26Q72 25 83 43L71 58L58 52Z"/><path fill="#746c69" d="M26 31L35 29L28 39ZM18 38L31 42L20 44Z"/><path fill="#b77649" d="M62 29L70 31L69 39ZM65 44L79 38L77 44Z"/>',
  },
  香香: { fur: "#e2e1e9", eye: "#70bdb0", left: "#a4a6b8", right: "#a4a6b8", neck: "#d58290", accessory: "paw", round: true },
};

const moods = ["neutral", "happy", "wary", "curious", "sleepy", "sad", "surprised"];
const portraitOrder = Object.keys(coats);

function eye(x, iris, mood, stroke) {
  const left = x < 48;
  if (mood === "happy" || mood === "sleepy") {
    const lid = mood === "happy" ? "M-7 2Q0 -9 7 2" : "M-7 -1Q0 7 7 -1";
    return `<path transform="translate(${x} 51)" d="${lid}" stroke="${stroke}" stroke-width="3.2" fill="none"/>`;
  }
  const r = mood === "surprised" ? 9 : 7.5;
  const dx = mood === "wary" ? -2 : mood === "curious" ? 1.5 : 0;
  const brow = mood === "wary" ? "M-8 -10L6 -7" : mood === "sad" ? "M-8 -8L4 -12" : mood === "curious" && left ? "M-7 -11Q0 -16 5 -12" : "";
  return `<g transform="translate(${x} 51)">
    <g class="cat-blink"><ellipse rx="${r}" ry="${r + 1}" fill="${iris}" stroke="${ink}" stroke-width="2"/>
    <g class="cat-gaze"><ellipse cx="${dx}" rx="${mood === "surprised" ? 5 : 3.5}" ry="6" fill="#23212a"/>
    <circle cx="${dx - 2}" cy="-3" r="1.9" fill="white"/></g></g>
    ${brow ? `<path d="${brow}" transform="scale(${left ? 1 : -1} 1)" stroke="${stroke}" stroke-width="2.7" fill="none"/>` : ""}
  </g>`;
}

function face(coat, mood) {
  const { fur, stripe, neck, bib, accessory, fluffy, round, dark } = coat;
  const line = dark ? "#fff3d4" : ink;
  const cheek = fluffy ? "Q86 41 87 52L92 60L85 60L89 68L81 68L80 74L74 73Q48 91 22 73L16 74L15 68L7 68L11 60L4 60L9 52Q10 41 14 35"
    : round ? "C107 76 65 81 48 81S-11 76 14 35" : "C100 71 66 80 48 80S-4 71 14 35";
  const flat = mood === "wary" || mood === "sad";
  const leftEar = flat ? "M14 38Q4 24 9 25L32 29" : "M14 38Q11 9 17 10Q23 11 35 25";
  const ears = [false, true].map((right) => `<g transform="${right ? "translate(96 0) scale(-1 1)" : "translate(0 0)"}">
    <g class="cat-ear${right ? " right" : ""}"><path d="${leftEar}L29 40Z" fill="${(right ? coat.right : coat.left) || fur}" stroke="${ink}" stroke-width="3"/>
    <path d="${flat ? "M14 29L19 37L26 31Z" : "M18 17L19 34L29 28Z"}" fill="#f6ac9c"/></g>
  </g>`).join("");
  const accessories = {
    bell: '<circle cx="48" cy="83" r="7" fill="#f7c655" stroke-width="2.4"/><path d="M46 85H50M48 85V90" stroke-width="2"/>',
    star: '<path d="M48 75L51 81L58 81L53 86L54 92L48 89L42 92L43 86L38 81L45 81Z" fill="#f3c45d" stroke-width="1.8"/>',
    flower: '<g fill="#ffbd52" stroke-width="1.8"><circle cx="68" cy="23" r="5"/><circle cx="76" cy="27" r="5"/><circle cx="73" cy="35" r="5"/><circle cx="64" cy="34" r="5"/><circle cx="61" cy="26" r="5"/><circle cx="68" cy="29" r="4" fill="#fff4d4"/></g>',
    heart: '<path d="M48 91C28 82 42 73 48 81C54 73 68 82 48 91Z" fill="#ef786f" stroke-width="2"/>',
    ribbon: '<g fill="#bf90b7" stroke-width="2"><path d="M60 26Q55 8 72 20Q90 8 84 28Q90 38 71 30Q55 40 60 26"/><circle cx="71" cy="25" r="5" fill="#efd5e8"/></g>',
    shirt: '<path d="M19 72L26 89L43 83L48 92L53 83L70 89L77 72Q48 83 19 72" stroke-width="2.4" fill="#fff"/>',
    paw: '<path d="M57 82C53 68 61 69 64 69C64 63 74 62 76 67C89 65 89 85 78 89Q64 94 57 82Z" fill="#fefaf7" stroke-width="2.5"/><path d="M65 69V75M76 67V74" stroke-width="2"/>',
    glasses: '<g fill="none" stroke="#423534" stroke-width="2.7"><circle cx="33" cy="51" r="12"/><circle cx="63" cy="51" r="12"/><path d="M45 50H51M21 49L14 46M75 49L82 46"/></g>',
  };
  const cheekMarks = stripe
    ? `<path fill="${stripe}" d="M33 27L41 25L39 35ZM44 24L52 24L48 39ZM55 25L63 27L57 35ZM12 49L22 53L13 55ZM13 58L25 61L16 64ZM84 49L74 53L83 55ZM83 58L71 61L80 64Z"/>` : "";
  const mouth = mood === "surprised" ? '<ellipse cx="48" cy="68" rx="3.4" ry="4.1" fill="#f89b93"/>'
    : mood === "sad" ? '<path d="M43 69Q48 64 53 69"/>'
      : `${mood === "happy" ? '<path d="M43 66Q48 82 53 66Z" fill="#f27e74"/>' : ""}<path d="M48 61V64M40 65Q43 70 48 64Q53 70 56 65"/>`;
  return `
    ${bib ? `<path d="M19 71L23 85L30 82L33 90L39 87L48 93L57 87L63 90L66 82L73 85L77 71Z" fill="${bib}" stroke="${ink}" stroke-width="2"/>` : ""}
    ${neck ? `<path d="M23 70L28 81Q48 88 68 81L73 70Z" fill="${neck}" stroke="${ink}" stroke-width="2.5"/>` : ""}
    ${ears}
    <path d="M14 35Q21 21 48 21Q75 21 82 35${cheek}Z" fill="${fur}"/>
    <path d="M82 35${cheek}${flat ? "M21 27Q30 21 48 21Q66 21 75 27" : "M32 23Q48 19 64 23"}" fill="none" stroke="${ink}" stroke-width="3"/>
    ${coat.markings || ""}${cheekMarks}
    <g fill="#f99b8d" opacity="${mood === "happy" ? ".9" : ".48"}">
      <ellipse cx="24" cy="61" rx="5.5" ry="2.8"/><ellipse cx="72" cy="61" rx="5.5" ry="2.8"/>
    </g>
    ${eye(33, coat.eye, mood, line)}${eye(63, coat.otherEye || coat.eye, mood, line)}
    <g stroke="${line}" stroke-width="2.3" fill="none">
      ${mouth}
      <path d="M44 59Q48 57 52 59L48 63Z" fill="${dark ? "#f6a398" : "#be746d"}" stroke-width="1.6"/>
    </g>
    <path d="M4 55L20 58M4 66L20 63M92 55L76 58M92 66L76 63" fill="none" stroke="${dark ? "#9f8f85" : ink}" stroke-width="2"/>
    <g stroke="${ink}"${["star", "bell", "heart"].includes(accessory) ? ' class="charm"' : ""}>${accessories[accessory] || ""}</g>
    ${mood === "sad" ? '<path fill="#89c6e2" d="M32 59Q24 71 32 71Q40 71 32 59"/>' : ""}
    ${mood === "wary" ? '<path stroke="#434757" stroke-width="1.4" fill="#b8e0ff" d="M81 29Q72 43 81 43Q90 43 81 29"/>' : ""}
  `;
}

function sweeper(mood) {
  const display = {
    neutral: "M36 52V56M60 52V56", wary: "M32 51L39 55M63 51L56 55",
    happy: "M31 55Q36 47 41 55M55 55Q60 47 65 55", curious: "M39 52V56M63 49V55",
    sleepy: "M32 55H40M56 55H64", surprised: "M36 49V59M60 49V59",
    sad: "M32 55L39 51M63 55L56 51",
  };
  return `<g stroke="${ink}" stroke-width="3">
    <path d="M22 70L10 82M22 70L6 74M74 70L86 82M74 70L90 74" stroke="#536d63"/>
    <path d="M8 46V60C8 88 88 88 88 60V46Z" fill="#899f99"/>
    <ellipse cx="48" cy="44" rx="40" ry="26" fill="#fffaf0"/>
    <ellipse class="feeder-light" cx="48" cy="31" rx="12" ry="5.5" fill="#69cd93"/>
    <rect x="20" y="43" width="56" height="20" rx="10" fill="#293a38"/>
    <path d="${display[mood]}" stroke="#abf7be" stroke-width="4" fill="none"/>
  </g>`;
}

export function avatar(name, mood = "neutral") {
  const key = name === "小酒" ? "小酒儿" : name === "六六" ? "66" : String(name);
  const coat = Object.hasOwn(coats, key) ? coats[key] : { fur: "#eee1c4", eye: "#73ad9c" };
  const expression = moods.includes(mood) ? mood : "neutral";
  const blink = (portraitOrder.indexOf(key) + 1) * 4;
  return `<svg class="cat-portrait" data-expression="${expression}" style="--blink-delay:-${blink / 10}s" width="100%" height="100%" viewBox="0 0 96 96" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
    <g transform="rotate(${expression === "curious" ? -7 : 0} 48 48)">${key === "小扫" ? sweeper(expression) : face(coat, expression)}</g>
  </svg>`;
}
