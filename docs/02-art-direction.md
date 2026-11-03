# 02 — Art Direction: "Ink & Gold"

> **⚠️ On hold (2026-11-03).** This direction was rejected. The visual design will be rebuilt from the user's manhwa references and Google Stitch shots (see [stitch-prompts.md](stitch-prompts.md)). The production pipeline (§8), sound and haptics (§7) and accessibility (§8.4) sections still apply. Colors, fonts, components and item designs below should **not** be used until this doc is rewritten.

**Branch:** `feat/flywheels` · **Live preview:** [style-preview.html](style-preview.html) (open in a browser)

---

## 0. What "AAA on mobile" actually means

AAA mobile games that look stunning (*Genshin Impact*, *Honkai: Star Rail*, *Arknights*, *Hades* on Switch) get there through **five things together**, not through polygon count:

1. **A singular art identity.** One look you'd recognize from a single cropped screenshot.
2. **Illustration quality** on key art, characters and items.
3. **Motion.** Every state change is animated with weight: anticipation, impact, settle.
4. **VFX.** Light, particles, distortion, glow, used with restraint.
5. **Sound and haptics.** Half of "feel" is audio and the buzz in your hand.

Cheyme is a utility you open 3–5 times a day, so it can't be a 4GB 3D game. The target is **"premium illustrated 2.5D"**: illustrated art, layered parallax, shader VFX, Rive-driven UI animation, and a small amount of real-time 3D for hero moments (inspecting a weapon).

---

## 1. Visual identity — Ink & Gold

*Solo Leveling*'s look is **blue holographic panels + purple shadow**. Cheyme must be instantly distinguishable, so its identity comes from the **Ledger**: ancient calligraphy that writes reality.

- **Ink:** deep near-black with indigo undertones. Everything *emerges from* ink.
- **Gold:** molten gold script. The Ledger's writing, rewards, earned things.
- **Vermilion:** penalties, warnings, the Ashen Ghats. Used sparingly so it means something.
- **Echo violet:** the army.
- **Script cyan:** System interface accents, data, numbers.

**Motif:** text that *writes itself*. Panels don't slide in. They're **inked in**: a brush stroke draws the border, then letters appear stroke by stroke, then gold fills.

**Cultural texture (original, not costume):** Indian manuscript margins, temple-step geometry, jali lattice patterns as panel backgrounds, Indian weapons (talwar, katar, urumi, chakram, khanda, gada), monsoon rain as an ambient layer, brass and lamp-light in the Night Bazaar.

---

## 2. Color tokens

| Token | Hex | Use |
|---|---|---|
| `ink-900` | `#05060A` | App background |
| `ink-800` | `#0B0D17` | Panel base |
| `ink-700` | `#131733` | Raised surfaces |
| `indigo-500` | `#2A2F6B` | Borders, secondary |
| `gold-400` | `#F2C14E` | Ledger script, primary accents, earned |
| `gold-600` | `#C8902A` | Gold shadows, pressed state |
| `cyan-300` | `#6FE7F0` | System data, numbers, progress |
| `vermilion-500` | `#FF4436` | Penalty, warnings |
| `violet-400` | `#9B7BFF` | Echoes, army |
| `parchment-100` | `#EFE7D6` | Primary text |
| `parchment-400` | `#A69E8E` | Secondary text |

**Rarity scale** (color *and* shape, so it works for colorblind users):

| Rarity | Color | Frame shape |
|---|---|---|
| Common | `#9AA0A6` | Plain square |
| Uncommon | `#58C27D` | Square + 1 notch |
| Rare | `#4EA8FF` | Beveled |
| Epic | `#9B7BFF` | Beveled + filigree |
| Legendary | `#F2C14E` | Ornate gold, animated shimmer |
| Mythic | `#FF4436 → #F2C14E` gradient | Ornate + living ink (animated) |

---

## 3. Typography

All fonts are **Google Fonts under the SIL Open Font License**: free for commercial use, embeddable in the app. *Solo Leveling*'s own fonts aren't used (licensing, and identity).

| Role | Font | Why |
|---|---|---|
| **Mythic display** (titles, ranks, boss names) | **Cinzel** (700/900) | Carved-stone Roman capitals. Instantly "legendary" |
| **System panel** (quest text, labels) | **Chakra Petch** (500/600) | Squared techno-sans. Reads as an interface that is also ancient |
| **Numbers / data** | **JetBrains Mono** (500) | Tabular digits for stats, timers, XP |
| **Body / long text** (Codex, story) | **Inter** (400/500) | Readable at small sizes |
| **Indic scripts** | **Noto Sans Devanagari / Telugu / Tamil**, plus **Tiro Devanagari Sanskrit** for ornamental glyphs | Multilingual India support. Ornamental Ledger glyphs |

