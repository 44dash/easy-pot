import { PROGRAMS, MODES, presses, panel, sayTime, lidPicture, pinPicture, cookerPicture, barPicture } from "./cooker.js";
import { groceries, pictureOf } from "./groceries.js";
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
  recipes: `<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M4.500 10a7.500 5 0 0 1 15 0M12 5V3.500"/>`,
  cooker: `<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="14" r="3"/><path d="M8 8h8"/>`,
  add: `<path d="M12 5v14M5 12h14"/>`,
  basket: `<path d="M3 10h18l-2 9.500H5zM8 10l3.500-6M16 10l-3.500-6M9.500 13.500v3M14.500 13.500v3"/>`,
  next: `<path d="M5 12h14M13 6l6 6-6 6"/>`,
  clock: `<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>`,
  people: `<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.500a6.500 6.500 0 0 1 3.500 5.500"/>`,
  hand: `<path d="M14 4.500l5.500 5.500M4 20l1-4.500L15.500 5a2.100 2.100 0 0 1 3 0l.5.500a2.100 2.100 0 0 1 0 3L8.500 19z"/>`,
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
const LOGO = `<svg viewBox="0 -740 4097 970" aria-hidden="true"><path d="M313 14Q247 14 195 -4Q143 -21 106 -55Q70 -89 51 -139Q32 -189 32 -254Q32 -317 50 -370Q69 -423 104 -462Q138 -500 188 -521Q239 -542 302 -542Q366 -542 414 -522Q463 -501 494 -461Q526 -421 541 -364Q556 -306 551 -232L138 -229V-313L459 -316L402 -277Q409 -327 396 -358Q383 -390 358 -404Q333 -419 304 -419Q269 -419 242 -400Q216 -381 201 -345Q186 -309 186 -257Q186 -175 222 -138Q257 -101 312 -101Q339 -101 357 -108Q375 -116 386 -128Q398 -139 404 -153Q411 -167 415 -180L555 -150Q547 -113 530 -83Q512 -53 482 -31Q453 -9 412 2Q370 14 313 14ZM761 14Q717 14 683 -4Q649 -21 630 -54Q611 -88 611 -136Q611 -181 628 -210Q646 -240 680 -258Q713 -275 760 -286Q807 -298 867 -307Q896 -312 916 -316Q935 -321 945 -331Q955 -341 955 -360Q955 -385 937 -403Q919 -421 879 -421Q851 -421 828 -411Q806 -401 790 -382Q774 -363 766 -336L624 -378Q637 -420 660 -451Q684 -482 717 -502Q750 -523 792 -532Q835 -542 883 -542Q963 -542 1014 -516Q1064 -491 1088 -438Q1113 -384 1113 -300V-219Q1113 -183 1114 -146Q1116 -110 1118 -74Q1121 -37 1125 0H983Q979 -23 975 -56Q971 -88 969 -122H950Q936 -84 910 -52Q883 -21 846 -4Q808 14 761 14ZM834 -100Q852 -100 870 -106Q889 -113 906 -124Q923 -136 937 -153Q951 -170 958 -190L956 -269L978 -264Q959 -252 936 -245Q913 -238 890 -234Q866 -230 844 -226Q821 -221 804 -214Q786 -207 776 -195Q766 -183 766 -162Q766 -134 785 -117Q804 -100 834 -100ZM1436 14Q1383 14 1340 4Q1297 -5 1265 -23Q1233 -41 1212 -66Q1192 -92 1184 -123L1304 -176Q1311 -159 1328 -142Q1346 -124 1376 -113Q1405 -102 1447 -102Q1487 -102 1510 -114Q1532 -125 1532 -147Q1532 -163 1520 -172Q1507 -182 1482 -190Q1457 -197 1420 -204Q1382 -212 1343 -222Q1304 -233 1270 -252Q1236 -270 1216 -300Q1195 -331 1195 -378Q1195 -427 1221 -464Q1247 -500 1298 -521Q1350 -542 1424 -542Q1490 -542 1540 -525Q1590 -508 1624 -476Q1657 -445 1670 -401L1541 -355Q1536 -377 1520 -393Q1505 -409 1482 -418Q1458 -426 1426 -426Q1387 -426 1366 -414Q1344 -402 1344 -382Q1344 -366 1358 -356Q1373 -345 1400 -338Q1427 -331 1464 -323Q1503 -315 1542 -304Q1580 -294 1612 -276Q1643 -259 1662 -230Q1680 -202 1680 -157Q1680 -104 1652 -66Q1624 -27 1570 -6Q1515 14 1436 14ZM1960 184Q1920 184 1878 177Q1836 170 1798 156Q1761 143 1734 121L1773 -22Q1808 11 1858 27Q1907 43 1953 43Q2006 43 2040 22Q2075 2 2094 -40Q2112 -83 2115 -146L2120 -233H2096Q2087 -168 2064 -127Q2042 -86 2008 -66Q1973 -47 1926 -47Q1868 -47 1829 -76Q1790 -105 1770 -164Q1751 -222 1751 -309V-528H1913V-349Q1913 -257 1932 -218Q1950 -178 1990 -178Q2011 -178 2028 -190Q2045 -202 2057 -224Q2069 -246 2076 -278Q2082 -309 2082 -348V-528H2243V-140Q2243 -77 2232 -25Q2220 27 2198 66Q2175 105 2141 132Q2107 158 2062 171Q2017 184 1960 184ZM2353 169V-258V-528H2485L2487 -378L2505 -376Q2514 -432 2537 -469Q2560 -506 2596 -524Q2633 -542 2680 -542Q2750 -542 2800 -508Q2851 -474 2878 -411Q2905 -348 2905 -260Q2905 -182 2882 -120Q2858 -58 2810 -22Q2763 14 2690 14Q2641 14 2607 -4Q2573 -21 2550 -55Q2526 -89 2510 -140H2491Q2497 -113 2502 -85Q2507 -57 2510 -31Q2514 -5 2514 19V169ZM2631 -113Q2664 -113 2688 -131Q2711 -149 2724 -182Q2737 -215 2737 -259Q2737 -306 2724 -340Q2710 -373 2685 -392Q2660 -410 2627 -410Q2596 -410 2574 -396Q2553 -383 2540 -362Q2526 -340 2520 -316Q2514 -292 2514 -271V-249Q2514 -230 2519 -211Q2524 -192 2534 -174Q2544 -157 2558 -143Q2572 -129 2590 -121Q2609 -113 2631 -113ZM3045 -264a278 278 0 1 1 556 0a278 278 0 1 1 -556 0zM3184 -264a139 139 0 1 0 278 0a139 139 0 1 0 -278 0zM3073 -347h-61q-75 0 -75 83t75 83h61zM3574 -347h61q75 0 75 83t-75 83h-61zM3971 13Q3878 13 3834 -36Q3790 -86 3790 -195V-402H3715L3718 -527H3772Q3804 -528 3820 -537Q3837 -546 3841 -571L3854 -645H3945V-528H4072V-397H3945V-202Q3945 -168 3961 -152Q3978 -136 4012 -136Q4031 -136 4048 -140Q4065 -144 4076 -151V-2Q4044 8 4017 10Q3991 13 3971 13Z"/></svg>`;
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
// Someone's own recipe gets the picture that fits its name best.
const LOOKS = [[/soup|broth|laksa/i, "soup"], [/curry|korma|masala/i, "curry"], [/pasta|spag|bolog|noodle/i, "pasta-bowl"], [/roast|corned/i, "roast"], [/burger|pulled|slider/i, "pulled"], [/roll|sandwich/i, "dip"], [/rice|risotto/i, "rice-bowl"], [/stew|casserole|beef|lamb|osso/i, "stew"]];
const TINTS = { sun: "#ffc21c", coral: "#ff8468", mint: "#8fd9a4", sky: "#9ad4f7", lilac: "#cfb5f2" };
const artOf = (r) => r.art ?? LOOKS.find(([re]) => re.test(r.title))?.[1] ?? "pot";
const tintOf = (r) => r.tint ?? Object.keys(TINTS)[[...r.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];
const dish = (r) => (photos.urls[r.id] ? `<img class="dish photo" src="${photos.urls[r.id]}" alt="">` : `<img class="dish" src="food/${artOf(r)}.webp" alt="" width="820" height="820">`);
const backLink = (href) => `<a class="round" href="${href}" aria-label="Back">${icon("back")}</a>`;
const top = (title, back) => `<header class="top">${back ? backLink(back) : ""}<h1>${esc(title)}</h1></header>`;
const points = (list) => `<ul class="points">${list.map((p) => `<li>${rich(p)}</li>`).join("")}</ul>`;
const tickRow = (attrs, on, inside) =>
  `<li><button ${attrs} aria-pressed="${on}">${inside}<span class="box">${icon("tick")}</span></button></li>`;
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
const applySize = () => {
  const n = store.get("size", 0), page = document.documentElement;
  page.style.fontSize = SIZES[n][1] + "px";
  page.classList.toggle("tight", innerWidth / SIZES[n][1] < 18.5); // big words on a small phone: pictures make room
};

let filter = "all";
const onList = (id) => store.get("dinners", []).includes(id);
const pickButton = (r) => `<button class="pick" data-do="pick" data-id="${esc(r.id)}" aria-pressed="${onList(r.id)}">${icon(onList(r.id) ? "tick" : "basket")}${onList(r.id) ? "On grocery list" : "Get groceries"}</button>`;

// A new idea each day, but only one that can still be on the table by 8:30 tonight.
const eatAt = (r) => Date.now() + allUp(r) * 60000;
const tonight = (r) => eatAt(r) < new Date().setHours(20, 30, 0, 0);
function dinnerToday() {
  const mains = shared.filter((r) => !r.side), soon = mains.filter(tonight);
  const from = soon.length ? soon : mains;
  return from[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5) % from.length];
}

