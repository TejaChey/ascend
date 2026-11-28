/*
 * Cheyme Guilds: the Worker (doc 12 §6, §11).
 *
 * Every request except /v1/health and /v1/config is signed by the phone's Android Keystore key.
 * Every write is idempotent by its natural key, so the phone's outbox can retry anything safely.
 * Live boards are computed on read (a Guild is ≤ 12 people); finished weeks are stored once.
 */
import * as S from './score.js';
import { cleanStyle } from './style.js';

const API = 1;
const VIEW = 2;                                 // shape of a Guild view; bump when fields are added
const SKEW = 10 * 60_000;                       // allowed clock difference, phone vs server
const RATE_PER_HOUR = 120;
const REGISTER_PER_HOUR = 50;                   // new profiles per hour, all phones together
const MAX_BODY = 4096;
const MAX_MEMBERS = 12, MAX_GUILDS = 3;
const INVITE_MS = 48 * 3_600_000;
const DUEL_ANSWER_MS = 48 * 3_600_000;
const COLOURS = ['blue', 'violet', 'red', 'gold', 'green', 'cyan'];
const CONFIG = {
  api: API,
  minApp: 1,                                    // phones older than this are asked to update
  pollActiveSec: 180, pollQuietSec: 900,        // adaptive polling (doc 12 §11.2)
  activeWindowSec: 1800,                        // "active" = the Guild changed in the last 30 minutes
  alertsPerDay: 3,
  features: { duels: true, focusBoard: true, salutes: true },
};

/* ---------- small helpers ---------- */

class Fail extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const fail = (status, code, message) => { throw new Fail(status, code, message); };
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

const b64u = {
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0)),
  enc: u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
};
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async data => crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data);

const ID = /^[A-Za-z0-9_-]{16,40}$/;
const SLUG = /^[a-z0-9-]{1,24}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max, what) => {
  if (typeof v !== 'string') fail(400, 'invalid', `${what} must be text`);
  const t = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!t || t.length > max) fail(400, 'invalid', `${what} must be 1–${max} characters`);
  return t;
};
const int = (v, lo, hi, what) => {
  if (!Number.isInteger(v) || v < lo || v > hi) fail(400, 'invalid', `${what} must be a whole number from ${lo} to ${hi}`);
  return v;
};
const list = (v, max, each, what) => {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > max) fail(400, 'invalid', `${what} must be a list of at most ${max}`);
  return v.map(each);
};
const id = (v, what = 'id') => (typeof v === 'string' && ID.test(v)) ? v : fail(400, 'invalid', `${what} is malformed`);

/* ---------- signatures (ECDSA P-256, SHA-256) ---------- */

const keyCache = new Map();
async function importKey(spki) {
  if (keyCache.has(spki)) return keyCache.get(spki);
  let key;
  try { key = await crypto.subtle.importKey('spki', b64u.dec(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); }
  catch { fail(400, 'bad_key', 'Public key is not a P-256 SPKI key'); }
  if (keyCache.size > 500) keyCache.clear();
  keyCache.set(spki, key);
  return key;
}

/** Android's Keystore signs in DER; WebCrypto verifies raw r‖s. Accept both. */
function rawSig(sig) {
  if (sig.length === 64) return sig;
  if (sig[0] !== 0x30) fail(401, 'bad_signature', 'Signature format not recognised');
  let i = 2;
  const read = () => {
    if (sig[i++] !== 0x02) fail(401, 'bad_signature', 'Signature format not recognised');
    const len = sig[i++]; let v = sig.slice(i, i + len); i += len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32); out.set(v, 32 - v.length); return out;
  };
  const r = read(), s = read(), out = new Uint8Array(64); out.set(r); out.set(s, 32);
  return out;
}

async function verify(spki, req, path, bodyText) {
  const ts = Number(req.headers.get('x-ts')), seq = Number(req.headers.get('x-seq')), sig = req.headers.get('x-sig');
  if (!Number.isFinite(ts) || !Number.isInteger(seq) || seq < 1 || !sig) fail(401, 'unsigned', 'Missing signature headers');
  if (Math.abs(Date.now() - ts) > SKEW) fail(401, 'clock', 'Phone clock is too far from the server\'s');
  const msg = `${req.method}\n${path}\n${ts}\n${seq}\n${hex(await sha256(bodyText))}`;
  let ok = false;
  try { ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await importKey(spki), rawSig(b64u.dec(sig)), new TextEncoder().encode(msg)); }
  catch (e) { if (e instanceof Fail) throw e; }
  if (!ok) fail(401, 'bad_signature', 'Signature does not match');
  return seq;
}

/** Check the signature, block replays and apply the rate limit, in one atomic update. */
async function authenticate(env, req, path, bodyText) {
  const pid = req.headers.get('x-player');
  if (!pid || !ID.test(pid)) fail(401, 'unsigned', 'Missing player');
  const me = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(pid).first();
  if (!me) fail(401, 'unknown_player', 'Register first');
  const seq = await verify(me.spki, req, path, bodyText);
  const hour = Math.floor(Date.now() / 3_600_000);
  const count = me.rl_hour === hour ? me.rl_count + 1 : 1;
  if (count > RATE_PER_HOUR) fail(429, 'rate_limited', 'Too many requests this hour');
  const r = await env.DB.prepare('UPDATE players SET seq = ?, rl_hour = ?, rl_count = ? WHERE id = ? AND seq < ?')
    .bind(seq, hour, count, pid, seq).run();
  if (!r.meta.changes) fail(409, 'replay', 'Request counter already used');
  return { ...me, seq };
}

