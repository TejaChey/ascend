// End-to-end test against a running server (npm run dev, then npm run e2e).
// Plays three phones with real P-256 keys and DER signatures, like the Android Keystore makes.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';

const BASE = process.env.GUILD_URL || 'http://127.0.0.1:8787';
const b64u = b => Buffer.from(b).toString('base64url');
const sha = s => createHash('sha256').update(s).digest('hex');

/** Raw r‖s (WebCrypto) → DER (what the Android Keystore returns). */
function der(raw) {
  const int = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
  const body = Buffer.concat([int(Buffer.from(raw.slice(0, 32))), int(Buffer.from(raw.slice(32)))]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

class Phone {
  constructor(name, tz = 330) { this.name = name; this.tz = tz; this.seq = 0; this.id = b64u(randomBytes(16)); }
  async init() {
    this.keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    this.spki = b64u(await crypto.subtle.exportKey('spki', this.keys.publicKey));
    this.code = randomBytes(10).toString('hex').toUpperCase();
    return this;
  }
  async call(method, path, body, { seq, tamper } = {}) {
    const text = body ? JSON.stringify(body) : '';
    const ts = Date.now(), n = seq ?? ++this.seq;
    const msg = `${method}\n${path}\n${ts}\n${n}\n${sha(text)}`;
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys.privateKey, new TextEncoder().encode(msg)));
    if (tamper) raw[5] ^= 1;
    const res = await fetch(BASE + path, { method, body: text || undefined, headers: {
      'content-type': 'application/json', 'x-player': this.id, 'x-ts': String(ts), 'x-seq': String(n), 'x-sig': b64u(der(raw)) } });
    return { status: res.status, body: await res.json() };
  }
  register() { return this.call('POST', '/v1/register', { spki: this.spki, name: this.name, tz: this.tz, recoveryHash: sha(this.code) }); }
}

const S_HP = n => Math.max(8, Math.round(0.6 * 14 * Math.max(2, n)));
const today = tz => new Date(Date.now() + tz * 60_000 - 4 * 3_600_000).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
const dayStart = (d, tz) => Date.parse(d + 'T00:00:00Z') + 4 * 3_600_000 - tz * 60_000;
let passed = 0;
const step = async (what, fn) => { await fn(); passed++; console.log('  ✓', what); };

const card = (extra = {}) => ({ form: 1, level: 6, title: 'Reawakened', shadows: ['s-igris'], bosses: ['raikan'], titles: ['Wolf Slayer'], streak: 2, best: 5, since: '2026-11-01', ...extra });

console.log(`Guild server e2e against ${BASE}`);
const [a, b, c] = await Promise.all([new Phone('Arjun').init(), new Phone('Meera').init(), new Phone('Kabir').init()]);
let gid, invite;

await step('health and config are open', async () => {
  const h = await (await fetch(BASE + '/v1/health')).json();
  assert.equal(h.ok, true);
  const cfg = await (await fetch(BASE + '/v1/config')).json();
  assert.equal(cfg.api, 1); assert.ok(cfg.pollActiveSec > 0);
});

await step('three phones register; registering twice is harmless', async () => {
  for (const p of [a, b, c]) assert.equal((await p.register()).status, 200);
  const again = await a.register();
  assert.equal(again.status, 200); assert.equal(again.body.existing, true);
});

await step('a forged signature is refused', async () => {
  const r = await a.call('POST', '/v1/sync', {}, { tamper: true });
  assert.equal(r.status, 401); assert.equal(r.body.error, 'bad_signature');
});

await step('a replayed request counter is refused', async () => {
  const r = await a.call('POST', '/v1/sync', {}, { seq: 1 });
  assert.equal(r.status, 409); assert.equal(r.body.error, 'replay');
});

await step('Arjun creates a Guild; creating it again returns the same Guild', async () => {
  gid = b64u(randomBytes(16));
  const r = await a.call('POST', '/v1/guild', { id: gid, name: 'Night Shift', colour: 'violet' });
  assert.equal(r.status, 200); assert.match(r.body.invite.code, /^[A-Z2-9]{6}$/);
  invite = r.body.invite.code;
  const again = await a.call('POST', '/v1/guild', { id: gid, name: 'Night Shift', colour: 'violet' });
  assert.equal(again.body.id, gid);
});