**Type scale:** 12 / 14 / 16 / 20 / 24 / 32 / 48 / 64. System panel headers are **all caps, letter-spacing 0.12em**. Story text is sentence case.

---

## 4. Core UI components

| Component | Look | Motion |
|---|---|---|
| **System Panel** | Ink rectangle, 1px gold border with corner brackets, faint jali pattern at 4% opacity, cyan header text in `[ BRACKETS ]` | Ink-in: border stroke draws (250ms) → text types in by stroke (≈20ms/char, capped at 600ms) → gold glow pulse |
| **Status Window** | Full-screen. Player portrait left (illustrated, changes with Class and equipment), stats right as engraved bars | Stats count up on open. Level badge rotates once |
| **Quest row** | Objective text + progress ring + evidence badge (◆ ◇ ○) | Clearing: ring closes → gold burst → ink "✓" brushstroke → row collapses |
| **Penalty Warning** | Vermilion border, cracked-glass texture, low rumble | Screen shake 2px for 150ms, red vignette pulse once. *Never loops* |
| **Level Up** | Full-screen takeover, 2.5s, skippable after 0.8s | Ink explosion → gold glyph forms the new number → stat gains tick in → haptic crescendo |
| **Echo Inscription** | The defeated problem's name written in gold, then ink pours into a silhouette | 4s cinematic, skippable. This is the most important animation in the app |
| **Item card** | Rarity frame, item illustration on dark vignette, name in Cinzel | Hover/press: parallax tilt 6°, shimmer on Legendary+ |
| **Rift screen** | Timer center, sealed-app icons chained at bottom, Rift name top, ambient animated background of the Rift biome | Slow breathing animation, 24fps cap to save battery |
| **Boss HP bar** | Long ornate bar under the boss illustration. HP number = real metric | Damage numbers float up in gold when real progress is logged |

---

## 5. Original item designs

Every item is **earned by a real deed**. Weapons and armor are cosmetic (equip to change the Status Window portrait and Echo visuals). Functional items map to PRD §5.8 mechanics only. No item claims a fake effect.

### 5.1 Weapons — the Bearer's Arsenal (Indian weapon forms)

| Weapon | Form | Rarity | Earned by | Design brief |
|---|---|---|---|---|
| **First Ink** | Short kris-like dagger | Common | Awakening | Plain iron, a single gold glyph at the base that glows when a quest is cleared |
| **Ghat-Forged Talwar** | Curved talwar | Rare | 5 Penalty Quests survived | Blade engraved with one notch per penalty survived. Ash-gray steel, ember edge |
| **Oathkeeper Katar** | Punch dagger | Rare | 30 Rifts cleared | Twin-bar grip wrapped in indigo cloth, blade etched with a tiny clock |
| **Debt-Cutter Chakram** | Throwing ring | Epic | Coin Gate cleared | Bronze ring, inner edge inscribed with paid EMI months, spins when idle |
| **Sunrise Urumi** | Flexible whip-sword | Epic | Body Gate cleared | Coiled spring steel that glows dawn-orange, uncoils on equip |
| **Returner's Khanda** | Broad double-edged sword | Legendary | Title "One Who Returned" ×5 | Heavy, plain, honest. The hilt is a door knocker. The legendary weapon of coming back |
| **Ledger Gada** | Mace | Legendary | Season 1 complete | Gold-and-ink head shaped like a closed book. When equipped, Echoes carry it in battle scenes |
| **Unwritten Edge** | Ink blade (no physical form) | Mythic | Ascendant ★ | A blade of living ink that rewrites its own engraving with the user's Chronicle |

### 5.2 Functional items (Apothecary, earned with Gold only)

| Item | Design | Mechanic |
|---|---|---|
| **Elixir of Rest** | Small indigo vial, crescent-moon stopper, liquid moves like night sky | Planned rest day (PRD §5.8) |
| **Rift Key** | Bronze key, teeth shaped like app icons with chains | One-tap Rift with preset sealed apps |
| **Return Stone** | Black obsidian with a gold crack | Lifts the Ashen Ghats (once per Season) |
| **Healer's Seal** | Wax seal with Meera's caduceus-IV mark | Generates the Doctor Packet PDF (cosmetic wrapper on a free feature) |

### 5.3 Armor / outfits (cosmetic)

Sets per Season: **Cleanup Crew Vest** (start) → **Bazaar Wanderer** → **Healer's Ward Coat** → **Scribe's Mantle** (Trial of the Scribe) → **Siege Plate** → **Ink Sovereign** (Season 1 finale). Each set changes the portrait, the Echo color trim and the panel corner ornaments.

---

## 6. Villain art briefs

