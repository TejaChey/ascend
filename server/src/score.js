/*
 * Cheyme Guilds: the scoring rules (doc 12 §3, §10), as pure functions.
 * No I/O here, so every rule is unit-tested in test/score.test.js.
 */

export const RESET_HOUR = 4;                 // a game day runs 04:00 → 04:00 in the player's own time
export const FOCUS_CAP = 180;                // minutes a day that count on the focus board
export const SEASON_WEEKS = 4;
export const EPOCH = '2026-11-16';           // a Monday: week 0 of Season 0
export const POINTS = [10, 7, 5];            // 1st, 2nd, 3rd; anyone else ranked gets 2
const DAY = 86_400_000;

/* ---------- dates (YYYY-MM-DD strings, handled as UTC midnights) ---------- */

export const toDate = ms => new Date(ms).toISOString().slice(0, 10);
export const parse = d => Date.parse(d + 'T00:00:00Z');
export const addDays = (d, n) => toDate(parse(d) + n * DAY);
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);

/** The player's game date at [ms]: their local time, minus the 04:00 reset. */
export const gameDate = (ms, tz) => toDate(ms + tz * 60_000 - RESET_HOUR * 3_600_000);

/** When game date [d] starts, in epoch ms, for a player at [tz]. */
export const dayStart = (d, tz) => parse(d) + RESET_HOUR * 3_600_000 - tz * 60_000;

/** The Monday of [d]'s week. */
export const weekOf = d => addDays(d, -((new Date(parse(d)).getUTCDay() + 6) % 7));

/** Late reports for week [w] are accepted until Wednesday 04:00 (the player's time) after it ends. */
export const weekClosesAt = (w, tz) => dayStart(addDays(w, 9), tz);

/** Standings are final once the week has closed everywhere on Earth (UTC−12 is last). */
export const weekFinalAt = w => dayStart(addDays(w, 9), -12 * 60);

export const seasonOf = w => Math.floor(daysBetween(EPOCH, w) / 7 / SEASON_WEEKS);
export const seasonStart = s => addDays(EPOCH, s * SEASON_WEEKS * 7);

/* ---------- one player over a range of days ---------- */

/**
 * Count a player's days in [from, from + len). [rows] maps date → {status, cleared_at, focus}.
 * Days that have ended count unless they're off or before the player started; today counts only
 * once it's cleared (doc 12 §3.1), so the score only moves up during the day.
 */
export function tally(rows, from, len, today, since) {
  let cleared = 0, counted = 0, focus = 0, todayAt = null;
  for (let i = 0; i < len; i++) {
    const d = addDays(from, i), r = rows[d];
    if (r) focus += Math.min(FOCUS_CAP, r.focus || 0);
    if (d > today || (since && d < since)) continue;
    const isCleared = r?.status === 'c', isOff = r?.status === 'o';   // 'f' (focus only) counts like a missed day
    if (d === today) {
      if (isCleared) { cleared++; counted++; todayAt = r.cleared_at ?? null; }
      continue;
    }
    if (isOff) continue;
    counted++;
    if (isCleared) cleared++;
  }
  return { cleared, counted, focus, score: counted ? cleared / counted : 0, todayAt };
}

/** Hunter Rank (doc 12 §3.2) from the 28 days before today, scaled to 28 counted days. */
export function hunterRank(rows, today, since) {
  const t = tally(rows, addDays(today, -28), 28, today, since);   // the 28 days before today, all ended
  if (t.counted < 7) return 'E';
  const n = t.score * 28;
  return n >= 26 ? 'S' : n >= 22 ? 'A' : n >= 18 ? 'B' : n >= 13 ? 'C' : n >= 7 ? 'D' : 'E';
}

/* ---------- a board ---------- */

/**
 * Order a Guild's entries (doc 12 §3.1): score, then cleared days, then streak, then focus.
 * Anyone with no cleared day is "not ranked yet": listed after, alphabetically, without a place.
 * Exact ties share a place.
 */
export function standings(entries) {
  const ranked = entries.filter(e => e.cleared > 0).sort((x, y) =>
    y.score - x.score || y.cleared - x.cleared || (y.streak || 0) - (x.streak || 0) || y.focus - x.focus
      || x.name.localeCompare(y.name));
  const same = (x, y) => x.score === y.score && x.cleared === y.cleared && (x.streak || 0) === (y.streak || 0) && x.focus === y.focus;
  ranked.forEach((e, i) => { e.place = i && same(e, ranked[i - 1]) ? ranked[i - 1].place : i + 1; });
  const unranked = entries.filter(e => e.cleared === 0).sort((x, y) => x.name.localeCompare(y.name));
  unranked.forEach(e => { e.place = null; });
  return [...ranked, ...unranked];
}

