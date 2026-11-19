// Unit tests for the Guild scoring rules (doc 12 §3, §10). Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/score.js';

const IST = 330;   // minutes east of UTC

test('game dates follow the 04:00 reset in the player\'s own time', () => {
  // 2026-11-18 03:30 IST is still the 17th's game day; 04:30 IST is the 18th's
  assert.equal(S.gameDate(Date.parse('2026-11-17T22:00:00Z'), IST), '2026-11-17');
  assert.equal(S.gameDate(Date.parse('2026-11-17T23:00:00Z'), IST), '2026-11-18');
  assert.equal(S.dayStart('2026-11-18', IST), Date.parse('2026-11-17T22:30:00Z'));
});

test('weeks start on Monday and close on Wednesday 04:00 after', () => {
  assert.equal(S.weekOf('2026-11-22'), '2026-11-16');   // Sunday
  assert.equal(S.weekOf('2026-11-16'), '2026-11-16');   // Monday
  assert.equal(S.weekOf('2026-11-23'), '2026-11-23');
  assert.equal(S.weekClosesAt('2026-11-16', 0), Date.parse('2026-11-25T04:00:00Z'));
  assert.equal(S.weekFinalAt('2026-11-16'), Date.parse('2026-11-25T16:00:00Z'));
});

test('today counts only once cleared; off days drop out; days before you started do not count', () => {
  const rows = {
    '2026-11-16': { status: 'c', cleared_at: 1 }, '2026-11-17': { status: 'o' },
    '2026-11-18': { status: 'c', cleared_at: 2, focus: 400 },
  };
  // Thursday morning, not cleared yet: Mon c, Tue off, Wed c = 2/2
  let t = S.tally(rows, '2026-11-16', 7, '2026-11-19', null);
  assert.deepEqual([t.cleared, t.counted, t.score], [2, 2, 1]);
  assert.equal(t.focus, 180, 'focus is capped at 3 hours a day');
  // Friday morning: Thursday ended uncleared → 2/3
  t = S.tally(rows, '2026-11-16', 7, '2026-11-20', null);
  assert.deepEqual([t.cleared, t.counted], [2, 3]);
  // Started Wednesday: Mon and Tue don't count
  t = S.tally(rows, '2026-11-16', 7, '2026-11-20', '2026-11-18');
  assert.deepEqual([t.cleared, t.counted], [1, 2]);
  // Cleared today: counts straight away, with the time
  t = S.tally({ ...rows, '2026-11-19': { status: 'c', cleared_at: 99 } }, '2026-11-16', 7, '2026-11-19', null);
  assert.deepEqual([t.cleared, t.counted, t.todayAt], [3, 3, 99]);
});

test('Hunter Rank scales the last 28 days; under 7 counted days is E', () => {
  const rows = {};
  for (let i = 1; i <= 28; i++) rows[S.addDays('2026-12-14', -i)] = { status: 'c' };
  assert.equal(S.hunterRank(rows, '2026-12-14', null), 'S');
  for (let i = 1; i <= 8; i++) delete rows[S.addDays('2026-12-14', -i)];   // 20 of 28
  assert.equal(S.hunterRank(rows, '2026-12-14', null), 'B');
  assert.equal(S.hunterRank(rows, '2026-12-14', S.addDays('2026-12-14', -5)), 'E', 'new players start at E');
});

test('standings: score, then cleared, then streak, then focus; nobody with zero clears is ranked', () => {
  const e = (name, cleared, counted, streak = 0, focus = 0) => ({ pid: name, name, cleared, counted, score: counted ? cleared / counted : 0, streak, focus });
  const out = S.standings([e('Kabir', 0, 4), e('Arjun', 7, 7, 23), e('You', 6, 7, 6), e('Meera', 5, 6, 14), e('Zoe', 1, 1, 1), e('Ana', 0, 2)]);
  assert.deepEqual(out.map(x => [x.name, x.place]), [
    ['Arjun', 1], ['Zoe', 2], ['You', 3], ['Meera', 4], ['Ana', null], ['Kabir', null]]);
});

test('exact ties share a place', () => {
  const e = n => ({ pid: n, name: n, cleared: 3, counted: 3, score: 1, streak: 3, focus: 0 });
  assert.deepEqual(S.standings([e('A'), e('B'), { ...e('C'), streak: 1 }]).map(x => x.place), [1, 1, 3]);
});

test('season points: 10, 7, 5, then 2; ties share; unranked get none', () => {
  const pts = S.weekPoints([{ pid: 'a', place: 1 }, { pid: 'b', place: 1 }, { pid: 'c', place: 3 }, { pid: 'd', place: 4 }, { pid: 'e', place: null }]);
  assert.deepEqual(pts, { a: 10, b: 10, c: 5, d: 2 });
  assert.equal(S.seasonOf('2026-11-16'), 0);
  assert.equal(S.seasonOf('2026-12-14'), 1);
  assert.equal(S.seasonStart(1), '2026-12-14');
});

test('first blood is the earliest absolute clear today', () => {
  assert.equal(S.firstBlood([{ pid: 'a', todayAt: 500 }, { pid: 'b', todayAt: 200 }, { pid: 'c', todayAt: null }]), 'b');
  assert.equal(S.firstBlood([{ pid: 'a', todayAt: null }]), null);
});