await step('Meera and Kabir join by code; a wrong code is refused; joining twice is harmless', async () => {
  assert.equal((await b.call('POST', '/v1/guild/join', { code: 'ZZZZZZ' })).status, 404);
  assert.equal((await b.call('POST', '/v1/guild/join', { code: invite.toLowerCase() })).status, 200);
  assert.equal((await c.call('POST', '/v1/guild/join', { code: invite })).status, 200);
  assert.equal((await c.call('POST', '/v1/guild/join', { code: invite })).body.already, true);
});

await step('days: today cleared at a real time is accepted; a time outside the day is rejected', async () => {
  const t = today(330);
  const r = await a.call('POST', '/v1/me', { tz: 330, card: card({ streak: 3 }), window: { from: addDays(t, -13), to: t },
    days: [{ d: t, s: 'c', t: Math.min(Date.now(), dayStart(t, 330) + 3_600_000) }, { d: addDays(t, 1), s: 'c', t: Date.now() }] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.rejected, [addDays(t, 1)], 'a future day is not accepted');
  const bad = await b.call('POST', '/v1/me', { tz: 330, card: card(), days: [{ d: t, s: 'c', t: dayStart(t, 330) - 5 * 3_600_000 }] });
  assert.deepEqual(bad.body.rejected, [t]);
});

await step('the same snapshot sent twice changes nothing (idempotent)', async () => {
  const t = today(330), body = { tz: 330, card: card({ streak: 3 }), window: { from: addDays(t, -13), to: t },
    days: [{ d: t, s: 'c', t: Math.min(Date.now(), dayStart(t, 330) + 3_600_000) }] };
  await a.call('POST', '/v1/me', body);
  const r = await a.call('POST', '/v1/me', body);
  assert.equal(r.body.changed, false);
});

await step('sync: the board ranks Arjun 1st; nobody with zero clears gets a place; Lantern-style off days are invisible', async () => {
  const t = today(330);
  await c.call('POST', '/v1/me', { tz: 330, card: card({ streak: 0 }), days: [{ d: t, s: 'o' }] });
  const r = await b.call('POST', '/v1/sync', { revs: {} });
  assert.equal(r.status, 200);
  const g = r.body.guilds.find(x => x.id === gid);
  assert.equal(g.members.length, 3);
  const row = pid => g.board.find(x => x.pid === pid);
  assert.equal(row(a.id).place, 1); assert.equal(row(a.id).cleared, 1);
  assert.ok(row(a.id).todayTime, 'today\'s clear time is shown for the live race');
  assert.equal(row(b.id).place, null); assert.equal(row(c.id).place, null);
  assert.equal(g.firstBlood, a.id);
  const json = JSON.stringify(g);
  assert.ok(!json.includes('"o"') && !json.includes('status'), 'per-day statuses never leave the server');
});

await step('delta sync: an unchanged Guild comes back as unchanged', async () => {
  const first = await b.call('POST', '/v1/sync', { revs: {} });
  const rev = first.body.guilds.find(x => x.id === gid).rev;
  const second = await b.call('POST', '/v1/sync', { revs: { [gid]: rev } });
  assert.deepEqual(second.body.unchanged, [gid]); assert.equal(second.body.guilds.length, 0);
});

await step('salutes: one per pair per day; only between Guild members', async () => {
  assert.equal((await b.call('POST', '/v1/salute', { to: a.id })).body.sent, true);
  assert.equal((await b.call('POST', '/v1/salute', { to: a.id })).body.sent, false);
  const outsider = await new Phone('Stranger').init(); await outsider.register();
  assert.equal((await outsider.call('POST', '/v1/salute', { to: a.id })).status, 403);
  const s = await a.call('POST', '/v1/sync', { revs: {} });
  assert.equal(s.body.salutes.length, 1); assert.equal(s.body.salutes[0].name, 'Meera');
});

await step('duels: challenge, accept, and no second open duel between the same two', async () => {
  const did = b64u(randomBytes(16));
  assert.equal((await a.call('POST', '/v1/duel', { id: did, to: b.id, gid })).body.status, 'pending');
  assert.equal((await a.call('POST', '/v1/duel', { id: b64u(randomBytes(16)), to: b.id, gid })).status, 409);
  assert.equal((await c.call('POST', '/v1/duel/answer', { id: did, accept: true })).status, 404, 'only the challenged can answer');
  const r = await b.call('POST', '/v1/duel/answer', { id: did, accept: true });
  assert.equal(r.body.status, 'active');
  const s = await a.call('POST', '/v1/sync', { revs: {} });
  const d = s.body.duels.find(x => x.id === did);
  assert.equal(d.status, 'active'); assert.ok(d.sides[a.id] && d.sides[b.id]);
});

await step('only the founder removes; leaving hands the founder role on', async () => {
  assert.equal((await b.call('POST', '/v1/guild/remove', { gid, pid: c.id })).status, 403);
  assert.equal((await a.call('POST', '/v1/guild/leave', { gid })).status, 200);
  const s = await b.call('POST', '/v1/sync', { revs: {} });
  const g = s.body.guilds.find(x => x.id === gid);
  assert.equal(g.founder, b.id); assert.equal(g.members.length, 2);
  const gone = await a.call('POST', '/v1/sync', { revs: { [gid]: 'x' } });
  assert.deepEqual(gone.body.removed, [gid]);
});

await step('raids: founder starts one; only one at a time; cleared days are damage; starting twice is harmless', async () => {
  // the Guild was handed to Meera when Arjun left
  const rid = b64u(randomBytes(16));
  assert.equal((await c.call('POST', '/v1/raid', { id: rid, gid, boss: 'antking' })).status, 403, 'only the founder');
  assert.equal((await b.call('POST', '/v1/raid', { id: rid, gid, boss: 'dragon' })).status, 400, 'unknown boss');
  const r = await b.call('POST', '/v1/raid', { id: rid, gid, boss: 'antking' });
  assert.equal(r.status, 200); assert.equal(r.body.hp, S_HP(2));
  assert.equal((await b.call('POST', '/v1/raid', { id: rid, gid, boss: 'antking' })).status, 200, 'same id again');
  assert.equal((await b.call('POST', '/v1/raid', { id: b64u(randomBytes(16)), gid, boss: 'antking' })).status, 409, 'one at a time');
  const t = today(330);
  await b.call('POST', '/v1/me', { tz: 330, card: card(), window: { from: addDays(t, -13), to: t }, days: [{ d: t, s: 'c', t: Math.min(Date.now(), dayStart(t, 330) + 2 * 3_600_000) }] });
  const sync = await b.call('POST', '/v1/sync', { revs: {} });
  const raid = sync.body.guilds.find(x => x.id === gid).raid;
  assert.equal(raid.status, 'active'); assert.equal(raid.damage, 1); assert.deepEqual(raid.contributions, { [b.id]: 1 }); assert.ok(raid.daysLeft > 10);
  globalThis.RAID = rid;
});

await step('bad input is refused with a clear message', async () => {
  const r = await b.call('POST', '/v1/me', { tz: 330, card: { level: -4 } });
  assert.equal(r.status, 400); assert.match(r.body.message, /level/);
  const big = await b.call('POST', '/v1/guild', { id: b64u(randomBytes(16)), name: 'x'.repeat(5000) });
  assert.equal(big.status, 413);
});

await step('a new phone takes over a profile with the recovery code', async () => {
  const fresh = await new Phone('Meera').init();
  const r = await fresh.call('POST', '/v1/recover', { spki: fresh.spki, code: b.code });
  assert.equal(r.status, 200); assert.equal(r.body.id, b.id);
  fresh.id = b.id; fresh.seq = 1_000_000;
  assert.equal((await fresh.call('POST', '/v1/sync', {})).status, 200, 'the new key works');
  assert.equal((await b.call('POST', '/v1/sync', {})).status, 401, 'the old key no longer does');
  b.keys = fresh.keys; b.seq = fresh.seq;
});

await step('deleting your profile removes you everywhere', async () => {
  assert.equal((await c.call('DELETE', '/v1/me')).status, 200);
  assert.equal((await c.call('POST', '/v1/sync', {})).status, 401);
  const s = await b.call('POST', '/v1/sync', { revs: {} });
  assert.equal(s.body.guilds.find(x => x.id === gid).members.length, 1);
});

console.log(`\n${passed} passed`);
