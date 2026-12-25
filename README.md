# Easy Pot

Simple recipes for the Philips 3000 multicooker (HD2616, 6 L). Plain files, no build step.
Live from `docs/` on GitHub Pages. This repository is public: no names, addresses or private notes in it.

## Add a recipe from a video

1. `python tools/grab.py <link>` pulls the caption, the words with times, and stills into `work/<id>/` (never published).
2. Read all three. On-screen text in the stills often has the amounts.
3. Add an entry to the top of `docs/recipes.json`. Write the steps fresh in short plain sentences; do not copy the creator's words. Credit the creator in `video.by`.
4. `npm run check` tests it against what the cooker can really do.
5. Commit and push. The app picks it up next time it is opened with internet.

## What a recipe holds

| Field | Meaning |
|---|---|
| `kind` | `pressure`, `slow` or `other` (the filter it shows under) |
| `prep` | hands-on minutes |
| `liquidMl` | liquid in the pot; pressure cooking needs 250 or more |
| `art` | which meal picture: `stew`, `soup`, `curry`, `pasta-bowl`, `rice-bowl`, `roast`, `pulled`, `dip`, `pot` (files in `docs/food/`) |
| `tint` | its colour: `sun`, `coral`, `mint`, `sky`, `lilac` |
| `side` | `true` for things that are not a dinner, so the front page does not suggest them |
| `ingredients[]` | `qty`, `item`, `note` are the words shown. `food` is the id in `docs/groceries.js`, `need` is how much of it in g, ml or pieces (for the grocery list). Use `free: true` for water |
| `video` | `site` (tiktok, youtube, instagram), `id`, `by`, `url` |
| `heads` | yellow note at the top. Say here when amounts or times are a guess |
| `steps[].uses` | which ingredients go in now, by position (first is 0). Shows the amounts on that screen |
| `steps[].at` / `until` | seconds in the video for "Show me this bit" |
| `steps[].sear` | `{time, level}`: adds the frying button screens around the step |
| `steps[].cook` | `{mode, program, time, level}`: adds lid, buttons, waiting and opening screens |

Turning other recipes into this cooker's settings: Instant Pot "high pressure" is **Manual, High**. It has no
"quick" or "natural" release to choose; it lets steam out by itself. Always thaw meat first. Never more than half
full for beans, rice or porridge. Tablespoons are Australian (20 ml). Use grams, ml and Celsius.

Cooker facts live in `docs/cooker.js` and come from the Philips HD2616 manual.

## Look

Marigold `#ffc21c`, aubergine `#2b1220`, one colour per dinner. Headings are Bricolage Grotesque, reading text is Atkinson Hyperlegible.
Every food picture is drawn in 3D by `tools/art.py`. For a new one, add a function there, then:

```
node tools/panel.mjs <node_modules with playwright>          (only when the cooker's front changes)
blender -b -P tools/art.py -- work/art name-of-picture
python tools/pack_art.py work/art                            (small web copies, app icon, logo)
```

`pack_art.py` lists only what is in that folder in `docs/food/all.json`, so keep the full set in `work/art`.