test('duels: score, then cleared, then focus; equal is a draw', () => {
  const s = (pid, cleared, counted, focus = 0) => ({ pid, cleared, counted, score: cleared / counted, focus });
  assert.equal(S.duelWinner(s('a', 6, 7), s('b', 5, 7)), 'a');
  assert.equal(S.duelWinner(s('a', 6, 6), s('b', 6, 7)), 'a');
  assert.equal(S.duelWinner(s('a', 5, 7, 30), s('b', 5, 7, 90)), 'b');
  assert.equal(S.duelWinner(s('a', 5, 7, 30), s('b', 5, 7, 30)), 'draw');
});

test('focus board leaves out zero and shares ties', () => {
  const f = S.focusBoard([{ pid: 'a', name: 'a', focus: 60 }, { pid: 'b', name: 'b', focus: 0 }, { pid: 'c', name: 'c', focus: 60 }, { pid: 'd', name: 'd', focus: 120 }]);
  assert.deepEqual(f.map(x => [x.pid, x.place]), [['d', 1], ['a', 2], ['c', 2]]);
});

test('most improved: needs history, must be positive, exact ties name nobody', () => {
  assert.equal(S.improvement(0.9, [0.5]), null, 'under two past weeks');
  assert.ok(Math.abs(S.improvement(0.9, [0.5, 0.7]) - 0.3) < 1e-9);
  assert.ok(S.improvement(0.4, [0.8, 0.8]) < 0);
  assert.equal(S.mostImproved([{ pid: 'a', delta: null, cleared: 5 }, { pid: 'b', delta: -0.2, cleared: 4 }]), null, 'nobody improved');
  assert.equal(S.mostImproved([{ pid: 'a', delta: 0.1, cleared: 5 }, { pid: 'b', delta: 0.3, cleared: 3 }]), 'b');
  assert.equal(S.mostImproved([{ pid: 'a', delta: 0.3, cleared: 5 }, { pid: 'b', delta: 0.3, cleared: 3 }]), 'a', 'same delta: more cleared days');
  assert.equal(S.mostImproved([{ pid: 'a', delta: 0.3, cleared: 4 }, { pid: 'b', delta: 0.3, cleared: 4 }]), null, 'exact tie');
});

test('Season champion: most points over the weeks; ties share; nobody scoring is null', () => {
  const wk = (...order) => order.map((pid, i) => ({ pid, name: pid.toUpperCase(), place: i + 1 }));
  // a wins weeks 1 and 3 (20), b wins 2 and 4 (20) but a was 2nd in 2 and 4 (14) → a 34, b 14+... compute explicitly
  const weeks = [wk('a', 'b'), wk('b', 'a'), wk('a', 'b'), wk('b', 'a')];
  const c = S.seasonChampion(weeks);
  assert.deepEqual(c.pids.sort(), ['a', 'b'], 'both took two wins and two seconds: an exact tie');
  assert.equal(c.points, 34);
  const clear = S.seasonChampion([wk('a', 'b'), wk('a', 'b'), wk('b', 'a'), wk('a', 'b')]);
  assert.deepEqual(clear.pids, ['a']); assert.deepEqual(clear.names, ['A']);
  assert.equal(S.seasonChampion([[{ pid: 'x', name: 'x', place: null }]]), null);
});

test('Raid HP follows Guild size; damage counts cleared days from the later of start and joining', () => {
  assert.equal(S.raidHp(1), 17, 'at least a two-person Raid'); assert.equal(S.raidHp(4), 34); assert.equal(S.raidHp(12), 101);
  const raid = { start: '2026-11-16', hp: 10, ended: null };
  const c = d => ({ status: 'c', d }), rows = {
    a: { '2026-11-16': c(), '2026-11-17': c(), '2026-11-30': c() },          // 30th is past the 14 days (16th..29th)
    b: { '2026-11-16': c(), '2026-11-18': c(), '2026-11-19': { status: 'o' } },
  };
  const r = S.raidDamage(raid, [{ id: 'a', joinedDate: '2026-11-01' }, { id: 'b', joinedDate: '2026-11-18' }], rows);
  assert.deepEqual(r, { damage: 3, by: { a: 2, b: 1 } }, 'b joined on the 18th: the 16th does not count; off days and day 15+ do not count');
  assert.equal(S.raidLastDay('2026-11-16'), '2026-11-29');
  const won = S.raidDamage({ ...raid, ended: '2026-11-17' }, [{ id: 'a', joinedDate: '2026-11-01' }], rows);
  assert.equal(won.damage, 2, 'damage stops counting the day it was won');
});

test('Raid outcome: won at full damage, lost only after its days are over, otherwise active', () => {
  const raid = { start: '2026-11-16', hp: 17 };
  assert.equal(S.raidOutcome(raid, 17, Date.parse('2026-11-20T00:00:00Z')), 'won');
  assert.equal(S.raidOutcome(raid, 5, Date.parse('2026-11-20T00:00:00Z')), 'active');
  assert.equal(S.raidOutcome(raid, 5, Date.parse('2026-12-01T00:00:00Z')), 'active', 'the 30th is a late-report day');
  assert.equal(S.raidOutcome(raid, 5, Date.parse('2026-12-01T20:00:00Z')), 'lost');
  assert.equal(S.raidOutcome(raid, 99, Date.parse('2026-12-05T00:00:00Z')), 'won', 'full damage still wins late');
});
