// Everything the app knows about the Philips HD2616 (6 L), taken from its manual.
// Times are minutes. `range` is what the cooker lets you set.

export const PROGRAMS = {
  manual:   { label: "Manual",       time: 5,  range: [2, 59],  level: "Low",  levels: true },
  beef:     { label: "Beef/Lamb",    time: 40, range: [13, 59], level: "High" },
  chicken:  { label: "Chicken/Duck", time: 25, range: [12, 59], level: "High" },
  soup:     { label: "Soup",         time: 30, range: [25, 59], level: "High" },
  rice:     { label: "Rice",         time: 14, range: [14, 14], level: "Low" },
  porridge: { label: "Porridge",     time: 15, range: [2, 59],  level: "Low" },
};

export const MODES = {
  pressure: { label: "Pressure cook" },
  slow:     { label: "Slow cook",  time: 120, range: [120, 720], level: "Low", levels: true },
  reheat:   { label: "Reheat",     time: 15,  range: [15, 59] },
  steam:    { label: "Steam",      time: 10,  range: [3, 30], level: "Low" },
  sear:     { label: "Sauté/Sear", time: 3,   range: [3, 59], level: "Low", levels: true },
  bake:     { label: "Bake",       time: 45,  range: [10, 59] },
};

const two = (n) => String(n).padStart(2, "0");
export const clock = (min) => `${two(Math.floor(min / 60))}:${two(min % 60)}`;

export function sayTime(min) {
  const h = Math.floor(min / 60), m = min % 60;
  const hours = h ? `${h} hour${h > 1 ? "s" : ""}` : "";
  const mins = m ? `${m} minute${m > 1 ? "s" : ""}` : "";
  return [hours, mins].filter(Boolean).join(" ");
}

// The exact button presses for one setting. Each press becomes one screen.
export function presses({ mode, program, time, level }) {
  const list = [];
  const spec = mode === "pressure" ? PROGRAMS[program] : MODES[mode];
  const wanted = time ?? spec.time;
  const wantedLevel = level ?? spec.level;
  const base = { mode, program, level: spec.level };
  const add = (press, say, display, extra = {}) => list.push({ ...base, press, say, display, ...extra });

  if (mode === "pressure") {
    add("pressure", "Press **Pressure cook**.", "00:05", { program: "manual", level: "Low" });
    if (program !== "manual") add("turn", `Turn the knob until **${spec.label}** flashes.`, clock(spec.time));
  } else {
    add(mode, `Press **${MODES[mode].label}**.`, clock(spec.time));
  }

  const changeTime = wanted !== spec.time;
  const changeLevel = spec.levels && wantedLevel !== spec.level;
  if (changeTime || changeLevel) {
    const long = spec.range[1] > 60;
    add("knob", `Push the knob in. The ${long ? "hours" : "time"} will flash.`, clock(spec.time), { flash: long ? "h" : "all" });
    if (long) {
      add("turn", `Turn the knob until the screen says **${clock(wanted)}**.`, clock(wanted), { flash: "h" });
      add("knob", "Push the knob in. Now the minutes flash.", clock(wanted), { flash: "m" });
      add("knob", `Leave the minutes at **${two(wanted % 60)}**. Push the knob in again.`, clock(wanted), { flash: "m" });
    } else {
      if (changeTime) add("turn", `Turn the knob until the screen says **${clock(wanted)}**.`, clock(wanted), { flash: "all" });
      add("knob", "Push the knob in to keep that time.", clock(wanted));
    }
    if (spec.levels) {
      if (changeLevel) add("turn", `Turn the knob until **${wantedLevel}** lights up.`, clock(wanted), { level: wantedLevel, flash: "level" });
      add("knob", `Push the knob in to keep **${wantedLevel}**.`, clock(wanted), { level: wantedLevel });
    }
  } else if (mode !== "pressure") {
    add("knob", "Push the knob in to say yes.", clock(spec.time));
  }
  add("start", "Press the **start** button. It has a triangle and two lines.", clock(wanted), { level: wantedLevel });
  return list;
}

// ---------- pictures ----------

