import { PROGRAMS, MODES, presses, panel, sayTime, lidPicture, pinPicture, steamPicture, barPicture, potArt } from "./cooker.js";
import { TOPICS, PARTS, RULES } from "./help.js";

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const plain = (s) => String(s ?? "").replaceAll("**", "");

// ---------- saved on this phone ----------
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem("easypot." + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("easypot." + key, JSON.stringify(value)); return true; }
    catch { toast("This phone is full. That was not saved."); return false; }
  },
};

const photos = {
  urls: {},
  key: (id) => `photo-of/${encodeURIComponent(id)}`,
  async load() {
    if (!("caches" in window)) return;
    const box = await caches.open("easy-pot-photos");
    for (const req of await box.keys()) {
      const id = decodeURIComponent(req.url.split("/photo-of/")[1]);
      this.urls[id] = URL.createObjectURL(await (await box.match(req)).blob());
    }
  },
  async save(id, file) {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: img.width * scale, height: img.height * scale });
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.8));
    await (await caches.open("easy-pot-photos")).put(this.key(id), new Response(blob));
    this.urls[id] = URL.createObjectURL(blob);
  },
  async remove(id) {
    delete this.urls[id];
    await (await caches.open("easy-pot-photos")).delete(this.key(id));
  },
};

let shared = [];
const mine = () => store.get("mine", []);
const all = () => [...mine(), ...shared];
const find = (id) => all().find((r) => r.id === id);

// ---------- times ----------
const HEAT_UP = 15, LET_STEAM_OUT = 10; // rough on purpose: the manual gives no figure
const specOf = (c) => (c.mode === "pressure" ? PROGRAMS[c.program] : MODES[c.mode]);
const nameOf = (c) => (c.mode === "pressure" ? `Pressure cook, ${specOf(c).label}` : specOf(c).label);
const timeOf = (c) => c.time ?? specOf(c).time;
const steamy = (c) => ["pressure", "steam"].includes(c.mode);
const cookMinutes = (c) => timeOf(c) + (steamy(c) ? HEAT_UP + LET_STEAM_OUT : 0);
const allUp = (r) => (r.prep ?? 10) + r.steps.reduce((sum, s) => sum + (s.cook ? cookMinutes(s.cook) : 0), 0);
const short = (min) => {
  const n = min > 60 ? Math.round(min / 5) * 5 : min, h = Math.floor(n / 60), m = n % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
};
const clockTime = (ms) => new Date(ms).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true });
const KIND = { pressure: "Pressure cook", slow: "Slow cook", other: "No cooker" };

// ---------- small bits of page ----------
const ICON = {
  recipes: `<path d="M5 9h14v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 9h18M9 5h6"/>`,
  list: `<path d="M4 7l2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7"/>`,
  cooker: `<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="14" r="3"/><path d="M8 8h8"/>`,
  add: `<path d="M12 5v14M5 12h14"/>`,
  back: `<path d="M15 5l-7 7 7 7"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  down: `<path d="M12 5v14M6 13l6 6 6-6"/>`,
  play: `<path d="M8 5v14l11-7z" fill="currentColor"/>`,
  tick: `<path d="M5 13l4 4L19 7"/>`,
  heart: `<path d="M12 20S4 15 4 9.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15 12 20 12 20z"/>`,
  sound: `<path d="M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>`,
  send: `<path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/>`,
  camera: `<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>`,
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const picture = (r) => (photos.urls[r.id] ? `<img class="photo" src="${photos.urls[r.id]}" alt="">` : potArt(r.id, r.pot));
const backLink = (href) => `<a class="round" href="${href}" aria-label="Back">${icon("back")}</a>`;
const top = (title, back) => `<header class="top">${back ? backLink(back) : ""}<h1>${esc(title)}</h1></header>`;
const points = (list) => `<ul class="points">${list.map((p) => `<li>${rich(p)}</li>`).join("")}</ul>`;
const tickRow = (attrs, on, inside) =>
  `<li><button ${attrs} aria-pressed="${on}"><span class="box">${icon("tick")}</span><span>${inside}</span></button></li>`;
const missing = () => `${top("Can’t find that", "#/")}<p class="empty">That page or recipe is not here.</p>`;

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

async function send(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); }
    catch (e) { if (e.name !== "AbortError") toast("That did not send. Try again."); }
    return;
  }
  try { await navigator.clipboard.writeText(text); toast("Copied. Now paste it in a message."); }
  catch { toast("Could not copy that."); }
}

