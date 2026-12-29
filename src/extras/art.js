import { avatar } from "./avatars.js";

const outline = "#413933";
const icons = {
  moon: '<path fill="#97b5dc" d="M17 5C5 12 8 26 21 25Q26 25 29 19C18 24 11 13 17 5Z"/>',
  fish: '<path fill="#f09460" d="M23 16L29 10V22L23 16Q14 29 3 16Q14 3 23 16Z"/><circle fill="#413933" cx="10" cy="15" r="1"/>',
  star: '<path fill="#f7c45b" d="M16 3L20 11L29 12L22 19L23 28L16 24L9 28L10 19L3 12L12 11Z"/>',
  short: '<path stroke-width="5" d="M13 16H19"/>',
  long: '<path stroke-width="5" d="M4 16H28"/>',
  blanket: '<rect x="4" y="8" width="24" height="16" fill="#9dc8b3" rx="3"/><path d="M10 9V23M14 9V23M5 18H27" stroke="#fcf4e3"/>',
  box: '<path d="M4 12L13 6L29 10L22 15Z" fill="#bfd8e4"/><path d="M4 12L22 15V28L4 24Z" fill="#8fb6d1"/><path d="M22 15L29 10V22L22 28Z" fill="#6297b3"/>',
};
export const sealName = { moon: "月亮", fish: "鱼", star: "星星" };

export function icon(key) {
  if (!Object.hasOwn(icons, key)) return "";
  return `<svg class="extra-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="${outline}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${icons[key]}</svg>`;
}

function cameo(name, x, y, size, mood) {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" stroke="none">${avatar(name, mood)}</svg>`;
}

export function familyPhoto(echo = false) {
  const mood = echo ? "neutral" : "happy";
  return `<svg class="extra-cover" aria-hidden="true" viewBox="0 0 220 122">
    <rect width="220" height="122" rx="8" fill="#fff9ef"/>
    <rect x="6" y="6" width="208" height="110" rx="5" fill="${echo ? "#90aa9c" : "#ffdc9a"}"/>
    <path d="M6 85Q92 66 214 89V116H6Z" fill="${echo ? "#638275" : "#e7ab70"}"/>
    ${cameo("桂花", echo ? 7 : 31, 7, 54, mood)}
    ${cameo("小流儿", echo ? 58 : 83, 7, 54, "curious")}
    ${cameo("松花", echo ? 109 : 135, 7, 54, "sleepy")}
    ${echo ? `<g opacity=".65" transform="translate(220 0) scale(-1 1)">${cameo("小酒儿", 5, 7, 54, "neutral")}</g>` : ""}
    ${cameo("糖心", 21, 53, 60, mood)}
    ${cameo("小酒儿", 74, 53, 60, mood)}
    ${cameo("铁胆", 136, 53, 60, mood)}
    ${echo ? "" : '<circle cx="132" cy="101" r="11" fill="#dc5142" stroke="#503331" stroke-width="2"/><circle cx="142" cy="98" r="5" fill="#edbc60" stroke="#503331" stroke-width="2"/>'}
  </svg>`;
}

