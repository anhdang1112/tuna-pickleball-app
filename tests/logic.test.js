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
  const r = PB.computeRatings(members, [m]);
  assert.equal(r.deltas.m1.a, r.deltas.m1.b);
  assert.equal(r.deltas.m1.a, -r.deltas.m1.c);
  assert.equal(r.deltas.m1.a, 20); // equal teams, new players: K 40 x 0.5
});

test('every win is +16 and every loss -16, whatever the ratings or the score', () => {
  const members = [mem('a'), mem('b'), mem('c'), mem('d')];
  const s = { eloOverride: { newGames: 0 } };
  const first = { id: 'w', teamA: ['a', 'b'], teamB: ['c', 'd'], scoreA: 11, scoreB: 0, winner: 'A', playedAt: '1' };
  const again = PB.computeRatings(members, [first, { id: 'x', teamA: ['a', 'b'], teamB: ['c', 'd'], scoreA: 11, scoreB: 9, winner: 'A', playedAt: '2' }], s);
  const upset = PB.computeRatings(members, [first, { id: 'x', teamA: ['a', 'b'], teamB: ['c', 'd'], scoreA: 2, scoreB: 11, winner: 'B', playedAt: '2' }], s);
  assert.equal(again.deltas.w.a, 16);           // 11-0 is not worth more
  assert.equal(again.deltas.x.a, 16);           // favourite gains the same
  assert.equal(upset.deltas.x.c, 16);           // underdog gains the same
  assert.equal(upset.deltas.x.a, -16);
  assert.deepEqual(again.rating, { a: 1032, b: 1032, c: 968, d: 968 });
});

test('first 10 matches move 20 points, then 16', () => {
  const members = [mem('a'), mem('b')];
  const ms = Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, teamA: ['a'], teamB: ['b'], winner: 'A', playedAt: String(100 + i) }));
  const r = PB.computeRatings(members, ms);
  assert.equal(r.rating.a, 1000 + 10 * 20 + 2 * 16);
  assert.equal(r.rating.b, 1000 - 10 * 20 - 2 * 16);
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

test('rating change inside a period', () => {
  const h = [{ at: '2026-11-20T09:00', rating: 1010 }, { at: '2026-12-02T09:00', rating: 1030 }, { at: '2026-12-09T09:00', rating: 1025 }];
  assert.equal(PB.ratingChange(h, 1000), 25);
  assert.equal(PB.ratingChange(h, 1000, { from: '2026-12-01', to: '2027-01-01' }), 15);
  assert.equal(PB.ratingChange(h, 1000, { from: '2026-10-01', to: '2026-11-01' }), 0);
  assert.equal(PB.ratingChange([], 1000), 0);
});

test('highlights: most games, hot streak, best pair, biggest win, period filter', () => {
  const members = [mem('a'), mem('b'), mem('c'), mem('d'), mem('e')];
  const d = (id, A, B, sa, sb, w, at) => ({ id, teamA: A, teamB: B, scoreA: sa, scoreB: sb, winner: w, playedAt: at });
  const ms = [
    d('1', ['a', 'b'], ['c', 'd'], 11, 7, 'A', '2026-12-01T09:00'),
    d('2', ['a', 'b'], ['c', 'e'], 11, 2, 'A', '2026-12-01T09:20'),
    d('3', ['a', 'b'], ['d', 'e'], 9, 11, 'B', '2026-12-01T09:40'),
    d('4', ['c', 'd'], ['a', 'e'], 11, 9, 'A', '2026-12-01T10:00'),
    d('5', ['c'], ['b'], 0, 0, 'A', '2026-11-01T10:00'),
  ];
  const h = PB.highlights(members, ms, { from: '2026-12-01', to: '2027-01-01' });
  assert.equal(h.matches, 4);
  assert.deepEqual(h.mostGames, { id: 'a', games: 4 });
  assert.deepEqual(h.hotStreak, { id: 'd', streak: 2 }); // d: lost, won, won
  assert.deepEqual(h.bestPair.ids, ['a', 'b']);
  assert.equal(h.bestPair.wins, 2);
  assert.equal(h.biggestWin.match.id, '2');
  assert.equal(h.biggestWin.margin, 9);
  const all = PB.highlights(members, ms);
  assert.equal(all.matches, 5);
  assert.deepEqual(all.hotStreak, { id: 'd', streak: 2 });
  assert.equal(PB.highlights(members, []).mostGames, null);
});