// ---------- recipe list ----------
const SIZES = [["Normal", 19], ["Big", 22], ["Biggest", 25]];
const applySize = () => { document.documentElement.style.fontSize = SIZES[store.get("size", 0)][1] + "px"; };

let filter = "all";
function home() {
  const loves = store.get("loves", []);
  const now = store.get("cooking", null), cooking = now && find(now.id);
  const onIphone = /iPhone|iPad/.test(navigator.userAgent);
  const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const list = all().filter((r) => filter === "all" || (filter === "loves" ? loves.includes(r.id) : r.kind === filter));
  const chip = (id, label) => `<button class="chip" data-do="filter" data-v="${id}" aria-pressed="${filter === id}">${label}</button>`;
  const card = (r) => `<a class="card" href="#/r/${esc(r.id)}">
      <div class="art">${picture(r)}</div>
      <div><h2>${esc(r.title)}</h2><p>${KIND[r.kind] ?? ""}<br>${short(allUp(r))} all up</p>
      ${r.video ? `<span class="tag">${icon("play")}Video</span>` : ""}${loves.includes(r.id) ? `<span class="tag love">${icon("heart")}Loved</span>` : ""}</div></a>`;

  return `<header class="top home"><h1>What’s for dinner?</h1>
      <button class="aa" data-do="size" aria-label="Change text size">A<span>A</span></button></header>
    ${cooking ? `<a class="now" href="#/cook/${esc(now.id)}"><span><b>You are cooking: ${esc(cooking.title)}</b>${now.readyAt ? `Ready about ${clockTime(now.readyAt)}` : "Go back to your step"}</span>${icon("play")}</a>` : ""}
    ${onIphone && !installed && !store.get("hideInstall", false) ? `<aside class="install"><b>Put this on your home screen</b>
      <p>Tap the Share button in Safari, then <b>Add to Home Screen</b>.</p><button class="plainbtn" data-do="hideInstall">Hide this</button></aside>` : ""}
    <div class="chips">${chip("all", "All")}${chip("pressure", "Pressure")}${chip("slow", "Slow")}${chip("loves", "Loved")}</div>
    <div class="cards">${list.map(card).join("") || `<p class="empty">${filter === "loves" ? "Tap the heart on a recipe to keep it here." : "Nothing here yet."}</p>`}</div>`;
}

// ---------- one recipe ----------
function recipePage(id) {
  const r = find(id);
  if (!r) return missing();
  const have = store.get("have." + id, []), loved = store.get("loves", []).includes(id);
  const cook = r.steps.find((s) => s.cook)?.cook, key = esc(id);
  return `<header class="top">${backLink("#/")}<span></span>
      <button class="round love" data-do="love" data-id="${key}" aria-pressed="${loved}" aria-label="Favourite">${icon("heart")}</button></header>
    <div class="hero">${picture(r)}</div>
    <h1 class="title">${esc(r.title)}</h1>${r.blurb ? `<p class="blurb">${esc(r.blurb)}</p>` : ""}
    <dl class="facts"><div><dt>Feeds</dt><dd>${esc(r.serves ?? 4)}</dd></div><div><dt>Your work</dt><dd>${short(r.prep ?? 10)}</dd></div><div><dt>All up</dt><dd>${short(allUp(r))}</dd></div></dl>
    <p class="ready">Start now, eat about <b>${clockTime(Date.now() + allUp(r) * 60000)}</b></p>
    ${r.video ? `<button class="watch" data-do="watch" data-id="${key}">${icon("play")}<span><b>Watch the video</b>${r.video.by ? `by ${esc(r.video.by)}` : ""}</span></button>` : ""}
    ${r.heads ? `<p class="heads">${rich(r.heads)}</p>` : ""}
    <section><h2>Get these out</h2><p class="hint">Tap what you have.</p>
      <ul class="ticks">${r.ingredients.map((g, i) => tickRow(`data-do="have" data-id="${key}" data-i="${i}"`, have.includes(i),
        `${g.qty ? `<b>${esc(g.qty)}</b> ` : ""}${esc(g.item)}${g.note ? `<small>${esc(g.note)}</small>` : ""}`)).join("")}</ul>
      <button class="second" data-do="shop" data-id="${key}">Put the rest on my shopping list</button></section>
    ${cook ? `<section class="setcard"><h2>Cooker setting</h2><p><b>${esc(nameOf(cook))}</b><br>${sayTime(timeOf(cook))}${cook.level ? `, ${cook.level}` : ""}</p>
      <p class="hint">You will see each button when you get there.</p></section>` : ""}
    <section><h2>What you will do</h2><ol class="plan">${r.steps.map((s) => `<li>${esc(s.title)}</li>`).join("")}</ol></section>
    ${r.keeps ? `<section><h2>Leftovers</h2><p>${esc(r.keeps)}</p></section>` : ""}
    <section><h2>My notes</h2><textarea data-note="${key}" rows="3" aria-label="My notes" placeholder="Less salt next time">${esc(store.get("note." + id, ""))}</textarea></section>
    <section class="extras">
      <label class="second">${icon("camera")}${photos.urls[id] ? "Change my photo" : "Add my photo"}<input type="file" accept="image/*" data-photo="${key}"></label>
      <button class="second" data-do="sendRecipe" data-id="${key}">${icon("send")}Send to someone</button>
      ${r.mine ? `<a class="second" href="#/edit/${key}">Change this recipe</a><button class="second danger" data-do="delete" data-id="${key}">Delete this recipe</button>` : ""}
    </section>
    <div class="dock"><a class="go" href="#/cook/${key}/0">Start cooking</a></div>`;
}

