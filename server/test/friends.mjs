// Friends simulator: three fake Hunters join your Guild by its invite code and compete with you, so the live
// board, overtake alerts, salutes and duels can be tried on the phone before real friends join.
//   node test/friends.mjs <INVITE-CODE> [clear]      join, and (with "clear") clear today at staggered times
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const BASE = process.env.GUILD_URL || 'http://127.0.0.1:8787';
const SAVE = new URL('./.friends.json', import.meta.url);
const b64u = b => Buffer.from(b).toString('base64url');
const sha = s => createHash('sha256').update(s).digest('hex');
const der = raw => {
  const int = b => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]); return Buffer.concat([Buffer.from([2, b.length]), b]); };
  const body = Buffer.concat([int(Buffer.from(raw.slice(0, 32))), int(Buffer.from(raw.slice(32)))]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
};
const tz = 330, today = () => new Date(Date.now() + tz * 60_000 - 4 * 3_600_000).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
const dayStart = d => Date.parse(d + 'T00:00:00Z') + 4 * 3_600_000 - tz * 60_000;

async function phone(saved) {
  const p = saved || { id: b64u(randomBytes(16)), seq: 0 };
  p.keys = saved?.jwk
    ? { privateKey: await crypto.subtle.importKey('jwk', saved.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']) }
    : await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  if (!saved) { p.spki = b64u(await crypto.subtle.exportKey('spki', p.keys.publicKey)); p.jwk = await crypto.subtle.exportKey('jwk', p.keys.privateKey); }
  p.call = async (method, path, body) => {
    const text = body ? JSON.stringify(body) : '', ts = Date.now(), n = ++p.seq;
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, p.keys.privateKey, new TextEncoder().encode(`${method}\n${path}\n${ts}\n${n}\n${sha(text)}`)));
    const r = await fetch(BASE + path, { method, body: text || undefined, headers: { 'content-type': 'application/json', 'x-player': p.id, 'x-ts': String(ts), 'x-seq': String(n), 'x-sig': b64u(der(raw)) } });
    return { status: r.status, body: await r.json() };
  };
  return p;
}

const [code, mode] = process.argv.slice(2);
const saved = existsSync(SAVE) ? JSON.parse(readFileSync(SAVE)) : {};
const cast = [['Arjun', 3, 23], ['Meera', 2, 14], ['Kabir', 0, 2]];
const out = {};
for (const [name, form, streak] of cast) {
  const p = await phone(saved[name]);
  if (!saved[name]) console.log(name, 'register', (await p.call('POST', '/v1/register', { spki: p.spki, name, tz, recoveryHash: sha(randomBytes(8).toString('hex')) })).status);
  if (code) console.log(name, 'join', (await p.call('POST', '/v1/guild/join', { code })).body);
  // Their week so far: Arjun every day, Meera most days, Kabir some. Today's clears only with "clear".
  const t = today(), days = [];
  for (let i = 6; i >= 1; i--) { const d = addDays(t, -i); if (d < addDays(t, -((new Date(Date.parse(t + 'T00:00:00Z')).getUTCDay() + 6) % 7))) continue;
    if (name === 'Arjun' || (name === 'Meera' && i % 3) || (name === 'Kabir' && i % 2)) days.push({ d, s: 'c', t: dayStart(d) + 3 * 3_600_000 }); }
  if (mode === 'clear') { const at = { Arjun: 2, Meera: 5, Kabir: 9 }[name]; const tt = Math.min(Date.now() - 60_000, dayStart(t) + at * 3_600_000); days.push({ d: t, s: 'c', t: tt }); }
  const r = await p.call('POST', '/v1/me', { tz, card: { form, level: form * 6 + 3, title: ['The Weakest Hunter', 'Reawakened', 'The Player', 'Necromancer'][form], streak, best: streak, shadows: name === 'Arjun' ? ['s-igris'] : [], titles: name === 'Arjun' ? ['Wolf Slayer'] : [] }, days });
  console.log(name, 'days', r.status, r.body.rejected?.length ? 'rejected ' + r.body.rejected : '');
  out[name] = { id: p.id, seq: p.seq, spki: p.spki, jwk: p.jwk };
  saved[name] = out[name];
}
writeFileSync(SAVE, JSON.stringify(saved));
// One of them salutes you and one challenges you, so those alerts can be seen too.
const meera = await phone(saved.Meera), board = (await meera.call('POST', '/v1/sync', { revs: {} })).body;
saved.Meera.seq = meera.seq; writeFileSync(SAVE, JSON.stringify(saved));
const g = board.guilds?.[0];
const you = g?.members.find(m => !cast.some(([n]) => n === m.name));
if (you) {
  console.log('Meera salutes you', (await meera.call('POST', '/v1/salute', { to: you.id })).body);
  const kabir = await phone(saved.Kabir);
  console.log('Kabir challenges you', (await kabir.call('POST', '/v1/duel', { id: b64u(randomBytes(16)), gid: g.id, to: you.id })).body);
  saved.Kabir.seq = kabir.seq; saved.Meera.seq = meera.seq; writeFileSync(SAVE, JSON.stringify(saved));
}
console.log('board:', g?.board.map(r => `${g.members.find(m => m.id === r.pid)?.name} ${r.place ?? '-'} ${r.cleared}/${r.counted}`).join(' | '));