/* ---------- validation of what a phone shares (doc 12 §5) ---------- */

function cleanCard(c) {
  if (typeof c !== 'object' || !c) fail(400, 'invalid', 'card must be an object');
  const slug = what => v => (typeof v === 'string' && SLUG.test(v)) ? v : fail(400, 'invalid', `${what} entries must be short ids`);
  return {
    form: int(c.form ?? 0, 0, 5, 'form'),
    level: int(c.level ?? 1, 1, 9999, 'level'),
    title: c.title ? str(c.title, 40, 'title') : '',
    shadows: list(c.shadows, 12, slug('shadows'), 'shadows'),
    bosses: list(c.bosses, 16, slug('bosses'), 'bosses'),
    titles: list(c.titles, 16, v => str(v, 40, 'titles'), 'titles'),
    showcase: list(c.showcase, 3, v => str(v, 40, 'showcase'), 'showcase'),
    objectives: c.objectives == null ? null : int(c.objectives, 1, 30, 'objectives'),
    streak: int(c.streak ?? 0, 0, 100000, 'streak'),
    best: int(c.best ?? 0, 0, 100000, 'best'),
    duels: c.duels ? { w: int(c.duels.w ?? 0, 0, 10000, 'duel wins'), l: int(c.duels.l ?? 0, 0, 10000, 'duel losses') } : { w: 0, l: 0 },
    since: c.since == null ? null : (DATE.test(c.since) ? c.since : fail(400, 'invalid', 'since must be a date')),
    // What the Guild sees of the Shop (docs/15): the sigil by your name, your title plate, and this week's pledge.
    sigil: ['iron', 'gold', 'monarch'].includes(c.sigil) ? c.sigil : '',
    sigilLive: c.sigilLive === true,
    plate: c.plate ? str(c.plate, 40, 'plate') : '',
    pledge: c.pledge == null ? null : (typeof c.pledge === 'object' && DATE.test(c.pledge.week)
      ? { week: c.pledge.week, target: int(c.pledge.target, 1, 7, 'pledge target'), done: int(c.pledge.done ?? 0, 0, 7, 'pledge done') }
      : fail(400, 'invalid', 'pledge must have a week date')),
    pledgesKept: int(c.pledgesKept ?? 0, 0, 10000, 'pledges kept'),
    pledgeBroken: c.pledgeBroken === true,
  };
}

/* ---------- guild helpers ---------- */

const bumpGuildsOf = (env, pid) => env.DB.prepare('UPDATE guilds SET rev = rev + 1 WHERE id IN (SELECT gid FROM members WHERE pid = ?)').bind(pid);
const bumpGuild = (env, gid) => env.DB.prepare('UPDATE guilds SET rev = rev + 1 WHERE id = ?').bind(gid);

async function membership(env, gid, pid) {
  const m = await env.DB.prepare('SELECT g.* FROM guilds g JOIN members m ON m.gid = g.id WHERE g.id = ? AND m.pid = ?').bind(gid, pid).first();
  if (!m) fail(404, 'not_member', 'You are not in this Guild');
  return m;
}

async function shareGuild(env, a, b) {
  return !!(await env.DB.prepare('SELECT 1 FROM members x JOIN members y ON x.gid = y.gid WHERE x.pid = ? AND y.pid = ? LIMIT 1').bind(a, b).first());
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function newInvite(env, gid) {
  for (let tries = 0; tries < 5; tries++) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = [...bytes].map(b => ALPHABET[b % ALPHABET.length]).join('');
    const expires = Date.now() + INVITE_MS;
    const r = await env.DB.prepare('INSERT OR IGNORE INTO invites (code, gid, expires) VALUES (?, ?, ?)').bind(code, gid, expires).run();
    if (r.meta.changes) return { code, expires };
  }
  fail(503, 'busy', 'Could not make an invite code, try again');
}

/** Leave a Guild; the oldest remaining member becomes founder; an empty Guild is deleted. */
async function leave(env, gid, pid) {
  const g = await env.DB.prepare('SELECT * FROM guilds WHERE id = ?').bind(gid).first();
  if (!g) return;
  await env.DB.prepare('DELETE FROM members WHERE gid = ? AND pid = ?').bind(gid, pid).run();
  const next = await env.DB.prepare('SELECT pid FROM members WHERE gid = ? ORDER BY joined LIMIT 1').bind(gid).first();
  if (!next) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM guilds WHERE id = ?').bind(gid),
      env.DB.prepare('DELETE FROM invites WHERE gid = ?').bind(gid),
      env.DB.prepare('DELETE FROM weeks WHERE gid = ?').bind(gid),
      env.DB.prepare('DELETE FROM raids WHERE gid = ?').bind(gid),
    ]);
    return;
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE guilds SET founder = CASE WHEN founder = ? THEN ? ELSE founder END, rev = rev + 1 WHERE id = ?').bind(pid, next.pid, gid),
  ]);
}