// ---------- cooking, one thing per screen ----------
const WAKE = "Screen dark? Check the plug, then push the knob.";

function screens(r) {
  const out = [];
  r.steps.forEach((s, n) => {
    const push = (x) => out.push({ n, step: s.title, ...x });
    const buttons = (setting, first) => presses(setting).forEach((p, i, list) =>
      push({ kind: "press", press: p, title: `Button ${i + 1} of ${list.length}`, text: p.say, tip: i ? "" : first }));
    const doing = { kind: "do", uses: (s.uses ?? []).map((k) => r.ingredients[k]), title: s.title, text: s.text, tip: s.tip, at: s.at, until: s.until };
    if (s.sear) {
      buttons({ mode: "sear", ...s.sear }, `Leave the lid off. ${WAKE}`);
      push(doing);
      push({ kind: "press", press: { press: "back", mode: "none" }, title: "Stop the heat", text: "Press the **back arrow**.", tip: "Has it already beeped and stopped? Just tap Next." });
    } else if (s.cook) {
      push({ kind: "pic", pic: lidPicture(true), title: "Close the lid", text: "Wipe the outside of the pot dry and put it in. Put the lid on. Turn it until the arrow points at the **shut** padlock." });
      buttons(s.cook, WAKE);
      push({ kind: "wait", cook: s.cook, title: "Now leave it alone" });
      if (steamy(s.cook)) push({ kind: "pic", pic: pinPicture(), title: "Look at the pin", text: "It is on top of the lid. When the pin is **down**, it is safe to open." });
      push({ kind: "pic", pic: lidPicture(false), title: "Open the lid", text: "Turn the lid until the arrow points at the **open** padlock. Tip it away from your face.", tip: "Hold a tea towel under the lid. Hot water drips off it." });
    } else push(doing);
  });
  return out;
}

function waiting(c, readyAt) {
  const time = sayTime(timeOf(c)), steam = steamy(c);
  return {
    body: `${steam ? steamPicture() : ""}<p class="eta">Ready about <b>${clockTime(readyAt)}</b></p>${barPicture(!steam)}`,
    text: steam
      ? `It heats up first, then cooks for ${time}. Then it **puffs out steam by itself**. That is normal.`
      : `It cooks for ${time}. It beeps when it is done, then keeps the food warm.`,
    tip: steam ? "Keep hands away from the top. The screen shows moving lines while it heats up." : "Try not to lift the lid.",
  };
}