See the Hollow Lords table in [01-world-and-story.md](01-world-and-story.md) §2.4 for full concepts. Shared art rules:
- **Hollow Lords are made of the stuff of the problem** (screens, coins, calendars, mirrors). The user should recognize his problem in the silhouette immediately.
- **They never look like real people**, never use the user's face, and never have gender-coded sexualized designs (the Velvet Siren is a sound-made specter, not a pin-up).
- **Each Lord has 3 HP-stage illustrations** (full, wounded, broken) so real progress visibly damages them.
- Defeated Lords **can't be inscribed as Echoes**. Their *defeated forms* become trophies in the Hall. (Echoes come from beaten real problems. The Lords are the forces behind them.)

---

## 7. Sound and haptics

| Moment | Sound | Haptic (Android `VibrationEffect.Composition`) |
|---|---|---|
| Panel ink-in | Brush stroke + soft chime | `PRIMITIVE_TICK` |
| Quest objective cleared | Low gong + gold shimmer | `PRIMITIVE_CLICK` |
| Daily Quest cleared | Taiko hit + rising choir swell (1.5s) | `PRIMITIVE_THUD` → `PRIMITIVE_SPIN` |
| Penalty issued | Deep cracked bell | `PRIMITIVE_THUD` ×1 (never repeated) |
| Level up | Orchestral sting, unique per Rank tier | Crescendo: tick ×3 → `PRIMITIVE_QUICK_RISE` |
| Inscription | Ink pour + whispered chant (instrumental, no words) | Long `PRIMITIVE_SLOW_RISE` |
| Rift ambient | Biome loop (rain, embers, wind), 20% volume, off by default | None |

**Music direction:** hybrid orchestral + Indian classical (bansuri, sarangi, tabla, mridangam) + dark synth. One leitmotif for the Ledger (4 notes) appears in every major cue.

**Rules:** sound off by default in public (respect silent mode), every cue under 2s except level-up and inscription, a "reduce effects" setting cuts all of it.

---

## 8. Production pipeline (what to actually use)

### 8.1 Rendering stack (Android-first, matching PRD §13)

| Layer | Tool | Why |
|---|---|---|
| UI framework | **Jetpack Compose** | Native, fast, needed anyway for UsageStats/overlay |
| UI animation | **Rive** (state machines, Compose runtime) | Interactive, tiny files, designer-driven. Ideal for System panels, level-up and inscription cinematics |
| Character animation | **Spine 2D** or Rive bones | Living portraits, Echo idles, boss stage transitions |
| VFX / shaders | **AGSL `RuntimeShader`** (Android 13+) with static fallbacks | Ink bleed, gold shimmer, heat distortion, chromatic glow. GPU-cheap |
| Particles | Compose Canvas particle system (custom, pooled) | Gold sparks, embers, rain |
| 3D hero moments | **Filament** (Google's PBR renderer) for weapon inspection | Rotate the Talwar in real 3D. One model on screen at a time |
| Simple loops | Lottie | Icons and small decorative loops only |
| Asset delivery | **Play Asset Delivery** (on-demand packs per Season) | Keeps base install small |

**When to consider a game engine:** if a free-roam 3D world map becomes core (walking around Arkapur), embed Unity or Godot for that one screen only. Not in v1.

### 8.2 Art production

- **Key art and characters:** commission a human illustrator. Budget for: 1 key art, 6 ally portraits (3 expressions each), 8 Hollow Lords (3 HP stages each), 1 Player portrait base + outfit layers, ~40 item illustrations for Season 1.
- **AI image tools:** fine for *internal* concept exploration and mood boards. For shipped assets, use human-finalized art with clear rights. Check each tool's commercial terms, and keep a provenance record per asset.
- **Style guide first:** before any illustration, produce one "style frame" (a fully rendered Status Window + Daily Quest + one boss) and lock it. Every later asset is judged against it.

### 8.3 Performance budgets (non-negotiable for "premium" feel)

| Budget | Target |
|---|---|
| Frame rate | 60 fps on a mid-range Android (Snapdragon 6-series class), 120 fps where supported for scrolling |
| Cold start to Status Window | < 1.2s |
| Base APK/AAB | < 60 MB (Seasons as on-demand packs) |
| Idle battery | No shaders or particles animating while the screen is static for > 3s |
| Rift screen | 24 fps cap, dimmed after 30s |

### 8.4 Accessibility

Reduce motion (all cinematics become 300ms fades), high-contrast mode, font scaling to 200% without breaking panels, rarity readable by shape, all audio cues have visual equivalents, TalkBack labels on every control, and System panel typing animation skippable by tap.

---

## 9. Style preview

[style-preview.html](style-preview.html) renders the tokens, fonts and core components (Status Window, Daily Quest panel, Penalty warning, item cards, a Hollow Lord HP bar) so the direction can be judged on a real screen before any illustration is commissioned.