/* ---------- boards ---------- */

async function daysOf(env, pids, from, to) {
  if (!pids.length) return {};
  const q = `SELECT pid, date, status, cleared_at, focus FROM days WHERE pid IN (${pids.map(() => '?').join(',')}) AND date BETWEEN ? AND ?`;
  const { results } = await env.DB.prepare(q).bind(...pids, from, to).all();
  const by = Object.fromEntries(pids.map(p => [p, {}]));
  for (const r of results) by[r.pid][r.date] = r;
  return by;
}

const timeOfDay = (ms, tz) => new Date(ms + tz * 60_000).toISOString().slice(11, 16);

/** A week's entries for every member; [ended] treats the whole week as over (for final standings). */
function entriesFor(members, rows, week, now, ended) {
  return members.map(m => {
    const card = JSON.parse(m.card || '{}');
    const today = ended ? S.addDays(week, 7) : S.gameDate(now, m.tz);
    const t = S.tally(rows[m.id] || {}, week, 7, today, null);
    return { pid: m.id, name: m.name, cleared: t.cleared, counted: t.counted, score: t.score, focus: t.focus,
      streak: card.streak || 0, todayAt: t.todayAt, todayTime: t.todayAt ? timeOfDay(t.todayAt, m.tz) : null };
  });
}

/** Store final standings for any finished week of this Season that isn't stored yet (lazy, doc 12 §11.2). */
async function finalise(env, gid, members, week, now) {
  const from = S.seasonStart(S.seasonOf(week));
  const { results } = await env.DB.prepare('SELECT week, standings FROM weeks WHERE gid = ? AND week >= ?').bind(gid, S.addDays(from, -28)).all();
  const have = new Map(results.map(r => [r.week, JSON.parse(r.standings)]));
  for (let w = S.addDays(week, -7); w >= S.addDays(from, -7); w = S.addDays(w, -7)) {   // this Season, plus the week before it for the crown
    if (have.has(w) || now < S.weekFinalAt(w)) continue;
    const rows = await daysOf(env, members.map(m => m.id), w, S.addDays(w, 6));
    const final = S.standings(entriesFor(members, rows, w, now, true))
      .map(({ pid, name, place, cleared, counted, focus }) => ({ pid, name, place, cleared, counted, focus }));
    await env.DB.prepare('INSERT OR IGNORE INTO weeks (gid, week, standings) VALUES (?, ?, ?)').bind(gid, w, JSON.stringify(final)).run();
    have.set(w, final);
  }
  return have;
}

/** The Guild's latest Raid, settled lazily: it falls the moment damage reaches its HP, and is lost once its days are over. */
async function raidView(env, g, members, me, now) {
  const row = await env.DB.prepare('SELECT * FROM raids WHERE gid = ? ORDER BY created DESC LIMIT 1').bind(g.id).first();
  if (!row) return null;
  const boss = S.RAID_BOSSES[row.boss];
  const roster = members.map(m => ({ id: m.id, joinedDate: S.gameDate(m.joined, m.tz) }));
  let raid = { ...row };
  if (row.status === 'active') {
    const { damage, by } = S.raidDamage(row, roster, await daysOf(env, members.map(m => m.id), row.start, S.raidLastDay(row.start)));
    const outcome = S.raidOutcome(row, damage, now);
    if (outcome !== 'active') {
      const winners = outcome === 'won' ? Object.keys(by) : [];
      const r = await env.DB.prepare("UPDATE raids SET status = ?, ended = ?, winners = ? WHERE id = ? AND status = 'active'")
        .bind(outcome, outcome === 'won' ? S.gameDate(now, me.tz) : null, JSON.stringify(winners), row.id).run();
      if (r.meta.changes) await bumpGuild(env, g.id).run();
      raid = await env.DB.prepare('SELECT * FROM raids WHERE id = ?').bind(row.id).first();
    }
  }
  const { damage, by } = S.raidDamage(raid, roster, await daysOf(env, members.map(m => m.id), raid.start, S.raidLastDay(raid.start)));
  const today = S.gameDate(now, me.tz);
  return { id: raid.id, boss: raid.boss, name: boss?.name || raid.boss, drop: boss?.drop || null, start: raid.start, last: S.raidLastDay(raid.start),
    hp: raid.hp, damage, contributions: by, status: raid.status, winners: raid.winners ? JSON.parse(raid.winners) : [],
    daysLeft: raid.status === 'active' ? Math.max(0, S.daysBetween(today, S.raidLastDay(raid.start)) + 1) : 0 };
}