function cookPage(id, where) {
  const r = find(id);
  if (!r) return missing();
  const list = screens(r), was = store.get("cooking", null), same = was?.id === id;
  const i = Math.min(Math.max(where ?? (same ? was.i : 0), 0), list.length - 1), s = list[i], key = esc(id);
  // The ready time is fixed the first time the waiting screen shows, so coming back does not move it.
  const readyAt = s.kind !== "wait" ? null : same && was.waiting === i ? was.readyAt : Date.now() + cookMinutes(s.cook) * 60000;
  store.set("cooking", { id, i, readyAt, waiting: s.kind === "wait" ? i : null });

  const wait = s.kind === "wait" ? waiting(s.cook, readyAt) : {};
  const body = s.kind === "press" ? panel(s.press) : s.pic ?? wait.body ?? "";
  const text = s.text ?? wait.text, tip = s.tip ?? wait.tip, last = i === list.length - 1;
  return `<div class="cook ${s.kind}">
    <header class="cookbar"><a class="round" href="#/r/${key}" aria-label="Leave cooking">${icon("close")}</a>
      <p>Step ${s.n + 1} of ${r.steps.length}<b>${esc(s.step)}</b></p>
      <button class="round" data-do="read" aria-pressed="${store.get("read", false)}" aria-label="Read it out loud">${icon("sound")}</button></header>
    <div class="track" aria-hidden="true"><i style="width:${((i + 1) / list.length) * 100}%"></i></div>
    <div class="screen">${s.kind === "wait" ? body : ""}<h1>${esc(s.title)}</h1>${text ? `<p class="say">${rich(text)}</p>` : ""}${s.uses?.length ? `<ul class="uses">${s.uses.map((g) => `<li><b>${esc(g.qty)}</b><span>${esc(g.item)}${g.note ? `<small>${esc(g.note)}</small>` : ""}</span></li>`).join("")}</ul>` : ""}${tip ? `<p class="tip">${rich(tip)}</p>` : ""}${s.kind === "wait" ? "" : body}
      ${s.at != null && r.video ? `<button class="second" data-do="watch" data-id="${key}" data-at="${s.at}" data-until="${s.until ?? ""}">${icon("play")}Show me this bit</button>` : ""}</div>
    <div class="dock two"><button class="more" data-do="more" hidden>More below ${icon("down")}</button><button class="prev" data-do="step" data-id="${key}" data-i="${i - 1}" ${i ? "" : "disabled"}>Back</button>
      <button class="go" data-do="${last ? "finish" : "step"}" data-id="${key}" data-i="${i + 1}">${s.kind === "wait" ? "It has beeped" : last ? "All done" : "Next"}</button></div></div>`;
}

// ---------- shopping list ----------
function listPage() {
  const items = store.get("shop", []), groups = [...new Set(items.map((x) => x.from))];
  const row = (x, i) => tickRow(`data-do="bought" data-i="${i}"`, !!x.done, `${x.qty ? `<b>${esc(x.qty)}</b> ` : ""}${esc(x.item)}`);
  return `${top("Shopping list")}
    <form class="quick" data-form="shop"><input name="item" aria-label="Add something" placeholder="Add something" autocomplete="off" enterkeyhint="done"><button>Add</button></form>
    ${groups.map((g) => `<section><h2>${esc(g || "Other things")}</h2><ul class="ticks">${items.map((x, i) => (x.from === g ? row(x, i) : "")).join("")}</ul></section>`).join("")}
    ${items.length ? `<section class="extras"><button class="second" data-do="sendList">${icon("send")}Send this list</button>
      <button class="second" data-do="clearDone">Clear ticked things</button><button class="second danger" data-do="clearAll">Clear the whole list</button></section>`
      : `<p class="empty">Nothing to buy. Open a recipe, tick what you have, and the rest can go here.</p>`}`;
}

// ---------- my cooker ----------
function helpPage() {
  const groups = [...new Set(TOPICS.map((t) => t.group))];
  const row = (x) => `<tr><td>${x.label}</td><td>${sayTime(x.time)}</td><td>${x.level ?? ""}</td></tr>`;
  return `${top("My cooker")}<p class="lead">Philips 3000 Multicooker, 6 litres (HD2616).</p>
    <div class="tapme"><p><b>Tap any button to see what it does.</b></p>${panel({}, { tappable: true })}<div id="part" role="status"></div></div>
    ${groups.map((g) => `<section><h2>${g}</h2><div class="links">${TOPICS.filter((t) => t.group === g).map((t) => `<a href="#/help/${t.id}">${t.title}</a>`).join("")}</div></section>`).join("")}
    <section class="setcard warn"><h2>Stay safe</h2>${points(RULES)}</section>
    <section><h2>Times it picks for you</h2><table><tbody>${Object.values(PROGRAMS).map(row).join("")}${["slow", "steam", "sear", "reheat", "bake"].map((m) => row(MODES[m])).join("")}</tbody></table>
      <p class="hint">For pressure cooking and steam, add about 25 minutes for heating up and letting the steam out.</p></section>`;
}

