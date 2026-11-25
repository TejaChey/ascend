# 08 — System Window Spec (anime style)

**Supersedes** the manhwa-style component library in [07](07-canon-catalog.md) §A for every System pop-up and panel. Source: the anime's System windows (user-supplied stills: Secret Quest, Player acceptance, Daily Quest arrival).
**Live prototype:** [prototype/system-window/index.html](../prototype/system-window/index.html), with real animation, synthesized sounds and Android vibration.
**Skin:** canon (personal build). The shippable skin keeps the same motion, sound and haptics with a redrawn frame.

---

## 1. Anatomy

```
 ╾━━━━━━━━━━━━━━━━━━━━━━[ ▄▄ ]━━━━━━━━━━━━━━━━━━━━━━━╼   ← top bar (thick neon slab, stepped left end,
 ┃│                                                  │┃     angled right end, notched center piece,
 ┃│   ┌──────────────────────────────────────────┐   │┃     electricity crawling inside it)
 ┃│   │  ┌───┐ ┌──────────────────────┐          │   │┃
 ┃│   │  │ ! │ │     NOTIFICATION     │          │   │┃  ← header: icon box + title box, both outlined
 ┃│   │  └───┘ └──────────────────────┘          │   │┃
 ┃│   │                                          │   │┃
 ┃│   │      [The Secret Quest:                  │   │┃  ← body: thin glowing text in [brackets],
 ┃│   │      "The Courage to Begin."]            │   │┃     key words bold italic
 ┃│   │                 ┌───┐                    │   │┃
 ┃│   │                 │ ✓ │                    │   │┃  ← green check / Yes–No buttons / checklist boxes
 ┃│   │                 └───┘                    │   │┃
 ┃│   └──────────────────────────────────────────┘   │┃  ← glass panel: dark, translucent, thin silver
 ┃│        (energy smoke drifts behind the panel)    │┃     border with red/cyan fringe, diagonal streaks
╾━━━━━━━━━━━━━━━━━━━━━━━━[ ▄▄ ]━━━━━━━━━━━━━━━━━━━━━━━━━╼  ← bottom bar (wider than the top: perspective)
  ↑ side pillars: 4–5 thin circuit lines with small jogs
```

The whole window is tilted slightly back (`rotateX(4°)`), so it reads as a hologram floating in space, not a flat card.

## 2. Tokens

| Token | Value | Use |
|---|---|---|
| `accent` | `rgb(70,160,255)` (blue) · `rgb(255,60,80)` (red, warnings/penalties) | Bars, pillars, glows. The whole frame recolors per window type |
| `bar-core` | `rgb(190,235,255)` | Bright center line inside the bars |
| `panel-bg` | `rgba(7,18,34,.80)` → `rgba(3,10,22,.88)` + 8px backdrop blur | Glass panel |
| `panel-border` | `rgba(226,238,255,.86)` 1.5px, fringe: −1.5px `rgba(255,70,110,.55)`, +1.5px `rgba(60,220,255,.55)` | Chromatic edge |
| `text` | `rgb(232,244,255)`, glow `0 0 5px rgba(150,205,255,.85), 0 0 14px accent/.45` | Body |
| `emphasis` | white, bold italic, stronger glow | Quest names, *Player* |
| `danger` | `rgb(255,59,92)` + red glow | Countdowns, "Penalty Zone" |
| `positive` | `rgb(63,224,160)` + green glow | Check marks, GOAL, stat gains |

## 3. Typography

One family, **Jost** (OFL, bundled in `prototype/system-window/fonts/jost.css` so it works offline and never loads from a web font host), a free Futura-style geometric sans that matches the anime's lettering closely:

| Role | Weight | Size (phone) | Extra |
|---|---|---|---|
| Title (NOTIFICATION, WARNING, DAILY QUEST) | 500 | 17–30px | letter-spacing .14em, all caps, glow + red/cyan fringe |
| Body | 400 | 15–21px | line-height 1.75 |
| Emphasis | 700 italic | same | white, stronger glow |
| Buttons | 500 | 17–26px | outlined box |

## 4. Window types

| Type | Title | Accent | Content | Example |
|---|---|---|---|---|
| **Notification** | NOTIFICATION | blue | 1–3 bracketed lines, optional big check | Secret Quest, Quest arrived |
| **Choice** | NOTIFICATION | blue | Question + Yes / No | Become a Player |
| **Checklist** | NOTIFICATION | blue | `• [line] ☐` rows that tick one by one | You've become a Player / Daily Quest arrived |
| **Quest** | DAILY QUEST | blue | Quest name, green GOAL, rows `Label … [0/2]`, red WARNING line | Daily Quest |
| **Warning** | WARNING | **red** | Message + live red countdown | Penalty transfer |
| **Reward** | NOTIFICATION | blue | `[You have leveled up!]` + green stat gains | Level up |
| **Alert (over apps)** | ALERT | blue, red numbers | Mana status + Leave | Mana depleted |

## 5. Motion timeline (open)