async function guildView(env, g, me, now) {
  const { results: members } = await env.DB.prepare(
    'SELECT p.id, p.name, p.card, p.tz, p.rank, m.joined FROM members m JOIN players p ON p.id = m.pid WHERE m.gid = ? ORDER BY m.joined')
    .bind(g.id).all();
  const week = S.weekOf(S.gameDate(now, me.tz));
  const rows = await daysOf(env, members.map(m => m.id), week, S.addDays(week, 6));
  const entries = entriesFor(members, rows, week, now, false);
  const board = S.standings(entries.map(e => ({ ...e })));
  const finals = await finalise(env, g.id, members, week, now);

  // Most improved: this week against your own average over up to 4 earlier weeks you were actually in the Guild for.
  const hist = await daysOf(env, members.map(m => m.id), S.addDays(week, -28), S.addDays(week, -1));
  const deltas = entries.filter(e => e.cleared > 0).map(e => {
    const m = members.find(x => x.id === e.pid), since = JSON.parse(m.card || '{}').since || null;
    const past = [];
    for (let k = 1; k <= 4; k++) {
      const w = S.addDays(week, -7 * k);
      if (m.joined > S.dayStart(w, m.tz) || (since && S.weekOf(since) > w)) continue;   // before you joined or started
      const t = S.tally(hist[m.id] || {}, w, 7, S.addDays(w, 7), since);
      if (t.counted > 0) past.push(t.score);
    }
    return { pid: e.pid, cleared: e.cleared, delta: S.improvement(e.score, past) };
  });
  const improved = S.mostImproved(deltas);

  // The crown: 1st place in the most recent finished week.
  const lastWeek = [...finals.keys()].filter(w => w < week).sort().pop() || null;
  const lastFinal = lastWeek ? finals.get(lastWeek) : null;
  const crown = lastFinal ? lastFinal.filter(e => e.place === 1).map(e => e.pid) : [];

  // The Season: points from this Season's finished weeks.
  const season = S.seasonOf(week), start = S.seasonStart(season);
  const points = {};
  for (const [w, final] of finals) if (w >= start && w < week)
    for (const [pid, p] of Object.entries(S.weekPoints(final))) points[pid] = (points[pid] || 0) + p;

  const raid = await raidView(env, g, members, me, now);

  // Past Seasons' champions, once a Season's 4th week is final (read from the stored weeks; no extra table).
  const { results: allWeeks } = await env.DB.prepare('SELECT week, standings FROM weeks WHERE gid = ?').bind(g.id).all();
  const bySeason = new Map();
  for (const r of allWeeks) { const n = S.seasonOf(r.week); (bySeason.get(n) || bySeason.set(n, []).get(n)).push(r); }
  const seasonChampions = [];
  for (const [n, rows] of [...bySeason].sort((a, b) => b[0] - a[0])) {
    const last = S.addDays(S.seasonStart(n), (S.SEASON_WEEKS - 1) * 7);
    if (n >= S.seasonOf(week) || !rows.some(r => r.week === last)) continue;
    const c = S.seasonChampion(rows.map(r => JSON.parse(r.standings)));
    if (c) seasonChampions.push({ season: n + 1, ...c });
    if (seasonChampions.length >= 8) break;
  }

  return {
    id: g.id, name: g.name, colour: g.colour, style: cleanStyle(g.style), founder: g.founder, rev: g.rev, seasonChampions, raid,
    week, closesAt: S.weekClosesAt(week, me.tz),
    members: members.map(m => ({ id: m.id, name: m.name, rank: m.rank, card: JSON.parse(m.card || '{}'), joined: m.joined })),
    board: board.map(({ pid, place, cleared, counted, focus, streak, todayTime }) => ({ pid, place, cleared, counted, focus, streak, todayTime })),
    focus: S.focusBoard(entries),
    firstBlood: S.firstBlood(entries.filter(e => e.todayAt && S.gameDate(e.todayAt, me.tz) === S.gameDate(now, me.tz))),
    crown, mostImproved: improved, lastWeek: lastWeek ? { week: lastWeek, standings: lastFinal } : null,
    season: { number: season + 1, week: S.daysBetween(start, week) / 7 + 1, of: S.SEASON_WEEKS, points },
  };
}

/* ---------- duels ---------- */

async function duelView(env, d, me, now) {
  const { results: ps } = await env.DB.prepare('SELECT id, name, tz FROM players WHERE id IN (?, ?)').bind(d.a, d.b).all();
  const by = Object.fromEntries(ps.map(p => [p.id, p]));
  if (d.status === 'pending' && now - d.created > DUEL_ANSWER_MS) {
    await env.DB.prepare("UPDATE duels SET status = 'cancelled' WHERE id = ? AND status = 'pending'").bind(d.id).run();
    d.status = 'cancelled';
  }
  const out = { id: d.id, gid: d.gid, a: d.a, b: d.b, names: { [d.a]: by[d.a]?.name, [d.b]: by[d.b]?.name }, start: d.start,
    status: d.status, winner: d.winner, created: d.created };
  if (d.status === 'active' || d.status === 'done') {
    const rows = await daysOf(env, [d.a, d.b], d.start, S.addDays(d.start, 6));
    const end = S.addDays(d.start, 7);
    const side = pid => by[pid] ? { pid, ...S.tally(rows[pid] || {}, d.start, 7, d.status === 'done' ? end : S.gameDate(now, by[pid].tz), null) } : null;
    out.sides = { [d.a]: side(d.a), [d.b]: side(d.b) };
    if (d.status === 'active' && now >= S.dayStart(S.addDays(d.start, 9), -12 * 60)) {
      const fa = { pid: d.a, ...S.tally(rows[d.a] || {}, d.start, 7, end, null) }, fb = { pid: d.b, ...S.tally(rows[d.b] || {}, d.start, 7, end, null) };
      const winner = S.duelWinner(fa, fb);
      await env.DB.prepare("UPDATE duels SET status = 'done', winner = ? WHERE id = ? AND status = 'active'").bind(winner, d.id).run();
      Object.assign(out, { status: 'done', winner, sides: { [d.a]: fa, [d.b]: fb } });
    }
  }
  return out;
}