function topicPage(id) {
  const t = TOPICS.find((x) => x.id === id);
  if (!t) return missing();
  const pics = { close: lidPicture(true), open: lidPicture(false), pin: pinPicture() };
  const list = t.setting ? presses(t.setting) : [];
  return `${top(t.title, "#/help")}<div class="topic">
    ${(t.pics ?? []).map((p) => pics[p]).join("")}${t.press ? panel({ press: t.press, mode: "none" }) : ""}${points(t.points)}</div>
    ${list.length ? `<section><h2>The buttons</h2>${t.setting.time ? `<p class="hint">This example is ${sayTime(t.setting.time)}. Set your own time the same way.</p>` : ""}
      <ol class="presses">${list.map((p) => `<li><p>${rich(p.say)}</p>${panel(p)}</li>`).join("")}</ol></section>` : ""}`;
}

// ---------- adding recipes ----------
function addPage() {
  return `${top("Add a recipe")}
    <section class="setcard"><h2>Found a video?</h2><p>Paste the link and send it on. It gets turned into easy steps, then shows up in this app.</p>
      <form data-form="link"><input name="link" type="url" inputmode="url" aria-label="Video link" placeholder="Paste the link" autocomplete="off" required><button class="go">Send it to be added</button></form></section>
    <section class="setcard"><h2>Have your own recipe?</h2><p>Type it in. It is saved on this phone only.</p><a class="second" href="#/new">Write my own recipe</a></section>`;
}