/** The focus board: this week's Gate minutes, highest first; nobody with zero is listed. */
export function focusBoard(entries) {
  const list = entries.filter(e => e.focus > 0).map(e => ({ pid: e.pid, name: e.name, focus: e.focus }))
    .sort((x, y) => y.focus - x.focus || x.name.localeCompare(y.name));
  list.forEach((e, i) => { e.place = i && e.focus === list[i - 1].focus ? list[i - 1].place : i + 1; });
  return list;
}

/** First Blood: whoever cleared earliest on [date] (absolute time, so time zones are fair). */
export function firstBlood(entries) {
  const today = entries.filter(e => e.todayAt != null).sort((x, y) => x.todayAt - y.todayAt);
  return today[0]?.pid ?? null;
}

/** Season points for one finished week's standings. Ties share the higher points. */
export function weekPoints(final) {
  const pts = {};
  for (const e of final) if (e.place) pts[e.pid] = POINTS[e.place - 1] ?? 2;
  return pts;
}

/* ---------- duels ---------- */

/** Who won a 7-day duel: score, then cleared days, then focus. Returns a pid, 'draw', or null if a side is missing. */
export function duelWinner(a, b) {
  if (!a || !b) return null;
  const k = (x, y) => x.score - y.score || x.cleared - y.cleared || x.focus - y.focus;
  const c = k(a, b);
  return c > 0 ? a.pid : c < 0 ? b.pid : 'draw';
}

/* ---------- most improved (doc 12 §2.3) ---------- */

export const MIN_PAST_WEEKS = 2;

/** This week's score minus your own average over [past] weekly scores; null until you have enough history. */
export function improvement(current, past) {
  if (past.length < MIN_PAST_WEEKS) return null;
  return current - past.reduce((a, b) => a + b, 0) / past.length;
}

/** The biggest positive improvement among [{pid, delta, cleared}]; ties go to more cleared days. Null if nobody improved. */
export function mostImproved(list) {
  const up = list.filter(e => e.delta != null && e.delta > 1e-9)
    .sort((x, y) => y.delta - x.delta || y.cleared - x.cleared);
  if (!up.length) return null;
  const tied = up.filter(e => Math.abs(e.delta - up[0].delta) < 1e-9 && e.cleared === up[0].cleared);
  return tied.length === 1 ? tied[0].pid : null;   // an exact tie names nobody rather than picking one unfairly
}

/* ---------- Season champions (doc 12 §10) ---------- */

/**
 * The champion(s) of a finished Season: most points over its weeks' final standings. Several pids on an exact tie.
 * [weeks] is a list of standings arrays ([{pid, name, place}]); returns null if nobody scored.
 */
export function seasonChampion(weeks) {
  const pts = {}, names = {};
  for (const final of weeks) {
    for (const [pid, p] of Object.entries(weekPoints(final))) pts[pid] = (pts[pid] || 0) + p;
    for (const e of final) names[e.pid] = e.name;
  }
  const top = Math.max(0, ...Object.values(pts));
  if (!top) return null;
  const pids = Object.keys(pts).filter(p => pts[p] === top);
  return { pids, names: pids.map(p => names[p]), points: top };
}

/* ---------- Guild Raids (doc 12 §2.5) ---------- */

export const RAID_DAYS = 14;
export const RAID_BOSSES = { antking: { name: 'The Ant King', drop: 's-beru' } };

/** A Raid's HP is fixed at the start: about 60% of the clears the Guild could make in 14 days, so a steady Guild wins. */
export const raidHp = members => Math.max(8, Math.round(0.6 * RAID_DAYS * Math.max(2, members)));

export const raidLastDay = start => addDays(start, RAID_DAYS - 1);

/**
 * Damage so far: every member's cleared days from the later of the Raid's start and the day they joined, up to the
 * last Raid day (or the day it was won). [rows] maps pid → date → row; [members] is [{id, joinedDate}].
 */
export function raidDamage(raid, members, rows) {
  const last = raid.ended && raid.ended < raidLastDay(raid.start) ? raid.ended : raidLastDay(raid.start);
  const by = {}; let total = 0;
  for (const m of members) {
    const from = m.joinedDate > raid.start ? m.joinedDate : raid.start;
    let n = 0;
    for (let d = from; d <= last; d = addDays(d, 1)) if (rows[m.id]?.[d]?.status === 'c') n++;
    if (n) { by[m.id] = n; total += n; }
  }
  return { damage: total, by };
}

/** Where an active Raid stands: it falls at full damage; otherwise it ends once its last day (plus a day of late reports) has passed everywhere. */
export function raidOutcome(raid, damage, now) {
  if (damage >= raid.hp) return 'won';
  return now >= dayStart(addDays(raid.start, RAID_DAYS + 1), -12 * 60) ? 'lost' : 'active';
}