function scene(id, finished) {
  if (id === "feeder") return `
    <rect width="220" height="122" fill="#f8ddbb"/>
    <circle cx="33" cy="35" r="21" fill="#fff8e7" stroke="${outline}" stroke-width="2.5"/>
    <path d="M33 17V20M33 50V53M15 35H18M48 35H51M33 23V35H43" stroke="${outline}" stroke-width="2.5"/>
    <path d="M0 83Q120 74 220 87V122H0Z" fill="#eeb279"/>
    <ellipse cx="118" cy="103" rx="91" ry="10" fill="#da935e"/>
    <g stroke="${outline}" stroke-width="2.5">
      <path d="M55 54L59 22Q60 13 71 13H98Q108 13 109 22L113 54Z" fill="#fffbef"/>
      <path d="M54 48H114L118 91Q118 96 111 96H54Q49 96 49 91Z" fill="#487b6b"/>
      <rect x="72" y="60" width="24" height="29" rx="6" fill="#353833"/>
      <rect x="72" y="27" width="24" height="8" rx="3" fill="#f7c45b"/>
      <path d="M42 82H113L105 102H52Z" fill="#fff9ee"/>
      <ellipse cx="78" cy="82" rx="35" ry="6" fill="#d3c5a9"/>
      <path d="M119 33L127 25M126 42L139 40M117 22V14"/>
    </g>
    ${cameo("铁胆", 125, 34, 78, finished ? "happy" : "wary")}`;
  if (id === "door") return `
    <rect width="220" height="122" fill="#c8e2d2"/>
    <path d="M0 97H220V122H0Z" fill="#98c8b0"/>
    <path d="M19 0V97M49 0V97M174 0V97M202 0V97" stroke="#b1d2c2" stroke-width="2"/>
    <ellipse cx="113" cy="104" rx="82" ry="9" fill="#80b99d"/>
    <g stroke="${outline}" stroke-width="2.6">
      <path d="M62 101V54C62 -7 158 -7 158 54V101Z" fill="#fff9ed"/>
      <path d="M72 101V57C72 6 148 6 148 57V101Z" fill="#477668"/>
      <rect x="64" y="36" width="92" height="30" rx="9" fill="#fff8e6"/>
      <path d="M86 41C71 47 81 66 92 55C82 58 80 46 86 41Z" fill="#94b6d0"/>
      <path d="M115 51L120 46V56L115 51Q109 62 99 51Q109 40 115 51Z" fill="#f08b52"/>
      <path d="M136 42L139 48L146 49L141 54L142 60L136 57L130 60L131 54L126 49L133 48Z" fill="#f6be4d"/>
    </g>
    ${cameo("臭臭", 15, 43, 68, finished ? "happy" : "curious")}
    ${cameo("香香", 134, 45, 68, finished ? "happy" : "neutral")}`;
  if (id === "scale") return `
    <rect width="220" height="122" fill="#f9e8b5"/>
    <path d="M0 73Q100 65 220 73V122H0Z" fill="#e7bf73"/>
    <ellipse cx="110" cy="103" rx="86" ry="11" fill="#d3a55f"/>
    <g stroke="${outline}" stroke-width="2.6">
      ${finished ? '<path d="M157 61Q202 70 192 39C184 18 209 13 205 53Q201 83 157 78" fill="#282936"/>' : ""}
      <path d="M48 68L164 68L178 90V101Q178 107 171 107H43Q36 107 36 101V90Z" fill="#e9e4cc"/>
      <rect x="36" y="80" width="142" height="19" rx="7" fill="#fbf7e9"/>
      <rect x="82" y="83" width="54" height="19" rx="4" fill="#3b4842"/>
      <path d="M53 34L166 34L161 76H58Z" fill="#648899"/>
    </g>
    <text x="109" y="98" text-anchor="middle" font-size="15" font-family="monospace" font-weight="700" fill="#d7f0b8">13.0</text>
    ${finished ? cameo("松花", 55, 4, 56, "sleepy") + cameo("小酒儿", 102, 2, 58, "happy")
      : '<g stroke="#413933" stroke-width="2.6"><path d="M51 42L33 17L86 28L110 42Z" fill="#a5c7dc"/><path d="M110 42L142 29L188 22L167 42Z" fill="#a5c7dc"/><path d="M98 14Q98 6 110 6C121 6 124 16 114 20Q109 22 109 26M109 33V34" stroke-width="5" fill="none"/></g>'}
    <path d="M50 42H169L164 77H55Z" stroke="${outline}" stroke-width="2.6" fill="#85b3cf"/>
    <path d="M102 42H119V59L115 56L111 60L107 56L102 60Z" fill="#fbe5ae"/>`;
  return `
    <g fill="#faf0c8">
      <circle cx="41" cy="20" r="1.8"/><circle cx="193" cy="77" r="1.5"/><circle cx="20" cy="86" r="1.5"/>
      <path d="M30 32L32 41L41 43L32 45L30 54L28 45L19 43L28 41ZM176 11L178 20L186 22L178 24L176 33L174 24L165 22L174 20Z"/>
    </g>
    <g transform="rotate(-12 107 55)">
      <path d="M48 26H165V47Q151 55 165 63V84H48V63Q62 55 48 47Z" fill="#f5e8bd" stroke="#c99f61" stroke-width="2.4"/>
      <path d="M58 35H153M58 74H153M135 32V78" stroke="#ae7444" stroke-dasharray="4 3" stroke-width="1.8"/>
      <text x="74" y="64" font-size="26" font-weight="800" font-family="monospace" fill="#335047">K-7</text>
    </g>
    <circle cx="153" cy="77" r="29" fill="#d89849" stroke="#704424" stroke-width="3"/>
    <circle cx="153" cy="74" r="26" fill="#efba66" stroke="#ffe49e" stroke-width="3"/>
    <circle cx="153" cy="74" r="19" fill="none" stroke="#a96a32" stroke-width="1.5"/>
    <path d="M145 65H161L151 84" fill="none" stroke="#864c28" stroke-width="5"/>
    <g transform="rotate(-20 63 91)">
      <circle cx="63" cy="91" r="17" fill="#d95143" stroke="#502f2b" stroke-width="2"/>
      <path d="M51 91Q60 97 77 90" stroke="#ffb57f" stroke-dasharray="3 3" fill="none" stroke-width="2"/>
      <path d="M56 81L60 80" stroke="#ffd6b6" stroke-width="4"/>
      <circle cx="80" cy="89" r="7" fill="#e8b558" stroke="#633f36" stroke-width="2"/>
      <path d="M80 96V91" stroke="#633f36" stroke-width="2"/>
    </g>`;
}