function home() {
  const loves = store.get("loves", []);
  const now = store.get("cooking", null), cooking = now && find(now.id);
  const onIphone = /iPhone|iPad/.test(navigator.userAgent);
  const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const today = cooking || dinnerToday();
  const list = all().filter((r) => filter === "all" || (filter === "loves" ? loves.includes(r.id) : r.kind === filter));
  const chip = (id, label) => `<button class="chip" data-do="filter" data-v="${id}" aria-pressed="${filter === id}">${label}</button>`;
  const tile = (r) => `<article class="tile ${tintOf(r)}"><a class="card" href="#/r/${esc(r.id)}">
      <h2>${esc(r.title)}</h2><p>${short(allUp(r))}${r.video ? `<span class="tag">${icon("play")}Video</span>` : ""}${loves.includes(r.id) ? `<span class="tag love">${icon("heart")}</span>` : ""}</p>
      ${dish(r)}</a>${pickButton(r)}</article>`;

  return `<header class="field sun front">
      <div class="bar"><span class="logo" role="img" aria-label="Easy Pot">${LOGO}</span>
        <button class="aa" data-do="size" aria-label="Change text size">A<span>A</span></button></div>
      <h1>${cooking ? "Dinner is on" : "What’s for dinner?"}</h1>
      ${today ? `<a class="today ${cooking ? "now" : ""}" href="${cooking ? `#/cook/${esc(now.id)}` : `#/r/${esc(today.id)}`}">${dish(today)}
        <span class="label"><span><b>${esc(today.title)}</b>${cooking ? (now.readyAt ? `Ready about ${clockTime(now.readyAt)}` : "Go back to your step") : tonight(today) ? `Start now, eat about ${clockTime(eatAt(today))}` : `Takes ${short(allUp(today))}`}</span><i>${icon("next")}</i></span></a>` : ""}
    </header>
    ${onIphone && !installed && !store.get("hideInstall", false) ? `<aside class="install"><img src="icons/icon-180.png" alt=""><div><b>Put Easy Pot on your home screen</b>
      <p>Tap the Share button in Safari, then <b>Add to Home Screen</b>.</p><button class="plainbtn" data-do="hideInstall">Hide this</button></div></aside>` : ""}
    <div class="chips">${chip("all", "All")}${chip("pressure", "Pressure")}${chip("slow", "Slow")}${chip("loves", "Loved")}</div>
    <div class="cards">${list.map(tile).join("") || `<p class="empty">${filter === "loves" ? "Tap the heart on a recipe to keep it here." : "Nothing here yet."}</p>`}</div>`;
}

