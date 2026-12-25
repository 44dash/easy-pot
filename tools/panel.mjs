// Draws the cooker's front panel for the 3D picture. node tools/panel.mjs, needs `npm i playwright` somewhere on NODE_PATH.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { panel, presses } from "../docs/cooker.js";
const { webkit } = createRequire(process.argv[2] ? process.argv[2] + "/" : import.meta.url)("playwright");
const at = (p) => new URL(p, import.meta.url);
const s = presses({ mode: "pressure", program: "beef" }).at(-1);
const b = await webkit.launch(), p = await b.newPage({ viewport: { width: 384, height: 460 }, deviceScaleFactor: 3 });
await p.setContent(`<style>${readFileSync(at("../docs/app.css"), "utf8")} html{font-size:16px!important} body{margin:0;padding:0;background:none!important} .panel{width:384px;max-width:none;max-height:none!important;margin:0} *{animation:none!important} .hit>.pad{fill:none!important;stroke:none!important} .dim,.off{opacity:.75!important}</style>${panel({ ...s, press: null })}`);
await p.locator(".panel").screenshot({ path: decodeURIComponent(at("panel.png").pathname).slice(1), omitBackground: true });
await b.close();