export function cover(id, finished = false) {
  return `<svg class="extra-cover" aria-hidden="true" focusable="false" viewBox="0 0 220 122" stroke-linecap="round" stroke-linejoin="round">${scene(id, finished)}</svg>`;
}

const glint = (x, y, size = 1) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z" fill="#f4bb4e" stroke="#9c5a20" stroke-width="1.7"/>`;

function runawayBall(solved) {
  return `
    <circle cx="99" cy="96" r="82" fill="#ffd69c"/>
    <ellipse cx="96" cy="163" rx="87" ry="12" fill="#ddae77"/>
    <path d="M84 151C154 171 173 91 158 82C150 77 150 66 161 68C193 73 185 178 96 165Z" fill="#282936" stroke="${outline}" stroke-width="4"/>
    <path d="M38 154C33 90 111 74 134 153Z" fill="#282936" stroke="${outline}" stroke-width="4"/>
    ${cameo("小酒儿", solved ? 20 : 3, 13, 139, solved ? "happy" : "curious")}
    <path d="M15 151Q12 135 37 135Q64 135 59 155Q56 166 35 164Q15 166 15 151Z" fill="#282936" stroke="${outline}" stroke-width="3"/>
    <path d="M28 162V156M40 163V157" stroke="#87777a" stroke-width="2.4"/>
    <g transform="translate(${solved ? "88 145" : "143 138"}) scale(${solved ? .94 : 1}) rotate(-28)">
      <g class="${solved ? "ball-safe" : "ball-roll"}">
      <circle r="29" fill="#df4939" stroke="#5b3029" stroke-width="4"/>
      <path d="M-26 3Q0 17 26 3" stroke="#ffb777" stroke-dasharray="4 6" stroke-width="3.5" fill="none"/>
      <path d="M-15 -12Q-9 -19 0 -19" stroke="#ff9e87" stroke-width="6" fill="none"/>
      <circle cx="26" cy="-3" r="11" fill="#ffcf61" stroke="#663e21" stroke-width="3"/>
      <path d="M26 7V-1M24 -1H28" stroke="#593420" stroke-width="3"/>
      </g>
    </g>
    <path class="${solved ? "paw-hug" : "paw-tap"}" d="${solved ? "M133 134C107 119 96 145 106 158C118 168 145 163 140 142" : "M77 148Q81 135 101 133C121 131 118 155 107 160Q90 165 79 158"}" fill="#282936" stroke="${outline}" stroke-width="3"/>
    ${solved ? glint(146, 33) : '<path d="M138 27Q136 14 151 13C168 12 171 30 158 36Q149 40 150 47M151 58V59" fill="none" stroke="#964321" stroke-width="7"/>'}
    ${glint(22, 24, .85)}`;
}