const ICONS = {
  pressure: `<path d="M-14-8v13a6 6 0 0 0 6 6H8a6 6 0 0 0 6-6V-8"/><path d="M-16-8H16M-4-13H4"/><text x="0" y="6" text-anchor="middle" class="kpa">kPa</text>`,
  slow: `<path d="M-14-8v13a6 6 0 0 0 6 6h4M-16-8H8M-8-13H0"/><path d="M3-3H15M3 12H15M4.500-3c0 5 3.500 5.500 4.500 7.500C10 2 13.500 2 13.500-3M4.500 12c0-5 3.500-5.500 4.500-7.500 1 2 4.500 2.500 4.500 7.500"/>`,
  reheat: `<path d="M-6-12A13 13 0 1 0 6-12"/><path d="M-11-14l5 2-2 5"/><path d="M-5-4c-2 3 2 5 0 8M0-4c-2 3 2 5 0 8M5-4c-2 3 2 5 0 8"/>`,
  steam: `<path d="M-14-8v13a6 6 0 0 0 6 6M-16-8H12M-6-13H2"/><path d="M-1 5a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 1 7M2 4v8M6 4v9M10 4v8"/>`,
  sear: `<path d="M-15-9v4a4 4 0 0 0 4 4H1a4 4 0 0 0 4-4v-3H16"/><path d="M-10 3c-2 3 2 5 0 9M-5 3c-2 3 2 5 0 9M0 3c-2 3 2 5 0 9"/>`,
  bake: `<path d="M-13 0a6 6 0 0 1 3-9 10 7 0 0 1 20 0 6 6 0 0 1 3 9z"/><path d="M-11 0l3 11H8l3-11M-4 3v5M0 3v5M4 3v5"/>`,
};
const BUTTONS = {
  pressure: [88, 222, "Pressure cook"], slow: [88, 288, "Slow cook"], reheat: [88, 354, "Reheat"],
  steam: [272, 222, "Steam"], sear: [272, 288, "Sauté/Sear"], bake: [272, 354, "Bake"],
};
const PROGRAM_POS = {
  manual: [104, 62, "end"], beef: [104, 96, "end"], chicken: [104, 130, "end"],
  soup: [256, 62, "start"], rice: [256, 96, "start"], porridge: [256, 130, "start"],
};
const LOWER = { back: 72, delay: 144, addfood: 216, start: 288 };
const LOWER_ICON = {
  back: `<path d="M-8-4H5a4.500 4.500 0 0 1 0 9H-3"/><path d="M-4-8l-5 4 5 4"/>`,
  delay: `<path d="M7-7A9.500 9.500 0 1 0 9 3"/><path d="M0-5v5l4 2"/>`,
  addfood: `<path d="M-8-1v5a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-5M-10-1h20M-3-9h.1M1-6h.1M5-10h.1"/>`,
  start: `<path d="M-8-6v12l8-6z" fill="currentColor"/><path d="M4-6v12M9-6v12"/>`,
};

