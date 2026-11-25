# 10 — Fuel (food tracking) and the AI Link

**Built in the prototype:** `food.js` (targets, food table, parser, day log), `ai.js` (provider-agnostic AI client), and the Fuel, Body and AI Link windows plus the Forge search bar.

---

## Part 1 — Fuel

### 1.1 Targets from height, weight, age, activity and goal

| Number | Formula | Persona (male, 22, 183 cm, 63 kg, light activity, gaining) |
|---|---|---|
| **BMI** | weight / height² with **Asian-Indian cut-offs**: underweight < 18.5, normal 18.5–22.9, overweight 23–24.9, obese ≥ 25 | 18.8 · Normal (low end) |
| **Energy at rest (BMR)** | Mifflin–St Jeor: 10·kg + 6.25·cm − 5·age + 5 (men) / − 161 (women) | 1,669 kcal |
| **Energy per day (TDEE)** | BMR × activity (1.2 desk · 1.375 light · 1.55 moderate · 1.725 active · 1.9 athlete) | 2,295 kcal |
| **Target energy** | TDEE + 350 (gain) / 0 (maintain) / − 400 (lose) | **≈ 2,640 kcal** |
| **Protein** | 1.6 g/kg when training or gaining (useful range 1.2–2.2), 1.2 g/kg otherwise, never below ICMR-NIN's 0.83 g/kg | **≈ 101 g** |
| **Fat · Carbs · Fibre · Water** | 25% of energy · the rest · 30 g · 35 ml/kg | 73 g · 395 g · 30 g · 2.2 L |

**Safety floors (code, not settings):** never prescribe below BMR. No calorie deficit when BMI is under 20 (the goal silently becomes "maintain" with a visible note). The game never creates a calorie *ceiling* quest: calorie tracking is associated with disordered eating in some users, and this persona is already underweight. Energy quests are minimums ("Fuel ≥ 2,640 kcal") or nothing.

### 1.2 Logging (the part that decides whether people keep using it)

Logging burden is why most people quit food trackers, so logging has four speeds:

| Speed | How | Needs AI? |
|---|---|---|
| **1 tap** | Quick-add chips for your recent foods | No |
| **Type it** | "2 roti, 1 cup dal and 2 eggs" → parsed offline against the food table (quantities, cups/grams/plates, Indian names and aliases) | No |
| **Unknown foods** | Anything not in the table ("pani puri") is sent to the AI for an estimate, marked **≈ AI** | Yes |
| **Photo** | Snap the plate → AI lists foods and portions → table values applied where known | Yes |

Every parse lands in a **Confirm** list first. Nothing is logged until you tap *Log meal*.

### 1.3 The food table

52 common Indian foods with typical serving sizes (roti, dal, rice, rajma, chole, idli, dosa, sambar, poha, upma, biryani, paneer, eggs, chicken, soya chunks, whey, milk, curd, chai…), approximate values per serving, editable. The next step is to load **IFCT 2017** (ICMR-NIN, 528 raw foods; an open MIT-licensed copy exists as `ifct2017`) plus recipe-level dishes from the open Indian Nutrient Databank, and **Open Food Facts** for packaged-food barcodes.

### 1.4 How food links into the game

Food isn't a separate app. It feeds the same engine as everything else, via trackables with a `source`:

| Quest (created from *Body → Food quests*) | Source | Feeds |
|---|---|---|
| Protein ≥ 101 g | `food.protein` | STR 60% · VIT 40% |
| Fuel ≥ 2,640 kcal (gain / maintain only) | `food.kcal` | VIT |
| Log 3 meals | `food.meals` | VIT 50% · SENSE 50% |

Logging a meal updates those quests automatically: XP, stat gains, Daily Quest clear and level-ups all fire as usual. Food quests respect the 5-objective cap: if there's no room, the System says which ones are waiting.

**Later:** meals restore HP in Condition, and post-meal energy crashes get logged as a doctor-packet signal (useful for this persona).

---

## Part 2 — Should Cheyme use AI?

**Yes, as a reader and a drafter. Never as a judge, a therapist, or the source of truth.**

### 2.1 Where it helps

| Use | Why it's good | Guardrail |
|---|---|---|
| **Meal text → foods** (unknown items only) | Kills logging friction, the #1 reason food logs die | Known foods use table numbers. AI numbers are bounded and marked ≈ |
| **Meal photo → foods** | Fastest possible log | Studies find photo-only calorie estimates often 30–50% off, falling to ~20–30% when portions are known. So the photo proposes items and the user adjusts portions |
| **Describe in the Forge search bar** → a full trackable ("push pull legs, 3 days, 45 min") | Turns a goal into a valid quest in one sentence | Output is schema-validated (types, 1–10,000 targets, ≤ 2 stats, ≤ 10 exercises), then shown in the normal Forge form with the impact preview |
| **Workout and routine drafts** | Good starting templates for beginners | Never injury or medical advice. The physio's prescribed routine overrides |
| **Story flavour** (Rift names, storylet variations, Chronicle polish) | Infinite content without a writing team | Pre-generated or fact-locked to the event log, and copy-linted against the banned-word list |

### 2.2 Where it must not be used