// ---------- one recipe ----------
const needRow = (g) => `<img src="${pictureOf(g)}" alt="" loading="lazy"><span>${g.qty ? `<b>${esc(g.qty)}</b> ` : ""}${esc(g.item)}${g.note ? `<small>${esc(g.note)}</small>` : ""}</span>`;

function recipePage(id) {
  const r = find(id);
  if (!r) return missing();
  const have = store.get("have." + id, []), loved = store.get("loves", []).includes(id);
  const cook = r.steps.find((s) => s.cook)?.cook, key = esc(id);
  return `<header class="field ${tintOf(r)} meal"><div class="bar">${backLink("#/")}
      <button class="round love" data-do="love" data-id="${key}" aria-pressed="${loved}" aria-label="Favourite">${icon("heart")}</button></div>${dish(r)}</header>
    <div class="sheet"><h1 class="title">${esc(r.title)}</h1>${r.blurb ? `<p class="blurb">${esc(r.blurb)}</p>` : ""}
    <ul class="facts"><li>${icon("people")}Feeds ${esc(r.serves ?? 4)}</li><li>${icon("hand")}${short(r.prep ?? 10)} of work</li><li>${icon("clock")}Start now, eat about ${clockTime(eatAt(r))}</li></ul>
    ${r.video ? `<button class="watch" data-do="watch" data-id="${key}"><i>${icon("play")}</i><span><b>Watch the video</b>${r.video.by ? `by ${esc(r.video.by)}` : ""}</span></button>` : ""}
    ${r.heads ? `<p class="heads">${rich(r.heads)}</p>` : ""}
    <section><h2>What goes in</h2><p class="hint">Tap each one as you get it out.</p>
      <ul class="ticks">${r.ingredients.map((g, i) => tickRow(`data-do="have" data-id="${key}" data-i="${i}"`, have.includes(i), needRow(g))).join("")}</ul></section>
    <section><h2>What you will do</h2><ol class="plan">${r.steps.map((s) => `<li><span>${esc(s.title)}${s.cook ? `<small>${esc(nameOf(s.cook))}, ${sayTime(timeOf(s.cook))}${s.cook.level ? `, ${s.cook.level}` : ""}</small>` : ""}</span></li>`).join("")}</ol>
      ${cook ? `<p class="hint">You will see each button on the cooker when you get there.</p>` : ""}</section>
    ${r.keeps ? `<section><h2>Leftovers</h2><p>${esc(r.keeps)}</p></section>` : ""}
    <section><h2>My notes</h2><textarea data-note="${key}" rows="3" aria-label="My notes" placeholder="Less salt next time">${esc(store.get("note." + id, ""))}</textarea></section>
    <section class="extras">
      <label class="second">${icon("camera")}${photos.urls[id] ? "Change my photo" : "Add my photo"}<input type="file" accept="image/*" data-photo="${key}"></label>
      <button class="second" data-do="sendRecipe" data-id="${key}">${icon("send")}Send to someone</button>
      ${r.mine ? `<a class="second" href="#/edit/${key}">Change this recipe</a><button class="second danger" data-do="delete" data-id="${key}">Delete this recipe</button>` : ""}
    </section></div>
    <div class="dock"><button class="shop" data-do="shop" data-id="${key}">${icon("basket")}Groceries</button><a class="go" href="#/cook/${key}/0">Cook it</a></div>`;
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
    body: `${cookerPicture(`<p class="eta">Ready about <b>${clockTime(readyAt)}</b></p>`, steam)}${barPicture(!steam)}`,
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
  return `<div class="cook ${s.kind} ${s.uses?.length ? "" : "bare"}">
    <header class="cookbar"><a class="round" href="#/r/${key}" aria-label="Leave cooking">${icon("close")}</a>
      <p>Step ${s.n + 1} of ${r.steps.length}<b>${esc(s.step)}</b></p>
      <button class="round" data-do="read" aria-pressed="${store.get("read", false)}" aria-label="Read it out loud">${icon("sound")}</button></header>
    <div class="legs" aria-hidden="true">${r.steps.map((_, n) => { const mineAt = list.flatMap((x, k) => (x.n === n ? [k] : [])); return `<span><i style="width:${Math.min(1, Math.max(0, (i - mineAt[0] + 1) / mineAt.length)) * 100}%"></i></span>`; }).join("")}</div>
    <div class="screen">${s.kind === "wait" ? body : ""}<h1>${esc(s.title)}</h1>${text ? `<p class="say">${rich(text)}</p>` : ""}${s.uses?.length ? `<ul class="uses">${s.uses.map((g) => `<li>${needRow(g)}</li>`).join("")}</ul>` : ""}${tip ? `<p class="tip">${rich(tip)}</p>` : ""}${s.kind === "wait" ? "" : body}${last ? `<div class="served ${tintOf(r)}">${dish(r)}</div>` : ""}
      ${s.at != null && r.video ? `<button class="second" data-do="watch" data-id="${key}" data-at="${s.at}" data-until="${s.until ?? ""}">${icon("play")}Show me this bit</button>` : ""}</div>
    <div class="dock two"><button class="more" data-do="more" hidden>More below ${icon("down")}</button><button class="prev" data-do="step" data-id="${key}" data-i="${i - 1}" ${i ? "" : "disabled"}>Back</button>
      <button class="go" data-do="${last ? "finish" : "step"}" data-id="${key}" data-i="${i + 1}">${s.kind === "wait" ? "It has beeped" : last ? "All done" : "Next"}</button></div></div>`;
}