function snackMachine(solved) {
  const cups = Array.from({ length: 5 }, (_, i) => `<g transform="translate(${12 + i * 35} ${i % 2 ? 150 : 144})" stroke="${outline}" stroke-width="3">
      <path d="M0 0L4 22Q15 26 26 22L30 0Z" fill="${i === 4 && solved ? "#7caf93" : "#ffcc70"}"/>
      <ellipse cx="15" cy="0" rx="15" ry="5" fill="#fff3d2"/>
      <path d="M11 13L15 10L19 13L15 16Z" fill="#c67942" stroke-width="1.3"/>
    </g>`).join("");
  return `
    <circle cx="97" cy="95" r="83" fill="#c7e1de"/>
    <ellipse cx="100" cy="168" rx="89" ry="13" fill="#b0b69e"/>
    <path d="M115 18C96 40 110 63 140 55C117 53 108 39 115 18Z" stroke="#785328" stroke-width="3" fill="#f7bf58"/>
    ${glint(139, 22, .84)}${glint(174, 49, .6)}
    <g stroke="${outline}" stroke-width="3.7">
      <path d="M21 93L28 47Q29 33 42 33H77Q91 33 92 47L98 93Z" fill="#fffaf0"/>
      <path d="M20 80H99L105 138Q105 147 95 147H21Q13 147 13 138Z" fill="#538775"/>
      <path d="M36 144V116Q36 95 59 95Q82 95 82 116V144Z" fill="#2b413d"/>
      <rect x="38" y="46" width="43" height="21" rx="7" fill="#324841"/>
      <path class="feeder-light" d="M48 55H54M63 55H70M63 61H70" stroke="#f7c45b" stroke-width="3"/>
    </g>
    ${cameo(solved ? "66" : "小流儿", 82, 48, 113, solved ? "happy" : "surprised")}
    ${cups}`;
}

function muddyGlass(solved) {
  const paw = (x, y, scale) => `<g class="mud-print" style="animation-delay:${x * .008}s" transform="translate(${x} ${y}) scale(${scale}) rotate(-22)" fill="#986549">
    <path d="M-16 7Q-6 -8 0 -6Q6 -8 16 7C24 21 10 21 1 18C-10 21 -23 20 -16 7Z"/>
    <ellipse cx="-19" cy="-6" rx="4.5" ry="6.5" transform="rotate(-15 -19 -6)"/>
    <ellipse cx="-7" cy="-15" rx="5" ry="7"/><ellipse cx="7" cy="-15" rx="5" ry="7"/>
    <ellipse cx="19" cy="-6" rx="4.5" ry="6.5" transform="rotate(15 19 -6)"/>
  </g>`;
  return `
    <path d="M40 140V81C40 -4 166 -4 166 81V140Z" fill="#bbdcd9" stroke="#4b675d" stroke-width="9"/>
    <path d="M43 111Q82 56 115 87Q146 52 162 93V140H43Z" fill="#95bc91"/>
    <path d="M103 21V137M45 78H161" stroke="#fef1cb" stroke-width="6"/>
    ${solved ? '<circle cx="124" cy="51" r="14" fill="#ffd767"/>' : '<path d="M83 45L70 57M83 61L77 67M133 43L115 61" stroke="#fff7de" stroke-width="5"/>'}
    <rect x="28" y="135" width="150" height="13" rx="5" fill="#efbb75" stroke="${outline}" stroke-width="3"/>
    <ellipse cx="96" cy="164" rx="85" ry="12" fill="#d8b98c"/>
    ${cameo("小流儿", -4, 55, 119, solved ? "happy" : "curious")}
    ${paw(65, 166, .67)}${paw(104, 154, .55)}
    <path d="M148 118L180 157" stroke="${outline}" stroke-width="19"/>
    <path d="M148 117L180 157" stroke="#d88d48" stroke-width="11"/>
    <circle cx="134" cy="100" r="35" stroke="${outline}" stroke-width="6" fill="#e9f6f1"/>
    ${paw(134, 102, 1.08)}
    <path d="M111 90Q114 81 124 78" fill="none" stroke="white" stroke-width="5"/>
    ${glint(23, 43, .85)}${glint(174, 76, .7)}`;
}

export function caseArt(caseId, solved = false) {
  const draw = { "case-001": runawayBall, "case-002": snackMachine, "case-003": muddyGlass };
  if (!Object.hasOwn(draw, caseId)) return avatar("桂花", solved ? "happy" : "curious");
  return `<svg class="cat-case-art" width="100%" height="100%" viewBox="0 0 196 196" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${draw[caseId](solved)}</svg>`;
}