// The front of the cooker. `s` is one entry from presses(), or {} for a plain picture.
export function panel(s = {}, { tappable = false } = {}) {
  const knobActive = s.press === "turn" || s.press === "knob";
  const btn = ([key, [x, y, label]]) => {
    const on = s.press === key, dim = s.press && !on && s.mode !== key;
    const tap = tappable ? ` data-part="${key}" tabindex="0" role="button" aria-label="${label}"` : "";
    return `<g class="fn ${on ? "hit" : ""} ${dim ? "dim" : ""}"${tap} transform="translate(${x} ${y})">
      <rect class="pad" x="-54" y="-31" width="108" height="62" rx="10"/>
      <g class="ico" transform="translate(0 -8)">${ICONS[key]}</g><text class="lbl" y="23" text-anchor="middle">${label}</text></g>`;
  };
  const prog = ([key, [x, y, anchor]]) =>
    `<text class="prog ${s.mode === "pressure" ? (s.program === key ? "on" : "off") : s.press ? "off" : ""} ${s.press === "turn" && s.program === key && !s.flash ? "blink" : ""}" x="${x}" y="${y}" text-anchor="${anchor}">${PROGRAMS[key].label}</text>`;
  const low = ([key, x]) => {
    const on = s.press === key, dim = s.press && !on;
    const tap = tappable ? ` data-part="${key}" tabindex="0" role="button" aria-label="${key}"` : "";
    return `<g class="low ${on ? "hit" : ""} ${dim ? "dim" : ""}"${tap} transform="translate(${x} 428)"><circle class="pad" r="24"/><circle class="edge" r="17"/><g class="ico small">${LOWER_ICON[key]}</g></g>`;
  };
  const [h, m] = (s.display ?? "--:--").split(":");
  const digits = s.display
    ? `<tspan class="${["h", "all"].includes(s.flash) ? "blink" : ""}">${h}</tspan>:<tspan class="${["m", "all"].includes(s.flash) ? "blink" : ""}">${m}</tspan>`
    : "– –";
  const pill = (name, x) => `<g class="pill ${s.level === name ? "on" : ""} ${s.flash === "level" && s.level === name ? "blink" : ""}" transform="translate(${x} 150)"><rect x="-22" y="-11" width="44" height="21" rx="10.500"/><text y="5" text-anchor="middle">${name}</text></g>`;
  const turning = s.press === "turn" ? `<g class="spin"><path d="M-49-22A54 54 0 0 1 49-22"/><path d="M36-26l14 6 3-15"/></g>` : "";
  const push = s.press === "knob" ? `<g class="push"><circle r="51"/><text y="7" text-anchor="middle">PUSH</text></g>` : "";
  const knobTap = tappable ? ` data-part="knob" tabindex="0" role="button" aria-label="Knob"` : "";

  return `<svg class="panel" viewBox="-12 8 384 460" role="img" aria-label="Front of the cooker${s.display ? `, screen shows ${s.display}` : ""}">
    <path class="glass" d="M-8 24Q-8 14 2 14H358Q368 14 368 24V340C368 415 320 462 236 462H124C40 462 -8 415 -8 340Z"/>
    ${Object.entries(PROGRAM_POS).map(prog).join("")}
    <text class="digits" x="180" y="112" text-anchor="middle">${digits}</text>
    ${pill("Low", 154)}${pill("High", 206)}
    <rect class="deck" x="10" y="182" width="340" height="208" rx="14"/>
    ${Object.entries(BUTTONS).map(btn).join("")}
    <g class="knob ${knobActive ? "hit" : ""}"${knobTap} transform="translate(180 288)"><circle class="ringo" r="40"/><circle class="cap" r="32"/>${turning}${push}</g>
    ${Object.entries(LOWER).map(low).join("")}
  </svg>`;
}

const padlock = (x, y, open) => `<g class="lock ${open ? "open" : ""}" transform="translate(${x} ${y})"><rect x="-13" y="-4" width="26" height="20" rx="4"/><path d="${open ? "M-2 -4v-7a8 8 0 0 1 16 0v3" : "M-8 -4v-6a8 8 0 0 1 16 0v6"}"/></g>`;

// Lid seen from the front. closing: arrow moves left to the shut padlock.
export function lidPicture(closing) {
  const x = closing ? 160 : 262;
  return `<svg class="scene" viewBox="0 0 360 230" role="img" aria-label="${closing ? "Arrow on lid lines up with the shut padlock" : "Arrow on lid lines up with the open padlock"}">
    <path class="lid" d="M52 118V74Q52 52 84 46L132 38Q140 14 180 14T228 38L276 46Q308 52 308 74V118Z"/>
    <path class="handle" d="M132 38Q140 14 180 14T228 38Z"/>
    <rect class="rim" x="30" y="120" width="300" height="42" rx="12"/>
    <path class="body" d="M46 162H314V212Q314 226 300 226H60Q46 226 46 212Z"/>
    <path class="mark" d="M${x - 14} 92h28l-14 20z"/>
    ${padlock(160, 136, false)}${padlock(262, 136, true)}
    <circle class="target" cx="${x}" cy="122" r="37"/>
    <path class="sweep" d="${closing ? "M286 82Q240 70 194 80M206 66l-14 14 18 9" : "M136 82Q182 70 228 80M216 66l14 14-18 9"}"/>
  </svg>`;
}

// The little pin on top of the lid. Up = pressure inside. Down = safe.
export function pinPicture() {
  const one = (x, up) => `<g transform="translate(${x} 0)">
    <path class="lid" d="M-76 176V146Q-76 132-58 128L-44 124Q-40 96 0 96T44 124L58 128Q76 132 76 146V176Z"/>
    <path class="handle" d="M-44 124Q-40 96 0 96T44 124Z"/>
    <rect class="${up ? "pinup" : "pindown"}" x="-9" y="${up ? 66 : 92}" width="18" height="${up ? 34 : 9}" rx="3"/>
    <g class="${up ? "no" : "yes"}" transform="translate(0 34)"><circle r="24"/><path d="${up ? "M-9-9L9 9M9-9L-9 9" : "M-11 0l8 8L11-8"}"/></g>
    <text class="cap2" y="206" text-anchor="middle">${up ? "Pin up: wait" : "Pin down: safe"}</text></g>`;
  return `<svg class="scene" viewBox="0 0 360 216" role="img" aria-label="Pin up means wait. Pin down means safe to open.">${one(92, true)}${one(268, false)}</svg>`;
}

