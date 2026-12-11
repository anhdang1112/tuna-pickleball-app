/* Pickleball group app - pure logic (no DOM, no storage). Loaded as a plain script in the
   browser (window.PB) and with require() in Node tests. */
(function (root) {
  'use strict';

  const START_RATING = { weak: 900, mid: 1000, good: 1100 };
  const LEVEL_LABEL = { weak: 'Yếu', mid: 'Trung bình', good: 'Khá' };
  const DEFAULT_SETTINGS = {
    k: 32,            // K for established players
    kNew: 40,         // K while a player has fewer than newGames matches
    newGames: 10,
    marginBonus: true, // scale the change by score margin (11-2 ~ x1.5, 11-9 x1)
    hideUntil: 5,      // keep new players out of the ranking until this many matches
    gameTo: 11,
  };

  /* ---------- Elo ---------- */

  function expected(rA, rB) {
    return 1 / (1 + Math.pow(10, (rB - rA) / 400));
  }

  function avg(list) {
    return list.reduce((s, x) => s + x, 0) / list.length;
  }

  // 1 at a 2-point margin, rising linearly to 1.5 at 9+ points. No score -> 1.
  function marginMultiplier(scoreA, scoreB) {
    if (!hasScore(scoreA, scoreB)) return 1;
    const m = Math.abs(scoreA - scoreB);
    return 1 + Math.min(Math.max(m - 2, 0), 7) / 14;
  }

  function hasScore(a, b) {
    return Number.isFinite(a) && Number.isFinite(b) && (a > 0 || b > 0);
  }

  // Replays every match in time order from each member's starting rating.
  // Recomputing everything keeps edits and deletions of old matches correct.
  function computeRatings(members, matches, settings) {
    const s = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const rating = {}, games = {}, wins = {}, history = {}, streak = {};
    const deltas = {}; // matchId -> { memberId: delta }
    members.forEach((m) => {
      rating[m.id] = START_RATING[m.level] || 1000;
      games[m.id] = 0; wins[m.id] = 0; streak[m.id] = 0;
      history[m.id] = [];
    });
    sortMatches(matches).forEach((mt) => {
      const ids = mt.teamA.concat(mt.teamB);
      if (ids.some((id) => !(id in rating)) || !mt.winner) return;
      const eA = expected(avg(mt.teamA.map((id) => rating[id])), avg(mt.teamB.map((id) => rating[id])));
      const base = (mt.winner === 'A' ? 1 : 0) - eA; // > 0 means team A gains
      const mult = s.marginBonus ? marginMultiplier(mt.scoreA, mt.scoreB) : 1;
      const d = {};
      ids.forEach((id) => {
        const k = games[id] < s.newGames ? s.kNew : s.k;
        const sign = mt.teamA.includes(id) ? 1 : -1;
        d[id] = sign * k * base * mult;
      });
      ids.forEach((id) => {
        const won = (mt.teamA.includes(id) ? 'A' : 'B') === mt.winner;
        rating[id] += d[id];
        games[id] += 1;
        if (won) wins[id] += 1;
        streak[id] = won ? Math.max(streak[id], 0) + 1 : Math.min(streak[id], 0) - 1;
        history[id].push({ matchId: mt.id, at: mt.playedAt, rating: rating[id] });
      });
      deltas[mt.id] = d;
    });
    return { rating, games, wins, streak, history, deltas };
  }

  function sortMatches(matches) {
    return matches.slice().sort((a, b) => (a.playedAt < b.playedAt ? -1 : a.playedAt > b.playedAt ? 1 : 0));
  }

  /* ---------- Score entry ---------- */

  function winnerFromScore(a, b) {
    if (!hasScore(a, b) || a === b) return null;
    return a > b ? 'A' : 'B';
  }

  // Soft check: winner reaches gameTo and wins by 2; past gameTo only a 2-point lead ends it.
  function checkScore(a, b, gameTo) {
    if (!hasScore(a, b)) return { ok: true, msg: '' };
    if (a === b) return { ok: false, msg: 'Tỉ số đang hoà, chưa có đội thắng.' };
    const hi = Math.max(a, b), lo = Math.min(a, b);
    if (hi < gameTo) return { ok: false, msg: `Đội thắng chưa đủ ${gameTo} điểm.` };
    if (hi - lo < 2) return { ok: false, msg: 'Phải thắng cách 2 điểm.' };
    if (hi > gameTo && hi - lo !== 2) return { ok: false, msg: `Quá ${gameTo} điểm thì trận kết thúc ngay khi cách 2 điểm (vd ${hi}-${hi - 2}).` };
    return { ok: true, msg: '' };
  }

  /* ---------- Rotation queue ---------- */

  // Who should play next: fewest games this session first, then whoever has waited longest
  // (last match end, or arrival time if they have not played yet).
  function queueOrder(attendees, sessionMatches) {
    const played = {}, lastAt = {};
    attendees.forEach((a) => { played[a.id] = 0; lastAt[a.id] = a.at || ''; });
    sortMatches(sessionMatches).forEach((mt) => {
      mt.teamA.concat(mt.teamB).forEach((id) => {
        if (id in played) { played[id] += 1; lastAt[id] = mt.playedAt; }
      });
    });
    return attendees
      .map((a) => ({ id: a.id, played: played[a.id], lastAt: lastAt[a.id] }))
      .sort((x, y) => x.played - y.played || (x.lastAt < y.lastAt ? -1 : x.lastAt > y.lastAt ? 1 : 0));
  }

  // Best split of 4 players into 2 teams: closest average rating; on a tie avoid repeating
  // a partnership from the previous match.
  function balanceTeams(ids, rating, lastMatch) {
    if (ids.length !== 4) return { teamA: ids.slice(0, ids.length / 2), teamB: ids.slice(ids.length / 2) };
    const [a, b, c, d] = ids;
    const options = [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]];
    const lastPairs = lastMatch ? [lastMatch.teamA, lastMatch.teamB].filter((t) => t.length === 2).map(pairKey) : [];
    const r = (id) => rating[id] || 1000;
    let best = null;
    options.forEach(([tA, tB]) => {
      const diff = Math.abs(r(tA[0]) + r(tA[1]) - r(tB[0]) - r(tB[1]));
      const repeat = [tA, tB].filter((t) => lastPairs.includes(pairKey(t))).length;
      const score = diff + repeat * 50;
      if (!best || score < best.score) best = { score, teamA: tA, teamB: tB };
    });
    return { teamA: best.teamA, teamB: best.teamB };
  }

  function pairKey(t) { return t.slice().sort().join('|'); }

  function suggestNext(attendees, sessionMatches, rating, format) {
    const need = format === 'singles' ? 2 : 4;
    const order = queueOrder(attendees, sessionMatches);
    if (order.length < need) return null;
    const picked = order.slice(0, need).map((p) => p.id);
    const last = sortMatches(sessionMatches).pop();
    return balanceTeams(picked, rating, last);
  }

  /* ---------- Stats ---------- */

  // Win/loss record per member, optionally limited to a period (ISO strings, from inclusive,
  // to exclusive) and/or a format ('singles' | 'doubles').
  function recordStats(members, matches, opts) {
    const o = opts || {};
    const out = {};
    members.forEach((m) => {
      out[m.id] = { games: 0, wins: 0, losses: 0, winRate: 0, pointsFor: 0, pointsAgainst: 0,
        pointDiff: 0, streak: 0, bestStreak: 0, sessions: 0 };
    });
    const sessions = {};
    sortMatches(matches).forEach((mt) => {
      if (o.from && mt.playedAt < o.from) return;
      if (o.to && mt.playedAt >= o.to) return;
      if (o.format && mt.format !== o.format) return;
      if (!mt.winner) return;
      const scored = hasScore(mt.scoreA, mt.scoreB);
      mt.teamA.concat(mt.teamB).forEach((id) => {
        const r = out[id];
        if (!r) return;
        const side = mt.teamA.includes(id) ? 'A' : 'B';
        const won = side === mt.winner;
        r.games++;
        if (won) r.wins++; else r.losses++;
        if (scored) {
          r.pointsFor += side === 'A' ? mt.scoreA : mt.scoreB;
          r.pointsAgainst += side === 'A' ? mt.scoreB : mt.scoreA;
        }
        r.streak = won ? Math.max(r.streak, 0) + 1 : Math.min(r.streak, 0) - 1;
        r.bestStreak = Math.max(r.bestStreak, r.streak);
        if (mt.sessionId) (sessions[id] = sessions[id] || new Set()).add(mt.sessionId);
      });
    });
    Object.keys(out).forEach((id) => {
      const r = out[id];
      r.winRate = r.games ? r.wins / r.games : 0;
      r.pointDiff = r.pointsFor - r.pointsAgainst;
      r.sessions = sessions[id] ? sessions[id].size : 0;
    });
    return out;
  }

  // 'month' -> current month range, 'year' -> current year, otherwise all time.
  function periodRange(period, now) {
    const d = now ? new Date(now) : new Date();
    const pad = (n) => String(n).padStart(2, '0');
    if (period === 'month') {
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      return { from: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`, to: `${next.getFullYear()}-${pad(next.getMonth() + 1)}-01` };
    }
    if (period === 'year') return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear() + 1}-01-01` };
    return {};
  }

  function memberStats(id, matches, memberIds) {
    const partner = {}, rival = {};
    const bump = (map, k, won) => { map[k] = map[k] || { games: 0, wins: 0 }; map[k].games++; if (won) map[k].wins++; };
    matches.forEach((mt) => {
      const inA = mt.teamA.includes(id), inB = mt.teamB.includes(id);
      if (!inA && !inB) return;
      const mine = inA ? mt.teamA : mt.teamB, theirs = inA ? mt.teamB : mt.teamA;
      const won = mt.winner === (inA ? 'A' : 'B');
      mine.filter((x) => x !== id).forEach((p) => bump(partner, p, won));
      theirs.forEach((o) => bump(rival, o, won));
    });
    const valid = (k) => !memberIds || memberIds.includes(k);
    const bestPartner = Object.entries(partner).filter(([k]) => valid(k))
      .sort((x, y) => y[1].wins - x[1].wins || x[1].games - y[1].games)[0];
    const nemesis = Object.entries(rival).filter(([k]) => valid(k))
      .map(([k, v]) => [k, { games: v.games, losses: v.games - v.wins }])
      .filter(([, v]) => v.losses > 0)
      .sort((x, y) => y[1].losses - x[1].losses || x[1].games - y[1].games)[0];
    return {
      bestPartner: bestPartner && bestPartner[1].wins > 0 ? { id: bestPartner[0], ...bestPartner[1] } : null,
      nemesis: nemesis ? { id: nemesis[0], ...nemesis[1] } : null,
      partner, rival,
    };
  }

  // Head-to-head between two members when on opposite teams.
  function headToHead(a, b, matches) {
    let aWins = 0, bWins = 0;
    matches.forEach((mt) => {
      const aSide = mt.teamA.includes(a) ? 'A' : mt.teamB.includes(a) ? 'B' : null;
      const bSide = mt.teamA.includes(b) ? 'A' : mt.teamB.includes(b) ? 'B' : null;
      if (!aSide || !bSide || aSide === bSide) return;
      if (mt.winner === aSide) aWins++; else if (mt.winner === bSide) bWins++;
    });
    return { aWins, bWins };
  }

  // Rating gained or lost inside a period. history: computeRatings().history[id]; start: the
  // member's starting rating. No period -> change since the very first match.
  function ratingChange(history, start, range) {
    const r = range || {};
    if (!r.from) return history.length ? history[history.length - 1].rating - start : 0;
    const before = history.filter((x) => x.at < r.from).pop();
    const inside = history.filter((x) => x.at >= r.from && (!r.to || x.at < r.to)).pop();
    return inside ? inside.rating - (before ? before.rating : start) : 0;
  }

  // Dashboard highlights for a period: who played most, the longest current winning streak,
  // the best doubles pair (at least minPairGames together) and the most one-sided score.
  function highlights(members, matches, range, minPairGames) {
    const r = range || {}, minPair = minPairGames || 3;
    const ids = new Set(members.map((m) => m.id));
    const inRange = sortMatches(matches).filter((mt) => mt.winner && (!r.from || mt.playedAt >= r.from) && (!r.to || mt.playedAt < r.to));
    const rec = recordStats(members, inRange);
    const top = (key) => members.map((m) => ({ id: m.id, v: rec[m.id][key] }))
      .filter((x) => x.v > 0).sort((a, b) => b.v - a.v)[0] || null;
    const most = top('games'), hot = top('streak');
    const pairs = {};
    let biggest = null;
    inRange.forEach((mt) => {
      [['A', mt.teamA], ['B', mt.teamB]].forEach(([side, team]) => {
        if (team.length !== 2 || !team.every((id) => ids.has(id))) return;
        const k = pairKey(team);
        const p = pairs[k] = pairs[k] || { ids: team.slice().sort(), games: 0, wins: 0 };
        p.games++; if (mt.winner === side) p.wins++;
      });
      if (hasScore(mt.scoreA, mt.scoreB)) {
        const margin = Math.abs(mt.scoreA - mt.scoreB);
        if (!biggest || margin > biggest.margin) biggest = { match: mt, margin };
      }
    });
    const bestPair = Object.values(pairs).filter((p) => p.games >= minPair && p.wins > 0)
      .sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games)[0] || null;
    return {
      matches: inRange.length,
      mostGames: most && { id: most.id, games: most.v },
      hotStreak: hot && hot.v >= 2 ? { id: hot.id, streak: hot.v } : null,
      bestPair: bestPair && { ids: bestPair.ids, games: bestPair.games, wins: bestPair.wins, winRate: bestPair.wins / bestPair.games },
      biggestWin: biggest,
    };
  }

  // Standings for one session: win rate, then wins, then point difference. Players level on all
  // three share a place (1, 2, 2, 4). deltas: computeRatings().deltas, for the Elo moved this session.
  function sessionStandings(members, sessionMatches, deltas) {
    const rec = recordStats(members, sessionMatches);
    const rows = members.filter((m) => rec[m.id].games).map((m) => {
      const r = rec[m.id];
      const elo = sessionMatches.reduce((t, mt) => t + (((deltas || {})[mt.id] || {})[m.id] || 0), 0);
      return { id: m.id, games: r.games, wins: r.wins, losses: r.losses, winRate: r.winRate, pointDiff: r.pointDiff, elo };
    });
    const same = (a, b) => a.winRate === b.winRate && a.wins === b.wins && a.pointDiff === b.pointDiff;
    rows.sort((a, b) => b.winRate - a.winRate || b.wins - a.wins || b.pointDiff - a.pointDiff || b.elo - a.elo);
    rows.forEach((r, i) => {
      r.place = i && same(r, rows[i - 1]) ? rows[i - 1].place : i + 1;
    });
    rows.forEach((r) => { r.tied = rows.some((o) => o !== r && o.place === r.place); });
    return rows;
  }

  /* ---------- Money ---------- */

  // Equal split, rounded up to the next 1,000 VND so the booker never ends up short.
  function sharePerPerson(total, count) {
    if (!count || !total) return 0;
    return Math.ceil(total / count / 1000) * 1000;
  }

  function stripAccents(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  }

  // dateIso 'YYYY-MM-DD' -> 'PICK 28-11 Tuna'
  function transferNote(dateIso, payerName) {
    const [, m, d] = String(dateIso).split('-');
    return stripAccents(`PICK ${d}-${m} ${payerName}`).replace(/[^A-Za-z0-9 -]/g, '').slice(0, 50);
  }

  function vietqrUrl(bank, amount, note) {
    if (!bank || !bank.bin || !bank.account) return '';
    const q = new URLSearchParams({ amount: String(amount), addInfo: note, accountName: stripAccents(bank.name || '').toUpperCase() });
    return `https://img.vietqr.io/image/${encodeURIComponent(bank.bin)}-${encodeURIComponent(bank.account)}-compact2.png?${q}`;
  }

  function formatVnd(n) {
    return Math.round(n).toLocaleString('vi-VN') + 'đ';
  }

  const BANKS = [
    ['970436', 'Vietcombank'], ['970407', 'Techcombank'], ['970422', 'MB Bank'], ['970418', 'BIDV'],
    ['970415', 'VietinBank'], ['970405', 'Agribank'], ['970416', 'ACB'], ['970432', 'VPBank'],
    ['970423', 'TPBank'], ['970403', 'Sacombank'], ['970437', 'HDBank'], ['970441', 'VIB'],
    ['970443', 'SHB'], ['970426', 'MSB'], ['970448', 'OCB'], ['970454', 'Bản Việt'],
  ];

  const api = {
    START_RATING, LEVEL_LABEL, DEFAULT_SETTINGS, BANKS,
    expected, marginMultiplier, computeRatings, sortMatches,
    winnerFromScore, checkScore, hasScore,
    queueOrder, balanceTeams, suggestNext,
    memberStats, headToHead, recordStats, periodRange, ratingChange, highlights, sessionStandings,
    sharePerPerson, stripAccents, transferNote, vietqrUrl, formatVnd,
  };
  root.PB = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