// ---------- groceries ----------
const dinners = () => store.get("dinners", []).map(find).filter(Boolean);
const aisles = () => groceries(dinners(), store.get("extras", []));

function listPage() {
  const list = aisles(), got = store.get("got", []), rows = list.flatMap((a) => a.rows), done = rows.filter((x) => got.includes(x.key)).length;
  const pick = (r) => `<button data-do="pick" data-id="${esc(r.id)}" aria-pressed="${onList(r.id)}"><span class="plate ${tintOf(r)}">${dish(r)}<i>${icon("tick")}</i></span>${esc(r.title)}</button>`;
  const row = (x) => `<li>${`<button data-do="got" data-key="${esc(x.key)}" aria-pressed="${got.includes(x.key)}"><img src="food/${x.pic}.webp" alt=""><span><b>${esc(x.name)}</b>${x.amount ? `<small>${x.amount}</small>` : ""}</span><span class="box">${icon("tick")}</span></button>`}${x.extra ? `<button class="drop" data-do="drop" data-key="${esc(x.name)}" aria-label="Take ${esc(x.name)} off the list">${icon("close")}</button>` : ""}</li>`;
  const all_ = done === rows.length;
  return `<header class="field mint shopping"><h1>Groceries</h1>
      ${rows.length ? `<p class="count">${all_ ? "You have everything." : `<b>${done}</b> of ${rows.length} in the trolley`}</p><div class="track" aria-hidden="true"><i style="width:${(done / rows.length) * 100}%"></i></div>`
        : `<p class="count">Tap the dinners you want. Your list writes itself.</p>`}</header>
    <div class="picker" role="group" aria-label="Pick your dinners">${[...all()].sort((a, b) => onList(b.id) - onList(a.id)).map(pick).join("")}</div>
    ${list.map((a) => `<section class="aisle"><h2>${a.title}</h2>${a.aisle === "home" ? `<p class="hint">You may have these at home.</p>` : ""}<ul class="ticks">${a.rows.map(row).join("")}</ul></section>`).join("")}
    ${rows.length ? "" : `<img class="bagpic" src="food/bag.webp" alt="">`}
    <form class="quick" data-form="shop"><input name="item" aria-label="Add something else" placeholder="Something else" autocomplete="off" enterkeyhint="done"><button>Add</button></form>
    ${rows.length ? `<section class="extras"><button class="second" data-do="sendList">${icon("send")}Send this list</button>
      <button class="${all_ ? "go" : "second"}" data-do="${all_ ? "endShop" : "clearShop"}">${all_ ? "Finished shopping" : "Clear the list"}</button></section>` : ""}`;
}