export function steamPicture() {
  return `<svg class="scene" viewBox="0 0 360 230" role="img" aria-label="Steam comes out of the top of the lid. Keep hands away.">
    <g class="steam"><path d="M150 64c-18-16 14-24 0-46"/><path d="M180 58c-18-18 16-28 0-52"/><path d="M210 64c-18-16 14-24 0-46"/></g>
    <path class="lid" d="M52 158V126Q52 108 84 102L132 94Q140 72 180 72T228 94L276 102Q308 108 308 126V158Z"/>
    <path class="handle" d="M132 94Q140 72 180 72T228 94Z"/>
    <rect class="rim" x="30" y="160" width="300" height="30" rx="10"/><path class="body" d="M46 190H314V230H46Z"/>
    <circle class="danger" cx="180" cy="50" r="56"/></svg>`;
}

// Light bar on the rim: heating, cooking, keep warm.
export function barPicture(quiet) {
  const parts = quiet ? ["Cooking", "Keep warm"] : ["Heating up", "Cooking", "Keep warm"];
  return `<ol class="bar">${parts.map((p) => `<li><span></span>${p}</li>`).join("")}</ol>`;
}

// ---------- the food, seen from above, in the pot ----------

function random(seed) {
  let t = [...seed].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
const BIT = {
  cube: [13, (c) => `<rect x="-10" y="-9" width="20" height="18" rx="5" fill="${c}"/><rect x="-7" y="-7" width="11" height="4" rx="2" fill="#fff" opacity=".18"/>`],
  ball: [15, (c) => `<circle r="12" fill="${c}"/><circle cx="-4" cy="-4" r="3.500" fill="#fff" opacity=".35"/>`],
  disc: [11, (c) => `<ellipse rx="9.500" ry="8.500" fill="${c}"/><circle r="4" fill="#fff" opacity=".22"/>`],
  ring: [9, (c) => `<path d="M-7 2a7 7 0 0 1 14 0" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`],
  leaf: [6, (c) => `<path d="M-6 0Q0-6 6 0 0 6-6 0Z" fill="${c}"/>`],
  strip: [10, (c) => `<path d="M-13 2Q-4-7 3-1T14-3" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`],
  grain: [2.5, (c) => `<ellipse rx="4.500" ry="1.900" fill="${c}"/>`],
};
export function potArt(seed, pot) {
  const rnd = random(seed), placed = [];
  const { base, bits } = pot ?? { base: "#9a5a2b", bits: [["cube", "#6b3517", 9], ["disc", "#ee8a2c", 8], ["leaf", "#4c8a3c", 8]] };
  const shapes = bits.flatMap(([kind, color, n]) => {
    const [size, draw] = BIT[kind] ?? BIT.cube;
    return Array.from({ length: n }, () => {
      let best = null;
      for (let i = 0; i < 24; i++) { // keep the spot with most room around it
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (58 - size);
        const p = { x: Math.cos(a) * r, y: Math.sin(a) * r, size };
        p.room = Math.min(99, ...placed.map((q) => Math.hypot(q.x - p.x, q.y - p.y) - q.size - size));
        if (!best || p.room > best.room) best = p;
      }
      placed.push(best);
      return `<g transform="translate(${best.x.toFixed(1)} ${best.y.toFixed(1)}) rotate(${(rnd() * 360) | 0})">${draw(color)}</g>`;
    });
  });
  return `<svg class="pot" viewBox="-80 -80 160 160" aria-hidden="true"><circle r="78" fill="#c9d1d6"/><circle r="74" fill="#23292e"/><circle r="66" fill="#363d43"/><circle r="61" fill="${base}"/>${shapes.join("")}<path d="M-52-36A63 63 0 0 1-8-62" fill="none" stroke="#fff" stroke-width="3" opacity=".3" stroke-linecap="round"/></svg>`;
}