/* ---------- routes ---------- */

const routes = {
  'GET /v1/health': async () => json({ ok: true, now: Date.now(), api: API }),
  'GET /v1/config': async () => json({ ...CONFIG, now: Date.now() }),
  // The app's update check: the latest published build (written by server/scripts/publish-update.sh). Public, like /v1/config.
  'GET /v1/app/update': async (env) => {
    const o = await env.APKS.get('latest.json');
    if (!o) fail(404, 'no_update', 'No update is published yet');
    return new Response(await o.text(), { headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' } });
  },

  /** Register a new phone. Signed by the key it registers, so only the key's owner can. */
  'POST /v1/register': async (env, req, body, text) => {
    const pid = id(req.headers.get('x-player'), 'player');
    const spki = typeof body.spki === 'string' && body.spki.length < 300 ? body.spki : fail(400, 'invalid', 'spki is required');
    const seq = await verify(spki, req, '/v1/register', text);
    const recovery = typeof body.recoveryHash === 'string' && /^[0-9a-f]{64}$/.test(body.recoveryHash) ? body.recoveryHash : fail(400, 'invalid', 'recoveryHash is required');
    const name = str(body.name, 24, 'name'), tz = int(body.tz ?? 0, -720, 840, 'tz');
    const existing = await env.DB.prepare('SELECT spki FROM players WHERE id = ?').bind(pid).first();
    if (existing) return existing.spki === spki ? json({ id: pid, existing: true }) : fail(409, 'taken', 'That player id is taken');
    const now = Date.now();
    // Registration is the one open door: cap how many profiles can be made per hour, so a script can't fill the
    // free database. Friends signing up in a normal hour never get near it.
    const cap = Number(env.REG_PER_HOUR) || REGISTER_PER_HOUR;
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE created > ?').bind(now - 3_600_000).first();
    if (recent.n >= cap) fail(503, 'busy', 'Too many new profiles right now. Try again in a little while.');
    await env.DB.prepare('INSERT INTO players (id, spki, recovery, name, tz, seq, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(pid, spki, recovery, name, tz, seq, now, now).run();
    return json({ id: pid });
  },

  /** A new phone takes over a profile with its recovery code. Signed by the new key. */
  'POST /v1/recover': async (env, req, body, text) => {
    const spki = typeof body.spki === 'string' && body.spki.length < 300 ? body.spki : fail(400, 'invalid', 'spki is required');
    const seq = await verify(spki, req, '/v1/recover', text);
    const code = str(body.code, 64, 'code').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const hash = hex(await sha256(code));
    const p = await env.DB.prepare('SELECT id FROM players WHERE recovery = ?').bind(hash).first();
    if (!p) fail(404, 'no_match', 'No profile has that recovery code');
    await env.DB.prepare('UPDATE players SET spki = ?, seq = ?, updated = ? WHERE id = ?').bind(spki, seq, Date.now(), p.id).run();
    return json({ id: p.id });
  },

  /** Your card, time zone and recent days (doc 12 §5). Idempotent: sending the same snapshot changes nothing. */
  'POST /v1/me': async (env, req, body, text, me) => {
    const now = Date.now(), tz = int(body.tz ?? me.tz, -720, 840, 'tz');
    const name = body.name ? str(body.name, 24, 'name') : me.name;
    const card = cleanCard(body.card || {});
    const today = S.gameDate(now, tz);
    const accept = d => d <= today && d >= S.addDays(today, -60) && now < S.weekClosesAt(S.weekOf(d), tz);
    const days = list(body.days, 21, d => {
      if (!d || !DATE.test(d.d) || !['c', 'o', 'f'].includes(d.s)) fail(400, 'invalid', 'days entries need d (date) and s (c, o or f)');
      const focus = d.f == null ? 0 : int(d.f, 0, 24 * 60, 'focus');
      let t = null;
      if (d.s === 'c') {
        t = int(d.t, 0, Number.MAX_SAFE_INTEGER, 'cleared time');
        const start = S.dayStart(d.d, tz);
        if (t < start - SKEW || t > start + 86_400_000 + SKEW || t > now + SKEW) return { ...d, rejected: 'time' };
      }
      return { d: d.d, s: d.s, t, f: focus };
    });
    const window = body.window && DATE.test(body.window.from) && DATE.test(body.window.to) ? body.window : null;

    const cardJson = JSON.stringify(card), cardHash = hex(await sha256(cardJson + '|' + name));
    const stmts = [], rejected = [];
    for (const d of days) {
      if (d.rejected || !accept(d.d)) { rejected.push(d.d); continue; }
      stmts.push(env.DB.prepare(`INSERT INTO days (pid, date, status, cleared_at, focus, received) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (pid, date) DO UPDATE SET status = excluded.status, cleared_at = excluded.cleared_at, focus = excluded.focus
        WHERE days.status IS NOT excluded.status OR days.cleared_at IS NOT excluded.cleared_at OR days.focus IS NOT excluded.focus`)
        .bind(me.id, d.d, d.s, d.t, Math.min(d.f, 24 * 60), now));
    }
    // Days the phone no longer has anything for, inside the window it sent, go back to "missing".
    if (window) {
      const keep = days.filter(d => !d.rejected).map(d => d.d);
      // never reach into a week that's already final
      const lastWeek = S.addDays(S.weekOf(today), -7), open = now < S.weekClosesAt(lastWeek, tz) ? lastWeek : S.weekOf(today);
      const from = [window.from, open].sort()[1], to = [window.to, today].sort()[0];
      stmts.push(env.DB.prepare(`DELETE FROM days WHERE pid = ? AND date BETWEEN ? AND ? ${keep.length ? `AND date NOT IN (${keep.map(() => '?').join(',')})` : ''}`)
        .bind(me.id, from, to, ...keep));
    }
    const results = stmts.length ? await env.DB.batch(stmts) : [];
    const daysChanged = results.some(r => r.meta.changes > 0);
    const cardChanged = cardHash !== me.card_hash || tz !== me.tz;

    // Hunter Rank from the 28 days before today (doc 12 §3.2), stored so boards don't re-read 28 days a member.
    const hist = await daysOf(env, [me.id], S.addDays(today, -28), S.addDays(today, -1));
    const rank = S.hunterRank(hist[me.id], today, card.since);
    if (daysChanged || cardChanged || rank !== me.rank) {
      await env.DB.batch([
        env.DB.prepare('UPDATE players SET name = ?, card = ?, card_hash = ?, tz = ?, rank = ?, updated = ? WHERE id = ?')
          .bind(name, cardJson, cardHash, tz, rank, now, me.id),
        bumpGuildsOf(env, me.id),
      ]);
    }
    return json({ ok: true, changed: daysChanged || cardChanged, rank, rejected });
  },

  /** Forget everything about you (DPDP / GDPR erasure). */
  'DELETE /v1/me': async (env, req, body, text, me) => {
    const { results } = await env.DB.prepare('SELECT gid FROM members WHERE pid = ?').bind(me.id).all();
    for (const { gid } of results) await leave(env, gid, me.id);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM days WHERE pid = ?').bind(me.id),
      env.DB.prepare('DELETE FROM salutes WHERE from_id = ? OR to_id = ?').bind(me.id, me.id),
      env.DB.prepare('DELETE FROM duels WHERE a = ? OR b = ?').bind(me.id, me.id),
      env.DB.prepare('DELETE FROM players WHERE id = ?').bind(me.id),
    ]);
    return json({ ok: true });
  },

  /**
   * Delta sync (doc 12 §11.3). The phone sends the revision it has for each Guild; only changed Guilds come back
   * in full. Also: salutes since a cursor, duels, and the server's config and time.
   */
  'POST /v1/sync': async (env, req, body, text, me) => {
    const now = Date.now();
    const revs = body.revs && typeof body.revs === 'object' ? body.revs : {};
    const { results: gs } = await env.DB.prepare('SELECT g.* FROM guilds g JOIN members m ON m.gid = g.id WHERE m.pid = ? ORDER BY m.joined').bind(me.id).all();
    const guilds = [], unchanged = [];
    for (const g of gs) {
      // A new game day or a new week changes a board even when nobody wrote anything: include the day in the check.
      const stamp = `${g.rev}:${S.gameDate(now, me.tz)}:v${VIEW}`;   // VIEW bumps when a Guild's fields change, so upgraded servers refresh phones' caches
      if (revs[g.id] === stamp) unchanged.push(g.id);
      else guilds.push({ ...(await guildView(env, g, me, now)), rev: stamp });
    }
    const since = Number.isFinite(body.salutesSince) ? body.salutesSince : now - 7 * 86_400_000;
    const { results: salutes } = await env.DB.prepare(
      'SELECT s.from_id AS from_id, p.name AS name, s.date AS date, s.created AS created FROM salutes s JOIN players p ON p.id = s.from_id WHERE s.to_id = ? AND s.created > ? ORDER BY s.created LIMIT 50')
      .bind(me.id, since).all();
    const { results: ds } = await env.DB.prepare(
      "SELECT * FROM duels WHERE (a = ? OR b = ?) AND (status IN ('pending', 'active') OR created > ?) ORDER BY created DESC LIMIT 20")
      .bind(me.id, me.id, now - 30 * 86_400_000).all();
    const duels = [];
    for (const d of ds) duels.push(await duelView(env, d, me, now));
    return json({ now, me: { id: me.id, name: me.name, rank: me.rank }, guilds, unchanged, removed: Object.keys(revs).filter(k => !gs.some(g => g.id === k)),
      salutes, duels, config: CONFIG });
  },

  'POST /v1/guild': async (env, req, body, text, me) => {
    const gid = id(body.id, 'guild id'), name = str(body.name, 24, 'Guild name');
    const colour = COLOURS.includes(body.colour) ? body.colour : 'blue';
    const style = JSON.stringify(cleanStyle(body.style));
    const existing = await env.DB.prepare('SELECT * FROM guilds WHERE id = ?').bind(gid).first();
    if (existing) {
      if (existing.founder !== me.id) fail(409, 'taken', 'That Guild id is taken');
    } else {
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE pid = ?').bind(me.id).first();
      if (n.n >= MAX_GUILDS) fail(409, 'too_many_guilds', `You can be in at most ${MAX_GUILDS} Guilds`);
      const now = Date.now();
      await env.DB.batch([
        env.DB.prepare('INSERT INTO guilds (id, name, colour, style, founder, created) VALUES (?, ?, ?, ?, ?, ?)').bind(gid, name, colour, style, me.id, now),
        env.DB.prepare('INSERT INTO members (gid, pid, joined) VALUES (?, ?, ?)').bind(gid, me.id, now),
      ]);
    }
    return json({ id: gid, invite: await newInvite(env, gid) });
  },

  'POST /v1/guild/invite': async (env, req, body, text, me) => {
    const g = await membership(env, id(body.gid, 'Guild id'), me.id);
    return json({ invite: await newInvite(env, g.id) });
  },

  'POST /v1/guild/join': async (env, req, body, text, me) => {
    const code = str(body.code, 12, 'code').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const inv = await env.DB.prepare('SELECT * FROM invites WHERE code = ?').bind(code).first();
    if (!inv || inv.expires < Date.now()) fail(404, 'bad_code', 'That invite code is wrong or has expired');
    const g = await env.DB.prepare('SELECT * FROM guilds WHERE id = ?').bind(inv.gid).first();
    if (!g) fail(404, 'bad_code', 'That Guild no longer exists');
    if (await env.DB.prepare('SELECT 1 FROM members WHERE gid = ? AND pid = ?').bind(g.id, me.id).first()) return json({ id: g.id, name: g.name, already: true });
    const [{ n: size }, { n: mine }] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE gid = ?').bind(g.id).first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE pid = ?').bind(me.id).first(),
    ]);
    if (size >= MAX_MEMBERS) fail(409, 'guild_full', `A Guild holds at most ${MAX_MEMBERS} Hunters`);
    if (mine >= MAX_GUILDS) fail(409, 'too_many_guilds', `You can be in at most ${MAX_GUILDS} Guilds`);
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO members (gid, pid, joined) VALUES (?, ?, ?)').bind(g.id, me.id, Date.now()),
      bumpGuild(env, g.id),
    ]);
    return json({ id: g.id, name: g.name });
  },

  'POST /v1/guild/leave': async (env, req, body, text, me) => {
    const gid = id(body.gid, 'Guild id');
    await leave(env, gid, me.id);   // leaving a Guild you're not in is a no-op: retries are safe
    return json({ ok: true });
  },

  'POST /v1/guild/remove': async (env, req, body, text, me) => {
    const g = await membership(env, id(body.gid, 'Guild id'), me.id);
    if (g.founder !== me.id) fail(403, 'not_founder', 'Only the founder can remove Hunters');
    const pid = id(body.pid, 'player');
    if (pid === me.id) fail(400, 'invalid', 'Use leave to leave your own Guild');
    await leave(env, g.id, pid);
    return json({ ok: true });
  },

  /** The founder starts a Raid. One at a time per Guild; starting with the same id twice is harmless. */
  'POST /v1/raid': async (env, req, body, text, me) => {
    const rid = id(body.id, 'raid id'), gid = id(body.gid, 'Guild id');
    const g = await membership(env, gid, me.id);
    if (g.founder !== me.id) fail(403, 'not_founder', 'Only the founder can start a Raid');
    if (!S.RAID_BOSSES[body.boss]) fail(400, 'invalid', 'Unknown Raid boss');
    const same = await env.DB.prepare('SELECT * FROM raids WHERE id = ?').bind(rid).first();
    if (same) return same.gid === gid ? json({ id: rid, status: same.status }) : fail(409, 'taken', 'That Raid id is taken');
    // A Raid whose days are over is settled first, so a new one can begin.
    const { results: members } = await env.DB.prepare('SELECT p.id, p.tz, m.joined FROM members m JOIN players p ON p.id = m.pid WHERE m.gid = ?').bind(gid).all();
    const now = Date.now();
    await raidView(env, g, members, me, now);
    const open = await env.DB.prepare("SELECT 1 FROM raids WHERE gid = ? AND status = 'active'").bind(gid).first();
    if (open) fail(409, 'raid_active', 'Your Guild already has a Raid underway');
    const start = S.gameDate(now, me.tz);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO raids (id, gid, boss, start, hp, status, created) VALUES (?, ?, ?, ?, ?, 'active', ?)").bind(rid, gid, body.boss, start, S.raidHp(members.length), now),
      bumpGuild(env, gid),
    ]);
    return json({ id: rid, status: 'active', start, hp: S.raidHp(members.length) });
  },

  /** One salute per pair per day, between people who share a Guild. */
  'POST /v1/salute': async (env, req, body, text, me) => {
    const to = id(body.to, 'player');
    if (to === me.id) fail(400, 'invalid', 'You cannot salute yourself');
    if (!(await shareGuild(env, me.id, to))) fail(403, 'not_guildmate', 'You can only salute Guild members');
    const date = S.gameDate(Date.now(), me.tz);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO salutes (from_id, to_id, date, created) VALUES (?, ?, ?, ?)').bind(me.id, to, date, Date.now()).run();
    return json({ ok: true, sent: r.meta.changes > 0 });
  },

  'POST /v1/duel': async (env, req, body, text, me) => {
    const did = id(body.id, 'duel id'), to = id(body.to, 'player'), gid = id(body.gid, 'Guild id');
    if (to === me.id) fail(400, 'invalid', 'You cannot duel yourself');
    await membership(env, gid, me.id);
    if (!(await env.DB.prepare('SELECT 1 FROM members WHERE gid = ? AND pid = ?').bind(gid, to).first())) fail(403, 'not_guildmate', 'They are not in this Guild');
    const existing = await env.DB.prepare('SELECT * FROM duels WHERE id = ?').bind(did).first();
    if (existing) return existing.a === me.id ? json({ id: did, status: existing.status }) : fail(409, 'taken', 'That duel id is taken');
    const open = await env.DB.prepare("SELECT 1 FROM duels WHERE status IN ('pending', 'active') AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(me.id, to, to, me.id).first();
    if (open) fail(409, 'duel_open', 'You already have a duel with them');
    const start = S.addDays(S.gameDate(Date.now(), me.tz), 1);
    await env.DB.prepare("INSERT INTO duels (id, gid, a, b, start, status, created) VALUES (?, ?, ?, ?, ?, 'pending', ?)").bind(did, gid, me.id, to, start, Date.now()).run();
    return json({ id: did, status: 'pending', start });
  },

  /** Accept or decline. Accepting starts the duel on the later of both players' tomorrows. */
  'POST /v1/duel/answer': async (env, req, body, text, me) => {
    const d = await env.DB.prepare('SELECT * FROM duels WHERE id = ?').bind(id(body.id, 'duel id')).first();
    if (!d || d.b !== me.id) fail(404, 'no_duel', 'No such challenge for you');
    if (d.status !== 'pending') return json({ id: d.id, status: d.status });   // answering twice is harmless
    if (Date.now() - d.created > DUEL_ANSWER_MS) fail(410, 'expired', 'The challenge has expired');
    if (body.accept === true) {
      const a = await env.DB.prepare('SELECT tz FROM players WHERE id = ?').bind(d.a).first();
      const now = Date.now(), start = [S.addDays(S.gameDate(now, a?.tz ?? 0), 1), S.addDays(S.gameDate(now, me.tz), 1)].sort()[1];
      await env.DB.prepare("UPDATE duels SET status = 'active', start = ? WHERE id = ? AND status = 'pending'").bind(start, d.id).run();
      return json({ id: d.id, status: 'active', start });
    }
    await env.DB.prepare("UPDATE duels SET status = 'declined' WHERE id = ? AND status = 'pending'").bind(d.id).run();
    return json({ id: d.id, status: 'declined' });
  },

  'POST /v1/duel/cancel': async (env, req, body, text, me) => {
    const d = await env.DB.prepare('SELECT * FROM duels WHERE id = ?').bind(id(body.id, 'duel id')).first();
    if (!d || (d.a !== me.id && d.b !== me.id)) fail(404, 'no_duel', 'No such duel');
    await env.DB.prepare("UPDATE duels SET status = 'cancelled' WHERE id = ? AND status IN ('pending', 'active')").bind(d.id).run();
    return json({ id: d.id, status: 'cancelled' });
  },
};