test('session standings: win rate, then wins, then point difference; ties share a place', () => {
  const members = [mem('a'), mem('b'), mem('c'), mem('d'), mem('e')];
  const d = (id, A, B, sa, sb, w) => ({ id, teamA: A, teamB: B, scoreA: sa, scoreB: sb, winner: w, playedAt: '2026-12-01T09:0' + id });
  const ms = [
    d('1', ['a', 'b'], ['c', 'd'], 11, 5, 'A'),
    d('2', ['a', 'c'], ['b', 'd'], 11, 9, 'A'),
    d('3', ['b', 'c'], ['a', 'd'], 11, 9, 'A'),
  ];
  const deltas = { 1: { a: 10, b: 10, c: -10, d: -10 }, 2: { a: 5, c: 5, b: -5, d: -5 }, 3: { b: 6, c: 6, a: -6, d: -6 } };
  const s = PB.sessionStandings(members, ms, deltas);
  assert.deepEqual(s.map((r) => r.id), ['b', 'a', 'c', 'd']); // e did not play; b above a on Elo gained
  assert.deepEqual([s[0].elo, s[1].elo], [11, 9]);
  assert.deepEqual([s[0].wins, s[0].losses, s[0].pointDiff], [2, 1, 6]);
  assert.deepEqual([s[1].wins, s[1].pointDiff], [2, 6]);
  assert.deepEqual(s.map((r) => r.place), [1, 1, 3, 4]); // a and b level on win rate, wins and points
  assert.deepEqual(s.map((r) => r.tied), [true, true, false, false]);
});

test('Elo constants are fixed and frozen', () => {
  assert.ok(Object.isFrozen(PB.ELO));
  assert.deepEqual({ ...PB.ELO }, { start: 1000, k: 32, kNew: 40, newGames: 10, hideUntil: 3 });
});

test('badges: debut, streaks, donut, king of the day and unbeaten', () => {
  const members = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, level: 'mid', active: true }));
  const sessions = [{ id: 's', date: '2026-12-01', attendees: members.map((m) => ({ id: m.id })) }];
  const mk = (i, A, B, sa, sb) => ({ id: 'm' + i, sessionId: 's', teamA: A, teamB: B, scoreA: sa, scoreB: sb, winner: sa > sb ? 'A' : 'B', playedAt: `2026-12-01T08:0${i}:00` });
  const matches = [mk(1, ['a', 'b'], ['c', 'd'], 11, 0), mk(2, ['a', 'c'], ['b', 'd'], 11, 5), mk(3, ['a', 'd'], ['b', 'c'], 11, 9)];
  const calc = PB.computeRatings(members, matches);
  const { earned, progress } = PB.badges(members, matches, sessions, calc);
  assert.ok(earned.a.debut && earned.d.debut);
  assert.ok(earned.a.s3, 'a won 3 in a row');
  assert.ok(!earned.b.s3);
  assert.ok(earned.a.donut && earned.b.donut && !earned.c.donut);
  assert.ok(earned.a.king, 'a topped the day');
  assert.ok(earned.a.perfect, 'a won every game');
  assert.ok(!earned.b.king);
  assert.equal(progress.a.g10, 3);
  assert.equal(PB.BADGES.length, 12);
  assert.ok(!PB.BADGES.some((b) => b.key === 'upset'));
});

test('money is shown in English number format with the dong sign', () => {
  assert.equal(PB.formatVnd(620000), '620,000₫');
  assert.equal(PB.formatVnd(0), '0₫');
});

test('everyone starts at the same rating whatever level is stored', () => {
  const members = [{ id: 'a', level: 'weak' }, { id: 'b', level: 'good' }, { id: 'c' }];
  const { rating } = PB.computeRatings(members, []);
  assert.deepEqual(rating, { a: 1000, b: 1000, c: 1000 });
});

test('equal ratings are ranked by head-to-head, otherwise they share the place', () => {
  const mt = (id, A, B, w) => ({ id, teamA: A, teamB: B, winner: w, playedAt: id });
  const val = { a: 1100, b: 980, c: 980, d: 900 };
  // b beat c twice, c beat b once (b also partnered c once – that does not count)
  const ms = [mt('1', ['b'], ['c'], 'A'), mt('2', ['b', 'a'], ['c', 'd'], 'A'), mt('3', ['c'], ['b'], 'A'), mt('4', ['b', 'c'], ['a', 'd'], 'B')];
  const r = PB.rankByValue(['c', 'd', 'b', 'a'], (id) => val[id], ms);
  assert.deepEqual(r.map((x) => [x.id, x.place]), [['a', 1], ['b', 2], ['c', 3], ['d', 4]]);
  assert.ok(r[1].byH2H && !r[1].tied);
  // never met -> shared place
  const r2 = PB.rankByValue(['b', 'c'], (id) => val[id], []);
  assert.deepEqual(r2.map((x) => x.place), [1, 1]);
  assert.ok(r2[0].tied && !r2[0].byH2H);
});

test('three-way tie uses the mini league between the tied players', () => {
  const mt = (id, A, B, w) => ({ id, teamA: [A], teamB: [B], winner: w, playedAt: id });
  // x beat y and z; y beat z -> x, y, z
  const ms = [mt('1', 'x', 'y', 'A'), mt('2', 'x', 'z', 'A'), mt('3', 'y', 'z', 'A')];
  const r = PB.rankByValue(['z', 'y', 'x'], () => 1000, ms);
  assert.deepEqual(r.map((x) => x.id + x.place), ['x1', 'y2', 'z3']);
});