function formPage(id) {
  const r = id ? find(id) : null;
  if (id && !r?.mine) return missing();
  const cookAt = r ? r.steps.findIndex((s) => s.cook) : -1;
  const cook = r?.steps[cookAt]?.cook ?? { mode: "pressure", program: "chicken" };
  const picked = r && cookAt < 0 ? "none" : cook.mode === "pressure" ? `pressure:${cook.program}` : cook.mode;
  const texts = (list) => (list ?? []).map((s) => s.text).join("\n");
  const option = (v, label) => `<option value="${v}" ${v === picked ? "selected" : ""}>${label}</option>`;
  const area = (name, label, hint, value, rows) => `<label>${label}<small>${hint}</small><textarea name="${name}" rows="${rows}">${esc(value)}</textarea></label>`;
  return `${top(r ? "Change recipe" : "My own recipe", r ? `#/r/${esc(id)}` : "#/add")}
    <form class="write" data-form="recipe" data-id="${esc(id ?? "")}">
      <label>Name<input name="title" required maxlength="80" value="${esc(r?.title)}"></label>
      <label>How many does it feed?<input name="serves" type="number" inputmode="numeric" min="1" max="20" value="${esc(r?.serves ?? 4)}"></label>
      ${area("ingredients", "What goes in it", "One thing on each line", (r?.ingredients ?? []).map((g) => g.item).join("\n"), 6)}
      ${area("before", "What to do first", "One step on each line", texts(cookAt < 0 ? r?.steps : r.steps.slice(0, cookAt)), 5)}
      <label>Cooker setting<select name="setting">${Object.entries(PROGRAMS).map(([k, p]) => option(`pressure:${k}`, `Pressure cook: ${p.label}`)).join("")}
        ${["slow", "steam", "bake", "reheat"].map((m) => option(m, MODES[m].label)).join("")}${option("none", "I will not use the cooker")}</select></label>
      <div class="pair" data-times></div>
      ${area("after", "What to do after", "One step on each line", cookAt < 0 ? "" : texts(r.steps.slice(cookAt + 1)), 3)}
      <p class="error" role="alert"></p><button class="go">Save recipe</button>
    </form>`;
}

// Only offers times the cooker can really do.
function fillTimes(form, cook) {
  const [mode, program] = form.setting.value.split(":"), box = $("[data-times]", form);
  if (mode === "none") { box.innerHTML = ""; return; }
  const spec = specOf({ mode, program }), [min, max] = spec.range, long = max > 60, per = long ? 60 : 1;
  const time = cook?.time ?? spec.time, level = cook?.level ?? spec.level;
  box.innerHTML = `${min === max ? `<p class="hint">The cooker sets this time itself: ${sayTime(min)}.</p>`
    : `<label>${long ? "Hours" : "Minutes"}<small>${min / per} to ${max / per}</small><input name="time" type="number" inputmode="numeric" required min="${min / per}" max="${max / per}" value="${time / per}"></label>`}
    ${spec.levels ? `<label>${mode === "pressure" ? "Pressure" : "Heat"}<small>Low or High</small><select name="level">${["Low", "High"].map((l) => `<option ${l === level ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}`;
}

function saveRecipe(f) {
  const lines = (name) => f[name].value.split("\n").map((x) => x.trim()).filter(Boolean);
  const step = (text) => ({ title: text.split(/[.,]/)[0].split(" ").slice(0, 5).join(" "), text });
  const [mode, program] = f.setting.value.split(":"), steps = lines("before").map(step);
  if (mode !== "none") {
    const spec = specOf({ mode, program }), per = spec.range[1] > 60 ? 60 : 1;
    steps.push({ title: "Cook it", cook: { mode, ...(program && { program }), time: f.time ? Math.round(+f.time.value * per) : spec.time, ...(f.level && { level: f.level.value }) } });
  }
  steps.push(...lines("after").map(step));
  const ingredients = lines("ingredients").map((item) => ({ qty: "", item }));
  if (!ingredients.length || !steps.length) {
    $(".error", f).textContent = ingredients.length ? "Add at least one step." : "Add at least one thing that goes in it.";
    return;
  }
  const old = f.dataset.id && find(f.dataset.id);
  const r = {
    id: old?.id ?? `my-${Date.now().toString(36)}`, mine: true, title: f.title.value.trim(),
    kind: ["pressure", "slow"].includes(mode) ? mode : "other", serves: +f.serves.value || 4, prep: 15, ingredients, steps,
  };
  if (store.set("mine", old ? mine().map((x) => (x.id === r.id ? r : x)) : [r, ...mine()])) { toast("Saved"); go(`#/r/${r.id}`); }
}

// ---------- video ----------
const video = { frame: null, clip: null };
const SITES = {
  // Phones only autoplay without sound: fine for a short bit, not for the whole video.
  tiktok: (v, from) => `https://www.tiktok.com/player/v1/${v.id}?rel=0&autoplay=${from == null ? 0 : 1}&music_info=0&description=0`,
  youtube: (v, from) => `https://www.youtube-nocookie.com/embed/${v.id}?playsinline=1&rel=0&autoplay=1&start=${Math.floor(from ?? 0)}`,
  instagram: (v) => `https://www.instagram.com/reel/${v.id}/embed/`,
};
const player = (type, value) => video.frame?.contentWindow?.postMessage({ "x-tiktok-player": true, type, value }, "https://www.tiktok.com");

function openVideo(r, clip) {
  const box = $("#video");
  video.clip = clip;
  box.innerHTML = `<div class="vidtop"><button data-do="closeVideo">${icon("close")}Close video</button>${clip ? `<button data-do="wholeVideo">Whole video</button>` : ""}</div>
    <iframe title="Video of ${esc(r.title)}" allow="autoplay; fullscreen; encrypted-media" allowfullscreen src="${esc(SITES[r.video.site](r.video, clip?.at))}"></iframe>
    <a href="${esc(r.video.url)}" target="_blank" rel="noopener">Not playing? Open it here</a>`;
  box.hidden = false;
  video.frame = $("iframe", box);
  document.body.classList.add("locked");
  $("button", box).focus();
}
function closeVideo() {
  const box = $("#video");
  box.hidden = true;
  box.innerHTML = "";
  video.frame = video.clip = null;
  document.body.classList.remove("locked");
}
addEventListener("message", (e) => {
  if (e.origin !== "https://www.tiktok.com" || e.source !== video.frame?.contentWindow || !e.data?.["x-tiktok-player"]) return;
  const { type, value } = e.data;
  if (type === "onPlayerReady" && video.clip) { player("seekTo", video.clip.at); player("play"); }
  if (type === "onCurrentTime" && video.clip?.until && value?.currentTime >= video.clip.until) player("seekTo", video.clip.at); // play the bit again
});

// ---------- keep the screen on, read out loud ----------
let lock = null;
const isCooking = () => location.hash.startsWith("#/cook");
async function keepAwake(on) {
  try {
    if (on && !lock) {
      lock = await navigator.wakeLock?.request("screen");
      lock?.addEventListener("release", () => { lock = null; });
    } else if (!on && lock) await lock.release();
  } catch { lock = null; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") keepAwake(isCooking()); });

function speak() {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  if (!store.get("read", false) || !isCooking()) return;
  const words = [...document.querySelectorAll(".screen h1, .screen .eta, .screen .say, .screen .tip")].map((x) => x.textContent).join(". ");
  const say = new SpeechSynthesisUtterance(words);
  say.lang = "en-AU";
  say.rate = 0.92;
  speechSynthesis.speak(say);
}

// ---------- moving around ----------
const TABS = [["#/", "recipes", "Recipes"], ["#/list", "list", "Shopping"], ["#/help", "cooker", "My cooker"], ["#/add", "add", "Add"]];
const TAB_OF = { "": 0, r: 0, list: 1, help: 2, add: 3, new: 3, edit: 3 };
const go = (hash) => { location.hash = hash; };
let lastPage = null;

function render() {
  const [, page = "", id, screen] = location.hash.split("/").map(decodeURIComponent);
  const pages = {
    "": home, r: () => recipePage(id), cook: () => cookPage(id, screen ? Number(screen) || 0 : undefined), list: listPage,
    help: () => (id ? topicPage(id) : helpPage()), add: addPage, new: () => formPage(), edit: () => formPage(id),
  };
  const view = $("#view"), moved = location.hash !== lastPage;
  closeVideo();
  view.innerHTML = (pages[page] ?? missing)();
  document.body.className = page === "cook" ? "cooking" : page === "r" ? "hasdock" : "";
  $("#tabs").innerHTML = TABS.map(([href, ic, label], n) => `<a href="${href}" ${n === TAB_OF[page] ? 'aria-current="page"' : ""}>${icon(ic)}${label}</a>`).join("");
  const form = $("form.write", view);
  if (form) fillTimes(form, find(id)?.steps.find((s) => s.cook)?.cook);
  if (moved) {
    scrollTo(0, 0);
    if (lastPage !== null) view.focus({ preventScroll: true });
  }
  lastPage = location.hash;
  markMore();
  keepAwake(page === "cook");
  speak();
}
addEventListener("hashchange", render);

// Says so when part of a cooking screen is hidden under the buttons.
function markMore() {
  const more = $(".more");
  if (more) more.hidden = $(".screen").getBoundingClientRect().bottom <= $(".dock").getBoundingClientRect().top + 14;
}
addEventListener("scroll", markMore, { passive: true });
addEventListener("resize", markMore);

// ---------- taps ----------
const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
let sure = null;
function secondTap(el, what) { // deleting needs two taps
  if (sure === what) { sure = null; return true; }
  sure = what;
  el.textContent = "Tap again to delete";
  setTimeout(() => { if (sure === what) { sure = null; render(); } }, 4000);
  return false;
}

const actions = {
  filter: (d) => { filter = d.v; render(); },
  size: () => { const n = (store.get("size", 0) + 1) % SIZES.length; store.set("size", n); applySize(); toast(`Text size: ${SIZES[n][0]}`); },
  hideInstall: () => { store.set("hideInstall", true); render(); },
  love: (d) => { store.set("loves", flip(store.get("loves", []), d.id)); render(); },
  have: (d) => { store.set("have." + d.id, flip(store.get("have." + d.id, []), +d.i)); render(); },
  shop: (d) => {
    const r = find(d.id), have = store.get("have." + d.id, []);
    const need = r.ingredients.filter((_, i) => !have.includes(i)).map((g) => ({ from: r.title, qty: g.qty, item: g.item }));
    store.set("shop", [...store.get("shop", []).filter((x) => x.from !== r.title), ...need]);
    toast(need.length ? `${need.length} thing${need.length > 1 ? "s" : ""} on your shopping list` : "You have everything");
  },
  step: (d) => { history.replaceState(null, "", `#/cook/${encodeURIComponent(d.id)}/${d.i}`); render(); },
  finish: (d) => { store.set("cooking", null); store.set("have." + d.id, []); toast("Enjoy your dinner"); go("#/"); },
  more: () => scrollBy({ top: innerHeight * 0.5, behavior: "smooth" }),
  read: () => { store.set("read", !store.get("read", false)); render(); },
  watch: (d) => openVideo(find(d.id), d.at ? { at: +d.at, until: +d.until || null } : null),
  wholeVideo: (d, el) => { video.clip = null; player("seekTo", 0); player("play"); el.remove(); },
  closeVideo,
  bought: (d) => { const s = store.get("shop", []); s[d.i].done = !s[d.i].done; store.set("shop", s); render(); },
  clearDone: () => { store.set("shop", store.get("shop", []).filter((x) => !x.done)); render(); },
  clearAll: (d, el) => { if (secondTap(el, "list")) { store.set("shop", []); render(); } },
  sendList: () => send("Shopping list", ["Shopping list", ...store.get("shop", []).filter((x) => !x.done).map((x) => `• ${[x.qty, x.item].filter(Boolean).join(" ")}`)].join("\n")),
  sendRecipe: (d) => {
    const r = find(d.id);
    const what = (s) => (s.cook ? `${nameOf(s.cook)}, ${sayTime(timeOf(s.cook))}${s.cook.level ? `, ${s.cook.level}` : ""}` : plain(s.text));
    send(r.title, [r.title, "", ...r.ingredients.map((g) => `• ${[g.qty, g.item].filter(Boolean).join(" ")}${g.note ? ` (${g.note})` : ""}`), "",
      ...r.steps.map((s, i) => `${i + 1}. ${what(s)}`), ...(r.video ? ["", r.video.url] : [])].join("\n"));
  },
  delete: (d, el) => {
    if (!secondTap(el, d.id)) return;
    store.set("mine", mine().filter((r) => r.id !== d.id));
    photos.remove(d.id).catch(() => {});
    toast("Deleted");
    go("#/");
  },
};

function showPart(key) {
  const [name, text, topic] = PARTS[key];
  document.querySelectorAll("[data-part]").forEach((x) => x.classList.toggle("hit", x.dataset.part === key));
  $("#part").innerHTML = `<b>${name}</b><p>${text}</p>${topic ? `<a class="second" href="#/help/${topic}">Show me how</a>` : ""}`;
}

document.addEventListener("click", (e) => {
  const part = e.target.closest("[data-part]");
  if (part) return showPart(part.dataset.part);
  const el = e.target.closest("[data-do]");
  if (el) actions[el.dataset.do]?.(el.dataset, el);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#video").hidden) closeVideo();
  const part = e.target.closest?.("[data-part]");
  if (part && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); showPart(part.dataset.part); }
});
document.addEventListener("input", (e) => { if (e.target.dataset.note) store.set("note." + e.target.dataset.note, e.target.value); });
document.addEventListener("change", async (e) => {
  if (e.target.name === "setting") fillTimes(e.target.form);
  if (e.target.dataset.photo && e.target.files[0]) {
    try { await photos.save(e.target.dataset.photo, e.target.files[0]); render(); toast("Photo saved"); }
    catch { toast("That photo did not work. Try another."); }
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.form === "recipe") saveRecipe(f);
  if (f.dataset.form === "link") send("New recipe", `Can you add this recipe to Easy Pot?\n${f.link.value.trim()}`);
  if (f.dataset.form === "shop" && f.item.value.trim()) {
    store.set("shop", [...store.get("shop", []), { from: "", item: f.item.value.trim() }]);
    render();
    $("form.quick input").focus();
  }
});

// ---------- start ----------
applySize();
navigator.serviceWorker?.register("sw.js").catch(() => {});
navigator.storage?.persist?.().catch(() => {});
try { shared = await (await fetch("recipes.json")).json(); }
catch { toast("No internet. Try again soon."); }
await photos.load().catch(() => {});
render();