const OPEN = new Set(['GET /v1/health', 'GET /v1/config', 'POST /v1/register', 'POST /v1/recover', 'GET /v1/app/update']);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), key = `${req.method} ${url.pathname}`;
    try {
      // The APK itself: streamed from the bucket, so the phone can download it (the name comes from latest.json).
      if (req.method === 'GET' && url.pathname.startsWith('/v1/app/apk/')) {
        const name = decodeURIComponent(url.pathname.slice('/v1/app/apk/'.length));
        if (!/^[A-Za-z0-9._-]+\.apk$/.test(name)) fail(404, 'not_found', 'No such file');
        const o = await env.APKS.get(name);
        if (!o) fail(404, 'not_found', 'No such file');
        return new Response(o.body, { headers: { 'content-type': 'application/vnd.android.package-archive', 'content-length': String(o.size), 'content-disposition': `attachment; filename="${name}"` } });
      }
      const handler = routes[key];
      if (!handler) fail(404, 'not_found', 'No such endpoint');
      const text = req.method === 'GET' ? '' : await req.text();
      if (text.length > MAX_BODY) fail(413, 'too_large', `Requests are capped at ${MAX_BODY} bytes`);
      let body = {};
      if (text) { try { body = JSON.parse(text); } catch { fail(400, 'invalid', 'Body is not JSON'); } }
      const me = OPEN.has(key) ? null : await authenticate(env, req, url.pathname, text);
      return await handler(env, req, body, text, me);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.code, message: e.message }, e.status, e.status === 429 ? { 'retry-after': '600' } : {});
      console.error(e);
      return json({ error: 'server', message: 'Something went wrong on the server' }, 500);
    }
  },
};
