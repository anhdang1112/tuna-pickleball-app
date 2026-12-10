// Run: node --test tests
const test = require('node:test');
const assert = require('node:assert/strict');
const PB = require('../logic.js');

const mem = (id, level = 'mid') => ({ id, level, name: id });

test('expected score matches the worked example (avg 1050 vs 950 ~ 64%)', () => {
  assert.equal(Math.round(PB.expected(1050, 950) * 100), 64);
});

test('doubles: both teammates move the same amount, zero-sum when K is equal', () => {
  const members = [mem('a'), mem('b'), mem('c'), mem('d')];
  const m = { id: 'm1', teamA: ['a', 'b'], teamB: ['c', 'd'], winner: 'A', playedAt: '2026-12-01T10:00' };
  const r = PB.computeRatings(members, [m], { marginBonus: false });
  assert.equal(r.deltas.m1.a, r.deltas.m1.b);
  assert.equal(r.deltas.m1.a, -r.deltas.m1.c);
  assert.equal(r.deltas.m1.a, 20); // equal teams, new players: K 40 x 0.5
});

test('favourite winning gains less than an upset (K=32 example from the notes)', () => {
  const members = [mem('a', 'good'), mem('b'), mem('c', 'weak'), mem('d', 'weak')];
  // start 1100+1000 vs 900+900 -> avg 1050 vs 900; use settings where everybody is established
  const s = { newGames: 0, marginBonus: false };
  const fav = PB.computeRatings(members, [{ id: 'x', teamA: ['a', 'b'], teamB: ['c', 'd'], winner: 'A', playedAt: '1' }], s);
  const upset = PB.computeRatings(members, [{ id: 'x', teamA: ['a', 'b'], teamB: ['c', 'd'], winner: 'B', playedAt: '1' }], s);
  assert.ok(fav.deltas.x.a > 0 && fav.deltas.x.a < Math.abs(upset.deltas.x.a));
  assert.ok(Math.abs(fav.deltas.x.a + upset.deltas.x.a - 0) < 32.0001);
});

test('margin multiplier: 11-9 x1, 11-2 x1.5, no score x1', () => {
  assert.equal(PB.marginMultiplier(11, 9), 1);
  assert.equal(PB.marginMultiplier(11, 2), 1.5);
  assert.equal(PB.marginMultiplier(0, 0), 1);
});

test('replaying ignores matches with removed members and stays order-independent of input', () => {
  const members = [mem('a'), mem('b')];
  const m1 = { id: '1', teamA: ['a'], teamB: ['b'], winner: 'A', playedAt: '2026-01-01' };
  const m2 = { id: '2', teamA: ['a'], teamB: ['b'], winner: 'B', playedAt: '2026-01-02' };
  const ghost = { id: '3', teamA: ['a'], teamB: ['zz'], winner: 'A', playedAt: '2026-01-03' };
  const r1 = PB.computeRatings(members, [m1, m2, ghost]);
  const r2 = PB.computeRatings(members, [m2, ghost, m1]);
  assert.deepEqual(r1.rating, r2.rating);
  assert.equal(r1.games.a, 2);
  assert.equal(r1.streak.b, 1);
});

test('winner from score and score check', () => {
  assert.equal(PB.winnerFromScore(11, 7), 'A');
  assert.equal(PB.winnerFromScore(5, 11), 'B');
  assert.equal(PB.winnerFromScore(0, 0), null);
  assert.ok(PB.checkScore(11, 9, 11).ok);
  assert.ok(PB.checkScore(13, 11, 11).ok);
  assert.ok(!PB.checkScore(11, 10, 11).ok);
  assert.ok(!PB.checkScore(14, 11, 11).ok);
  assert.ok(!PB.checkScore(9, 7, 11).ok);
  assert.ok(PB.checkScore(0, 0, 11).ok);
});

