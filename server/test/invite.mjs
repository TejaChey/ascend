// Invite-only sign-up, against a running local server WITHOUT OPEN_SIGNUP (see the steps in the header of e2e.mjs):
//   npx wrangler d1 execute cheyme-guild --local --command "INSERT INTO invites (code, gid, expires) VALUES ('GOOD12', 'g-test', 9999999999999), ('OLD123', 'g-test', 1)"
//   node test/invite.mjs
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';

const BASE = process.env.GUILD_URL || 'http://127.0.0.1:8787';
const b64u = b => Buffer.from(b).toString('base64url');
const sha = s => createHash('sha256').update(s).digest('hex');
function der(raw) {
  const int = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
  const body = Buffer.concat([int(Buffer.from(raw.slice(0, 32))), int(Buffer.from(raw.slice(32)))]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}
async function phone(name) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const spki = b64u(await crypto.subtle.exportKey('spki', keys.publicKey)), id = b64u(randomBytes(16));
  let seq = 0;
  return async invite => {
    const body = { spki, name, tz: 330, recoveryHash: sha(randomBytes(8).toString('hex')), ...(invite != null ? { invite } : {}) };
    const text = JSON.stringify(body), ts = Date.now(), n = ++seq;
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(`POST\n/v1/register\n${ts}\n${n}\n${sha(text)}`)));
    const res = await fetch(BASE + '/v1/register', { method: 'POST', body: text, headers: { 'content-type': 'application/json', 'x-player': id, 'x-ts': String(ts), 'x-seq': String(n), 'x-sig': b64u(der(raw)) } });
    return { status: res.status, body: await res.json() };
  };
}
const step = async (what, fn) => { await fn(); console.log('  ✓', what); };
console.log(`Invite-only sign-up against ${BASE}`);
await step('no invite code: refused', async () => { const r = await (await phone('Stranger'))(); assert.equal(r.status, 403); assert.equal(r.body.error, 'invite_required'); });
await step('a made-up code: refused', async () => { const r = await (await phone('Guesser'))('ZZZZZZ'); assert.equal(r.status, 403); });
await step('an expired code: refused', async () => { const r = await (await phone('Late'))('OLD-123'); assert.equal(r.status, 403); });
await step('a live invite code: a profile is made', async () => { const r = await (await phone('Friend'))('good-12'); assert.equal(r.status, 200); assert.ok(r.body.id); });
console.log('invite-only: all passed');
