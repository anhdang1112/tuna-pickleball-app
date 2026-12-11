/* Data layer. Two modes:
   - local:  config.js is empty -> data stays in this browser (localStorage).
   - remote: config.js has the Supabase URL + anon key -> sign-in, shared group data, live updates.
   Screens keep one in-memory db object either way and call Store.save(db) after each change;
   in remote mode the changed rows are worked out (sync.js) and written in the background. */
(function (root) {
  'use strict';
  const KEY = 'pickleball-group-v1';
  const GROUP_KEY = 'pickleball-group-id';
  const cfg = root.PB_CONFIG || {};
  const wantsRemote = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

  let sb = null, gid = null, snapshot = null, handlers = {};
  let queue = Promise.resolve(), pending = 0, reloadTimer = null;
  const api = { mode: wantsRemote ? 'remote' : 'local', me: null, KEY };

  /* ---------- shared ---------- */
  function uid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  function empty() {
    return { version: 1, group: { id: uid(), name: 'Pickleball Group' }, settings: Object.assign({}, root.PB.DEFAULT_SETTINGS),
      members: [], sessions: [], matches: [] };
  }

  function loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.version === 1) { raw.settings = Object.assign({}, root.PB.DEFAULT_SETTINGS, raw.settings); return raw; }
    } catch (e) { /* fresh database below */ }
    return empty();
  }

  function saveLocal(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; }
  }

  // Data left in this browser from before the group went online (offered for upload by an admin).
  function localLeftovers() {
    const d = loadLocal();
    return d.members.length || d.matches.length ? d : null;
  }

  /* ---------- start-up ---------- */
  // Returns { state: 'ready', db } | { state: 'login' } | { state: 'nogroup', user } | { state: 'join', code, info }
  //       | { state: 'pending', requests } (waiting for an admin to approve a join request)
  async function start(h) {
    handlers = h || {};
    if (!wantsRemote) return { state: 'ready', db: loadLocal() };
    if (!root.supabase) throw new Error('Could not load the Supabase library – check your connection and reopen the app.');
    sb = sb || root.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (!data.session) return { state: 'login' };
    if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + location.search);
    return enter(data.session.user);
  }

  async function enter(user) {
    const mine = check(await sb.from('members').select('id, group_id, role, name').eq('user_id', user.id));
    const code = new URLSearchParams(location.search).get('join');
    if (code) {
      const info = check(await sb.rpc('join_info', { p_code: code }));
      if (!info) throw new Error('This invite link is wrong or has changed. Ask your group admin for a new one.');
      if (!mine.some((m) => m.group_id === info.group_id)) {
        const waiting = (await myRequests()).filter((r) => r.group_id === info.group_id);
        if (waiting.length) return { state: 'pending', user, requests: waiting, code };
        return { state: 'join', user, code, info };
      }
      localStorage.setItem(GROUP_KEY, info.group_id);
      history.replaceState(null, '', location.pathname);
    }
    const pendingReqs = await myRequests();
    if (!mine.length) return pendingReqs.length ? { state: 'pending', user, requests: pendingReqs } : { state: 'nogroup', user };
    const pick = mine.find((m) => m.group_id === localStorage.getItem(GROUP_KEY)) || mine[0];
    gid = pick.group_id;
    // Every group this account plays in (one person can be in several), for the group switcher.
    const names = check(await sb.from('groups').select('id, name').in('id', mine.map((m) => m.group_id)));
    const groups = mine.map((m) => ({ id: m.group_id, role: m.role, name: (names.find((g) => g.id === m.group_id) || {}).name || 'Group' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    localStorage.setItem(GROUP_KEY, gid);
    api.me = { userId: user.id, email: user.email, memberId: pick.id, role: pick.role, groupId: gid, groups, pending: pendingReqs };
    const db = await fetchAll();
    subscribe();
    return { state: 'ready', db };
  }

  function check(res) {
    if (res.error) throw new Error(res.error.message || String(res.error));
    return res.data;
  }

  async function fetchAll() {
    const q = (t) => sb.from(t).select('*').eq('group_id', gid);
    const [group, members, sessions, attendees, expenses, matches, players, requests] = await Promise.all([
      sb.from('groups').select('*').eq('id', gid).single(), q('members'), q('sessions'), q('session_attendees'),
      q('expenses'), q('matches'), q('match_players'), q('join_requests').order('created_at'),
    ]);
    const db = root.Sync.hydrate({
      group: check(group), members: check(members), sessions: check(sessions), session_attendees: check(attendees),
      expenses: check(expenses), matches: check(matches), match_players: check(players),
    }, root.PB.DEFAULT_SETTINGS);
    const meRow = db.members.find((m) => m.userId === api.me.userId);
    if (meRow) { api.me.memberId = meRow.id; api.me.role = meRow.role; }
    snapshot = root.Sync.flatten(db);
    // Join requests are only visible to admins; they are not part of the synced data.
    db.joinRequests = (requests.data || []).map((r) => ({ id: r.id, memberId: r.member_id, newName: r.new_name, email: r.email, at: r.created_at }));
    return db;
  }

  /* ---------- saving ---------- */
  function save(db) {
    if (api.mode === 'local') return saveLocal(db);
    const next = root.Sync.flatten(db);
    pending++;
    queue = queue.then(() => push(next))
      .catch((err) => { if (handlers.onError) handlers.onError(err); })
      .finally(() => { pending--; });
    return true;
  }

  async function push(next) {
    const d = root.Sync.diff(snapshot, next);
    if (root.Sync.isEmpty(d)) return;
    for (const t of root.Sync.TABLES) {
      if (d.inserts[t.name]) check(await sb.from(t.name).insert(d.inserts[t.name]));
      for (const row of d.updates[t.name] || []) {
        let q = sb.from(t.name).update(row);
        t.key.forEach((k) => { q = q.eq(k, row[k]); });
        if (!check(await q.select()).length) throw new Error('You do not have permission to change this');
      }
    }
    for (const t of root.Sync.TABLES.slice().reverse()) {
      for (const row of d.deletes[t.name] || []) {
        let q = sb.from(t.name).delete();
        t.key.forEach((k) => { q = q.eq(k, row[k]); });
        if (!check(await q.select()).length) throw new Error('You do not have permission to delete this');
      }
    }
    snapshot = next;
  }

  // Fresh copy from the server (after an error, or when someone else changed something).
  async function reload() {
    await queue;
    return fetchAll();
  }

  function subscribe() {
    sb.channel('group-' + gid)
      .on('postgres_changes', { event: '*', schema: 'public' }, scheduleReload)
      .subscribe();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleReload(); });
  }

  function scheduleReload() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(async () => {
      if (pending) { scheduleReload(); return; }
      try { const db = await reload(); if (handlers.onRemote) handlers.onRemote(db); } catch (e) { /* try again on next change */ }
    }, 500);
  }

  /* ---------- sign-in and groups ---------- */
  const here = () => location.origin + location.pathname + location.search;

  async function signInGoogle() {
    check(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here() } }));
  }
  async function signInEmail(email) {
    check(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: here() } }));
  }
  // The 6-digit code from the same email (needs {{ .Token }} in the Magic Link email template).
  async function verifyCode(email, token) {
    check(await sb.auth.verifyOtp({ email, token, type: 'email' }));
  }
  async function signOut() {
    await sb.auth.signOut();
    location.replace(location.pathname);
  }
  async function createGroup(groupName, myName) {
    const g = check(await sb.rpc('create_group', { p_group_name: groupName, p_my_name: myName }));
    localStorage.setItem(GROUP_KEY, g);
    location.replace(location.pathname);
  }
  // Open another of my groups (full reload so live updates follow the new group).
  function switchGroup(id) {
    localStorage.setItem(GROUP_KEY, id);
    location.replace(location.pathname);
  }
  // Ask to join (an admin approves). Already a member -> straight in.
  async function requestJoin(code, memberId, newName) {
    const res = check(await sb.rpc('request_join', { p_code: code, p_member_id: memberId || null, p_new_name: newName || null }));
    if (res === 'member') { location.replace(location.pathname + '?join=' + encodeURIComponent(code)); return 'member'; }
    return res;
  }
  async function myRequests() {
    const res = await sb.rpc('my_join_requests');
    return res.error ? [] : res.data || [];
  }
  async function cancelRequest(id) {
    check(await sb.from('join_requests').delete().eq('id', id));
  }
  // Deleting a session runs on the server (it also removes costs a member could not delete row by row).
  async function deleteSession(id) {
    await queue;
    check(await sb.rpc('delete_session', { p_id: id }));
    return fetchAll();
  }
  // Admin side.
  async function approveRequest(id) {
    check(await sb.rpc('approve_request', { p_id: id }));
  }
  async function declineRequest(id) {
    if (!check(await sb.from('join_requests').delete().eq('id', id).select()).length) throw new Error('This request no longer exists');
  }
  // Invite links always point at the public site, even when the app is opened from localhost.
  function inviteLink(db) {
    const pub = (root.PB_CONFIG && root.PB_CONFIG.publicUrl) || '';
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const base = pub && local ? pub.replace(/\/+$/, '') + '/' : location.origin + location.pathname;
    return base + '?join=' + encodeURIComponent(db.group.inviteCode || '');
  }

  // Copy this browser's local data into the online group with fresh ids. A local member with the
  // same name as an existing group member is merged into that member.
  function mergeLocal(db, local) {
    const idMap = {};
    const byName = {};
    db.members.forEach((m) => { byName[m.name.trim().toLowerCase()] = m.id; });
    local.members.forEach((m) => {
      const same = byName[m.name.trim().toLowerCase()];
      if (same) { idMap[m.id] = same; return; }
      idMap[m.id] = uid();
      db.members.push(Object.assign({}, m, { id: idMap[m.id], userId: null, role: 'member' }));
    });
    const sMap = {};
    local.sessions.forEach((s) => {
      sMap[s.id] = uid();
      const paid = {};
      Object.keys(s.paid || {}).forEach((k) => { if (idMap[k]) paid[idMap[k]] = s.paid[k]; });
      db.sessions.push({ id: sMap[s.id], date: s.date, venue: s.venue, outdoor: s.outdoor, bookerId: idMap[s.bookerId] || '',
        attendees: s.attendees.filter((a) => idMap[a.id]).map((a) => ({ id: idMap[a.id], at: a.at })),
        expenses: s.expenses.map((e) => ({ id: uid(), label: e.label, amount: e.amount })), paid });
    });
    local.matches.forEach((m) => {
      if (!sMap[m.sessionId]) return;
      db.matches.push(Object.assign({}, m, { id: uid(), sessionId: sMap[m.sessionId],
        teamA: m.teamA.map((x) => idMap[x]), teamB: m.teamB.map((x) => idMap[x]) }));
    });
    return db;
  }

  function forgetLocal() { localStorage.removeItem(KEY); }

  function importJson(text) {
    const db = JSON.parse(text);
    if (!db || db.version !== 1 || !Array.isArray(db.members) || !Array.isArray(db.matches)) throw new Error('This file is not a valid backup');
    saveLocal(db);
    return db;
  }

  Object.assign(api, {
    start, save, reload, empty, uid, importJson, localLeftovers, mergeLocal, forgetLocal,
    signInGoogle, signInEmail, verifyCode, signOut, createGroup, switchGroup, requestJoin, myRequests, deleteSession, cancelRequest, approveRequest, declineRequest, inviteLink,
    load: loadLocal,
  });
  root.Store = api;
})(globalThis);