// ---------- my cooker ----------
function helpPage() {
  const groups = [...new Set(TOPICS.map((t) => t.group))];
  const row = (x) => `<tr><td>${x.label}</td><td>${sayTime(x.time)}</td><td>${x.level ?? ""}</td></tr>`;
  return `<header class="field lilac machine"><h1>My cooker</h1><p>Philips 3000 Multicooker, 6 litres (HD2616)</p><img src="food/cooker.webp" alt=""></header>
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
  return `<header class="field sky"><h1>Add a recipe</h1></header>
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
const TABS = [["#/", "recipes", "Dinners"], ["#/list", "basket", "Groceries"], ["#/help", "cooker", "My cooker"], ["#/add", "add", "Add"]];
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
  document.querySelector("meta[name=theme-color]").content = { "": TINTS.sun, r: TINTS[find(id) ? tintOf(find(id)) : ""], list: TINTS.mint, help: id ? "" : TINTS.lilac, add: TINTS.sky }[page] || "#ffffff";
  view.innerHTML = (pages[page] ?? missing)();
  document.body.className = page === "cook" ? "cooking" : page === "r" ? "hasdock" : "";
  const got = store.get("got", []), left = aisles().flatMap((a) => a.rows).filter((x) => !got.includes(x.key)).length;
  $("#tabs").innerHTML = TABS.map(([href, ic, label], n) => `<a href="${href}" ${n === TAB_OF[page] ? 'aria-current="page"' : ""}><span>${icon(ic)}${n === 1 && left ? `<em>${left}</em>` : ""}</span>${label}</a>`).join("");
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

// The dish you tap grows into the recipe page, where the phone can do that.
let lastTap = null;
addEventListener("hashchange", () => {
  const from = lastTap;
  lastTap = null;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches || !from) return render();
  from.style.viewTransitionName = "dish";
  document.startViewTransition(render);
});

