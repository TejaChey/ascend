---
name: system-window-ui
description: Design and build high-craft UI and UX for the Android WebView hybrid interface (prototype/system-window/) and native Kotlin Canvas overlays (ManaOrb, CompanionPill). Use whenever creating, styling, refactoring, or auditing screens, pop-ups, animations, or overlay views.
---

# System Window & Native Overlay UI/UX Skill

## 1. Architectural Guardrails (Non-Negotiable)
- **Zero Frameworks & Zero Bundlers:** All UI code in `prototype/system-window/` (`index.html`, `engine.js`, `gates.js`, `ai.js`, `templates.js`) must remain plain HTML, CSS, and vanilla ES2022+ JavaScript. Never introduce React, Tailwind, npm UI packages, or build steps.
- **Asset Parity:** `prototype/system-window/` is packaged directly into Android `assets/` and also opened directly in desktop/mobile browsers. Every screen must work identically in both environments.
- **Bundled Typography Only:** Two bundled families, **Cinzel** (display) and **Cormorant Garamond** (text), declared once in `fonts/app-fonts.css`. Every place uses the CSS variables `var(--display)`, `var(--text)` or `var(--digits)` defined on `:root`; never name a font family anywhere else. Never link external Google Fonts or CDNs, and never load fonts at runtime from the web. Android's badge text uses `res/font/cinzel_bold.ttf`.
- **Bridge Safety & Browser Fallbacks:** Always guard calls to `window.System`, `window.Guild`, `window.Setup`, and `window.Vault`. When running in a standalone browser where bridges are `undefined`, provide clean mock fallbacks so UI flows never throw `TypeError` or render blank states.
- **Private Assets:** Never reference or hardcode paths inside `prototype/system-window/canon/` unless explicitly instructed, as the friends build excludes that directory.

---

## 2. Dual-Aesthetic Design System
This app blends two distinct visual modes. Never muddle them together:

### Mode A: "System Windows" (Overlays, Pop-ups, Gates, Intervention Alerts)
- **Visual Identity:** Tactical, crisp, high-clarity HUD/RPG-inspired notification windows layered over other apps via `TYPE_APPLICATION_OVERLAY`.
- **Surfaces & Borders:** Deep translucent or high-contrast dark surfaces (`backdrop-filter: blur(...)` where supported, with solid high-opacity fallbacks for older Android WebView layers), razor-sharp `1px` borders, subtle corner accents, and deliberate status glow (mana blue, gate amber, breach crimson).
- **Information Density:** Scannable in under 2 seconds. Lead with a single clear directive, key metric, or action gate.
- **Motion:** Snappy, decisive entrances (`180ms–240ms`, `cubic-bezier(0.16, 1, 0.3, 1)`). Pop-ups should lock into place cleanly without floaty web bounces.

### Mode B: Apple-Style App Pages (Main App Screens, Ledger, Guild, Settings, Setup)
- **Visual Identity:** Calm, tactile, editorial clarity inspired by native iOS/macOS system apps.
- **Layout & Spacing:** Generous breathing room (`16px–24px` outer gutters, `12px–16px` card padding), grouped inset lists with soft rounded corners (`14px–20px`), and clear visual hierarchy.
- **Typography (Cinzel for display, Cormorant Garamond for text):**

  | Text | Face | Minimum |
  |------|------|---------|
  | Page titles, section heads, window titles, header boxes, tab labels, buttons, card titles, the Hunter name, chips | `var(--display)` (Cinzel 600/700) | 12px, tracking `.06em` |
  | Paragraphs, list rows, quest names, info sheets, form fields, Settings rows | `var(--text)` (Cormorant Garamond 500/600) | 18px body, line-height `1.45` |
  | Digits that tick or line up (timers, Mana, XP, counters, stat numbers) | `var(--digits)` with `font-variant-numeric: lining-nums tabular-nums` | same as its line |

  - Never set long paragraphs in Cinzel.
  - Canvas text (`warp-carousel.js`) waits for both faces (`document.fonts.load`) and repaints when they arrive.
- **Color Restraint:** Neutral, low-glare canvas backgrounds (`#F5F5F7` light / `#0D0E11` dark) with elevated card surfaces (`#FFFFFF` / `#18191E`), subtle hairline dividers (`rgba(128,128,128,0.16)`), and a single purposeful accent color per context.

---

## 3. Anti-Slop & High-Craft UX Rules
- **Ban Generic AI Tropes:** Never generate SaaS hero gradients, purple-pink neon blobs, generic pill badges everywhere, or repetitive 3-column dashboard grids on a phone screen.
- **Mobile-First Ergonomics (360dp–430dp):**
  - Primary actions belong in the lower thumb zone (bottom sheets, sticky bottom action bars, or reachable cards).
  - Minimum touch target size is `48px × 48px` with at least `8px` spacing between interactive controls.
  - Respect Android system bars (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)` plus bridge-supplied status/nav bar heights).
- **Touch & Feedback Polish:**
  - Disable accidental text selection on UI chrome (`user-select: none; -webkit-tap-highlight-color: transparent;`).
  - Give every button and card tactile press feedback (`transform: scale(0.97)` on `:active` with `100ms` ease-out).
  - Keep transitions strictly on GPU-composited properties (`transform`, `opacity`). Never animate `width`, `height`, `top`, or `left` in CSS.
- **Empty, Loading & Error States:** Design deliberate, calm states when the Guild queue is offline, SQLite cache is empty, or AI vault keys are missing.

---

## 4. Native Android Canvas Overlays (`ManaOrb`, `CompanionPill`)
When modifying Kotlin `View` drawing or `WindowManager` overlay code:
- **60/120 FPS Allocation-Free `onDraw`:** Never allocate `Paint`, `Path`, `RectF`, `LinearGradient`, or `RadialGradient` inside `onDraw(Canvas)`. Pre-allocate and cache them in `init` or `onSizeChanged()`.
- **Density Independence:** Convert all dimensions, stroke widths, and touch slop thresholds from `dp` using `resources.displayMetrics.density`.
- **Hardware & Layer Discipline:** Use `ValueAnimator` with `AccelerateDecelerateInterpolator` or `DecelerateInterpolator` for orb pulses and pill transitions. Cancel all animators in `onDetachedFromWindow()` to prevent `WatcherService` memory leaks.
- **Overlay Window Hygiene (`targetSdk 35`):** Ensure `WindowManager.LayoutParams` properly toggles `FLAG_NOT_FOCUSABLE` when typing/input isn't needed so the Android back button and underlying apps aren't hijacked unexpectedly.

---

## 5. Verification Checklist Before Finishing Any UI Task
1. **Desktop & Mobile Viewport Check:** Open `prototype/system-window/index.html` at `390×844` and `360×800` viewports (using Playwright or browser preview) to verify zero horizontal overflow, legible Cinzel and Cormorant weights, and clean alignment.
2. **Bridge Offline Check:** Confirm the screen renders cleanly when `window.System`, `window.Guild`, `window.Setup`, and `window.Vault` are undefined.
3. **Android Build Check:** If Kotlin overlay views or bridge methods were touched, verify compilation via `./gradlew testPersonalDebugUnitTest` (keeping all existing JUnit 4 tests passing). The project has two flavors (`personal`, `friends`), so the plain `testDebugUnitTest` task no longer exists.
