// Raid win and loss, on a LOCAL server only: starts a Raid, then edits the local database to make it win or run out.
//   npm run dev (in one terminal), then: node test/raid-end.mjs
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
const BASE = process.env.GUILD_URL || 'http://127.0.0.1:8787';
if (!/127\.0\.0\.1|localhost/.test(BASE)) throw new Error('local server only');
const b64u = b => Buffer.from(b).toString('base64url'), sha = s => createHash('sha256').update(s).digest('hex');
const der = raw => { const int = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
  const body = Buffer.concat([int(Buffer.from(raw.slice(0, 32))), int(Buffer.from(raw.slice(32)))]); return Buffer.concat([Buffer.from([0x30, body.length]), body]); };
class P { constructor(n) { this.n = n; this.id = b64u(randomBytes(16)); this.seq = 0; }
  async init() { this.k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); this.spki = b64u(await crypto.subtle.exportKey('spki', this.k.publicKey)); return this; }
  async call(m, path, body) { const text = body ? JSON.stringify(body) : '', ts = Date.now(), n = ++this.seq;
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.k.privateKey, new TextEncoder().encode(`${m}\n${path}\n${ts}\n${n}\n${sha(text)}`)));
    const r = await fetch(BASE + path, { method: m, body: text || undefined, headers: { 'content-type': 'application/json', 'x-player': this.id, 'x-ts': String(ts), 'x-seq': String(n), 'x-sig': b64u(der(raw)) } });
    return { status: r.status, body: await r.json() }; } }
const sql = q => execSync(`npx wrangler d1 execute cheyme-guild --local --command "${q}"`, { stdio: 'ignore' });
const today = new Date(Date.now() + 330 * 60_000 - 4 * 3_600_000).toISOString().slice(0, 10);
const dayStart = d => Date.parse(d + 'T00:00:00Z') + 4 * 3_600_000 - 330 * 60_000;
const card = { form: 0, level: 1, title: '', streak: 0, best: 0, since: '2026-11-01' };

async function raidOf(p, gid) { return (await p.call('POST', '/v1/sync', { revs: {} })).body.guilds.find(g => g.id === gid).raid; }
async function setup(name) {
  const f = await new P('Founder').init(), m = await new P('Member').init(), idle = await new P('Idle').init();
  for (const p of [f, m, idle]) await p.call('POST', '/v1/register', { spki: p.spki, name: p.n + name, tz: 330, recoveryHash: sha(randomBytes(8).toString('hex')) });
  const gid = b64u(randomBytes(16)), g = await f.call('POST', '/v1/guild', { id: gid, name: 'Raid ' + name });
  for (const p of [m, idle]) await p.call('POST', '/v1/guild/join', { code: g.body.invite.code });
  for (const p of [f, m]) await p.call('POST', '/v1/me', { tz: 330, card, days: [{ d: today, s: 'c', t: Math.min(Date.now(), dayStart(today) + 3_600_000) }] });
  const rid = b64u(randomBytes(16));
  assert.equal((await f.call('POST', '/v1/raid', { id: rid, gid, boss: 'antking' })).status, 200);
  return { f, m, idle, gid, rid };
}

// WIN: drop the HP to 2 (the founder and the member each cleared today) and the boss falls on the next look.
{ const { f, m, idle, gid, rid } = await setup('win');
  assert.equal((await raidOf(f, gid)).status, 'active');
  sql(`UPDATE raids SET hp = 2 WHERE id = '${rid}'`);
  const r = await raidOf(f, gid);
  assert.equal(r.status, 'won'); assert.deepEqual(r.winners.sort(), [f.id, m.id].sort());
  assert.ok(!r.winners.includes(idle.id), 'a member who did nothing gets no drop, and loses nothing');
  assert.equal((await raidOf(idle, gid)).status, 'won', 'everyone sees it fall');
  assert.equal((await f.call('POST', '/v1/raid', { id: b64u(randomBytes(16)), gid, boss: 'antking' })).status, 200, 'a new Raid can start after a win');
  console.log('  ✓ a Raid falls at full damage; only members who cleared a day are rewarded; the Guild can raid again'); }

// LOSS: push the start far into the past so its days are over, with the HP out of reach.
{ const { f, gid, rid } = await setup('loss');
  sql(`UPDATE raids SET start = '2026-01-01' WHERE id = '${rid}'`);
  const r = await raidOf(f, gid);
  assert.equal(r.status, 'lost'); assert.deepEqual(r.winners, []);
  assert.equal((await f.call('POST', '/v1/raid', { id: b64u(randomBytes(16)), gid, boss: 'antking' })).status, 200, 'a new Raid can start after one runs out');
  console.log('  ✓ a Raid that runs out is lost without penalty, and the Guild can try again'); }
console.log('raid end states pass');