// Says so when part of a cooking screen is hidden under the buttons.
function markMore() {
  const more = $(".more");
  if (more) more.hidden = $(".screen").getBoundingClientRect().bottom <= $(".dock").getBoundingClientRect().top + 14;
}
addEventListener("scroll", markMore, { passive: true });
addEventListener("resize", () => { applySize(); markMore(); });

// ---------- taps ----------
const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
let sure = null;
function secondTap(el, what, say = "Tap again to delete") { // deleting needs two taps
  if (sure === what) { sure = null; return true; }
  sure = what;
  el.textContent = say;
  setTimeout(() => { if (sure === what) { sure = null; render(); } }, 4000);
  return false;
}

const actions = {
  filter: (d) => { filter = d.v; render(); },
  size: () => { const n = (store.get("size", 0) + 1) % SIZES.length; store.set("size", n); applySize(); toast(`Text size: ${SIZES[n][0]}`); },
  hideInstall: () => { store.set("hideInstall", true); render(); },
  love: (d) => { store.set("loves", flip(store.get("loves", []), d.id)); render(); },
  have: (d) => { store.set("have." + d.id, flip(store.get("have." + d.id, []), +d.i)); render(); },
  shop: (d) => { if (!onList(d.id)) store.set("dinners", [...store.get("dinners", []), d.id]); go("#/list"); },
  pick: (d) => {
    store.set("dinners", flip(store.get("dinners", []), d.id));
    const x = $(".picker")?.scrollLeft;
    render();
    if (x != null) $(".picker").scrollLeft = x; else toast(onList(d.id) ? "Added to your groceries" : "Taken off your groceries");
  },
  step: (d) => { history.replaceState(null, "", `#/cook/${encodeURIComponent(d.id)}/${d.i}`); render(); },
  finish: (d) => { store.set("cooking", null); store.set("have." + d.id, []); store.set("dinners", store.get("dinners", []).filter((x) => x !== d.id)); toast("Enjoy your dinner"); go("#/"); },
  more: () => scrollBy({ top: innerHeight * 0.5, behavior: "smooth" }),
  read: () => { store.set("read", !store.get("read", false)); render(); },
  watch: (d) => openVideo(find(d.id), d.at ? { at: +d.at, until: +d.until || null } : null),
  wholeVideo: (d, el) => { video.clip = null; player("seekTo", 0); player("play"); el.remove(); },
  closeVideo,
  got: (d) => { store.set("got", flip(store.get("got", []), d.key)); render(); },
  drop: (d) => { store.set("extras", store.get("extras", []).filter((x) => x !== d.key)); store.set("got", store.get("got", []).filter((x) => x !== `extra:${d.key}`)); render(); },
  endShop: () => { for (const k of ["dinners", "got", "extras"]) store.set(k, []); toast("All done. Time to cook."); go("#/"); },
  clearShop: (d, el) => { if (secondTap(el, "list", "Tap again to clear")) { for (const k of ["dinners", "got", "extras"]) store.set(k, []); render(); } },
  sendList: () => {
    const got = store.get("got", []);
    const parts = aisles().map((a) => [a.title, a.rows.filter((x) => !got.includes(x.key))]).filter(([, rows]) => rows.length);
    send("Groceries", ["Groceries", ...parts.map(([title, rows]) => `\n${title}\n${rows.map((x) => `• ${x.name}${x.amount ? `: ${x.amount}` : ""}`).join("\n")}`)].join("\n"));
  },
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
  lastTap = e.target.closest(".card, .today:not(.now)")?.querySelector(".dish") ?? null;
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
    store.set("extras", [...new Set([...store.get("extras", []), f.item.value.trim()])]);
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
$("#splash")?.classList.add("gone");
setTimeout(() => $("#splash")?.remove(), 900);
