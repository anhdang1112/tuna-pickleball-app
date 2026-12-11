/* Converts between the app's in-memory database and Supabase table rows, and works out which
   rows changed. Pure functions: used by store.js in the browser and by Node tests. */
(function (root) {
  'use strict';

  // Write order (parents first). Deletes run in reverse.
  const TABLES = [
    { name: 'groups', key: ['id'] },
    { name: 'members', key: ['id'] },
    { name: 'sessions', key: ['id'] },
    { name: 'session_attendees', key: ['session_id', 'member_id'] },
    { name: 'expenses', key: ['id'] },
    { name: 'matches', key: ['id'] },
    { name: 'match_players', key: ['match_id', 'member_id'] },
  ];

  const keyOf = (t, row) => t.key.map((k) => row[k]).join('|');

  function flatten(db) {
    const gid = db.group.id;
    const out = {};
    TABLES.forEach((t) => { out[t.name] = {}; });
    const put = (name, row) => { out[name][keyOf(TABLES.find((t) => t.name === name), row)] = row; };

    put('groups', { id: gid, name: db.group.name, settings: db.settings });
    db.members.forEach((m) => put('members', {
      id: m.id, group_id: gid, user_id: m.userId || null, name: m.name, role: m.role || 'member', level: m.level,
      bank_bin: (m.bank && m.bank.bin) || null, bank_account: (m.bank && m.bank.account) || null,
      bank_name: (m.bank && m.bank.name) || null, active: m.active !== false, avatar: m.avatar || null, guest: !!m.guest,
    }));
    db.sessions.forEach((s) => {
      put('sessions', { id: s.id, group_id: gid, play_date: s.date, venue: s.venue || null, outdoor: !!s.outdoor, booker_id: s.bookerId || null,
        closed_at: s.closedAt || null, closed_by: s.closedBy || null });
      s.attendees.forEach((a) => put('session_attendees', {
        session_id: s.id, member_id: a.id, group_id: gid, arrived_at: a.at, paid_at: (s.paid && s.paid[a.id]) || null,
      }));
      s.expenses.forEach((e) => put('expenses', {
        id: e.id, session_id: s.id, group_id: gid, label: e.label || '', amount: Math.max(0, Math.round(Number(e.amount) || 0)),
      }));
    });
    db.matches.forEach((m) => {
      put('matches', {
        id: m.id, group_id: gid, session_id: m.sessionId, format: m.format, score_a: m.scoreA || 0, score_b: m.scoreB || 0,
        game_to: m.gameTo || 11, winner: m.winner, played_at: m.playedAt,
      });
      [['A', m.teamA], ['B', m.teamB]].forEach(([team, ids]) => ids.forEach((id, slot) => put('match_players', {
        match_id: m.id, member_id: id, group_id: gid, team, slot,
      })));
    });
    return out;
  }

  // r: { group, members, sessions, session_attendees, expenses, matches, match_players } as returned by Supabase.
  function hydrate(r, defaults) {
    const g = r.group;
    const db = {
      version: 1,
      group: { id: g.id, name: g.name, inviteCode: g.invite_code },
      settings: Object.assign({}, defaults || {}, g.settings || {}),
      members: r.members.slice().sort(byCreated).map((m) => ({
        id: m.id, name: m.name, level: m.level, active: m.active !== false, role: m.role, userId: m.user_id || null,
        bank: { bin: m.bank_bin || '', account: m.bank_account || '', name: m.bank_name || '' }, avatar: m.avatar || '', guest: !!m.guest,
      })),
      sessions: [], matches: [],
    };
    const bySession = {};
    r.sessions.slice().sort(byCreated).forEach((x) => {
      const s = { id: x.id, date: x.play_date, venue: x.venue || '', outdoor: !!x.outdoor, bookerId: x.booker_id || '',
        closedAt: x.closed_at || null, closedBy: x.closed_by || null, attendees: [], expenses: [], paid: {} };
      bySession[x.id] = s; db.sessions.push(s);
    });
    r.session_attendees.slice().sort((a, b) => cmp(a.arrived_at, b.arrived_at)).forEach((a) => {
      const s = bySession[a.session_id]; if (!s) return;
      s.attendees.push({ id: a.member_id, at: trimTime(a.arrived_at) });
      if (a.paid_at) s.paid[a.member_id] = a.paid_at;
    });
    r.expenses.slice().sort(byCreated).forEach((e) => {
      const s = bySession[e.session_id]; if (s) s.expenses.push({ id: e.id, label: e.label, amount: e.amount });
    });
    const byMatch = {};
    r.matches.forEach((m) => {
      const x = { id: m.id, sessionId: m.session_id, format: m.format, teamA: [], teamB: [], scoreA: m.score_a || 0,
        scoreB: m.score_b || 0, gameTo: m.game_to, winner: m.winner, playedAt: trimTime(m.played_at) };
      byMatch[m.id] = x; db.matches.push(x);
    });
    r.match_players.slice().sort((a, b) => a.slot - b.slot).forEach((p) => {
      const m = byMatch[p.match_id]; if (m) (p.team === 'A' ? m.teamA : m.teamB).push(p.member_id);
    });
    return db;
  }

  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function byCreated(a, b) { return cmp(a.created_at || '', b.created_at || ''); }
  // Postgres returns '2026-11-28T08:20:00' (maybe with fractions); the app uses whole seconds.
  function trimTime(t) { return String(t || '').slice(0, 19); }

  function diff(prev, next) {
    const out = { inserts: {}, updates: {}, deletes: {} };
    TABLES.forEach((t) => {
      const p = prev[t.name] || {}, n = next[t.name] || {};
      const ins = [], upd = [], del = [];
      Object.keys(n).forEach((k) => {
        if (!(k in p)) ins.push(n[k]);
        else if (JSON.stringify(p[k]) !== JSON.stringify(n[k])) upd.push(n[k]);
      });
      Object.keys(p).forEach((k) => { if (!(k in n)) del.push(p[k]); });
      if (ins.length) out.inserts[t.name] = ins;
      if (upd.length) out.updates[t.name] = upd;
      if (del.length) out.deletes[t.name] = del;
    });
    return out;
  }

  function isEmpty(d) {
    return !Object.keys(d.inserts).length && !Object.keys(d.updates).length && !Object.keys(d.deletes).length;
  }

  const api = { TABLES, flatten, hydrate, diff, isEmpty };
  root.Sync = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
