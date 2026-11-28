# T08c: More pictures in the Forge picker

**Model:** Sonnet. **Depends on:** T08b.
**Load skills:** `system-window-ui`, `ui-principles`.
**Touches:** `prototype/system-window/canon/skin.js`, new images in `canon/art/panels/`, `index.html`
(`PANELS`, `QUEST_ART`, the Forge picture picker around `artpick-item`).

## Why

The Forge's picture picker (search `artpick-item`) offers 25 pictures, mostly characters. The owner wants
more to choose from, especially pictures that fit what a quest is.

## Steps

1. **Move the lists into the skin.** Today `PANELS` and `QUEST_ART` in `index.html` name `canon/art/...`
   paths directly, which breaks README rule 6. Move both into `canon/skin.js` as
   `window.SKIN_PANELS = [{ path, label, tags: [...] }]` and `window.SKIN_QUEST_ART = [[regexSource, path]]`.
   `index.html` reads `window.SKIN_PANELS || []` and builds the regexes from the sources. No `canon/`
   string remains in `index.html` (check with grep).
2. **Tag the existing 25** with one or more of: `training`, `study`, `rest`, `food`, `people`, `walk`,
   `focus`, `boss`, `shadow`, `hunter`.
3. **Add about 30 pictures.** **Ask the owner before downloading.** Source: solo-leveling.fandom.com
   galleries (manhwa panels and anime stills without a broadcaster's logo or subtitles). Aim for scenes
   that fit habits: training and workouts (8), reading/study/desk (5), rest/sleep/meditation (4),
   food/cooking (3), walking/running/outdoors (4), people/family/friends (3), focus/fight poses (3).
   Crop to 3:4, 600×800, `webp` quality 78, each ≤ 90 KB, into `canon/art/panels/`, named
   `<tag>-<n>.webp`. Keep the whole `canon/` folder under 8 MB (both APKs carry it now).
4. **Better automatic pictures.** Extend `SKIN_QUEST_ART` so common quest names land on a fitting new
   picture (push-ups/gym → training, read/study/DSA → study, sleep/meditate → rest, cook/meal → food,
   walk/run → walk, call/family → people).
5. **The picker.**
   - Filter chips above the grid: `All`, `Training`, `Study`, `Rest`, `Food`, `Walk`, `People`,
     `Characters`. One row, horizontally scrollable, the last chip half visible (ui-principles #12).
   - The picture the quest's name would auto-pick is first, marked `Suggested`.
   - Each tile is a fixed 3:4 slot (no layout jumps); thumbnails use `<img loading="lazy" decoding="async">`
     instead of CSS backgrounds so 55 pictures don't all load at once.
   - Selecting a tile: a 120 ms scale to 0.97 and a check badge; the current pick keeps its ring.
6. **No art present** (a build made without `canon/`): the picker hides, as it does now.

## Done when

- Checks 11–15 pass; `grep -n "canon/" prototype/system-window/index.html` finds nothing.
- Browser: the Forge picker shows about 55 pictures, the chips filter them, "Push-ups" suggests a
  training picture, scrolling the grid stays smooth.
- Both flavors build, and both contain the new pictures.

## Don't

- Don't download anything without the owner's OK in the session.
- Don't use pictures with logos, watermarks or subtitles.
