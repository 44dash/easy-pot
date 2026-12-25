// Draws the home-screen icon. node tools/icons.mjs, needs Chrome or Edge.
import { writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { potArt } from "../docs/cooker.js";

const browser = process.argv[2];
const pot = potArt("beef-stew", { base: "#c2410c", bits: [["cube", "#7b2a0a", 6], ["ball", "#f6d58a", 5], ["disc", "#ffab4a", 6], ["leaf", "#7fc46a", 7]] }).replace("<svg", '<svg width="100%" height="100%"');
const dir = mkdtempSync(join(tmpdir(), "icon-"));
for (const size of [180, 192, 512]) {
  const page = join(dir, `${size}.html`);
  writeFileSync(page, `<body style="margin:0;background:#0b57a4;display:grid;place-items:center;height:100vh;overflow:hidden"><div style="width:78vmin;height:78vmin">${pot}</div>`);
  execFileSync(browser, ["--headless=new", "--hide-scrollbars", `--user-data-dir=${join(dir, "p")}`, `--window-size=${size},${size}`, `--screenshot=${join(process.cwd(), `docs/icons/icon-${size}.png`)}`, "file:///" + page.replaceAll("\\", "/")], { stdio: "ignore" });
}
