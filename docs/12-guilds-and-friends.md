# 12 — Guilds: friends, rankings and showcases, for free

**Answers:** "Can friends follow each other, see each other's consistency, rank against each other and show off items, achievements and shadows, without it becoming a social network, without cheaters winning, without hurting anyone, and without costing anything to run?"

**Status:** decided 2026-11-17 (§9) and built: Phase 1 plus most improved, Season champions, a chosen showcase and Raids (Phase 2). The server is live. See [13-handoff-plan.md](13-handoff-plan.md) for what's left.

---

## 0. This reverses a decision. Here's why that's OK, and where the line is

The PRD rejected this outright:

- PRD §7, row 8: *"Leaderboards / leagues — **Reject**. Comparison is the injury."*
- PRD §11: *"Not a social network. No feeds, no follower counts, no public profiles."*
- Doc 04: Duolingo leagues, Snapstreaks and party bosses are rejected; a v3 "Party" is one trusted person and a weekly summary.

That was written for one persona: someone whose harsh inner critic turns every lapse into proof of being defective, and who was hurt by a world that measures people unfairly. For that person, a ranking where they sit at the bottom is fuel for the critic.

But the evidence on competition is stronger than the PRD assumed:

- **For competition:** in a randomized trial of about 800 graduate students over 11 weeks, people shown how they ranked against peers came to exercise classes about **twice as often** (35.7 vs 16.8) as people placed in supportive teams. In a follow-up, the competitive group kept their activity after the app was removed while the supportive groups fell back. ([Zhang et al., Preventive Medicine Reports 2016](https://doaj.org/article/2ba9dd9830f646b898559c80cb04c5e3); [summary](https://www.cbsnews.com/news/need-motivation-to-exercise-try-online-competition))
- **Against it:** leaderboard studies in education repeatedly find that **people near the bottom lose motivation** while people near the top gain it ([review of leaderboard effects](https://par.nsf.gov/servlets/purl/10510520); [a 45-student physics study](https://jotse.org/index.php/jotse/article/view/3321)). One lab study found the opposite (low-ranked people tried harder, top ranks got complacent), so it depends on design ([Internet Research 2022](https://emerald.com/insight/content/doi/10.1108/INTR-12-2021-0897)).

Two things follow:

1. **Competition works, and people asked for it.** Your friends asked for it after using the prototype. That's a better signal than anything in the PRD.
2. **The harm is concentrated at the bottom of the board.** So the design question isn't "competition, yes or no". It's "**what do you compete on, against whom, and what does the bottom of the board feel like?**"

**The line this doc draws:** compete on *consistency*, inside a *small circle of real friends*, on a *board that resets weekly*, where *everyone can climb this week no matter where they started*, and where *nothing private or painful is ever visible*. Everything below follows from that.

> **PRD changed (2026-11-17):** "Leaderboards — Reject" is now "**Adapt**" under this doc's rules (PRD §7 rows 7–8, §15).

---

## 1. The rules (the Guild's own Laws)

These are tests every social feature must pass, in the same spirit as the PRD's Laws of the System.

| # | Rule | Why |
|---|---|---|
| G1 | **Rank consistency, never volume.** Days you showed up, not XP, hours or reps. | Volume rewards whoever has the most free time or the easiest quests. Consistency is the thing the app exists to build, and it's the hardest to fake (§4). |
| G2 | **Circles, not crowds.** You only ever see people you added by code, in person or by link. No search, no public profiles, no global board. | A global board is won by cheaters and full-time grinders. Among friends, cheating only cheats yourself in front of people who know you. |
| G3 | **Deeds, never failures.** Others see what you did: days cleared, Gates, shadows, titles. Never missed days, the Penalty Zone, Mana spent, screen time, Drain apps, quest names, health, mood or Condition. | Shame is the injury. Your list of quests can be private things ("therapy", "quit smoking"). |
| G4 | **The Lantern is invisible.** Lantern days count as neither a miss nor a clear, nobody can see you lit it, and the board never shows a gap for it. | Someone in crisis must never pay a social price for asking for help (PRD Lantern rules). |
| G5 | **No feed, nothing to scroll.** A weekly board, profile cards and one-tap salutes. No posts, comments, likes, chat or "who viewed you". | Otherwise the Guild becomes the next Drain app, inside the app built to stop Drain apps. |
| G6 | **Everyone can win something this week.** Weekly reset; a "most improved" place; your rank badge compares you with your own last 4 weeks, not with others. | Keeps the bottom of the board from being a permanent address. |
| G7 | **Your absence never hurts anyone else.** Co-op Raids add up what people did; nobody loses anything because a friend missed a day. | Social debt (Snapstreaks, Habitica party damage) is a guilt engine. Doc 04 rejected it for good reason. |
| G8 | **Leaving is free.** Hide the board, leave a Guild, delete your profile: one tap each, no penalty, no message to others. | Exit cost must stay "minutes, not social standing" (PRD §7 test 5). |
| G9 | **Free to run, forever, and can't send you a bill.** Only services whose free tier stops working instead of charging (§6). | Your requirement. A surprise bill is worse than an outage. |

---

## 2. What friends see and do

### 2.1 The Hunter Card (your profile)

One card per player, the only thing others see about you:

| Shown | Not shown, ever |
|---|---|
| Name, Jinwoo form + title, level | Quest names, Drain apps, screen time |
| **Hunter Rank** (E → S, from your last 4 weeks of consistency, §3.2) | Missed days, Penalty Zone, Re-entry |
| This week: days cleared out of days counted (e.g. 5 / 6) | Lantern use, Condition, health, food, mood |
| Current streak of cleared days, best streak | Mana, Gate Passes and why you opened an app |
| Shadow Army (which shadows), titles, Gate bosses defeated | Anything from the AI link |
| Showcase: 3 achievements or items **you choose** to pin | |

You can switch off any shown row for yourself (e.g. hide level). The card updates when you sync, not live.

### 2.2 The Guild (your circle)

- A Guild is a group of **2 to 12** friends. You can be in up to 3 (e.g. college friends, gym friends, siblings).
- Join with a **6-character invite code** or QR, valid for 48 hours, made by any member. No search, no suggestions.
- Anyone can leave quietly. The Guild founder can remove someone. Removed people just stop seeing the board; nobody is notified.
- The Guild has a name and a banner colour, and that's it.

### 2.3 The weekly Guild Board

The board everyone asked for, built so the bottom doesn't hurt:

```
GUILD: Night Shift                              Week 47 · resets Mon 04:00
 1  Arjun     ███████  7/7   S-rank   streak 23   up 2
 2  You       ██████   6/7   B-rank   streak 6    up 1   ← most improved
 3  Meera     █████    5/6   A-rank   streak 14   down 1  (one rest day)
 4  Kabir     ███      3/7   C-rank   streak 2
```
*(Sketch only: the real UI uses the app's HIG page style and System line-art glyphs.)*

- **Ranked by Consistency Score** (§3.1), which is about days, so a beginner with 3-minute quests and a gym rat with 2-hour sessions compete fairly.
- Ties broken by current streak, then by who cleared earlier in the week.
- **Most improved** gets its own spot: the biggest rise over your own 4-week average.
- Below a line, people with **no cleared day yet this week** are listed alphabetically as "not ranked yet". Being last is never a place on the board; one clear puts you on it.
- You can mute the board (it disappears from Status) without leaving the Guild.

### 2.4 Salutes (the only interaction)

One tap on a friend's card sends a **Salute**, a short System line on their phone ("[Arjun salutes your 7-day streak.]"). Limit: 1 per friend per day, no replies, no read receipts, no counts shown. Cleared on sending, never on reply (PRD rule 6).

### 2.5 Guild Raids (co-op, later phase)

Your Gates already include a **Raid** type and the **Ant King** boss ("A multi-week event with your Guild"). A Raid is the co-op mode:

- The Guild fights one boss for 2 weeks. Its HP drops by **every member's cleared days combined**.
- If it falls, **everyone** who cleared at least one day gets the drop (e.g. Beru's shadow).
- A member who does nothing loses nothing and costs nobody anything (G7). The boss just falls slower.
- Raids are where cooperation beats competition: the same friends are rivals on the weekly board and allies in the Raid.

### 2.6 Duels (optional, later phase)

Two friends agree to a 7-day duel: whoever has more cleared days wins a title. Both must accept; either can cancel. Duels are among friends only and never show up on anyone else's board.

---

## 3. Scoring

### 3.1 Consistency Score (the weekly board)

```
a day is      cleared  – the Daily Quest was cleared that day (Minimum counts, PRD 5.5)
              off      – a Lantern day or your one declared rest day (the server can't tell which)
              missing  – anything else (never sent, never shown)
counted days  = days of this week that have ended, minus off days, plus today if you've cleared it
score         = cleared / counted
board order   = score, then cleared days, then current streak, then this week's focus minutes
```

- **Today only counts once you clear it.** Clearing today moves you up the board straight away (the live race, §10); not having cleared yet by noon doesn't move you down.
- **A day is cleared only once, by the Daily Quest.** Extra XP, Gates and reps don't move you up the main board. Focus minutes have their own board (§10).
- **Rest day:** one per week (Monday to Sunday), declared for a future day. On the board it's an off day; it also doesn't count as a miss for the Penalty Zone.
- **Joining mid-week:** on the weekly board, days of this week before you started count as not cleared, so someone who joins on Friday and clears once (1/5) can't outrank a 6/7. Your Hunter Rank skips days before you started.
- **Late reports** (you were offline): accepted until Wednesday 04:00 after the week ends. Then the week is final.

### 3.2 Hunter Rank (your badge)

Based on **your last 4 weeks**, so it moves with you, not against others:

| Rank | Cleared days over 28 counted days |
|---|---|
| S | 26+ |
| A | 22–25 |
| B | 18–21 |
| C | 13–17 |
| D | 7–12 |
| E | 0–6 |

E-rank is the Weakest Hunter, where everyone starts. The story already makes rising from E the point.

---

## 4. Loopholes, and what closes each one

The heart of your question. Grouped by who's harmed.

### 4.1 Cheating the board

| Loophole | How it's exploited | What closes it |
|---|---|---|
| **Ticking quests you didn't do** | Tap "20 push-ups" without doing them | Can't be fully stopped in any habit app. Three limits make it pointless: (1) the board ranks *days*, so lying only gets you to 7/7, which honest consistent friends also reach; (2) friends know you, and an "S-rank" who's never at the gym gets laughed at; (3) a day needs the whole Daily Quest cleared, not one tap. Later: show a small "verified" mark on days where something was checked by the phone (steps from Health Connect, a Gate the Watcher timed, Drain minutes the Watcher measured). |
| **Making the Daily Quest trivially easy** | One quest: "drink water" | The board shows score, not difficulty, by design (G1). But the card can show *how many* objectives your Daily Quest has (e.g. "4 objectives"), so a 1-objective S-rank is visible to friends. Optional; decide in §9. |
| **Changing the phone clock** | Set the date forward to clear "tomorrow" today | The server records when each day's report *arrived*. A day reported more than 30 hours before it starts, or after the week closed, isn't counted. |
| **Clearing old days late** | Back-fill a missed Tuesday on Friday | Days are locked at the 04:00 reset after them (the app already resets at 04:00). Late clears count for your level, not the board. |
| **Modifying the app** | A patched build that reports 7/7 | Every report is signed with a key that lives in the phone's Keystore (§6.3). That stops impersonation, not a determined modder. Among friends that's acceptable; a global board would need much more, which is one reason there isn't one (G2). |
| **Fake accounts** | Make 5 accounts to fill a Guild or win "most improved" | Guilds are joined by invite code only, max 12; there is nothing to gain from fake accounts in a circle of friends. No follower counts exist to inflate. |
| **Ranking by followers** | (Your friend's "ranking around social followings") | Deliberately not built. Ranking by follower count rewards popularity, not consistency, and creates exactly the status game the PRD was written against. Rank only inside a Guild, only on consistency. |

### 4.2 Hurting people

| Loophole | What goes wrong | What closes it |
|---|---|---|
| **Permanent last place** | Someone is always 4th of 4 and quits, or quits the habit | Weekly reset; "most improved" spot; people with < 2 counted days aren't ranked (§2.3); your badge compares you with yourself (§3.2). |
| **Shame from missed days** | Friends see your bad week | They see "3/7" at worst, never *which* days or why. No Penalty Zone, no Mana, no screen time (G3). You can mute the board or hide your card any week. |
| **Exposing a crisis** | The Lantern shows up as a gap | Lantern days are removed from the count and from what friends see (G4). Your card just shows fewer counted days, which also happens with rest days and new members, so it's not a tell. |
| **Private quests leaking** | "Therapy", "AA meeting", "skin medication" visible | Quest names never leave the phone (G3). Only counts do. |
| **Guilt loops** | "My streak is carrying the Guild" / "I'm letting them down" | Raids add, never subtract (G7). No shared streaks. No "your friend is waiting" messages. |
| **Pressure notifications** | "Arjun just cleared! Don't fall behind!" | Not sent. The only social notification is a Salute (max 1 per friend per day), and the weekly result on Monday. Both can be turned off. |
| **The Guild becomes a Drain app** | Checking the board 30 times a day | No feed, nothing new to scroll (G5). The board only changes when someone syncs, and shows the same thing all day. If you want, the Guild tab can itself cost Mana after the first look each day (§9). |
| **Harassment or exes** | Someone you don't want sees you | No search, no public profile, invite codes expire in 48 hours, leaving is silent, founders can remove people. |
| **Minors** | A 14-year-old's data on a server | Personal/friends build first. Before any public launch: an age gate, and India's DPDP Act needs verifiable parental consent for under-18s. Simplest path: Guilds are 18+ until that exists. |

### 4.3 Breaking the system

| Loophole | What goes wrong | What closes it |
|---|---|---|
| **Free-tier exhaustion** | Too many syncs, the server stops for the day | Budget in §6.4 (thousands of times under the limit for a group of friends). Phones sync at most every 15 minutes and on each Daily Quest clear. If the free tier is ever exceeded, it **stops** until 05:30 IST (00:00 UTC) instead of charging (G9). The app keeps working offline; only the board is stale. |
| **Someone spams the API** | A script floods the server | Every request must be signed by a registered key; per-key limit of 60 requests an hour; payloads capped at 4 KB. Unsigned requests are rejected before touching the database. |
| **Lost phone, lost identity** | Factory reset deletes the key | Keystore keys can't be exported (that's what makes them safe). Instead you get a **recovery code** when you join; it's also in your data Export. On a new phone, the code moves your profile, Guilds and history to the new key. |
| **Time zones** | Friends in different countries have different "days" | Each person's days follow their own 04:00 reset (as now). The board week is Monday 04:00 in each person's own time; the server stores each day's local date with the report. |
| **Offline** | No internet for a day | Everything you do is saved on the phone first and queued; the queue sends in order when you're back online, with the original dates. Late days are accepted until the week is final (Wednesday 04:00). The board you last saw stays readable offline. |
| **Data deletion** | Someone wants out | "Delete my Guild profile" removes everything on the server immediately. Required by India's DPDP Act anyway. |
| **Solo Leveling art on a server** | Jinwoo's forms and Igris's portrait get distributed | **The server never stores or sends images.** It sends IDs (`form: 3`, `shadows: ["s-igris"]`) and each phone draws them with its own local art. Your canon skin stays in the git-ignored folder on your phone; a friend without it sees the original-art fallback. For a public release, the original Cheyme skin is used (doc 01). |

---

## 5. What gets shared, exactly

The complete payload a phone sends. Anything not listed here never leaves the phone.

```json
{
  "v": 1,
  "player": "pk_7f3a…",              // public key, the only identity
  "name": "Teja",
  "form": 2, "level": 11, "title": "Reawakened",
  "days": { "2026-11-16": "cleared", "2026-11-17": "rest" },   // only cleared / rest; Lantern and misses are absent
  "streak": 6, "bestStreak": 14,
  "shadows": ["s-igris"], "titles": ["Wolf Slayer"], "bosses": ["raikan", "igris"],
  "showcase": ["t-wolf-slayer", "s-igris", "b-igris"],
  "objectives": 4,                    // optional (§4.1)
  "sentAt": 1794937200000,
  "sig": "…"                          // signature over everything above
}
```

Missed days are *absent*, not marked "missed": the server can't tell a miss from a Lantern day, by design.

---

## 6. Running it for free

### 6.1 Options compared

| Option | Free limits | Catch | Fit |
|---|---|---|---|
| **No server: QR / link cards** | Unlimited | No live board; friends re-scan to update | ✅ Phase 0: try the idea in a day |
| **Cloudflare Workers + D1** | D1: 5M rows read, 100k rows written a day, 5 GB ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/index.md), [Sept 2026 enforcement](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)). Workers: about 100k requests a day (secondary sources) | Over the limit, queries **fail** until 00:00 UTC. No card needed. No auth built in (we sign requests ourselves) | ✅ **Recommended** |
| Firebase Spark (Firestore) | 50k reads, 20k writes a day, 1 GiB ([Firebase pricing](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)) | Fine, and has Auth built in. But it nudges you toward Google sign-in and Blaze billing; reads are per document, so a busy board eats the quota faster | ⚠️ Good fallback |
| Supabase free | 500 MB Postgres | **Pauses after a week of low activity**, and long-paused free projects get deleted ([Supabase docs](https://supabase.com/docs/guides/platform/free-project-pausing)) | ❌ A paused Guild is a broken Guild |
| Self-hosted on a home PC | Free | Your PC must stay on; exposes your network | ❌ |

### 6.2 Recommendation

**Phase 0 with no server**, then **Cloudflare Workers + D1**. It's the only option that's free with no card, never pauses, and fails safe instead of billing. The whole server is one small Worker script (about 300 lines) and four tables.

### 6.3 Identity without accounts or passwords

- On first Guild use, the phone makes a **key pair in the Android Keystore** (EC P-256). The private key never leaves the phone's secure hardware.
- Your **public key is your identity**. No email, no phone number, no password, nothing to leak.
- Every request is signed. The Worker checks the signature, so nobody can post as you or delete your profile.
- **Saving the code.** The first time you create or join a Guild, the Guild page asks you to write the recovery code down, and it stays until you say it's saved. It's the only way back if the phone is lost or reset. It can be shown again in Settings → Guild.
- **Signing out** keeps the profile on the server but removes the key, the code and the cache from this phone, and stops syncing. It's offered only once the code is saved. To come back, sign in with the recovery code.
- This fits the app's existing stance: your data stays yours, like the API key in the Keystore Vault.

### 6.4 The budget

| Group | Syncs a day | Requests a day | Rows written a day | Share of free limit |
|---|---|---|---|---|
| 10 friends | ~20 each | ~200 | ~100 | 0.2% |
| 100 people | ~20 each | ~2,000 | ~1,000 | 2% |
| 1,000 people | ~20 each | ~20,000 | ~10,000 | 20% |

The free tier comfortably covers this until the app is public with thousands of active users. At that point it's a product decision, not a technical one.

### 6.5 Tables

```
players   (pk, name, card_json, updated_at)
days      (pk, local_date, status, received_at)        -- only cleared / rest
guilds    (id, name, colour, founder_pk, created_at)
members   (guild_id, pk, joined_at)
invites   (code, guild_id, expires_at)
salutes   (from_pk, to_pk, local_date)                  -- one per pair per day
```

### 6.6 API (all signed)

```
POST /player          create or update your card (§5 payload)
POST /guild           create a Guild           → { id, invite }
POST /guild/join      { code }
POST /guild/leave     { id }
GET  /guild/:id/board this week's board, computed on the server
POST /salute          { to }
DELETE /player        delete everything about you
```

---

## 7. Where it lives in the app

| Place | What's added |
|---|---|
| **Status** | A small "Guild" card under the Shadow Army: your place this week, tap for the board. Hidden if you're in no Guild or muted it. |
| **New "Guild" page** (from Status, not a sixth tab, so it stays one tap removed) | The weekly board, members' Hunter Cards, Raid progress, invite and leave. HIG page style. |
| **Settings → Guild** | Card visibility per row, rest day, mute board, Salutes on/off, delete profile. |
| **System windows** | Monday: "[Week 47 complete. You placed 2nd in Night Shift.]" A Salute: "[Arjun salutes your 7-day streak.]" A Raid boss falling. In the System's voice, like every other pop-up. |
| **Companion** | Nothing. The bubble stays about you. |

---

## 8. Phases

| Phase | What | Server | Effort | Proves |
|---|---|---|---|---|
| **0 · Hunter Card** | Your card as a shareable image and QR. Scanning a friend's QR adds their (static) card to a "Known Hunters" list | None | 1–2 days | Do friends actually care, before building a server? |
| **1 · Guild Board** | Keystore identity, Worker + D1, Guilds by invite, weekly board, ranks, Salutes, Settings controls | Cloudflare free | 1–2 weeks | Does a weekly board make you and your friends more consistent? Measure: cleared days per week, before vs after, for each person |
| **2 · Raids and Duels** | Co-op Ant King Raid, 1v1 duels | Same | ~1 week | Does co-op keep the people at the bottom of the board engaged? |
| **3 · Public** (only if the app goes public) | Original-art skin, age gate and parental consent, privacy policy, abuse reporting, decide on a paid tier | Re-check | Weeks | Legal and safety readiness |

**Stop rule:** after 4 weeks of Phase 1, if anyone's cleared days went *down* after joining a Guild, ask them why before building Phase 2. If the board is hurting someone, fix the board first.

---

## 9. Decisions (made 2026-11-17)

| # | Decision | Chosen |
|---|---|---|
| 1 | Change the PRD's "no leaderboards" | **Yes**: Adapt, under this doc's rules |
| 2 | Show Daily Quest size on cards ("4 objectives") | **Yes, off by default** (your choice per card) |
| 3 | Opening the Guild board costs Mana | **No** for now; revisit if it becomes a habit |
| 4 | Rest days | **One per week**, declared ahead |
| 5 | Phase 0 first | **Skipped**: straight to Phase 1 |
| 6 | Hosting | **Cloudflare Workers + D1** on your own free account |
| 7 | Competition | **Intense** (§10), inside the rules in §1 |

---

## 10. Intense competition

You asked for active, intense competition. These are the mechanics; every one still passes the rules in §1 (no failures shown, Lantern invisible, nobody "last").

| Mechanic | What happens |
|---|---|
| **Live race** | The board updates within minutes when a friend clears. Today's column shows who has cleared and **when** ("07:12"). The first to clear each day gets **First Blood** on the board. |
| **Overtake alerts** | When someone passes you on the weekly board, a short System notice: "[Arjun has overtaken you. You're 3rd.]" And when you pass someone: "[You overtook Meera. 2nd place.]" Up to 3 of each a day, never during the Lantern, never over calls, maps or the camera. Can be turned off. |
| **Weekly crown** | Whoever finishes 1st wears the **Guild Monarch** crown on their card all next week. Ties share it. Monday morning, everyone gets their result as a System window. |
| **Seasons** | Four weeks make a Season. Each week's place earns points (1st 10, 2nd 7, 3rd 5, anyone else ranked 2). The Season's top scorer earns a permanent title. |
| **Focus board** | A second board: **focus minutes** in Gates this week (Instant Dungeons and Red Gates, timed by the app). Capped at 3 hours a day so a forgotten timer can't win. |
| **Duels** | Challenge one Guild member to a 7-day duel; they must accept within 48 hours. Higher score wins, focus minutes break ties. The winner gets a title and a duel record on their card. |
| **Hunter Rank** | E → S, from your own last 4 weeks (§3.2). It's on everyone's card, so moving up is visible to your friends. |

---

## 11. System design

Built like the big social apps' mobile clients: **the phone is the source of truth for you, a local cache is the source of truth for the screen, and the network only ever catches up.** The app works fully offline; the Guild just shows the last board it saw.

### 11.1 The shape

```
 Phone                                                        Cloudflare (free)
 ┌───────────────────────────────────────────────┐           ┌─────────────────────────┐
 │ Web UI (Guild page, Status card)               │           │ Worker  /v1/*           │
 │   reads instantly from ─┐                      │           │  · verify signature     │
 │                         ▼                      │   HTTPS   │  · validate + rate-limit│
 │ GuildStore (SQLite)  cache · outbox · alerts   │◀────────▶ │  · idempotent writes    │
 │   ▲            ▲                                │  signed   │  · boards on read       │
 │   │ writes     │ syncs                          │  JSON     │  · finalise weeks lazily│
 │ Ledger    GuildSync (in the Watcher, background)│           │ D1 (SQLite)             │
 │ (day log)   · outbox → server, in order         │           └─────────────────────────┘
 │             · delta pull by revision            │
 │ Keystore    · alerts: overtakes, salutes, duels │
 │ (P-256 key)                                     │
 └───────────────────────────────────────────────┘
```

### 11.2 Patterns, and where they come from

| Pattern | Seen in | Here |
|---|---|---|
| **Offline-first, cache-first rendering** | Instagram and Facebook render from an on-device store, then refresh | The Guild page draws from `GuildStore` instantly, online or not. The network updates the store, and the page redraws. |
| **Optimistic UI + pending-action queue** | Instagram likes and comments appear instantly and retry in the background | Create, join, salute, duel and rest days go into an **outbox** and show as "pending" until the server confirms. Survives restarts. |
| **Idempotent writes** | Payment and social APIs use natural keys / idempotency keys so retries are safe | Every write has a natural key: a day is `(player, date)`, a salute is `(from, to, date)`, a Guild or duel has a client-made ID. Sending it twice changes nothing, so retries are always safe. |
| **Delta sync by revision** | Feed and messaging clients ask "what changed since X" | Each Guild has a revision number. The phone sends the revisions it has; the server only returns boards that changed. |
| **Compute on read for small groups, materialise what's final** | Fan-out choices in social feeds | A Guild is ≤ 12 people, so the live board is computed on request (a few dozen rows). Finished weeks are computed once and stored (`weeks` table) for crowns and Seasons. |
| **Versioned API + server config** | Long-lived mobile apps can't force everyone to update | Everything is under `/v1`. `GET /v1/config` returns poll intervals, feature switches and the minimum supported app version, so behaviour can change without a new build. |
| **Backoff with jitter, adaptive polling** | Every large mobile client | Failed sends retry after 30 s, 1, 2, 4… up to 15 minutes, randomised. Polling is every 3 minutes while your Guild is active and every 15 when it's quiet, only with the screen on and a network up. |
| **Signed requests, no passwords** | Device-bound keys (passkeys) | A P-256 key made in the Android Keystore signs every request. The server stores only the public key. A per-player counter blocks replayed requests. |
| **Defence in depth on input** | — | Strict schema checks, size caps (4 KB), date windows, per-player rate limits (120 requests an hour), and a clean `{error, message}` on every failure. |

### 11.3 Data flow for one Daily Quest clear

1. You clear the Daily Quest. The ledger records today as **cleared, at 07:12** (on the phone, offline is fine).
2. `GuildStore` marks your snapshot as changed; `GuildSync` wakes up.
3. If online: it sends your snapshot (`POST /v1/me`: card + the last 14 days + focus minutes). If not, it waits for the network to come back.
4. It asks `POST /v1/sync` with its Guild revisions; the server returns the changed boards, new salutes, duels and finished weeks.
5. It compares the new board with the cached one. If you passed someone, you get "[You overtook Meera. 2nd place.]".
6. The page redraws from the cache. Friends' phones see the change at their next poll (3 minutes while the Guild is active).

### 11.4 Budget with adaptive polling

About 100 requests a day per active player. Ten friends ≈ 1,000 a day, about 1% of the Worker's free 100k. The free tier runs out somewhere near 1,000 daily active players; past that, the poll interval goes up through `/v1/config`, then it's a product decision (paid plan or push).

### 11.5 Where the code lives

| Part | Path |
|---|---|
| Server (Worker, schema, tests, deploy steps) | `server/` |
| Keys, local store, sync, bridge | `android/…/guild/` |
| Day log, rest days | `ManaLedger.kt` |
| Guild page, Status card, Settings, alerts | `prototype/system-window/index.html` |

---

## Sources

- Zhang J. et al. (2016). *Support or competition? How online social networks increase physical activity.* Preventive Medicine Reports. [DOAJ](https://doaj.org/article/2ba9dd9830f646b898559c80cb04c5e3) · [CBS News summary](https://www.cbsnews.com/news/need-motivation-to-exercise-try-online-competition)
- Leaderboard effects in education: [NSF PAR review](https://par.nsf.gov/servlets/purl/10510520) · [mathematical physics leaderboard study (JOTSE)](https://jotse.org/index.php/jotse/article/view/3321) · [crowdsourcing leaderboard experiment (Internet Research)](https://emerald.com/insight/content/doi/10.1108/INTR-12-2021-0897)
- Free tiers: [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/index.md) · [D1 free-tier enforcement, Sept 2026](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) · [Supabase free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
