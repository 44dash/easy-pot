// Checks every recipe against what the cooker can really do. Run before publishing: npm run check
import { readFileSync, existsSync } from "node:fs";
import { PROGRAMS, MODES, presses, clock } from "../docs/cooker.js";
import { FOODS, groceries } from "../docs/groceries.js";

const recipes = JSON.parse(readFileSync(new URL("../docs/recipes.json", import.meta.url), "utf8"));
const problems = [], ids = new Set();
const SITES = ["tiktok", "youtube", "instagram"];

for (const r of recipes) {
  const bad = (what) => problems.push(`${r.id ?? "(no id)"}: ${what}`);
  if (!/^[a-z0-9-]+$/.test(r.id ?? "")) bad("id must be lower-case words joined with dashes");
  if (ids.has(r.id)) bad("id used twice");
  ids.add(r.id);
  for (const key of ["title", "kind", "serves", "prep", "art", "tint"]) if (!r[key]) bad(`missing ${key}`);
  if (!["pressure", "slow", "other"].includes(r.kind)) bad(`kind "${r.kind}" is not known`);
  if (!r.ingredients?.length) bad("no ingredients");
  if (!existsSync(new URL(`../docs/food/${r.art}.webp`, import.meta.url))) bad(`no picture called "${r.art}"`);
  if (!["sun", "coral", "mint", "sky", "lilac"].includes(r.tint)) bad(`tint "${r.tint}" is not known`);
  for (const g of r.ingredients ?? []) if (!g.free && !(FOODS[g.food] && g.need > 0)) bad(`"${g.item}" needs a food from groceries.js and how much of it`);
  if (r.video && (!SITES.includes(r.video.site) || !r.video.id || !r.video.url)) bad("video needs site, id and url");

  const used = new Set((r.steps ?? []).flatMap((s) => s.uses ?? []));
  r.ingredients?.forEach((g, k) => { if (!used.has(k) && !g.unused) bad(`"${g.item}" is listed but no step uses it`); });

  for (const s of r.steps ?? []) {
    if (!s.title || !(s.text || s.cook)) bad(`step "${s.title ?? "?"}" needs a title and words`);
    if (s.uses?.some((k) => !r.ingredients[k])) bad(`step "${s.title}" uses an ingredient that is not listed`);
    if (s.at != null && !r.video) bad(`step "${s.title}" points at a video that is not there`);
    if (s.until != null && s.until <= s.at) bad(`step "${s.title}" video bit ends before it starts`);
    if ((s.text ?? "").split(/[.!?]\s/).some((x) => x.split(" ").length > 20)) bad(`step "${s.title}" has a sentence over 20 words`);

    const setting = s.cook ?? (s.sear && { mode: "sear", ...s.sear });
    if (!setting) continue;
    const spec = setting.mode === "pressure" ? PROGRAMS[setting.program] : MODES[setting.mode];
    if (!spec) { bad(`"${setting.mode} ${setting.program ?? ""}" is not on this cooker`); continue; }
    const time = setting.time ?? spec.time;
    if (time < spec.range[0] || time > spec.range[1]) bad(`${spec.label} only does ${spec.range.join(" to ")} minutes, not ${time}`);
    if (setting.level && !spec.levels && setting.level !== spec.level) bad(`${spec.label} is always ${spec.level}`);
    if (["pressure", "steam"].includes(setting.mode) && !(r.liquidMl >= 250)) bad("pressure cooking needs liquidMl of 250 or more");
    const last = presses(setting).at(-1);
    if (last.press !== "start" || last.display !== clock(time)) bad("button pictures do not end on the right time");
  }
}

for (const [id, f] of Object.entries(FOODS)) if (!existsSync(new URL(`../docs/food/${f.pic}.webp`, import.meta.url))) problems.push(`groceries.js: no picture for ${id}`);

console.log(problems.length ? problems.join("\n") : `${recipes.length} recipes, all fine.`);
process.exit(problems.length ? 1 : 0);