| Never | Why |
|---|---|
| Mental-health conversation, the Lantern, crisis flows | No AI therapist (PRD §5.13, research doc §5) |
| Diagnosis or medication advice | Not a medical device |
| Deciding XP, penalties, ranks, or whether evidence counts | The engine is deterministic and auditable (PRD Law 5–6) |
| Writing motivational or guilt messages about the user | The System judges actions, never the person (Law 4) |
| Reading other apps' screen content | Privacy (INV-09) |
| Seeing mood, medication, Sanctuary or history | Data minimisation |

### 2.3 The free-tier reality (checked November 2026)

| Provider | Free? | The catch |
|---|---|---|
| **Gemini API** | Yes (Flash models; Pro removed from free tier in 2026 per reports) | **Free-tier prompts may be used by Google to improve its products**. Paid tier isn't used that way |
| **Groq** | Yes, no card | Small limits (e.g. ~1,000 requests/day on some models). Open models (Llama) |
| **OpenRouter** (`:free` models) | Yes | ~50 requests/day unless you've bought $10 of credit. Free models rotate and get throttled. Each provider's data policy differs |
| **OpenAI** | No standing free tier | Pay as you go |
| **xAI Grok** | Free credits reportedly ended in 2026 | Treat as paid |
| **On-device (Gemini Nano via ML Kit GenAI)** | Free, private, offline | Officially only recent Pixel phones so far. Image description and prompt APIs |

**What this means:**
- **Your personal build:** bring your own free key (Gemini or Groq). You're consenting to your own food text and photos being processed. Fine.
- **Friends and production:** don't put their health data on a free tier that trains on it. Use a **paid tier** (cheap at this volume) behind a small server, or on-device where available. Add a per-feature consent toggle.
- **Never ship an API key inside the app.** Anyone can extract it. Production calls go through a tiny proxy (e.g. a Cloudflare Worker) that holds the key, rate-limits per user and logs nothing.

### 2.4 How it's built

```
             ┌──────────── task ────────────┐
UI window ──▶│ parseMeal / forgeFromText     │──▶ validate + bound ──▶ Confirm UI ──▶ engine
             └──────────────┬───────────────┘        ▲
                            │ OpenAI-compatible /chat/completions (one client)
          ┌─────────────────┼──────────────────────────┐
     Gemini · Groq · OpenRouter · OpenAI · xAI   (BYOK now, proxy later)
          └── on-device Gemini Nano (later, Pixel) ── offline rules fallback (always)
```

- **One client, five providers.** All five speak the OpenAI-compatible format, so the provider is a preset (base URL + model), not code. Models are editable because names change.
- **Fixed task list.** Each task has a system prompt, a JSON shape, validation, numeric bounds, and an offline fallback.
- **Table beats model.** If the AI names a food that's in the table, the table's numbers are used, even if the AI said otherwise (tested: a reply claiming 999 kcal for a cup of dal was replaced by the table's 180).
- **Only the unknown part is sent.** "2 roti, 2 eggs, pani puri" sends just "pani puri" (tested).
- **Daily cap** (40 calls) protects free quotas. **20-second timeout.** Failures fall back to offline parsing with a message, never a broken screen.

---

## Part 3 — Status

| Piece | State |
|---|---|
| Targets, food table (52 foods), offline parser, day log, food → quest sync | Working, tested (Node + browser) |
| Fuel, Body, AI Link windows; the Forge search bar | Working in the prototype |
| AI calls (text, photo, forge drafts) | Plumbing tested with a mocked reply. **Not yet tested against a live key** |
| IFCT 2017 / Open Food Facts import, HP restore from meals, on-device AI, server proxy | Next |

## Sources
- Free tiers: [Gemini free tier (third-party summary)](https://www.costbench.com/software/llm-api-providers/google-gemini-api/free-plan/), [Simon Willison on Gemini terms](https://simonwillison.net/2024/Oct/17/gemini-terms-of-service), [Google AI forum: free vs paid tier](https://discuss.ai.google.dev/t/clarification-on-gemini-api-free-tier-vs-paid-tier-after-billing-activation/96995), [Groq community: free tier limits](https://community.groq.com/t/is-there-a-free-tier-and-what-are-its-limits/790), [TrueFoundry on OpenRouter free limits](https://www.truefoundry.com/es/blog/openrouter-rate-limits-your-free-tier-depends-on-what-youve-already-paid), [xAI free tier status](https://costbench.com/software/llm-api-providers/xai-api/free-plan/)
- On-device: [Android Developers — ML Kit GenAI APIs with Gemini Nano](https://android-developers.googleblog.com/2025/05/on-device-gen-ai-apis-ml-kit-gemini-nano.html), [ML Kit GenAI overview](https://developers.google.cn/ml-kit/genai?hl=en)
- Photo calorie accuracy: [Virginia Tech thesis (2025)](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529), [ODU / ACM BCB '25](https://digitalcommons.odu.edu/computerscience_fac_pubs/417), [Kennesaw State thesis](https://digitalcommons.kennesaw.edu/masterstheses/42)
- Indian food data: [Indian Nutrient Databank (Curr Dev Nutr 2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795), [`ifct2017` package](https://www.npmjs.com/package/ifct2017), [IFCT 2017 (Vikaspedia)](https://vikaspedia.in/health/nutrition/nutritive-value-of-foods/indian-food-composition-tables)
- Nutrition formulas: Mifflin et al. (1990), *Am J Clin Nutr* · Morton et al. (2018), *Br J Sports Med* (protein ~1.6 g/kg) · ICMR-NIN RDA (2020) · WHO Expert Consultation (2004), *Lancet* (Asian BMI cut-offs)
