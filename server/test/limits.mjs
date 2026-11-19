// Registration cap. Needs a local dev server started with a low cap:
//   npx wrangler dev --local --port 8788 --ip 127.0.0.1 --var REG_PER_HOUR:3      then: npm run limits
// Never run this against the live server: it would block real sign-ups for an hour.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
const BASE = process.env.GUILD_URL || 'http://127.0.0.1:8788';
if (!/127\.0\.0\.1|localhost/.test(BASE)) throw new Error('limits test is for a local server only');
const b64u = b => Buffer.from(b).toString('base64url'), sha = s => createHash('sha256').update(s).digest('hex');
const der = raw => { const int = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
  const body = Buffer.concat([int(Buffer.from(raw.slice(0, 32))), int(Buffer.from(raw.slice(32)))]); return Buffer.concat([Buffer.from([0x30, body.length]), body]); };
async function register(name) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const spki = b64u(await crypto.subtle.exportKey('spki', keys.publicKey)), id = b64u(randomBytes(16));
  const text = JSON.stringify({ spki, name, tz: 0, recoveryHash: sha(randomBytes(8).toString('hex')) }), ts = Date.now();
  const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(`POST\n/v1/register\n${ts}\n1\n${sha(text)}`)));
  const r = await fetch(BASE + '/v1/register', { method: 'POST', body: text, headers: { 'content-type': 'application/json', 'x-player': id, 'x-ts': String(ts), 'x-seq': '1', 'x-sig': b64u(der(raw)) } });
  return { status: r.status, body: await r.json() };
}
const out = [];
for (let i = 0; i < 6; i++) out.push((await register('Limit' + i)).status);
console.log('statuses:', out.join(' '));
assert.ok(out.includes(503), 'the cap must kick in');
assert.equal(out.indexOf(503) > 0, true, 'normal registrations come first');
const busy = await register('Late'); assert.equal(busy.body.error, 'busy');
console.log('registration cap works');