test('queue: people who played least / waited longest go first', () => {
  const att = [{ id: 'a', at: '09:00' }, { id: 'b', at: '09:01' }, { id: 'c', at: '09:02' },
    { id: 'd', at: '09:03' }, { id: 'e', at: '09:10' }, { id: 'f', at: '09:20' }];
  const m = [{ id: 'm', teamA: ['a', 'b'], teamB: ['c', 'd'], winner: 'A', playedAt: '09:30' }];
  const order = PB.queueOrder(att, m).map((x) => x.id);
  assert.deepEqual(order.slice(0, 2), ['e', 'f']);
  const next = PB.suggestNext(att, m, {}, 'doubles');
  const four = next.teamA.concat(next.teamB);
  assert.ok(four.includes('e') && four.includes('f'));
});

test('balanced teams: strongest pairs with weakest', () => {
  const r = { a: 1200, b: 1100, c: 1000, d: 900 };
  const t = PB.balanceTeams(['a', 'b', 'c', 'd'], r, null);
  const sum = (x) => x.reduce((s, id) => s + r[id], 0);
  assert.equal(sum(t.teamA), sum(t.teamB));
});

test('member stats: best partner and nemesis', () => {
  const ms = [
    { teamA: ['a', 'b'], teamB: ['c', 'd'], winner: 'A' },
    { teamA: ['a', 'b'], teamB: ['c', 'e'], winner: 'A' },
    { teamA: ['a', 'c'], teamB: ['b', 'e'], winner: 'B' },
  ];
  const s = PB.memberStats('a', ms);
  assert.equal(s.bestPartner.id, 'b');
  assert.equal(s.bestPartner.wins, 2);
  assert.equal(PB.headToHead('a', 'e', ms).aWins, 1);
});

test('money: equal split rounded up to 1,000 and VietQR link', () => {
  assert.equal(PB.sharePerPerson(250000, 6), 42000);
  assert.equal(PB.sharePerPerson(0, 6), 0);
  assert.equal(PB.transferNote('2026-11-28', 'Tuấn Đạt'), 'PICK 28-11 Tuan Dat');
  const url = PB.vietqrUrl({ bin: '970436', account: '0123456789', name: 'Nguyễn Văn A' }, 42000, 'PICK 28-11 Tuna');
  assert.ok(url.startsWith('https://img.vietqr.io/image/970436-0123456789-compact2.png?'));
  assert.ok(url.includes('amount=42000') && url.includes('accountName=NGUYEN+VAN+A'));
  assert.equal(PB.vietqrUrl({ bin: '', account: '' }, 1, 'x'), '');
});

test('record stats: games, wins, losses, win rate, points, streaks, period filter', () => {
  const members = [mem('a'), mem('b'), mem('c'), mem('d')];
  const ms = [
    { id: '1', sessionId: 's1', format: 'doubles', teamA: ['a', 'b'], teamB: ['c', 'd'], scoreA: 11, scoreB: 7, winner: 'A', playedAt: '2026-11-28T09:00' },
    { id: '2', sessionId: 's1', format: 'doubles', teamA: ['a', 'c'], teamB: ['b', 'd'], scoreA: 9, scoreB: 11, winner: 'B', playedAt: '2026-11-28T09:20' },
    { id: '3', sessionId: 's2', format: 'singles', teamA: ['a'], teamB: ['b'], winner: 'A', playedAt: '2026-12-05T09:00' },
  ];
  const all = PB.recordStats(members, ms);
  assert.deepEqual([all.a.games, all.a.wins, all.a.losses], [3, 2, 1]);
  assert.equal(all.a.winRate, 2 / 3);
  assert.deepEqual([all.a.pointsFor, all.a.pointsAgainst, all.a.pointDiff], [20, 18, 2]);
  assert.equal(all.a.streak, 1);
  assert.equal(all.b.bestStreak, 2);
  assert.equal(all.a.sessions, 2);
  const dec = PB.recordStats(members, ms, PB.periodRange('month', '2026-12-10'));
  assert.equal(dec.a.games, 1);
  assert.equal(PB.recordStats(members, ms, { format: 'doubles' }).a.games, 2);
});
