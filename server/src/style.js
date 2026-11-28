// A Guild's look, chosen when it is made: the crest (from the wiki art), the frame and the motto.
// Only these values are stored; anything else falls back to the defaults.
export const CRESTS = ['igris', 'raikan', 'cerberus', 'kargalgan', 'vulcan', 'antking', 'baran', 'baruka'];
export const FRAMES = ['ornate', 'sigil', 'plain'];

export function cleanStyle(raw) {
  let s = raw;
  if (typeof s === 'string') { try { s = JSON.parse(s); } catch { s = {}; } }
  if (!s || typeof s !== 'object') s = {};
  const crest = CRESTS.includes(s.crest) ? s.crest : 'igris';
  const frame = FRAMES.includes(s.frame) ? s.frame : 'ornate';
  const motto = typeof s.motto === 'string' ? s.motto.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '';
  return { crest, frame, motto };
}