| t (ms) | Event |
|---|---|
| 0–180 | A bright horizontal flash line expands from the center |
| 120–420 | The line splits into the top and bottom bars, which slide apart (ease-out) |
| 300–600 | Side pillars grow from the bars |
| 380–700 | Energy-smoke back plate fades in |
| 430–930 | Panel **flickers on** (hologram stutter: 0 → 90% → 15% → 100% → 40% → 100%) with a brightness flash settling to normal |
| 760+ | Text types in at 16ms per character. Each character lights up white and settles to its glow color |
| end of text | Check box / buttons flicker in. The check mark draws itself |
| always | Electricity crackles inside the bars (re-randomized every 70ms), streaks drift along them, dust floats upward |

**Close:** panel glitches out (brightness spike, collapses vertically), bars slide back together and vanish (~350ms).
**Reduced motion:** instant appear/disappear, no flicker.

## 6. Sound and vibration

Every window event has a matching sound and haptic. The prototype synthesizes all sounds live. Each row describes the character the final, sound-designed asset must have.

| Event | Sound character | Web vibration pattern (ms) | Android `VibrationEffect.Composition` |
|---|---|---|---|
| **Open** | Rising filtered whoosh + sub-bass thump + glassy high "ding" (G6) with shimmer and long reverb tail | `12,40,22,60,70` | `TICK` → `QUICK_RISE` → `CLICK` |
| **Text typing** | Tiny soft digital ticks every 3rd character | — | `LOW_TICK` (every 6th char, optional) |
| **Check / item ticked** | Two-note rising chime (E6 → B6) + air sparkle | `28` | `CLICK` |
| **Button press** | Short filtered click | `12` | `TICK` |
| **Close** | Reverse whoosh + soft low tone | `18` | `TICK` |
| **Warning / alarm** | Distorted two-tone siren (A5/D#5 alternating ×6) + sub boom | `120,70,120,70,320` | `THUD` ×2 → long `SPIN` |
| **Countdown second** | Heartbeat (lub-dub, 70→40Hz) | `45,110,70` | `THUD` + `LOW_TICK` |
| **Penalty transfer (0)** | Huge sub drop (58→26Hz) + rumble + distortion + glitch bursts | `700` | `THUD` + 600ms one-shot at max amplitude |
| **Level up** | Whoosh + rising C-major arpeggio (C5→G6) + sustained shimmering chord + sub hit | `18,45,18,45,26,45,34,60,180` | `TICK`×3 rising scale → `QUICK_RISE` → `THUD` |
| **Quest complete** | Four-note ascending bell motif (G5 B5 D6 G6) | `30,60,30,60,140` | `CLICK`, `CLICK`, `QUICK_RISE` |
| **Glitch** | Staccato high noise bursts | `8,22,8,22,8,22,30` | `TICK` ×4 |

**The System's signature:** the open "ding" is the sound users will associate with the app. Final version: one short (<1.2s) recorded/designed bell with a digital sheen, consistent across every window. Commission it first.

**Rules:** sounds respect silent mode (vibration still plays), a single master volume, and nothing longer than 2.5s except level-up.

## 7. Native implementation (Android)

| Concern | Approach |
|---|---|
| Showing over other apps | `TYPE_APPLICATION_OVERLAY` window hosting a `ComposeView` ([06](06-system-overlay-mana-and-loss.md) §2.4) |
| Frame (bars, pillars, crackle, smoke) | Compose `Canvas` + an **AGSL `RuntimeShader`** (Android 13+) for the electric texture and smoke. Pre-rendered animated WebP/Rive fallback on Android 8–12 |
| Glass panel | `RenderEffect.createBlurEffect` on the captured background (Android 12+). Fallback: dark translucent fill without blur |
| Chromatic fringe | Two offset 1.5px strokes (red −x, cyan +x) under the main border |
| Glow text | Layered `Shadow`s in `TextStyle` (Compose supports one shadow per style, so stack two `Text`s or draw with `drawText` + `BlurMaskFilter`) |
| Flicker / typing | `Animatable` + keyframes. Per-character reveal via `AnnotatedString` with animated alpha spans |
| Sounds | `SoundPool` with preloaded short OGGs (low latency). Level-up and penalty on `MediaPlayer` |
| Haptics | `VibrationEffect.startComposition()` primitives when `areAllPrimitivesSupported`, else `createWaveform` with the web patterns above |
| Performance | Crackle and smoke run only while a window is open. 60fps target. Cap shader resolution at 0.5× on low-end devices |

## 8. Try it on your phone

1. On the Mac, serve the prototype:
   ```
   python3 -m http.server 8080 --directory prototype/system-window
   ```
2. On the Android phone (same Wi-Fi), open Chrome at `http://<your-mac's-IP>:8080`.
3. Tap **"Tap to awaken the System"** (this unlocks sound and vibration), then use the chips at the bottom: *Secret Quest, Become a Player, Quest arrived, Daily Quest* (tap the rows to progress them), *Penalty* (10-second countdown), *Level up*, *Mana depleted (over app)*.

iPhones play the sound but not the vibration (Safari doesn't support the Vibration API).
