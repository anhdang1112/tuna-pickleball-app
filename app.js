/* Pickleball group app - screens. All data access goes through window.Store, all rules
   (Elo, queue, money) live in logic.js. */
(function () {
  'use strict';
  const PB = window.PB, Store = window.Store;
  // Translation (i18n.js): t(key) and the L tag give the text in the chosen language; the English text is the key.
  const { t, L } = window.I18N;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const ddmm = (iso) => { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; };
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(Math.round(n));
  const pct = (x) => Math.round(x * 100) + '%';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthYear = (i, y) => t('{0} {1}', t(MONTHS[i]), y); // "December 2026" / "Tháng 12/2026"
  // "3 matches" – the words are passed already translated, e.g. cnt(n, t('match'), t('matches')).
  const cnt = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const wl = (w, l) => L`${w}W – ${l}L`;
  const streakText = (n) => (n > 0 ? L`W${n}` : n < 0 ? L`L${-n}` : '–'); // W3 = 3 wins in a row

  let db = null;
  let gate = { state: 'loading' }; // login / nogroup / join / error screens before the app itself
  const remote = Store.mode === 'remote';
  const ui = { tab: (() => { try { const v = sessionStorage.getItem('kk-open-tab'); sessionStorage.removeItem('kk-open-tab'); return v || 'session'; } catch (_) { return 'session'; } })(), sessionId: null, sub: 'matches', period: 'month', offset: 0, sort: 'rating', form: null, modal: null };
  let calc = null, bdg = null;

  /* ---------- helpers ---------- */
  const member = (id) => db.members.find((m) => m.id === id);
  // Guests play, pay and move other players' ratings, but are kept off rankings, highlights and badges.
  const isGuest = (id) => !!(member(id) || {}).guest;
  const guestTag = () => ` <span class="tag mini guest">${t('Guest')}</span>`;
  const nameOf = (id) => (member(id) || { name: '?' }).name;
  const session = (id) => db.sessions.find((s) => s.id === id);
  const sessionMatches = (sid) => db.matches.filter((m) => m.sessionId === sid);
  const sessionTotal = (s) => s.expenses.reduce((t, e) => t + (Number(e.amount) || 0), 0);
  const teamText = (ids) => ids.map((id) => esc(nameOf(id))).join(' & ');
  // Permissions (everything is allowed in local mode). The database enforces the same rules.
  const me = () => Store.me;
  const isAdmin = () => !remote || (me() && me().role === 'admin');
  const isMe = (id) => !!(me() && me().memberId === id);
  const canMoney = (s) => isAdmin() || isMe(s.bookerId);
  const canEditMember = (m) => isAdmin() || isMe(m.id);
  // A closed session is read-only for everyone; the database enforces it too.
  const isClosed = (s) => !!(s && s.closedAt);
  const canClose = (s) => isAdmin() || isMe(s.bookerId);
  const openSession = () => { const s = ui.sessionId && session(ui.sessionId); return s && !isClosed(s) ? s : null; };

  // Line icons (stroke follows the text colour).
  const svg = (d, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    chevDown: svg('<path d="M7 10l5 5 5-5"/>'),
    pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    people: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14c1.6.6 2.7 2.2 3 5"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    coin: svg('<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.9-1.6-1.3-2.8-1.3-1.6 0-2.7.8-2.7 2s1 1.7 2.7 2.1 2.9.9 2.9 2.2-1.2 2.1-2.9 2.1c-1.3 0-2.4-.5-3-1.4M12 6.3v1.6M12 16.3v1.4"/>'),
    chart: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    check: svg('<path d="M5 12.5l4.2 4.2L19 7"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>'),
    paddle: svg('<ellipse cx="10" cy="9" rx="5.6" ry="6.2" transform="rotate(-40 10 9)"/><path d="M13.6 13.4l5.4 5.4"/><circle cx="18.5" cy="5.5" r="2"/>', 'ic art'),
    paddleSm: svg('<ellipse cx="10" cy="9" rx="5.6" ry="6.2" transform="rotate(-40 10 9)"/><path d="M13.6 13.4l5.4 5.4"/>'),
  };

  // Round avatar. Each player can pick an icon and a colour (member.avatar = "icon|colour index");
  // otherwise it is their initial in a colour fixed by their id, so it never changes with rank.
  const AV = [['#e3edfa', '#2b5a8a'], ['#ece6fa', '#5a4494'], ['#fbefd6', '#80600f'], ['#dff1e6', '#2c6643'], ['#fce7df', '#94462a'], ['#e7ece6', '#4b574e'],
    ['#fde2e4', '#9b2c3b'], ['#dff3f2', '#1d6b6b'], ['#0f3d2e', '#c8f04a'], ['#18261f', '#f4c542']];
  // Two groups of emoji: Cool and Cute. Every icon from the first list is still here, so old picks keep working.
  const AV_SETS = [
    ['Cool', ['😎', '🦸‍♂️', '🧙‍♂️', '🤴', '👨‍🚀', '🤠', '🤖', '👻', '🦁', '🐯', '🐺', '🦊', '🦅', '🐉', '🦈', '🦍', '🦖', '🐙', '🐵', '🐢', '🔥', '⚡', '🚀', '👑', '💎', '🌶️', '🏓', '🎾']],
    ['Cute', ['👸', '🧚‍♀️', '🦸‍♀️', '🧙‍♀️', '🧜‍♀️', '🦄', '🐱', '🐰', '🐼', '🐨', '🐹', '🐥', '🐸', '🐝', '🦋', '🌸', '🌷', '🌻', '🍀', '💖', '🌟', '🌈', '🍓', '🍉', '🧁', '🍭', '🎀']],
  ];
  const AV_ICONS = AV_SETS.flatMap((x) => x[1]);
  // Picks saved during the short-lived 3D icon set (file names) map back to the matching emoji.
  const AV_3D = { sunglasses: '😎', ninja: '🦸‍♂️', hero: '🦸‍♂️', mage: '🧙‍♂️', prince: '🤴', astronaut: '👨‍🚀', cowboy: '🤠', robot: '🤖', lion: '🦁', tiger: '🐯', wolf: '🐺', fox: '🦊', eagle: '🦅', dragon: '🐉', shark: '🦈', gorilla: '🦍', octopus: '🐙', fire: '🔥', bolt: '⚡', rocket: '🚀', crown: '👑', gem: '💎', pingpong: '🏓',
    princess: '👸', fairy: '🧚‍♀️', heroine: '🦸‍♀️', witch: '🧙‍♀️', unicorn: '🦄', cat: '🐱', rabbit: '🐰', panda: '🐼', koala: '🐨', hamster: '🐹', chick: '🐥', frog: '🐸', butterfly: '🦋', blossom: '🌸', tulip: '🌷', sunflower: '🌻', clover: '🍀', heart: '💖', star: '🌟', strawberry: '🍓', cupcake: '🧁', bubbletea: '🧁', ribbon: '🎀' };
  function parseAvatar(a) {
    const [raw, c] = String(a || '').split('|');
    const icon = AV_3D[raw] || raw;
    const color = c === '' || c == null || !AV[+c] ? null : +c;
    return { icon: AV_ICONS.includes(icon) ? icon : '', color };
  }
  function avatarLook(id) {
    const m = member(id), pick = parseAvatar(m && m.avatar);
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
    const [bg, fg] = AV[pick.color != null ? pick.color : Math.abs(h) % 6];
    return { bg, fg, icon: pick.icon, text: pick.icon || (nameOf(id).trim()[0] || '?').toUpperCase() };
  }
  function avatar(id, size = '') {
    const a = avatarLook(id);
    return `<span class="av ${size} ${a.icon ? 'emo' : ''}" style="background:${a.bg};color:${a.fg}">${esc(a.text)}</span>`;
  }

  const myGroups = () => (remote && me() && me().groups) || [];
  // Tapping the group name opens the group sheet: rename it (admins) and, online, switch or create groups.
  const pageHead = (extra = '') => `<div class="page-head">${extra}<div class="eyebrow">${t('Group')}</div>${remote || isAdmin()
    ? `<button class="group-pick" data-act="groups" aria-label="${remote ? t('Switch or create group') : t('Rename group')}"><span class="gp-text"><h1>${esc(db.group.name)}</h1><small>${remote ? (myGroups().length > 1 ? L`Tap to switch group · ${myGroups().length} groups` : t('Tap to switch or create a group')) : t('Tap to rename')}</small></span><span class="gp-btn">${remote ? ICON.chevDown : ICON.pencil}</span></button>`
    : `<h1>${esc(db.group.name)}</h1>`}</div>`;

  function commit(msg) {
    if (!Store.save(db)) toast(t('Could not save: storage is full or blocked'));
    else if (msg) toast(msg);
    render();
  }

  // Messages from store.js / the database arrive in English: I18N.tr translates the known ones.
  function toast(msg) {
    const box = $('#toast');
    box.textContent = I18N.tr(String(msg)); box.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { box.hidden = true; }, 2200);
  }

  /* ---------- render ---------- */
  // Four tabs. Settings opens from the ⚙ on the Personal tab, so that tab stays lit there.
  const TAB_LABELS = { session: () => t('Sessions'), dash: () => t('Dashboard'), members: () => t('Members'), me: () => t('Me') };
  const navTab = () => (ui.tab === 'settings' ? 'me' : ui.tab);
  function render() {
    document.documentElement.lang = I18N.lang;
    document.querySelectorAll('#tabs button').forEach((b) => { const s = b.querySelector(':scope > span:not(.tab-av)'); if (s && TAB_LABELS[b.dataset.tab]) s.textContent = TAB_LABELS[b.dataset.tab](); });
    $('#tabs').setAttribute('aria-label', t('Main navigation'));
    $('#lang-dd').innerHTML = langDropdown();
    document.body.classList.toggle('gated', !!gate);
    if (gate) { $('#view').innerHTML = viewGate(); renderModal(); return; }
    calc = PB.computeRatings(db.members, db.matches);
    bdg = PB.badges(db.members, db.matches, db.sessions, calc);
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === navTab()));
    // The Personal tab shows the player's own avatar once we know who they are.
    const mineId = myId(), tabAv = $('#tabs .tab-av');
    if (tabAv) { tabAv.innerHTML = mineId ? avatar(mineId, 'sm') : ''; $('#tabs [data-tab="me"]').classList.toggle('has-av', !!mineId); }
    const reqs = isAdmin() ? (db.joinRequests || []).length : 0;
    $('#tabs [data-tab="members"]').dataset.dot = reqs ? String(reqs) : '';
    document.title = db.group.name + ' · Kitchen King';
    const views = { session: viewSession, me: viewMe, dash: viewDashboard, members: viewMembers, settings: viewSettings };
    $('#view').innerHTML = views[ui.tab]();
    renderModal();
  }

  // While a popup is open the page behind it must not scroll. Fixing the body in place (and restoring
  // the scroll position afterwards) is the way that also works in iPhone Safari.
  let lockedY = null;
  function lockScroll(on) {
    const b = document.body.style;
    if (on && lockedY === null) {
      lockedY = scrollY;
      Object.assign(b, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0', width: '100%' });
    } else if (!on && lockedY !== null) {
      const y = lockedY; lockedY = null;
      Object.assign(b, { position: '', top: '', left: '', right: '', width: '' });
      scrollTo(0, y);
    }
  }
  function renderModal() {
    const box = $('#modal');
    if (!ui.modal || gate) { box.hidden = true; box.innerHTML = ''; lockScroll(false); return; }
    lockScroll(true);
    const views = { install: viewInstall, record: viewRecord, qr: viewQr, member: viewMemberForm, player: viewPlayer, share: viewShare, groups: viewGroups, 'new-group': viewNewGroup, 'new-session': viewNewSession };
    const prev = box.querySelector('.sheet');
    const keep = prev && !box.hidden && prev.dataset.type === ui.modal.type ? prev.scrollTop : 0;
    box.innerHTML = `<div data-type="${ui.modal.type}" class="sheet ${ui.modal.type === 'record' ? 'page' : ''}">${views[ui.modal.type]()}</div>`;
    box.hidden = false;
    box.querySelector('.sheet').scrollTop = keep;
  }

  /* ---------- Session tab ---------- */
  function viewSession() {
    const s = ui.sessionId && session(ui.sessionId);
    if (!s) return viewSessionList();
    const ms = sessionMatches(s.id);
    const sub = (k, label) => `<button class="seg ${ui.sub === k ? 'on' : ''}" data-act="sub" data-v="${k}">${label}</button>`;
    const body = ui.sub === 'people' ? viewAttendance(s) : ui.sub === 'money' ? viewMoney(s) : ui.sub === 'rank' ? viewSummary(s, ms) : viewMatches(s, ms);
    const closed = isClosed(s), dis = closed ? 'disabled' : '';
    const lock = closed ? `<div class="card locked">
        <span class="lock-ic">🔒</span><div class="grow"><b>${t('Session closed')}</b>
        <small>${ddmm(s.closedAt.slice(0, 10)).slice(0, 5)} ${new Date(s.closedAt).toTimeString().slice(0, 5)}${s.closedBy ? ' · ' + esc(nameOf(s.closedBy)) : ''} · ${t('no more changes')}</small></div>
        ${isAdmin() ? `<button class="btn small" data-act="reopen">${t('Reopen')}</button>` : ''}</div>` : '';
    return `
      <button class="link" data-act="back">‹ ${t('All sessions')}</button>
      ${lock}
      <div class="card row wrap">
        <label class="grow">${t('Date')}<input type="date" data-f="s.date" value="${esc(s.date)}" ${dis}></label>
        <label class="grow">${t('Venue')}<input data-f="s.venue" value="${esc(s.venue)}" placeholder="${t('e.g. Cau Giay Court')}" ${dis}></label>
      </div>
      <div class="segs seg-group sub4">${sub('people', L`Players (${s.attendees.length})`)}${sub('matches', L`Matches (${ms.length})`)}${sub('rank', t('Summary'))}${sub('money', t('Costs'))}</div>
      ${body}
      ${!closed && canDeleteSession(s, ms) ? `<div class="del-session"><button class="btn danger-ghost" data-act="del-session">🗑 ${t('Delete this session')}</button>
        <small class="muted">${ms.length || s.attendees.length ? t('Removes its players, matches and costs. Ratings are recalculated.') : t('Created by mistake? This one is empty, so it is safe to delete.')}</small></div>` : ''}`;
  }

  // Admins delete any open session; others only an empty one (no players, no matches).
  function canDeleteSession(s, ms) {
    return isAdmin() || (!ms.length && !s.attendees.length);
  }

  // What must be true before a session can be closed.
  function closeChecks(s, ms) {
    const total = sessionTotal(s), unpaid = unpaidIds(s);
    return [
      { ok: ms.length > 0, label: ms.length ? (ms.length === 1 ? L`${ms.length} match recorded` : L`${ms.length} matches recorded`) : t('No matches recorded yet') },
      { ok: total > 0, label: total ? L`Costs: ${PB.formatVnd(total)}` : t('No costs entered yet') },
      { ok: !!total && !unpaid.length, label: !total ? t('Share per player not calculated yet') : unpaid.length ? L`${unpaid.length} still to pay: ${unpaid.map((id) => esc(nameOf(id))).join(', ')}` : t('Everyone has paid') },
    ];
  }

  // Badges first earned in this session: [{ id, badge }]
  function newBadges(s) {
    const out = [];
    db.members.filter((m) => !m.guest).forEach((m) => PB.BADGES.forEach((b) => {
      const e = bdg.earned[m.id][b.key];
      if (e && e.sessionId === s.id) out.push({ id: m.id, badge: b });
    }));
    return out;
  }

  function viewSummary(s, ms) {
    const total = sessionTotal(s), people = s.attendees.length;
    const stat = (label, v) => `<div><small>${label}</small><b>${v}</b></div>`;
    const head = `<div class="card sum">
      <div class="sum-stats">${stat(t('Matches'), ms.length)}${stat(t('Players'), people)}${stat(t('Total'), total ? PB.formatVnd(total) : '–')}${stat(t('Per player'), total ? PB.formatVnd(PB.sharePerPerson(total, people)) : '–')}</div>
      ${ms.length ? `<button class="btn block share-btn" data-act="share">📸 ${t('Share summary image')}</button>` : ''}</div>`;
    const nb = newBadges(s);
    const badges = nb.length ? `<section><h2 class="sec">${t('New badges this session')}</h2><div class="nb">${nb.map((x) =>
      `<button class="nb-item" data-act="player" data-id="${x.id}"><span class="nb-ic">${x.badge.icon}</span><span><b>${esc(t(x.badge.name))}</b><small>${esc(nameOf(x.id))}</small></span></button>`).join('')}</div></section>` : '';
    let close = '';
    if (!isClosed(s)) {
      const checks = closeChecks(s, ms), ready = checks.every((c) => c.ok);
      const lockNote = isAdmin() ? t("Once closed, this session's scores, attendance and payments are locked and nobody can change them (an admin can still reopen it if needed).")
        : t("Once closed, this session's scores, attendance and payments are locked and nobody can change them.");
      close = `<section class="card close-box"><h3>${t('Close session')}</h3>
        <p class="muted small">${lockNote}</p>
        <ul class="checks">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '•'} ${c.label}</li>`).join('')}</ul>
        ${canClose(s) ? `<button class="btn primary block" data-act="close-session" ${ready ? '' : 'disabled'}>🔒 ${t('Close session')}</button>`
          : `<p class="muted small">${t('An admin or the court booker closes the session.')}</p>`}</section>`;
    }
    return `${head}<h2 class="sec">${t('Session standings')}</h2>${viewSessionRank(s, ms)}${badges}${close}`;
  }

  // Top-3 stage. items in rank order: { id, place, tied, value, sub, extra }. Shown 2 - 1 - 3.
  function podium(items) {
    if (items.length < 2) return '';
    const MEDAL = { 1: 'gold', 2: 'silver', 3: 'bronze' };
    const col = (it, slot) => {
      const md = MEDAL[it.place] || 'bronze';
      return `<button class="pod pod-${slot} pod-${md}" data-act="player" data-id="${it.id}">
        <span class="pod-av">${slot === 1 ? '<span class="crown">👑</span>' : ''}${avatar(it.id, slot === 1 ? 'xl' : 'lg')}<span class="pod-badge">${it.place}</span></span>
        <b class="pod-name">${esc(nameOf(it.id))}</b>
        ${it.tied ? `<span class="tag mini">${t('Tied')}</span>` : ''}
        <span class="pod-step"><b class="pod-val">${it.value}</b><small>${it.sub}</small>${it.extra || ''}</span>
      </button>`;
    };
    const order = [[items[1], 2], [items[0], 1], [items[2], 3]].filter(([it]) => it);
    return `<div class="podium">${order.map(([it, slot]) => col(it, slot)).join('')}</div>`;
  }

  // Standings for this session only.
  function viewSessionRank(s, ms) {
    const rows = PB.sessionStandings(db.members, ms, calc.deltas);
    if (!rows.length) return `<p class="muted center">${t('No matches in this session yet.')}</p>`;
    const elo = (r) => `<small class="${r.elo > 0 ? 'up' : r.elo < 0 ? 'down' : 'muted'}">Elo ${sign(r.elo)}</small>`;
    const top = rows.length >= 2 ? rows.slice(0, 3) : [];
    const stage = podium(top.map((r) => ({ id: r.id, place: r.place, tied: r.tied, value: pct(r.winRate),
      sub: `${wl(r.wins, r.losses)} · ${sign(r.pointDiff)}`, extra: elo(r) })));
    const list = rows.slice(top.length).map((r) => {
      const games = cnt(r.games, t('match'), t('matches')), diff = sign(r.pointDiff);
      return `<button class="card sr" data-act="player" data-id="${r.id}">
        <span class="rk-no">${r.place}</span>${avatar(r.id)}
        <span class="grow rk-who"><b>${esc(nameOf(r.id))}${r.tied ? ` <span class="tag mini">${t('Tied')}</span>` : ''}</b>
          <small>${L`${games} · point diff ${diff}`}</small></span>
        <span class="rk-val"><b>${pct(r.winRate)}</b><small class="muted">${wl(r.wins, r.losses)}</small>
          <small class="${r.elo > 0 ? 'up' : r.elo < 0 ? 'down' : 'muted'}">Elo ${sign(r.elo)}</small></span></button>`;
    }).join('');
    return `${stage}${list}<p class="muted small">ⓘ ${t('Ranked by win %, then wins, then point difference. Equal on all three means tied.')}</p>`;
  }

  function sessionStatus(s) {
    const total = sessionTotal(s), unpaid = unpaidIds(s).length;
    if (isClosed(s)) return `<span class="pill closed">🔒 ${t('Closed')}</span>`;
    if (!s.attendees.length) return `<span class="pill">${t('No players')}</span>`;
    if (!total) return `<span class="pill">${t('No costs yet')}</span>`;
    return unpaid ? `<span class="pill warn">${L`${unpaid} unpaid`}</span>` : `<span class="pill ok">${ICON.check} ${t('All paid')}</span>`;
  }

  function viewSessionList() {
    const list = db.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const td = today();
    const hero = list.find((s) => s.date === td);
    const meta = (s) => { const p = s.attendees.length, n = sessionMatches(s.id).length; return `${cnt(p, t('player'), t('players'))} · ${cnt(n, t('match'), t('matches'))}`; };
    const heroCard = hero ? `<section><h2 class="sec">${t('Today')}</h2>
      <button class="hero" data-act="open-session" data-id="${hero.id}">
        <div class="hero-top"><b>${weekday(hero.date)} ${ddmm(hero.date).slice(0, 5)}</b>${isClosed(hero) ? '' : `<span class="live">● ${t('Live')}</span>`}</div>
        <div class="hero-meta">${ICON.pin} ${esc(hero.venue || t('No venue yet'))}</div>
        <div class="hero-meta">${ICON.people} ${meta(hero)}</div>
        ${sessionTotal(hero) ? `<div class="hero-money">${PB.formatVnd(sessionTotal(hero))}</div>` : '<div class="hero-gap"></div>'}
        ${sessionStatus(hero)}
        <span class="hero-art">${ICON.paddle}</span>
      </button></section>` : '';
    const months = {};
    list.filter((s) => s !== hero).forEach((s) => { (months[s.date.slice(0, 7)] = months[s.date.slice(0, 7)] || []).push(s); });
    const groups = Object.keys(months).map((k) => {
      const [y, m] = k.split('-');
      const cards = months[k].map((s) => `<button class="card sess" data-act="open-session" data-id="${s.id}">
          <div class="sess-top"><b>${weekday(s.date)} ${ddmm(s.date).slice(0, 5)}</b>${sessionStatus(s)}</div>
          <div class="sess-title">${esc(s.venue || t('Session'))}</div>
          <div class="meta">${ICON.people} ${meta(s)}</div>
          <div class="sess-money">${PB.formatVnd(sessionTotal(s))}</div></button>`).join('');
      return `<section><div class="sec-row"><h2 class="sec">${monthYear(+m - 1, y)}</h2><span class="muted small">${cnt(months[k].length, t('session'), t('sessions'))}</span></div>${cards}</section>`;
    }).join('');
    const hint = db.members.length < 2 ? `<p class="muted">${t('Start by adding players in the Members tab.')}</p>` : '';
    const create = `<button class="btn ${hero ? '' : 'primary'} block" data-act="new-session">+ ${hero ? t('New session') : t('Start today’s session')}</button>`;
    return `${pageHead()}${hint}${hero ? heroCard + create : create}
      ${groups || (hero ? '' : `<p class="muted center">${t('No sessions yet.')}</p>`)}`;
  }

  function viewAttendance(s) {
    const present = new Set(s.attendees.map((a) => a.id));
    // Players in this session first, then everyone else who could be added.
    const list = db.members.filter((m) => present.has(m.id) || m.active !== false)
      .sort((a, b) => present.has(b.id) - present.has(a.id) || a.name.localeCompare(b.name, 'vi'));
    const rows = list.map((m) => {
      if (isClosed(s) && !present.has(m.id)) return '';
      return `<button class="card item check ${present.has(m.id) ? 'on' : ''}" data-act="toggle-att" data-id="${m.id}" ${isClosed(s) ? 'disabled' : ''}>
        <span class="box">${present.has(m.id) ? '✓' : ''}</span>${avatar(m.id)} <span class="grow">${esc(m.name)}${m.guest ? guestTag() : ''}</span></button>`;
    }).join('');
    const add = isClosed(s) ? '' : canAddMember()
      ? `<div class="row ns-add"><input id="pt-new" class="grow" placeholder="${t('Someone new? Type their name')}" maxlength="40" enterkeyhint="done">
          <button class="btn" data-act="pt-add">+ ${t('Add')}</button><button class="btn" data-act="pt-add" data-guest="1" title="${t('Guest: plays and pays, not on the leaderboard')}">+ ${t('Guest')}</button></div>`
      : `<p class="muted small">${t('Someone new? Ask an admin to add them on the Members tab.')}</p>`;
    return `${isClosed(s) ? '' : `<p class="muted">${L`${s.attendees.length} playing. Tap a name to add or remove someone.`}</p>`}${add}${rows || `<p class="muted">${t('No members yet.')}</p>`}`;
  }

  function viewMatches(s, ms) {
    const fmt = db.settings.lastFormat || 'doubles';
    const need = fmt === 'singles' ? 2 : 4;
    let queue = '';
    if (isClosed(s)) {
      return PB.sortMatches(ms).reverse().map((m, i) => matchRow(m, ms.length - i, true)).join('') || `<p class="muted center">${t('No matches in this session.')}</p>`;
    }
    if (s.attendees.length >= need) {
      const next = PB.suggestNext(s.attendees, ms, calc.rating, fmt);
      const order = PB.queueOrder(s.attendees, ms);
      const nextIds = next.teamA.concat(next.teamB);
      const waiting = order.filter((p) => !nextIds.includes(p.id))
        .map((p) => `${esc(nameOf(p.id))} <small>(${p.played})</small>`).join(', ');
      queue = `<div class="card queue">
        <div class="muted">${fmt === 'singles' ? t('Up next (singles) – longest wait first, balanced teams') : t('Up next (doubles) – longest wait first, balanced teams')}</div>
        <div class="vs"><b>${teamText(next.teamA)}</b><span>vs</span><b>${teamText(next.teamB)}</b></div>
        ${waiting ? `<div class="muted">${L`Waiting: ${waiting}`}</div>` : ''}
        <button class="btn primary block" data-act="record-next">${t('Record this match')}</button>
      </div>`;
    } else if (s.attendees.length) {
      queue = `<p class="muted">${L`Add at least ${need} players on the Players tab to build the queue.`}</p>`;
    } else {
      queue = `<p class="muted">${t('Add players on the Players tab and the app will line up who plays next.')}</p>`;
    }
    const list = PB.sortMatches(ms).reverse().map((m, i) => matchRow(m, ms.length - i)).join('');
    return `${queue}<button class="btn block" data-act="record">+ ${t('Record result')}</button>${list}`;
  }

  function matchRow(m, no, readOnly) {
    const d = calc.deltas[m.id] || {};
    const scored = PB.hasScore(m.scoreA, m.scoreB);
    const side = (team, key) => `<div class="m-side m-${key} ${m.winner === key ? 'win' : ''}">
        <div class="m-lab"><span class="t-${key}">${L`Team ${key}`}</span>${m.winner === key ? `<span class="won">${ICON.trophy} ${t('Won')}</span>` : ''}</div>
        ${team.map((id) => `<div class="m-p">${avatar(id, 'sm')}<span class="m-n">${esc(nameOf(id))}</span><small class="${(d[id] || 0) >= 0 ? 'up' : 'down'}">${d[id] != null ? sign(d[id]) : ''}</small></div>`).join('')}
      </div>`;
    const score = scored
      ? `<span class="${m.winner === 'A' ? 'w' : ''}">${m.scoreA}</span><i>:</i><span class="${m.winner === 'B' ? 'w' : ''}">${m.scoreB}</span>`
      : '<span class="na">–</span>';
    const tag = readOnly ? 'div' : 'button';
    return `<${tag} class="card match" ${readOnly ? '' : `data-act="edit-match" data-id="${m.id}"`}>
      <div class="m-head"><span>#${no} · ${m.playedAt.slice(11, 16)}</span><span>${m.format === 'singles' ? t('Singles') : t('Doubles')}</span></div>
      <div class="m-body">${side(m.teamA, 'A')}<div class="m-score">${score}</div>${side(m.teamB, 'B')}</div></${tag}>`;
  }

  /* ---------- Money ---------- */
  function unpaidIds(s) {
    if (!sessionTotal(s)) return [];
    return s.attendees.map((a) => a.id).filter((id) => id !== s.bookerId && !s.paid[id]);
  }

  function viewMoney(s) {
    const total = sessionTotal(s);
    const share = PB.sharePerPerson(total, s.attendees.length);
    const opts = db.members.map((m) => `<option value="${m.id}" ${m.id === s.bookerId ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
    const closed = isClosed(s), edit = canMoney(s) && !closed, dis = edit ? '' : 'disabled';
    const exp = s.expenses.map((e) => `<div class="row">
      <input class="grow" data-f="e.label" data-id="${e.id}" value="${esc(e.label)}" placeholder="${t('Item')}" ${dis}>
      <input class="amt" type="number" inputmode="numeric" step="1000" data-f="e.amount" data-id="${e.id}" value="${e.amount || ''}" placeholder="0" ${dis}>
      ${edit ? `<button class="icon" data-act="del-exp" data-id="${e.id}" title="${t('Remove')}">✕</button>` : ''}</div>`).join('');
    // The label is saved with the cost, so it is stored in the language used when it was added.
    const quick = [t('Court fee'), t('Drinks'), t('Balls')].map((l) => `<button class="chip" data-act="add-exp" data-v="${esc(l)}">+ ${esc(l)}</button>`).join('');
    const booker = member(s.bookerId);
    const people = s.attendees.map((a) => {
      const isBooker = a.id === s.bookerId, paid = s.paid[a.id];
      const status = isBooker ? `<span class="tag">${t('Booker')}</span>`
        : paid && closed ? `<span class="tag ok">${t('Paid')} ✓</span>`
        : paid ? `<button class="tag ok" data-act="toggle-paid" data-id="${a.id}">${t('Paid')} ✓</button>`
          : `<button class="chip" data-act="qr" data-id="${a.id}">QR</button><button class="chip" data-act="toggle-paid" data-id="${a.id}">${t('Mark as paid')}</button>`;
      return `<div class="card row item"><span class="grow">${esc(nameOf(a.id))}</span>${status}</div>`;
    }).join('');
    const unpaid = unpaidIds(s);
    const players = cnt(s.attendees.length, t('player'), t('players')), each = PB.formatVnd(share);
    return `
      <div class="card">
        <label>${t('Court booker (receives payment)')}<select data-f="s.bookerId" ${closed ? 'disabled' : ''}><option value="">– ${t('choose')} –</option>${opts}</select></label>
        ${booker && !(booker.bank && booker.bank.account) ? `<p class="warn">${t('This player has no bank details yet. Add them in the Members tab to generate QR codes.')}</p>` : ''}
      </div>
      <div class="card">${exp}${edit ? `<div class="row wrap">${quick}</div>` : closed ? '' : `<p class="muted small">${t('Only an admin or the court booker can edit costs.')}</p>`}</div>
      <div class="card summary"><div>${t('Total')} <b>${PB.formatVnd(total)}</b></div>
        <div>${L`${players} · each <b>${each}</b>`}</div></div>
      ${s.attendees.length ? people : `<p class="muted">${t('No players in this session yet.')}</p>`}
      ${unpaid.length && !closed ? `<button class="btn block" data-act="copy-remind">${L`Copy payment reminder (${unpaid.length} unpaid)`}</button>` : ''}`;
  }

  function viewQr() {
    const s = session(ui.sessionId), payer = member(ui.modal.id), booker = member(s.bookerId);
    const amount = PB.sharePerPerson(sessionTotal(s), s.attendees.length);
    const note = PB.transferNote(s.date, payer.name);
    const url = booker && booker.bank ? PB.vietqrUrl(booker.bank, amount, note) : '';
    const bankName = booker && booker.bank ? (PB.BANKS.find((b) => b[0] === booker.bank.bin) || [, ''])[1] : '';
    const to = esc(booker ? booker.name : '?'), payerName = esc(payer.name);
    return `<h2>${L`Pay ${to}`}</h2>
      ${url ? `<img class="qr" src="${esc(url)}" alt="${t('VietQR code')}">
        <p class="center">${esc(bankName)} · ${esc(booker.bank.account)}<br>${esc(booker.bank.name)}</p>
        <p class="center">${t('Amount')} <b>${PB.formatVnd(amount)}</b><br>${t('Reference:')} <b>${esc(note)}</b></p>`
        : `<p class="warn">${t('No court booker chosen, or they have no bank details yet.')}</p>`}
      <div class="row"><button class="btn grow" data-act="close">${t('Close')}</button>
      <button class="btn primary grow" data-act="toggle-paid" data-id="${payer.id}" data-close="1">${L`${payerName} has paid`}</button></div>`;
  }

  /* ---------- Record match ---------- */
  function newForm(sid, lineup, prev) {
    const fmt = lineup ? (lineup.teamA.length === 1 ? 'singles' : 'doubles') : (db.settings.lastFormat || 'doubles');
    const n = fmt === 'singles' ? 1 : 2;
    const fill = (t) => Array.from({ length: n }, (_, i) => (t && t[i]) || null);
    return { id: null, sessionId: sid, format: fmt, A: fill(lineup && lineup.teamA), B: fill(lineup && lineup.teamB),
      active: null, scoreA: 0, scoreB: 0, gameTo: db.settings.gameTo, manualWinner: null, prev: prev || null };
  }

  function formWinner(f) {
    return PB.winnerFromScore(f.scoreA, f.scoreB) || (PB.hasScore(f.scoreA, f.scoreB) ? null : f.manualWinner);
  }

  function viewRecord() {
    const f = ui.form, s = session(f.sessionId);
    const ms = sessionMatches(s.id).filter((m) => m.id !== f.id);
    const chosen = f.A.concat(f.B).filter(Boolean);
    const pool = s.attendees.length ? s.attendees : db.members.filter((m) => m.active !== false).map((m) => ({ id: m.id, at: '' }));
    const order = PB.queueOrder(pool, ms);
    const chips = order.map((p) => `<button class="chip pick ${chosen.includes(p.id) ? 'on' : ''}" data-act="pick" data-id="${p.id}">
      ${esc(nameOf(p.id))} <small>${p.played ? cnt(p.played, t('match'), t('matches')) : t('not played')}</small></button>`).join('');
    const slot = (team, i) => {
      const id = f[team][i], key = team + i;
      return `<button class="spot ${f.active === key ? 'on' : ''} ${id ? 'full' : ''}" data-act="slot" data-v="${key}">
        ${id ? `<span class="avatar">${esc(nameOf(id).slice(0, 1).toUpperCase())}</span><b>${esc(nameOf(id))}</b><small>${Math.round(calc.rating[id])}</small>`
          : `<span class="plus">+</span><small>${t('Pick')}</small>`}</button>`;
    };
    const half = (team) => `<div class="half half-${team}">
        ${team === 'B' ? '<div class="kitchen"><span>KITCHEN</span></div>' : ''}
        <div class="service ${f[team].length === 1 ? 'one' : ''}">${f[team].map((_, i) => slot(team, i)).join('')}</div>
        ${team === 'A' ? '<div class="kitchen"><span>KITCHEN</span></div>' : ''}
      </div>`;
    const winner = formWinner(f);
    const check = PB.checkScore(f.scoreA, f.scoreB, f.gameTo);
    const auto = !!PB.winnerFromScore(f.scoreA, f.scoreB);
    const need = f.A.length * 2;
    let predict = '';
    if (chosen.length === need) {
      const avg = (t) => t.reduce((x, id) => x + calc.rating[id], 0) / t.length;
      const p = PB.expected(avg(f.A), avg(f.B));
      predict = `<div class="predict"><span>A ${pct(p)}</span><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div><span>${pct(1 - p)} B</span></div>`;
    }
    const scoreBox = (key) => `<div class="score-box team-${key}">
        <div class="team-name">${L`Team ${key}`}</div>
        <div class="score-ctl">
          <button class="step" data-act="score" data-v="${key}" data-d="-1" aria-label="${t('Minus 1 point')}">−</button>
          <span class="num ${PB.hasScore(f.scoreA, f.scoreB) ? '' : 'empty'}">${PB.hasScore(f.scoreA, f.scoreB) ? f['score' + key] : '—'}</span>
          <button class="step" data-act="score" data-v="${key}" data-d="1" aria-label="${t('Plus 1 point')}">+</button>
        </div>
        <button class="chip mini" data-act="score-set" data-v="${key}">= ${f.gameTo}</button>
      </div>`;
    const winOpt = (key) => `<button class="win-opt team-${key} ${winner === key ? 'on' : ''}" data-act="winner" data-v="${key}" ${auto ? 'disabled' : ''}>
        <span>🏆 ${L`Team ${key} won`}</span><span class="radio"></span></button>`;
    const seg = (act, v, cur, label) => `<button class="seg ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
    const no = ms.length + 1;
    return `
      <div class="rec-head">
        <button class="link" data-act="close">‹ ${t('Back')}</button>
        <span class="badge">${f.id ? t('Edit match') : L`Match ${no}`}</span>
      </div>
      <div class="muted small">${weekday(s.date)} ${ddmm(s.date).slice(0, 5)}${s.venue ? ' · ' + esc(s.venue) : ''}</div>
      <h2 class="rec-title">${f.id ? t('Edit result') : t('Record result')}</h2>

      <div class="sec-head"><h3>${t('Line-up')}</h3>
        <div class="mini-segs">${seg('format', 'doubles', f.format, t('Doubles'))}${seg('format', 'singles', f.format, t('Singles'))}</div>
        <span class="muted small">${L`${chosen.length}/${need} players`}</span></div>
      <div class="court-card">
        <div class="court-labels"><span class="lab-A">● ${t('TEAM A')}</span><span class="lab-B">${t('TEAM B')} ●</span></div>
        <div class="court">${half('A')}<div class="net"></div>${half('B')}</div>
        ${predict}
      </div>
      <p class="hint">👆 ${t('Tap a spot on the court, then pick a player below. Tap a name again to remove it.')}</p>
      <div class="row wrap">
        ${!f.id && s.attendees.length ? `<button class="chip" data-act="suggest">✨ ${t('Suggest from queue')}</button>` : ''}
        ${f.prev ? `<button class="chip" data-act="keep">↺ ${t('Same line-up as last match')}</button>` : ''}
        ${chosen.length ? `<button class="chip" data-act="clear-slots">${t('Clear all')}</button>` : ''}
      </div>
      <div class="picker">${chips}</div>

      <div class="sec-head"><h3>${t('Score')}</h3><span class="muted small">${t('Optional')}</span></div>
      <div class="scores">${scoreBox('A')}<span class="colon">:</span>${scoreBox('B')}</div>
      <div class="segs small"><span class="muted">${t('Game to')}</span>${[11, 15, 21].map((n) => seg('game-to', String(n), String(f.gameTo), n)).join('')}</div>
      ${check.msg ? `<p class="warn">⚠ ${esc(check.msg)} <small>${t('(can still be saved)')}</small></p>` : ''}

      <div class="sec-head"><h3>${t('Who won?')}</h3><span class="muted small">${auto ? t('Set from the score') : t('Required')}</span></div>
      <div class="win-opts">${winOpt('A')}${winOpt('B')}</div>

      <div class="save-bar">
        ${f.id ? (isAdmin() ? `<button class="btn danger" data-act="del-match">${t('Delete')}</button>` : '') : `<button class="btn" data-act="save-match">${t('Save')}</button>`}
        <button class="btn primary grow" data-act="${f.id ? 'save-match' : 'save-next'}">✓ ${f.id ? t('Save changes') : t('Save & record next')}</button>
      </div>`;
  }

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function weekday(iso) {
    const d = new Date(iso + 'T00:00:00');
    return t(WEEKDAYS[d.getDay()]);
  }

  function saveMatch() {
    const f = ui.form;
    const teamA = f.A.filter(Boolean), teamB = f.B.filter(Boolean);
    if (teamA.length !== f.A.length || teamB.length !== f.B.length) { toast(t('Pick all the players first')); return null; }
    const winner = formWinner(f);
    if (!winner) { toast(f.scoreA === f.scoreB && f.scoreA ? t('The score is tied – fix the score') : t('Choose the winning team')); return null; }
    const s = session(f.sessionId);
    const data = { sessionId: f.sessionId, format: f.format, teamA, teamB, scoreA: f.scoreA, scoreB: f.scoreB, gameTo: f.gameTo, winner };
    if (f.id) {
      Object.assign(db.matches.find((m) => m.id === f.id), data);
    } else {
      db.matches.push(Object.assign({ id: Store.uid(), playedAt: `${s.date}T${nowTime()}` }, data));
    }
    db.settings.lastFormat = f.format;
    db.settings.gameTo = f.gameTo;
    return data;
  }

  /* ---------- Dashboard (overview + ranking) ---------- */
  const startOf = () => PB.ELO.start;

  // Ranked members for the chosen period, sorted by ui.sort, plus those hidden until they have played enough.
  function rankData(range) {
    const rec = PB.recordStats(db.members, db.matches, range);
    const change = (id) => PB.ratingChange(calc.history[id], startOf(id), range);
    // Rating and match count at the end of the period (the same as now for the current month or year).
    const upTo = (id) => range.to ? calc.history[id].filter((x) => x.at < range.to) : calc.history[id];
    const rating = (id) => { const h = upTo(id); return h.length ? h[h.length - 1].rating : startOf(id); };
    const ranked = [], fresh = [];
    db.members.forEach((m) => {
      if (m.guest) return;
      if (upTo(m.id).length < PB.ELO.hideUntil) { if (m.active !== false && (!range.from || rec[m.id].games)) fresh.push(m); return; }
      if (range.from && !rec[m.id].games) return;
      ranked.push(m);
    });
    // By rating: equal ratings are split by head-to-head record (logic.js rankByValue).
    const ratingOrder = PB.rankByValue(ranked.map((m) => m.id), rating, range.to ? db.matches.filter((mt) => mt.playedAt < range.to) : db.matches);
    const byRating = ratingOrder.map((r) => member(r.id));
    const ratingPlace = {}, h2h = {};
    ratingOrder.forEach((r) => { ratingPlace[r.id] = r.place; if (r.byH2H) h2h[r.id] = true; });
    const key = {
      rating: (m) => rating(m.id), winRate: (m) => rec[m.id].winRate, wins: (m) => rec[m.id].wins, games: (m) => rec[m.id].games,
    }[ui.sort];
    const place = {};
    if (ui.sort === 'rating') {
      ranked.splice(0, ranked.length, ...byRating);
      Object.assign(place, ratingPlace);
    } else {
      const pos = (m) => byRating.indexOf(m);
      ranked.sort((a, b) => key(b) - key(a) || pos(a) - pos(b));
      // Equal values share a place (1, 2, 2, 4).
      ranked.forEach((m, i) => { place[m.id] = i && key(m) === key(ranked[i - 1]) ? place[ranked[i - 1].id] : i + 1; });
    }
    return { rec, change, rating, games: (id) => upTo(id).length, ranked, byRating, ratingPlace, h2h, fresh, place, key };
  }

  // The dashboard looks at one month or year: ui.offset steps back from the current one (0 = now).
  function periodDate() {
    const d = new Date(), o = ui.offset || 0;
    if (ui.period === 'month') return new Date(d.getFullYear(), d.getMonth() - o, 15);
    if (ui.period === 'year') return new Date(d.getFullYear() - o, 5, 15);
    return d;
  }
  function periodLabel() {
    const d = periodDate();
    return ui.period === 'month' ? monthYear(d.getMonth(), d.getFullYear()) : ui.period === 'year' ? `${d.getFullYear()}` : t('All time');
  }
  // Short words for the ± change: "this month", "in 11/2026", "in 2025", "overall".
  function changeWhen() {
    const d = periodDate(), o = ui.offset || 0;
    if (ui.period === 'month') return o ? L`in ${d.getMonth() + 1}/${d.getFullYear()}` : t('this month');
    if (ui.period === 'year') return o ? L`in ${d.getFullYear()}` : t('this year');
    return t('overall');
  }
  // Earliest day with data, so the ‹ button stops there.
  function firstDay() {
    const days = db.sessions.map((s) => s.date).concat(db.matches.map((m) => (m.playedAt || '').slice(0, 10))).filter(Boolean).sort();
    return days[0] || '';
  }

  // This month / This year / All time, with ‹ › to step back through months or years.
  function periodBar(range) {
    const chip = (v, label) => `<button class="seg ${ui.period === v ? 'on' : ''}" data-act="period" data-v="${v}">${label}</button>`;
    const first = firstDay();
    const nav = ui.period === 'all' ? '' : `<div class="per-nav">
        <button class="btn icon" data-act="per-step" data-v="1" ${!first || first >= range.from ? 'disabled' : ''} aria-label="${t('Earlier')}">‹</button>
        <b>${periodLabel()}</b>
        <button class="btn icon" data-act="per-step" data-v="-1" ${ui.offset > 0 ? '' : 'disabled'} aria-label="${t('Later')}">›</button></div>`;
    return `<div class="segs seg-group">${chip('month', t('This month'))}${chip('year', t('This year'))}${chip('all', t('All time'))}</div>${nav}`;
  }

  function viewDashboard() {
    const range = PB.periodRange(ui.period, periodDate());
    const inP = (iso) => !range.from || (iso >= range.from && iso < range.to);
    const sessions = db.sessions.filter((s) => inP(s.date));
    const hl = PB.highlights(db.members.filter((m) => !m.guest), db.matches, range);
    const R = rankData(range);
    const players = db.members.filter((m) => R.rec[m.id].games).length;
    const money = sessions.reduce((t, s) => t + sessionTotal(s), 0);
    const chip = (act, v, cur, label) => `<button class="seg ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
    const kpi = (label, v, icon) => `<div class="kpi"><small>${icon} ${label}</small><b>${v}</b></div>`;

    // Podium (top 3 by rating)
    const top = R.byRating.slice(0, 3);
    const stage = podium(top.map((m, i) => {
      const r = R.rec[m.id], ch = R.change(m.id);
      return { id: m.id, place: R.ratingPlace[m.id], value: Math.round(R.rating(m.id)), sub: wl(r.wins, r.losses),
        extra: `<small class="${ch > 0 ? 'up' : ch < 0 ? 'down' : 'muted'}">${sign(ch)}</small>` };
    }));
    const podiumSec = stage ? `<section><h2 class="sec">${t('Top rating')} · ${periodLabel()}</h2>${stage}</section>` : '';

    // Highlights
    const tile = (icon, label, who, detail) => `<div class="hl"><span class="hl-ic">${icon}</span><small>${label}</small><b>${who}</b><small class="muted">${detail}</small></div>`;
    const names = (ids) => ids.map((x) => esc(nameOf(x))).join(' & ');
    const tiles = [
      hl.hotStreak && tile('🔥', t('Hot streak'), esc(nameOf(hl.hotStreak.id)), L`${hl.hotStreak.streak} wins in a row`),
      hl.mostGames && tile('🏃', t('Most active'), esc(nameOf(hl.mostGames.id)), L`${hl.mostGames.games} matches`),
      hl.bestPair && tile('🤝', t('Best pair'), names(hl.bestPair.ids), L`won ${hl.bestPair.wins} of ${hl.bestPair.games}`),
      hl.biggestWin && (() => {
        const m = hl.biggestWin.match, w = m.winner === 'A' ? m.teamA : m.teamB, l = m.winner === 'A' ? m.teamB : m.teamA;
        return tile('💥', t('Biggest win'), `${names(w)} <span class="vs-word">vs</span> <span class="loser">${names(l)}</span>`,
          `${Math.max(m.scoreA, m.scoreB)}–${Math.min(m.scoreA, m.scoreB)} · ${ddmm(m.playedAt.slice(0, 10)).slice(0, 5)}`);
      })(),
    ].filter(Boolean).join('');

    // Ranking list
    const value = (m) => {
      const r = R.rec[m.id];
      if (ui.sort === 'winRate') return [r.games ? pct(r.winRate) : '–', L`${Math.round(R.rating(m.id))} rating`, ''];
      if (ui.sort === 'wins') return [r.wins, r.wins === 1 ? t('win') : t('wins'), ''];
      if (ui.sort === 'games') return [r.games, r.games === 1 ? t('match') : t('matches'), ''];
      const ch = R.change(m.id);
      return [Math.round(R.rating(m.id)), sign(ch), ch > 0 ? 'up' : ch < 0 ? 'down' : 'muted'];
    };
    const youTag = ` <span class="tag mini">${t('you')}</span>`;
    const h2hTag = ` <span class="tag mini" title="${t('Same rating – ranked by head-to-head')}">H2H</span>`;
    const rows = R.ranked.map((m) => {
      const r = R.rec[m.id], [v, sub, cls] = value(m), p = R.place[m.id];
      return `<button class="rk-row" data-act="player" data-id="${m.id}">
        <span class="rk-no ${p <= 3 ? 'rk-top' : ''}">${p}</span>${avatar(m.id)}
        <span class="grow rk-who"><b>${esc(m.name)}${r.streak >= 3 ? ' 🔥' : ''}${isMe(m.id) ? youTag : ''}${ui.sort === 'rating' && R.h2h[m.id] ? h2hTag : ''}</b>
          <small>${wl(r.wins, r.losses)} · ${cnt(r.games, t('match'), t('matches'))} · ${cnt(r.sessions, t('session'), t('sessions'))}</small></span>
        <span class="rk-val"><b>${v}</b><small class="${cls}">${sub}</small></span></button>`;
    }).join('');
    const fresh = R.fresh.map((m) => `<button class="link" data-act="player" data-id="${m.id}">${esc(m.name)} (${R.games(m.id)})</button>`).join(', ');
    const colHead = ui.sort === 'rating' && rows ? `<div class="rk-cols"><span>${t('Player')}</span><span>${t('Rating')} · ± ${changeWhen()}</span></div>` : '';

    return `${pageHead()}
      ${periodBar(range)}
      <div class="kpis">${kpi(t('Sessions'), sessions.length, ICON.cal)}${kpi(t('Matches'), hl.matches, ICON.paddleSm)}${kpi(t('Players'), players, ICON.people)}${kpi(t('Court fees'), PB.formatVnd(money), ICON.coin)}</div>
      ${podiumSec}
      ${tiles ? `<section><h2 class="sec">${t('Highlights')} · ${periodLabel()}</h2><div class="hls">${tiles}</div></section>` : ''}
      <section class="card board">
        <div class="board-head"><h2 class="sec">${ICON.chart} ${t('Leaderboard')}</h2><small class="muted">${periodLabel()} · ${cnt(hl.matches, t('match'), t('matches'))}</small></div>
        <div class="segs small"><span class="muted">${t('Sort by')}</span>${chip('sort', 'rating', ui.sort, t('Rating'))}${chip('sort', 'winRate', ui.sort, t('Win %'))}${chip('sort', 'wins', ui.sort, t('Wins'))}${chip('sort', 'games', ui.sort, t('Matches'))}</div>
        ${colHead}${rows || `<p class="muted center">${t('Nobody has played enough matches in this period.')}</p>`}
        ${R.fresh.length ? `<p class="muted small fresh">${L`Unranked (need ${PB.ELO.hideUntil} matches): ${fresh}`}</p>` : ''}
      </section>`;
  }

  function viewPlayer() {
    const id = ui.modal.id, m = member(id);
    const all = PB.recordStats(db.members, db.matches)[id];
    const st = PB.memberStats(id, db.matches, db.members.map((x) => x.id));
    const h = calc.history[id];
    const vsId = ui.modal.vs;
    const h2h = vsId ? PB.headToHead(id, vsId, db.matches) : null;
    const others = db.members.filter((x) => x.id !== id).map((x) => `<option value="${x.id}" ${x.id === vsId ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    const box = (label, v) => `<div class="stat"><small>${label}</small><b>${v}</b></div>`;
    const rating = Math.round(calc.rating[id]), games = cnt(calc.games[id], t('match'), t('matches'));
    const noneYet = `<span class="muted">${t('none yet')}</span>`;
    const partner = st.bestPartner ? `<b>${esc(nameOf(st.bestPartner.id))}</b> (${L`won ${st.bestPartner.wins} of ${st.bestPartner.games}`})` : noneYet;
    const nemesis = st.nemesis ? `<b>${esc(nameOf(st.nemesis.id))}</b> (${L`lost ${st.nemesis.losses} of ${st.nemesis.games}`})` : noneYet;
    return `
      <div class="player-head">${avatar(id, 'lg')}<div><h2>${esc(m.name)}${m.guest ? guestTag() : ''}</h2><small class="muted">${L`${rating} rating · ${games}`}</small></div></div>
      ${ratingChart(h, startOf(id))}
      <div class="stats">
        ${box(t('Rating'), Math.round(calc.rating[id]))}${box(t('Matches'), all.games)}${box(t('W–L'), `${all.wins}–${all.losses}`)}
        ${box(t('Win %'), all.games ? pct(all.winRate) : '–')}${box(t('Points for–against'), `${all.pointsFor}–${all.pointsAgainst}`)}${box(t('Point diff'), sign(all.pointDiff))}
        ${box(t('Current streak'), streakText(all.streak))}${box(t('Best win streak'), all.bestStreak)}${box(t('Sessions'), all.sessions)}
      </div>
      ${m.guest ? `<p class="muted small">${t('Guests are not ranked and do not earn badges. Untick Guest on the Members tab to make them a regular player.')}</p>` : badgeGrid(id)}
      <p>🤝 ${L`Best partner: ${partner}`}</p>
      <p>😈 ${L`Nemesis: ${nemesis}`}</p>
      <label>${t('Head-to-head vs')}<select data-f="vs"><option value="">– ${t('choose')} –</option>${others}</select></label>
      ${h2h ? `<p class="center big">${esc(m.name)} <b>${h2h.aWins} – ${h2h.bWins}</b> ${esc(nameOf(vsId))}</p>` : ''}
      <button class="btn block" data-act="close">${t('Close')}</button>`;
  }

  /* ---------- Me: one player's own numbers on one screen ---------- */
  // Always the signed-in member: this tab never shows anyone else's numbers.
  function myId() {
    const m = remote && me() && member(me().memberId);
    return m ? m.id : null;
  }

  function viewMe() {
    const id = myId();
    const pick = '';
    const head = pageHead(`<button class="gear" data-act="tab" data-tab="settings" aria-label="${t('Settings')}">${ICON.gear}</button>`);
    if (!id) return `${head}${pick}<div class="card center"><p>${remote ? t('Your account is not linked to a player in this group yet. Ask an admin to approve your join request.') : t('Personal numbers need the online version with sign-in.')}</p></div>`;
    const m = member(id);
    const range = PB.periodRange(ui.period, periodDate());
    const R = rankData(range);
    const r = R.rec[id], ch = R.change(id), rating = Math.round(R.rating(id));
    const ranked = R.byRating.some((x) => x.id === id);
    const rankBox = m.guest ? `<small>${t('Guest')}</small><b>–</b>`
      : ranked ? `<small>${t('Rank')}</small><b>#${R.ratingPlace[id]}</b><small>${L`of ${R.byRating.length}`}</small>`
      : `<small>${t('Unranked')}</small><b>${R.games(id)}/${PB.ELO.hideUntil}</b><small>${t('matches')}</small>`;
    const hero = `<section class="me-hero">
        <div class="me-top">${avatar(id, 'lg')}<div class="grow"><div class="me-name">${esc(m.name)}</div><small>${periodLabel()}</small></div>
          <div class="me-rank">${rankBox}</div></div>
        <div class="me-rating"><b>${rating}</b><span class="${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${sign(ch)} ${changeWhen()}</span></div>
        <div class="me-mini"><span><b>${r.wins}–${r.losses}</b> ${t('W–L')}</span><span><b>${r.games ? pct(r.winRate) : '–'}</b> ${t('Win %')}</span><span><b>${streakText(r.streak)}</b> ${t('Streak')}</span></div>
      </section>`;
    const box = (label, v) => `<div class="stat"><small>${label}</small><b>${v}</b></div>`;
    const stats = `<div class="stats">${box(t('Matches'), r.games)}${box(t('Sessions'), r.sessions)}${box(t('Best win streak'), r.bestStreak)}
      ${box(t('Points for–against'), `${r.pointsFor}–${r.pointsAgainst}`)}${box(t('Point diff'), sign(r.pointDiff))}${box(t('Badges'), `${Object.keys(bdg.earned[id]).length}/${PB.BADGES.length}`)}</div>`;

    // Money: what I still owe, and what others still owe me as the booker (open and closed sessions).
    let owe = 0, oweN = 0, owed = 0;
    const oweList = [];
    db.sessions.forEach((s) => {
      const total = sessionTotal(s);
      if (!total || !s.attendees.length) return;
      const share = PB.sharePerPerson(total, s.attendees.length);
      if (s.bookerId === id) owed += share * unpaidIds(s).length;
      else if (s.attendees.some((a) => a.id === id) && !s.paid[id]) { owe += share; oweN++; oweList.push(s); }
    });
    const money = `<section class="card me-money">
        <div class="${owe ? 'warn' : 'ok'}"><small>${t('You owe')}</small><b>${owe ? PB.formatVnd(owe) : t('Nothing')}</b>${owe ? `<small>${cnt(oweN, t('session'), t('sessions'))}</small>` : '<small>✓</small>'}</div>
        <div><small>${t('Owed to you')}</small><b>${owed ? PB.formatVnd(owed) : '–'}</b><small>${t('as the court booker')}</small></div>
      </section>
      ${oweList.slice(0, 3).map((s) => `<button class="card item me-owe" data-act="open-session" data-id="${s.id}">
        <span class="grow"><b>${weekday(s.date)} ${ddmm(s.date).slice(0, 5)}</b>${s.venue ? ` · ${esc(s.venue)}` : ''}<small>${L`Pay ${PB.formatVnd(PB.sharePerPerson(sessionTotal(s), s.attendees.length))} to ${nameOf(s.bookerId)}`}</small></span><span class="chev">›</span></button>`).join('')}`;

    // Last 5 matches with the rating each one moved.
    const mine = PB.sortMatches(db.matches.filter((x) => x.winner && (x.teamA.includes(id) || x.teamB.includes(id)))).reverse().slice(0, 5);
    const names = (ids) => ids.map((x) => esc(nameOf(x))).join(' & ');
    const recent = mine.map((x) => {
      const side = x.teamA.includes(id) ? 'A' : 'B', won = x.winner === side;
      const mates = (side === 'A' ? x.teamA : x.teamB).filter((p) => p !== id), opp = side === 'A' ? x.teamB : x.teamA;
      const d = Math.round(((calc.deltas[x.id] || {})[id]) || 0);
      const score = PB.hasScore(x.scoreA, x.scoreB) ? (side === 'A' ? `${x.scoreA}–${x.scoreB}` : `${x.scoreB}–${x.scoreA}`) : '';
      return `<div class="me-match"><span class="res ${won ? 'w' : 'l'}">${won ? t('W') : t('L')}</span>
        <span class="grow">${mates.length ? `${t('with')} <b>${names(mates)}</b> ` : ''}${t('vs')} ${names(opp)}<small>${ddmm(x.playedAt.slice(0, 10)).slice(0, 5)}${score ? ` · ${score}` : ''}</small></span>
        <b class="${d > 0 ? 'up' : d < 0 ? 'down' : 'muted'}">${sign(d)}</b></div>`;
    }).join('');

    const st = PB.memberStats(id, db.matches, db.members.map((x) => x.id));
    const duo = (label, icon, x, line) => `<div class="me-duo"><span>${icon}</span><small>${label}</small>${x ? `<b>${esc(nameOf(x.id))}</b><small>${line(x)}</small>` : `<b class="muted">${t('none yet')}</b>`}</div>`;
    const duos = `<div class="me-duos">${duo(t('Best partner'), '🤝', st.bestPartner, (x) => L`won ${x.wins} of ${x.games}`)}${duo(t('Nemesis'), '😈', st.nemesis, (x) => L`lost ${x.losses} of ${x.games}`)}</div>`;

    return `${head}${pick}${periodBar(range)}
      ${hero}
      ${stats}
      ${money}
      <section class="card"><h3>${t('Rating')}</h3>${ratingChart(calc.history[id], startOf(id), range)}</section>
      ${duos}
      ${recent ? `<section class="card"><h3>${t('Recent matches')}</h3>${recent}</section>` : ''}
      ${m.guest ? '' : badgeGrid(id)}`;
  }

  // Earned badges first (bright, with how many times), then the ones still to get (dim, with progress).
  function badgeGrid(id) {
    const got = bdg.earned[id], prog = bdg.progress[id];
    const have = PB.BADGES.filter((b) => got[b.key]), rest = PB.BADGES.filter((b) => !got[b.key]);
    const cell = (b, on) => {
      const e = got[b.key];
      const p = !on && b.need && prog[b.key] ? `<small class="bd-prog">${Math.min(prog[b.key], b.need)}/${b.need}</small>` : '';
      return `<div class="bd ${on ? 'on' : ''}" title="${esc(t(b.desc))}"><span class="bd-ic">${b.icon}</span>
        <b>${esc(t(b.name))}${on && e.count > 1 ? ` <i>×${e.count}</i>` : ''}</b><small>${esc(t(b.desc))}</small>${p}</div>`;
    };
    return `<section class="badges"><h3>${t('Badges')} <span class="muted small">${have.length}/${PB.BADGES.length}</span></h3>
      <div class="bd-grid">${have.map((b) => cell(b, true)).join('')}${rest.map((b) => cell(b, false)).join('')}</div></section>`;
  }

  // Rating line (one series). Hover or touch shows the rating after each match.
  function ratingChart(h, start, range) {
    const r = range || {};
    let pts = [{ v: start, at: '' }].concat(h.map((x) => ({ v: x.rating, at: x.at })));
    if (r.from) {
      const before = pts.filter((p) => p.at && p.at < r.from).pop() || pts[0];
      pts = [before].concat(pts.filter((p) => p.at >= r.from && p.at < r.to));
    }
    if (pts.length < 3) return `<p class="muted small center chart-empty">${t('Play a few more matches to see the rating chart.')}</p>`;
    const vs = pts.map((p) => p.v);
    const lo = Math.min(...vs) - 8, hi = Math.max(...vs) + 8;
    const x = (i) => (i / (pts.length - 1)) * 100, y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
    const line = pts.map((p, i) => `${x(i).toFixed(2)},${y(p.v).toFixed(2)}`).join(' ');
    const last = pts[pts.length - 1];
    const data = pts.map((p, i) => `${Math.round(p.v)}|${i ? ddmm(p.at.slice(0, 10)).slice(0, 5) + ' ' + p.at.slice(11, 16) : t('Start')}`).join(';');
    const n = pts.length - 1, from = Math.round(pts[0].v), to = Math.round(last.v);
    return `<div class="rchart" data-pts="${esc(data)}">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid" x1="0" x2="100" y1="${y(start).toFixed(2)}" y2="${y(start).toFixed(2)}"/>
          <polygon class="area" points="0,100 ${line} 100,100"/><polyline points="${line}"/></svg>
        <span class="rc-dot" style="left:100%;top:${y(last.v).toFixed(2)}%"></span>
        <span class="rc-tip" hidden></span>
      </div>
      <p class="muted small center">${L`Rating over ${n} matches: ${from} → <b>${to}</b> · touch the chart to see each match`}</p>`;
  }

  /* ---------- Share image (session summary as a PNG for Messenger / Zalo) ---------- */
  function viewShare() {
    const m = ui.modal;
    const canSend = !!(m.blob && navigator.canShare && navigator.canShare({ files: [shareFile(m.blob)] }));
    const canCopy = !!(navigator.clipboard && window.ClipboardItem);
    return `<h2>${t('Summary image')}</h2>
      <div class="share-prev">${m.url ? `<img src="${m.url}" alt="${t('Session summary image')}">` : m.error ? `<p class="warn">${esc(m.error)}</p>` : `<p class="muted center">${t('Creating image…')}</p>`}</div>
      ${m.url ? `<div class="share-acts">
        ${canSend ? `<button class="btn primary block" data-act="share-send">📤 ${t('Share (Messenger, Zalo…)')}</button>` : ''}
        <div class="row">${canCopy ? `<button class="btn grow ${canSend ? '' : 'primary'}" data-act="share-copy">📋 ${t('Copy image')}</button>` : ''}
        <button class="btn grow" data-act="share-save">⬇️ ${t('Download')}</button></div></div>
        <p class="muted small center">${canSend ? t('Share opens Messenger or Zalo directly on your phone.') : t('Copy the image, then paste it (Ctrl+V) into a Messenger chat.')}</p>` : ''}
      <button class="btn block" data-act="close">${t('Close')}</button>`;
  }

  const shareFile = (blob) => new File([blob], `kitchenking-${ui.modal.date || 'session'}.png`, { type: 'image/png' });

  async function shareImage(kind) {
    const m = ui.modal;
    if (!m || !m.blob) return;
    try {
      if (kind === 'send') await navigator.share({ files: [shareFile(m.blob)], title: 'Kitchen King' });
      else if (kind === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': m.blob })]); toast(t('Image copied – paste it into Messenger')); }
      else {
        const a = document.createElement('a');
        a.href = m.url; a.download = shareFile(m.blob).name; a.click();
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      const why = I18N.tr(String(e.message || e));
      toast(kind === 'copy' ? t('This device can’t copy images – use Download instead') : L`Could not share: ${why}`);
    }
  }

  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  async function makeShareImage(s) {
    const forModal = ui.modal;
    try {
      const F = '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif';
      if (document.fonts) await Promise.all(['400', '600', '800'].map((w) => document.fonts.load(`${w} 32px "Be Vietnam Pro"`)));
      const logo = await loadImg('icons/icon.svg').catch(() => null);
      const ms = PB.sortMatches(sessionMatches(s.id));
      const rows = PB.sessionStandings(db.members, ms, calc.deltas);
      const total = sessionTotal(s), people = s.attendees.length;
      const nb = newBadges(s);
      const W = 1080, P = 56;
      const C = { bg: '#f5f4ef', ink: '#18261f', muted: '#6b7770', brand: '#0f3d2e', lime: '#c8f04a', card: '#ffffff', line: '#e6e3da', up: '#1f8a4c', down: '#c0392b' };
      const MED = { 1: ['#f4c542', '#8a6410'], 2: ['#c9d1d9', '#56606b'], 3: ['#e0a676', '#7a4520'] };

      const draw = (ctx, paint) => {
        let y = 0;
        const font = (w, px) => { ctx.font = `${w} ${px}px ${F}`; };
        const fit = (t, max) => { t = String(t); if (ctx.measureText(t).width <= max) return t; while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
        const text = (t, x, yy, color, align) => { if (!paint) return; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(t, x, yy); };
        const rect = (x, yy, w, h, r, color) => { if (!paint) return; ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, yy, w, h, r); ctx.fill(); };
        const avatarAt = (id, cx, cy, r, ring) => {
          if (!paint) return;
          const look = avatarLook(id), bg = look.bg, fg = look.fg;
          if (ring) { ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
          font(800, Math.round(r * (look.icon ? 1.05 : 0.9))); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(look.text, cx, cy + (look.icon ? 4 : 2)); ctx.textBaseline = 'alphabetic';
        };
        const section = (title) => { y += 64; font(800, 34); text(title, P, y, C.ink); y += 26; };

        if (paint) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, ctx.canvas.height); }
        // Header band
        rect(0, 0, W, 300, 0, C.brand);
        if (paint && logo) ctx.drawImage(logo, P, 52, 104, 104);
        font(800, 60); text('Kitchen', P + 128, 122, '#f5f4ef');
        const kw = ctx.measureText('Kitchen').width; text('King', P + 128 + kw, 122, C.lime);
        font(600, 30); text(fit(db.group.name, W - P * 2 - 128), P + 128, 164, '#c9d8cf');
        font(800, 42); text(`${weekday(s.date)} ${ddmm(s.date)}`, P, 240, '#f5f4ef');
        font(400, 30); text(fit(s.venue ? '📍 ' + s.venue : '', W - P * 2 - 420), W - P, 240, '#c9d8cf', 'right');
        y = 300;
        // Stats
        y += 36;
        const stats = [[t('Matches'), ms.length], [t('Players'), people], [t('Total'), total ? PB.formatVnd(total) : '–'], [t('Per player'), total ? PB.formatVnd(PB.sharePerPerson(total, people)) : '–']];
        const bw = (W - P * 2 - 16 * 3) / 4;
        stats.forEach(([l, v], i) => {
          const x = P + i * (bw + 16);
          rect(x, y, bw, 128, 22, C.card);
          font(600, 24); text(l, x + 24, y + 46, C.muted);
          font(800, 36); text(fit(v, bw - 40), x + 24, y + 98, C.ink);
        });
        y += 128;
        // Podium
        const top = rows.slice(0, Math.min(3, rows.length));
        if (top.length) {
          section(t('Top of the day'));
          y += 40;
          const slots = top.length === 1 ? [[top[0], W / 2]] : [[top[1], W / 2 - 300], [top[0], W / 2], [top[2], W / 2 + 300]].filter(([r]) => r);
          const stepTop = y + 250;
          slots.forEach(([r, cx]) => {
            const first = r === top[0], md = MED[Math.min(r.place, 3)];
            const ar = first ? 78 : 62, cy = first ? y + 100 : y + 130;
            if (first) { font(400, 56); text('👑', cx, cy - ar - 18, C.ink, 'center'); }
            avatarAt(r.id, cx, cy, ar, md[0]);
            rect(cx - 22, cy + ar - 14, 44, 44, 22, md[0]);
            font(800, 26); text(String(r.place), cx, cy + ar + 17, md[1], 'center');
            font(800, first ? 34 : 30); text(fit(nameOf(r.id), 270), cx, cy + ar + 72, C.ink, 'center');
            const sh = first ? 150 : r.place === 2 ? 124 : 108, by = stepTop + 180 - sh;
            rect(cx - 125, by, 250, sh, 20, first ? '#fbefc8' : r.place === 2 ? '#e8ecef' : '#f6e2d2');
            font(800, 44); text(pct(r.winRate), cx, by + 54, C.ink, 'center');
            font(600, 24); text(`${wl(r.wins, r.losses)} · Elo ${sign(r.elo)}`, cx, by + 90, C.muted, 'center');
          });
          y = stepTop + 180;
        }
        // Rest of the standings
        const rest = rows.slice(top.length);
        if (rest.length) {
          section(t('Standings'));
          rest.forEach((r) => {
            y += 14;
            rect(P, y, W - P * 2, 76, 18, C.card);
            font(800, 28); text(String(r.place), P + 34, y + 48, C.muted, 'center');
            avatarAt(r.id, P + 98, y + 38, 24);
            font(600, 30); text(fit(nameOf(r.id), 430), P + 140, y + 49, C.ink);
            font(600, 26); text(wl(r.wins, r.losses), W - P - 300, y + 48, C.muted, 'right');
            font(800, 30); text(pct(r.winRate), W - P - 150, y + 49, C.ink, 'right');
            font(600, 26); text(sign(r.elo), W - P - 24, y + 48, r.elo > 0 ? C.up : r.elo < 0 ? C.down : C.muted, 'right');
            y += 76;
          });
        }
        // Match results
        if (ms.length) {
          section(`${t('Results')} · ${cnt(ms.length, t('match'), t('matches'))}`);
          const shown = ms.slice(0, 14);
          const half = (W - P * 2 - 150) / 2;
          shown.forEach((m, i) => {
            y += 10;
            const a = m.teamA.map(nameOf).join(' & '), b = m.teamB.map(nameOf).join(' & ');
            const scored = PB.hasScore(m.scoreA, m.scoreB);
            font(400, 22); text(`#${i + 1}`, P, y + 40, C.muted);
            font(m.winner === 'A' ? 800 : 400, 26); text(fit(a, half - 50), P + 50 + half - 50, y + 40, m.winner === 'A' ? C.ink : C.muted, 'right');
            rect(P + 50 + half - 50 + 14, y + 8, 122, 46, 14, C.brand);
            font(800, 26); text(scored ? `${m.scoreA} – ${m.scoreB}` : (m.winner === 'A' ? `${t('Won')} – ` : `– ${t('Won')}`), P + 50 + half + 25, y + 40, '#f5f4ef', 'center');
            font(m.winner === 'B' ? 800 : 400, 26); text(fit(b, half - 50), P + 50 + half + 100, y + 40, m.winner === 'B' ? C.ink : C.muted);
            y += 54;
          });
          if (ms.length > shown.length) { y += 40; font(400, 24); text(L`… and ${ms.length - shown.length} more`, P, y, C.muted); }
        }
        // New badges
        if (nb.length) {
          section(t('New badges'));
          y += 14;
          let x = P;
          nb.forEach((n) => {
            font(600, 26);
            const label = `${t(n.badge.name)} · ${nameOf(n.id)}`;
            const w = Math.min(ctx.measureText(label).width + 90, W - P * 2);
            if (x + w > W - P) { x = P; y += 74; }
            rect(x, y, w, 60, 30, C.card);
            font(400, 30); text(n.badge.icon, x + 22, y + 41, C.ink);
            font(600, 26); text(fit(label, w - 80), x + 66, y + 40, C.ink);
            x += w + 12;
          });
          y += 60;
        }
        // Footer
        y += 70;
        font(600, 24);
        text(isClosed(s) ? `🔒 ${t('Session closed')}` : t('Provisional – session not closed yet'), P, y, C.muted);
        text('Kitchen King · ' + location.host, W - P, y, C.muted, 'right');
        return y + 50;
      };

      const probe = document.createElement('canvas').getContext('2d');
      const H = Math.ceil(draw(probe, false));
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      draw(ctx, true);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
      if (ui.modal !== forModal) return; // closed meanwhile
      Object.assign(forModal, { blob, url: URL.createObjectURL(blob), date: s.date });
    } catch (e) {
      if (ui.modal !== forModal) return;
      const why = I18N.tr(String(e.message || e));
      forModal.error = L`Could not create the image: ${why}`;
    }
    renderModal();
  }

  /* ---------- Members ---------- */
  function viewMembers() {
    const list = db.members.slice().sort((a, b) => (a.active === false) - (b.active === false) || !!a.guest - !!b.guest || a.name.localeCompare(b.name, 'vi'));
    const linked = db.members.filter((m) => m.userId).length;
    const youTag = ` <span class="tag mini">${t('you')}</span>`, adminTag = ` <span class="tag mini ok">${t('Admin')}</span>`;
    const rows = list.map((m) => {
      const rating = Math.round(calc.rating[m.id]), games = cnt(calc.games[m.id], t('match'), t('matches'));
      return `
      <button class="mem ${m.active === false ? 'dim' : ''}" data-act="edit-member" data-id="${m.id}">
        ${avatar(m.id)}
        <span class="grow"><b>${esc(m.name)}</b>${m.guest ? guestTag() : ''}${isMe(m.id) ? youTag : ''}${remote && m.role === 'admin' ? adminTag : ''}${remote && m.userId ? ` <span class="linked" title="${t('Signed in')}">${ICON.link}</span>` : ''}
          <small>${L`${rating} rating · ${games}`}${m.bank && m.bank.account ? ' · 🏦' : ''}${m.active === false ? ` · ${t('inactive')}` : ''}</small>
          ${!m.guest && Object.keys(bdg.earned[m.id]).length ? `<span class="mem-bd">${PB.BADGES.filter((b) => bdg.earned[m.id][b.key]).map((b) => `<span title="${esc(t(b.name))}">${b.icon}</span>`).join('')}</span>` : ''}</span>
        <span class="chev">›</span>
      </button>`;
    }).join('');
    const add = isAdmin() ? `<button class="btn primary grow" data-act="new-member">+ ${t('Add member')}</button>` : '';
    const invite = remote && isAdmin() ? `<button class="btn grow" data-act="copy-invite">${ICON.link} ${t('Copy invite link')}</button>` : '';
    return `${pageHead()}
      ${viewJoinRequests()}
      ${add || invite ? `<div class="row">${add}${invite}</div>` : `<p class="muted small">${t('Tap your name to pick your icon or add your bank account.')}</p>`}
      <div class="sec-row"><h2 class="sec">${L`Members (${db.members.length})`}</h2>${remote ? `<span class="muted small">${L`${linked} signed in`}</span>` : ''}</div>
      <div class="card list">${rows || `<p class="muted center">${t('No members yet.')}</p>`}</div>`;
  }

  // Admins approve or decline people who opened the invite link.
  // Icon + colour choice. Shown on the draft in the member form; saved with the member.
  function viewAvatarPicker(m) {
    const pick = parseAvatar(m.avatar);
    let h = 0;
    for (const c of String(m.id)) h = (h * 31 + c.charCodeAt(0)) | 0;
    const [bg, fg] = AV[pick.color != null ? pick.color : Math.abs(h) % 6];
    const initial = ((m.name || '').trim()[0] || '?').toUpperCase();
    const btn = (ic) => `<button class="ap-ic ${pick.icon === ic ? 'on' : ''}" data-act="pick-icon" data-v="${ic}" ${ic ? '' : `title="${t('Use my initial')}"`}>${ic || esc(initial)}</button>`;
    const icons = AV_SETS.map(([group, keys], i) => `<small class="muted ap-grp">${t(group)}</small><div class="ap-icons">${i ? '' : btn('')}${keys.map(btn).join('')}</div>`).join('');
    const colors = AV.map(([b, f], i) => `<button class="ap-col ${pick.color === i ? 'on' : ''}" data-act="pick-color" data-v="${i}" style="background:${b};color:${f}" aria-label="${L`Colour ${i + 1}`}">●</button>`).join('');
    return `<div class="ap"><span class="av xl ${pick.icon ? 'emo' : ''}" style="background:${bg};color:${fg}">${esc(pick.icon || initial)}</span>
      <div class="grow"><div class="ap-lbl">${t('Your icon')}</div>${icons}
      <div class="ap-lbl">${t('Colour')}</div><div class="ap-cols">${colors}</div></div></div>`;
  }

  // Played a match, played in a session or booked one: deleting would change past results or costs.
  function memberUsed(id) {
    return db.matches.some((x) => x.teamA.includes(id) || x.teamB.includes(id))
      || db.sessions.some((x) => x.bookerId === id || x.attendees.some((a) => a.id === id));
  }

  function viewJoinRequests() {
    const list = remote && isAdmin() ? db.joinRequests || [] : [];
    if (!list.length) return '';
    const rows = list.map((r) => {
      const existing = r.memberId && member(r.memberId);
      const name = esc(existing ? existing.name : r.newName || '?');
      const who = existing ? L`wants to join as <b>${name}</b> <span class="muted">(existing player)</span>`
        : L`wants to join as <b>${name}</b> <span class="muted">(new player)</span>`;
      return `<div class="req">
        <div class="req-who"><span class="req-mail">${esc(r.email || t('Unknown account'))}</span><span>${who}</span>
          <small class="muted">${r.at ? new Date(r.at).toLocaleString(I18N.lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</small></div>
        <div class="row"><button class="btn grow" data-act="decline-req" data-id="${r.id}">${t('Decline')}</button>
          <button class="btn primary grow" data-act="approve-req" data-id="${r.id}">${t('Approve')}</button></div></div>`;
    }).join('');
    return `<section class="card reqs"><h3>🔔 ${L`Join requests (${list.length})`}</h3>
      <p class="muted small">${t('Only approve people you know. Approving links their account to that name, so their past matches and rating stay theirs.')}</p>${rows}</section>`;
  }

  function viewMemberForm() {
    const m = ui.modal.draft;
    const used = memberUsed(m.id);
    const saved = member(m.id), admin = isAdmin() && saved && !isMe(m.id);
    const banks = PB.BANKS.map(([bin, n]) => `<option value="${bin}" ${m.bank.bin === bin ? 'selected' : ''}>${n}</option>`).join('');
    const who = saved ? esc(saved.name) : '';
    const removeNote = L`${who} has played or paid in this group, so their name stays in the match history and past costs. Removing signs their account out of this group and marks them inactive. Tick Active again later to bring them back.`;
    const deleteNote = saved && saved.userId
      ? L`${who} has no matches or sessions yet, so they can be deleted completely (their account also loses access to this group).`
      : L`${who} has no matches or sessions yet, so they can be deleted completely.`;
    return `<div class="form-head"><button class="link" data-act="close">‹ ${t('Back')}</button></div>
      <h2>${!member(m.id) ? t('Add member') : isMe(m.id) ? t('My Profile') : t('Update Profile')}</h2>
      <label>${t('Name')}<input data-f="d.name" value="${esc(m.name)}" placeholder="${t('e.g. Tuna')}"></label>
      <fieldset><legend>${t('Bank account for payments')}</legend>
        <p class="muted small fs-note">${t('Used when this player books the court.')}</p>
        <label>${t('Bank')}<select data-f="d.bin"><option value="">– ${t('none')} –</option>${banks}</select></label>
        <label>${t('Account number')}<input data-f="d.account" inputmode="numeric" value="${esc(m.bank.account)}"></label>
        <label>${t('Account holder')}<input data-f="d.bankName" value="${esc(m.bank.name)}" placeholder="NGUYEN VAN A"></label>
      </fieldset>
      ${viewAvatarPicker(m)}
      ${member(m.id) && isAdmin() ? `<label class="row"><input type="checkbox" data-f="d.active" ${m.active !== false ? 'checked' : ''}> ${t('Active')}</label>` : ''}
      ${isAdmin() ? `<label class="row"><input type="checkbox" data-f="d.guest" ${m.guest ? 'checked' : ''}> ${t('Guest (plays and pays, but is not on the leaderboard, highlights or badges)')}</label>` : ''}
      ${remote && isAdmin() && m.userId && !isMe(m.id) ? `<label class="row"><input type="checkbox" data-f="d.admin" ${m.role === 'admin' ? 'checked' : ''}> ${t('Admin (edit costs, delete matches, manage members)')}</label>` : ''}
      ${admin && (used ? saved.userId || saved.active !== false : true) ? `<div class="danger-zone">
        ${used
          ? `<button class="btn danger block" data-act="remove-member">${t('Remove from group')}</button>
             <p class="muted small">${removeNote}</p>`
          : `<button class="btn danger block" data-act="del-member">${t('Delete member')}</button>
             <p class="muted small">${deleteNote}</p>`}
      </div>` : ''}
      <div class="row">
        <button class="btn grow" data-act="close">${t('Cancel')}</button>
        <button class="btn primary grow" data-act="save-member">${t('Save')}</button>
      </div>`;
  }

  /* ---------- Settings ---------- */
  // Settings: a profile card, then one list of actions, then the rating rules (folded by default).
  function viewSettings() {
    const row = (act, icon, label, cls = '') => `<button class="set-row ${cls}" data-act="${act}"><span class="set-ic">${icon}</span><span class="grow">${label}</span><span class="chev">›</span></button>`;
    const items = [
      canInstall() && row('install', '📲', t('Install app')),
      remote && row('groups', '👥', L`Groups (${myGroups().length})`),
      row('export', '💾', t('Download backup')),
      !remote && `<label class="set-row"><span class="set-ic">📥</span><span class="grow">${t('Import backup')}</span><span class="chev">›</span><input type="file" accept="application/json" data-f="import" hidden></label>`,
      !remote && row('reset', '🗑', t('Delete all data'), 'danger'),
      remote && row('logout', '↪', t('Sign out'), 'danger'),
    ].filter(Boolean).join('');
    return `<div class="sub-head"><button class="link" data-tab="me">‹ ${t('Me')}</button><h2>${t('Settings')}</h2></div>
      ${remote ? viewAccount() : ''}
      <div class="card set-list">${items}</div>
      ${remote ? '' : `<p class="muted small">${t('Data is stored on this device only. Fill in config.js to share it with the group through Supabase.')}</p>`}
      ${viewEloRules()}`;
  }

  // Language: two small flags in the top bar (SVG, because flag emoji do not show on Windows).
  const FLAG = {
    vi: '<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#da251d"/><polygon fill="#ff0" points="15,4 16.18,7.63 20,7.63 16.91,9.87 18.09,13.5 15,11.26 11.91,13.5 13.09,9.87 10,7.63 13.82,7.63"/></svg>',
    en: '<svg viewBox="0 0 60 40"><clipPath id="fl-uk"><path d="M30,20 h30 v20 z v20 h-30 z h-30 v-20 z v-20 h30 z"/></clipPath><rect width="60" height="40" fill="#012169"/><path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" stroke-width="8"/><path d="M0,0 L60,40 M60,0 L0,40" clip-path="url(#fl-uk)" stroke="#c8102e" stroke-width="5"/><path d="M30,0 v40 M0,20 h60" stroke="#fff" stroke-width="12"/><path d="M30,0 v40 M0,20 h60" stroke="#c8102e" stroke-width="7"/></svg>',
  };
  // Install as an app: Chrome / Edge / Android give a prompt; iPhone and iPad need Share > Add to Home Screen.
  let installEvt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canInstall = () => !standalone() && (!!installEvt || isIOS());
  function refreshInstall() {
    if (db && !gate && ui.tab === 'settings') $('#view').innerHTML = viewSettings();
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; refreshInstall(); });
  addEventListener('appinstalled', () => { installEvt = null; toast(t('App installed – open it from your home screen')); refreshInstall(); });

  const LANGS = [['vi', 'Tiếng Việt', 'VI'], ['en', 'English', 'EN']];
  // Top-bar dropdown: the current flag and code; tap to open the list (names always in their own language).
  function langDropdown() {
    const cur = LANGS.find((l) => l[0] === I18N.lang) || LANGS[1];
    const opts = LANGS.map(([v, name]) => `<button class="lang-opt ${v === cur[0] ? 'on' : ''}" role="option" aria-selected="${v === cur[0]}" data-act="lang" data-v="${v}" lang="${v}">
        <span class="flag">${FLAG[v]}</span><span class="grow">${name}</span>${v === cur[0] ? '<span class="tick">✓</span>' : ''}</button>`).join('');
    return `<button class="lang-cur" data-act="lang-open" aria-haspopup="listbox" aria-expanded="${!!ui.langOpen}" aria-label="${t('Language')}">
        <span class="flag">${FLAG[cur[0]]}</span><b>${cur[2]}</b><span class="caret">▾</span></button>
      ${ui.langOpen ? `<div class="lang-menu" role="listbox">${opts}</div>` : ''}`;
  }

  // The Elo rules are fixed (logic.js ELO); this only explains them. Examples are computed by the
  // same functions the ratings use, so the numbers here always match the app.
  function viewEloRules() {
    const E = PB.ELO, win = E.k / 2, winNew = E.kNew / 2;
    return `<details class="card elo" id="elo" ${ui.eloOpen ? 'open' : ''}><summary><span class="set-ic">📖</span><span class="grow">${t('How the rating works')}</span><span class="chev">›</span></summary>
      <p class="muted small">${t('The rules are fixed for the whole group and cannot be changed. Ratings are always recalculated from the first match in order, so editing or deleting an old match still gives the right result.')}</p>
      <ol class="rules">
        <li>${L`<b>Starting rating</b>: everyone starts at <b>${E.start}</b>.`}</li>
        <li>${L`<b>Win: +${win}</b> · <b>Loss: −${win}</b> for every player on the team.`}</li>
        <li>${L`Each player’s first <b>${E.newGames} matches</b> count <b>±${winNew}</b> so new players find their level faster.`}</li>
        <li>${t('The opponents’ rating and the score margin do not matter: 11–9 and 11–0 are worth the same.')}</li>
        <li>${L`<b>Equal ratings</b> are ranked by head-to-head: wins minus losses in matches where those players faced each other. Still equal = shared place.`}</li>
        <li>${L`Players appear on the leaderboard after <b>${E.hideUntil} matches</b>.`}</li>
      </ol>
      <h4>${L`Examples (players past their first ${E.newGames} matches)`}</h4>
      <div class="ex">
        <div><span>${t('Win 11–9')}</span><b class="up">+${win}</b></div>
        <div><span>${t('Win 11–0 against the top-rated team')}</span><b class="up">+${win}</b></div>
        <div><span>${t('Lose 9–11')}</span><b class="down">−${win}</b></div>
      </div>
      <p class="muted small">${L`So a rating is ${E.start} + ${win} × (wins − losses), plus a little extra movement in each player’s first ${E.newGames} matches.`}</p></details>`;
  }

  function viewAccount() {
    const m = member(me().memberId);
    const left = isAdmin() && Store.localLeftovers();
    const role = isAdmin() ? t('Admin') : t('Member');
    const body = `${m ? avatar(m.id, 'lg') : ''}<span class="grow"><b>${esc(m ? m.name : '?')}</b>
        <small>${esc(me().email || '')}</small><span class="tag mini ${isAdmin() ? 'ok' : ''}">${role}</span></span>`;
    return `${m ? `<button class="card set-me" data-act="edit-member" data-id="${m.id}">${body}<span class="set-edit">${t('Edit')} ›</span></button>`
      : `<div class="card set-me">${body}</div>`}
      ${left ? `<div class="card"><p class="muted small">${L`This device still has old data not yet in the group: ${left.members.length} players, ${left.sessions.length} sessions, ${left.matches.length} matches. Players with the same name are merged.`}</p>
        <div class="row wrap"><button class="btn primary" data-act="upload-local">${t('Upload to group')}</button><button class="btn" data-act="forget-local">${t('Discard old data')}</button></div></div>` : ''}`;
  }

  function viewInstall() {
    return `<h2>📲 ${t('Install Kitchen King')}</h2>
      <p>${t('On iPhone / iPad, open this page in <b>Safari</b>, then:')}</p>
      <ol class="install-steps">
        <li>${t('Tap the <b>Share</b> button <span class="ios-share">⬆</span> at the bottom (or top) of Safari.')}</li>
        <li>${t('Scroll down and tap <b>Add to Home Screen</b>.')}</li>
        <li>${t('Tap <b>Add</b>. The app opens full screen from its icon, like any other app.')}</li>
      </ol>
      <div class="row"><button class="btn primary grow" data-act="close">${t('Got it')}</button></div>`;
  }

  /* ---------- Groups (one account can play in several) ---------- */
  function viewGroups() {
    const rename = isAdmin() ? `<div class="grp-rename"><label>${t('Group name')}<input id="grp-name" value="${esc(db.group.name)}" maxlength="60" enterkeyhint="done"></label>
        <button class="btn primary" data-act="rename-group">${t('Save')}</button></div>` : '';
    if (!remote) return `<h2>${t('Rename group')}</h2>${rename}<div class="row"><button class="btn grow" data-act="close">${t('Close')}</button></div>`;
    const list = myGroups();
    const rows = list.map((g) => {
      const on = g.id === me().groupId;
      return `<button class="grp ${on ? 'on' : ''}" data-act="switch-group" data-id="${g.id}" ${on ? 'disabled' : ''}>
        <span class="grp-ic">${esc((g.name.trim()[0] || '?').toUpperCase())}</span>
        <span class="grow"><b>${esc(g.name)}</b><small>${g.role === 'admin' ? t('Admin') : t('Member')}</small></span>
        ${on ? `<span class="tag mini">${t('Current')}</span>` : `<span class="muted">${t('Open')} ›</span>`}</button>`;
    }).join('');
    const pending = (me().pending || []).map((r) => {
      const as = esc(r.name || '?');
      return `<div class="grp wait">
        <span class="grp-ic">⏳</span><span class="grow"><b>${esc(r.group_name)}</b><small>${L`Waiting for an admin to approve (as ${as})`}</small></span>
        <button class="btn" data-act="cancel-req" data-id="${r.id}">${t('Cancel')}</button></div>`;
    }).join('');
    return `${rename ? `<h2>${t('This group')}</h2>${rename}` : ''}<h2>${t('Your groups')}</h2>
      <p class="muted small">${t('Play with different crews? Each group has its own members, sessions, ratings and money. To join someone else’s group, open the invite link their admin sends you.')}</p>
      <div class="grp-list">${rows}${pending}</div>
      <div class="row"><button class="btn grow" data-act="close">${t('Close')}</button>
        <button class="btn primary grow" data-act="new-group">+ ${t('New group')}</button></div>`;
  }

  // Adding members writes to the members table, which only admins may do online.
  const canAddMember = () => !remote || isAdmin();
  const blankMember = (name, guest) => ({ id: Store.uid(), name, level: 'mid', bank: { bin: '', account: '', name: '' }, active: true, role: 'member', userId: null, avatar: '', guest: !!guest });
  function nameTaken(name, extra) {
    const n = name.trim().toLowerCase();
    return db.members.some((m) => m.name.trim().toLowerCase() === n) || (extra || []).some((m) => m.name.trim().toLowerCase() === n);
  }

  function lastSession() {
    return db.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
  }

  // Keep what was typed in the new-session form before it re-renders.
  function readNewSession() {
    const d = ui.modal.draft;
    const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
    if (v('ns-date') != null) d.date = v('ns-date');
    if (v('ns-venue') != null) d.venue = v('ns-venue');
    if (v('ns-booker') != null) d.bookerId = v('ns-booker');
    if (v('ns-new') != null) d.newName = v('ns-new');
    return d;
  }

  function viewNewSession() {
    const d = ui.modal.draft, picked = new Set(d.players), last = lastSession();
    const people = db.members.filter((m) => m.active !== false).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    const chip = (m, av) => `<button class="ns-p ${picked.has(m.id) ? 'on' : ''}" data-act="ns-player" data-id="${m.id}">
      ${av}<span>${esc(m.name)}${m.guest ? guestTag() : ''}</span>${picked.has(m.id) ? `<i>${d.players.indexOf(m.id) + 1}</i>` : ''}</button>`;
    const chips = people.slice().sort((a, b) => !!a.guest - !!b.guest).map((m) => chip(m, avatar(m.id, 'sm'))).join('')
      + (d.newPeople || []).map((m) => chip(m, `<span class="av sm new">${esc((m.name[0] || '?').toUpperCase())}</span>`)).join('');
    const add = canAddMember()
      ? `<div class="row ns-add"><input id="ns-new" class="grow" value="${esc(d.newName || '')}" placeholder="${t('New player’s name')}" maxlength="40" enterkeyhint="done">
          <button class="btn" data-act="ns-add">+ ${t('Add')}</button><button class="btn" data-act="ns-add" data-guest="1" title="${t('Guest: plays and pays, not on the leaderboard')}">+ ${t('Guest')}</button></div>`
      : `<p class="muted small">${t('Someone new? Ask an admin to add them on the Members tab.')}</p>`;
    const opts = db.members.filter((m) => m.active !== false || m.id === d.bookerId)
      .map((m) => `<option value="${m.id}" ${m.id === d.bookerId ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
    const n = d.players.length;
    return `<h2>${t('New session')}</h2>
      <div class="row wrap">
        <label class="grow">${t('Date')}<input id="ns-date" type="date" value="${esc(d.date)}"></label>
        <label class="grow">${t('Venue')}<input id="ns-venue" value="${esc(d.venue)}" placeholder="${t('e.g. Cau Giay Court')}"></label>
      </div>
      <label>${t('Court booker (receives payment)')}<select id="ns-booker"><option value="">– ${t('choose later')} –</option>${opts}</select></label>
      <div class="ns-head"><b>${L`Players (${n})`}</b>
        <span>${last && last.attendees.length ? `<button class="link" data-act="ns-same">${t('Same as last session')}</button>` : ''}
        ${n ? ` · <button class="link" data-act="ns-clear">${t('Clear')}</button>` : ''}</span></div>
      <div class="ns-list">${chips || `<p class="muted">${t('No members yet – add the first players below.')}</p>`}</div>
      ${add}
      <p class="muted small">${t('Tap in the order people arrive – the number decides who waits longest for the first games.')}</p>
      <div class="row"><button class="btn grow" data-act="close">${t('Cancel')}</button>
        <button class="btn primary grow" data-act="create-session">${n ? L`Create session · ${n} players` : t('Create session')}</button></div>`;
  }

  function viewNewGroup() {
    const mine = member(me().memberId);
    return `<h2>${t('New group')}</h2>
      <p class="muted small">${t('You’ll be the admin. Then copy the invite link (Settings) and send it to the players.')}</p>
      <label>${t('Group name')}<input id="ng-group" placeholder="${t('e.g. Sunday Crew')}" maxlength="60"></label>
      <label>${t('Your name in this group')}<input id="ng-name" value="${esc(mine ? mine.name : '')}" maxlength="40"></label>
      <div class="row"><button class="btn grow" data-act="groups">${t('Back')}</button>
        <button class="btn primary grow" data-act="create-new-group">${t('Create group')}</button></div>`;
  }

  /* ---------- Sign-in / group gate ---------- */
  // The language switch sits under every sign-in / group screen so people can change it before signing in.
  function viewGate() {
    const body = gateBody();
    return body;
  }

  function gateBody() {
    const g = gate;
    const logo = `<div class="gate-logo"><img src="icons/icon.svg" alt=""><h2>Kitchen<em>King</em></h2>
      <p class="muted">${t('Elo rankings · fair rotations · split court fees')}</p></div>`;
    const foot = `<p class="gate-foot">🛡 ${t('Shared group data, synced securely')} · <a href="privacy.html">${t('Privacy')}</a></p>`;
    const google = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
    if (g.state === 'loading') return `<p class="muted center">${t('Loading…')}</p>`;
    if (g.state === 'error') return `${logo}<p class="warn center">${esc(I18N.tr(g.message))}</p><button class="btn primary block" data-act="retry">${t('Try again')}</button>`;
    const signOut = `<button class="btn block" data-act="logout">${t('Sign out')}</button>`;
    if (g.state === 'login') {
      const sentTo = esc(g.sent);
      if (g.sent) return `${logo}<div class="card center gate-card"><p>📧 ${L`Sign-in email sent to <b>${sentTo}</b>.`}</p>
        <p class="muted small">${t('Open the link in the email on this device. If the email has a code, enter it here (this also works when the app is installed on your home screen). No email? Check your spam folder.')}</p>
        <input id="gate-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="${t('Code from the email (if any)')}">
        <button class="btn primary block" data-act="login-code">${t('Confirm code')}</button></div>
        <button class="btn block" data-act="retry">${t('Back')}</button>`;
      const join = new URLSearchParams(location.search).get('join');
      return `<div class="gate">${logo}
        <div class="card gate-card">
          ${join ? `<p class="invite">🎉 ${t('You’ve been invited to a group. Sign in to continue.')}</p>` : ''}
          <button class="btn google block" data-act="login-google">${google} ${t('Continue with Google')}</button>
          <div class="or"><span>${t('or get a sign-in link by email')}</span></div>
          <input id="gate-email" type="email" placeholder="you@example.com" autocomplete="email">
          <button class="btn primary block" data-act="login-email">${t('Email me a sign-in link')}</button>
        </div>${foot}</div>`;
    }
    if (g.state === 'nogroup') {
      return `${logo}<p class="center">${t('You’re not in a group yet. If you were invited, open the <b>invite link</b> your admin sent you.')}</p>
        <div class="card"><h3>${t('Or create a new group (you’ll be the admin)')}</h3>
          <label>${t('Group name')}<input id="gate-group" value="${t('Pickleball Group')}"></label>
          <label>${t('Your name in the group')}<input id="gate-name" placeholder="${t('e.g. Tuna')}"></label>
          <button class="btn primary block" data-act="create-group">${t('Create group')}</button></div>
        ${signOut}`;
    }
    if (g.state === 'join') {
      const names = g.info.members.map((m) => `<button class="chip" data-act="claim" data-id="${m.id}">${esc(m.name)}</button>`).join('');
      const group = esc(g.info.name);
      return `${logo}<p class="center">${L`Join <b>${group}</b>`}</p>
        <p class="muted small center">${t('Pick your name or add a new one. A group admin approves your request before you can see the group.')}</p>
        <div class="card"><h3>${t('Which one is you?')}</h3>
          ${names ? `<div class="picker">${names}</div>` : `<p class="muted">${t('No unclaimed names left.')}</p>`}</div>
        <div class="card"><h3>${t('My name isn’t listed')}</h3>
          <label>${t('Your name')}<input id="gate-name" placeholder="${t('e.g. Tuna')}"></label>
          <button class="btn primary block" data-act="claim-new">${t('Ask to join')}</button></div>
        ${signOut}`;
    }
    if (g.state === 'pending') {
      const rows = g.requests.map((r) => {
        const as = esc(r.name || '?');
        return `<div class="card req-wait"><div class="grow"><b>${esc(r.group_name)}</b>
          <small class="muted">${L`as ${as} · waiting for an admin`}</small></div>
        <button class="btn" data-act="cancel-req" data-id="${r.id}">${t('Cancel')}</button></div>`;
      }).join('');
      return `${logo}<p class="center">⏳ ${t('<b>Request sent.</b> A group admin needs to approve it. This page checks again by itself, or tap the button below.')}</p>
        ${rows}
        <button class="btn primary block" data-act="retry">${t('Check again')}</button>
        ${signOut}`;
    }
    return '';
  }

  /* ---------- actions ---------- */
  const act = {
    tab: (el) => { ui.tab = el.dataset.tab; ui.modal = null; render(); },
    back: () => { ui.sessionId = null; render(); },
    sub: (el) => { ui.sub = el.dataset.v; render(); },
    // New session: pick date, venue, booker and the players in one form.
    'new-session': () => {
      const last = lastSession();
      ui.modal = { type: 'new-session', draft: { date: today(), venue: last ? last.venue : '', bookerId: last ? last.bookerId : '', players: [] } };
      render();
    },
    'ns-player': (el) => {
      const d = readNewSession(), i = d.players.indexOf(el.dataset.id);
      if (i >= 0) d.players.splice(i, 1); else d.players.push(el.dataset.id);
      renderModal();
    },
    'ns-same': () => {
      const d = readNewSession(), last = lastSession();
      if (last) d.players = last.attendees.map((a) => a.id).filter((id) => { const m = member(id); return m && m.active !== false; });
      renderModal();
    },
    'ns-add': (el) => {
      const d = readNewSession(), name = (d.newName || '').trim(), guest = !!(el && el.dataset && el.dataset.guest);
      if (!name) { toast(t('Type the new player’s name')); return; }
      d.newPeople = d.newPeople || [];
      if (nameTaken(name, d.newPeople)) { toast(t('This name is already in the group – pick it from the list')); return; }
      const m = blankMember(name, guest);
      d.newPeople.push(m); d.players.push(m.id); d.newName = '';
      renderModal(); const box = $('#ns-new'); if (box) box.focus();
    },
    'pt-add': (btn) => {
      const s = session(ui.sessionId), el = $('#pt-new'), name = (el && el.value || '').trim(), guest = !!(btn && btn.dataset && btn.dataset.guest);
      if (!name) { toast(t('Type the new player’s name')); return; }
      if (nameTaken(name)) { toast(t('This name is already in the group – tap it in the list')); return; }
      const m = blankMember(name, guest);
      db.members.push(m); s.attendees.push({ id: m.id, at: `${s.date}T${nowTime()}` });
      commit(guest ? L`${name} added as a guest` : L`${name} added`); const box = $('#pt-new'); if (box) box.focus();
    },
    'ns-clear': () => { readNewSession().players = []; renderModal(); },
    'create-session': () => {
      const d = readNewSession();
      if (!d.date) { toast(t('Pick a date')); return; }
      if (!d.players.length && !confirm(t('No players picked. Create the session anyway? You can add them later on the Players tab.'))) return;
      // Pick order sets the queue tie-break (earlier = waits longer), one second apart.
      const t0 = new Date();
      const at = (i) => { const x = new Date(t0.getTime() + i * 1000); return `${d.date}T${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}`; };
      (d.newPeople || []).forEach((m) => { if (d.players.includes(m.id)) db.members.push(m); });
      const s = { id: Store.uid(), date: d.date, venue: d.venue.trim(), outdoor: false, bookerId: d.bookerId,
        attendees: d.players.map((id, i) => ({ id, at: at(i) })), expenses: [], paid: {} };
      // Only an admin or the booker may add costs (database rule), so only they get the empty "Court fee" line.
      if (!remote || canMoney(s)) s.expenses.push({ id: Store.uid(), label: t('Court fee'), amount: 0 });
      db.sessions.push(s); ui.sessionId = s.id; ui.sub = s.attendees.length ? 'matches' : 'people'; ui.modal = null;
      commit(t('Session created'));
    },
    'open-session': (el) => { ui.tab = 'session'; ui.sessionId = el.dataset.id; ui.sub = isClosed(session(el.dataset.id)) ? 'rank' : 'matches'; render(); },
    'close-session': () => {
      const s = session(ui.sessionId);
      if (!closeChecks(s, sessionMatches(s.id)).every((c) => c.ok)) return;
      if (!confirm(t('Close this session? Scores, attendance and payments will be locked and nobody can change them.'))) return;
      s.closedAt = new Date().toISOString(); s.closedBy = (me() && me().memberId) || null;
      commit(t('Session closed 🔒'));
    },
    reopen: () => {
      const s = session(ui.sessionId);
      if (!isAdmin() || !confirm(t('Reopen this session for editing? Remember to close it again when you are done.'))) return;
      s.closedAt = null; s.closedBy = null;
      commit(t('Session reopened'));
    },
    share: () => { ui.modal = { type: 'share', sessionId: ui.sessionId }; render(); makeShareImage(session(ui.sessionId)); },
    'share-send': () => shareImage('send'),
    'share-copy': () => shareImage('copy'),
    'share-save': () => shareImage('save'),
    'toggle-att': (el) => {
      const s = session(ui.sessionId), i = s.attendees.findIndex((a) => a.id === el.dataset.id);
      if (i >= 0) s.attendees.splice(i, 1); else s.attendees.push({ id: el.dataset.id, at: `${s.date}T${nowTime()}` });
      commit();
    },
    record: () => { ui.form = newForm(ui.sessionId); ui.modal = { type: 'record' }; render(); },
    'record-next': () => {
      const s = session(ui.sessionId);
      const next = PB.suggestNext(s.attendees, sessionMatches(s.id), calc.rating, db.settings.lastFormat || 'doubles');
      ui.form = newForm(ui.sessionId, next); ui.modal = { type: 'record' }; render();
    },
    'edit-match': (el) => {
      const m = db.matches.find((x) => x.id === el.dataset.id);
      ui.form = Object.assign(newForm(m.sessionId, m), { id: m.id, scoreA: m.scoreA || 0, scoreB: m.scoreB || 0, gameTo: m.gameTo || 11, manualWinner: m.winner });
      ui.modal = { type: 'record' }; render();
    },
    format: (el) => {
      const f = ui.form, n = el.dataset.v === 'singles' ? 1 : 2;
      f.format = el.dataset.v; f.A = f.A.concat([null, null]).slice(0, n); f.B = f.B.concat([null, null]).slice(0, n); f.active = null;
      renderModal();
    },
    slot: (el) => { const f = ui.form; f.active = f.active === el.dataset.v ? null : el.dataset.v; renderModal(); },
    pick: (el) => {
      const f = ui.form, id = el.dataset.id;
      const keys = []; f.A.forEach((_, i) => keys.push('A' + i)); f.B.forEach((_, i) => keys.push('B' + i));
      const at = (k) => f[k[0]][+k[1]];
      const put = (k, v) => { f[k[0]][+k[1]] = v; };
      const current = keys.find((k) => at(k) === id);
      if (current) { put(current, null); f.active = current; renderModal(); return; }
      const key = f.active || keys.find((k) => !at(k));
      if (!key) { toast(t('All spots are filled – tap a spot on the court to swap')); return; }
      put(key, id);
      f.active = keys.find((k) => !at(k)) || null;
      renderModal();
    },
    suggest: () => {
      const f = ui.form, s = session(f.sessionId);
      const next = PB.suggestNext(s.attendees, sessionMatches(s.id), calc.rating, f.format);
      if (!next) { toast(t('Not enough players in this session')); return; }
      f.A = next.teamA.slice(); f.B = next.teamB.slice(); f.active = null; renderModal();
    },
    keep: () => {
      const f = ui.form; f.format = f.prev.teamA.length === 1 ? 'singles' : 'doubles';
      f.A = f.prev.teamA.slice(); f.B = f.prev.teamB.slice(); renderModal();
    },
    'clear-slots': () => { const f = ui.form; f.A = f.A.map(() => null); f.B = f.B.map(() => null); f.active = 'A0'; renderModal(); },
    'game-to': (el) => { ui.form.gameTo = +el.dataset.v; renderModal(); },
    score: (el) => { const k = 'score' + el.dataset.v; ui.form[k] = Math.max(0, ui.form[k] + +el.dataset.d); renderModal(); },
    'score-set': (el) => { ui.form['score' + el.dataset.v] = ui.form.gameTo; renderModal(); },
    winner: (el) => { ui.form.manualWinner = el.dataset.v; renderModal(); },
    'save-match': () => { if (saveMatch()) { ui.modal = null; ui.form = null; commit(t('Match saved')); } },
    'save-next': () => {
      const saved = saveMatch();
      if (!saved) return;
      Store.save(db);
      calc = PB.computeRatings(db.members, db.matches);
      const s = session(saved.sessionId);
      const next = s.attendees.length ? PB.suggestNext(s.attendees, sessionMatches(s.id), calc.rating, saved.format) : null;
      ui.form = newForm(s.id, next || saved, { teamA: saved.teamA, teamB: saved.teamB });
      ui.form.gameTo = saved.gameTo;
      ui.modal = { type: 'record' };
      commit(next ? t('Saved – next match lined up') : t('Saved'));
    },
    'del-match': () => {
      if (!confirm(t('Delete this match? Everyone’s ratings will be recalculated.'))) return;
      db.matches = db.matches.filter((m) => m.id !== ui.form.id); ui.modal = null; ui.form = null; commit(t('Match deleted'));
    },
    close: () => { ui.modal = null; ui.form = null; render(); },
    'add-exp': (el) => { session(ui.sessionId).expenses.push({ id: Store.uid(), label: el.dataset.v, amount: 0 }); commit(); },
    'del-exp': (el) => { const s = session(ui.sessionId); s.expenses = s.expenses.filter((e) => e.id !== el.dataset.id); commit(); },
    qr: (el) => { ui.modal = { type: 'qr', id: el.dataset.id }; render(); },
    'toggle-paid': (el) => {
      const s = session(ui.sessionId), id = el.dataset.id;
      if (s.paid[id]) delete s.paid[id]; else s.paid[id] = new Date().toISOString();
      if (el.dataset.close) ui.modal = null;
      commit();
    },
    'copy-remind': () => {
      const s = session(ui.sessionId), booker = member(s.bookerId);
      const amount = PB.sharePerPerson(sessionTotal(s), s.attendees.length);
      const date = ddmm(s.date), each = PB.formatVnd(amount), names = unpaidIds(s).map(nameOf).join(', ');
      const bank = booker && booker.bank && booker.bank.account ? ` (${(PB.BANKS.find((b) => b[0] === booker.bank.bin) || [, ''])[1]} ${booker.bank.account})` : '';
      const text = L`🏓 Court fee ${date}: ${each} each` + (booker ? ' – ' + L`pay ${booker.name}` + bank : '') + '\n' + L`Still to pay: ${names}`;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(t('Copied – paste it into your group chat')), () => prompt(t('Copy this text:'), text));
    },
    player: (el) => { ui.modal = { type: 'player', id: el.dataset.id }; render(); },
    period: (el) => { ui.period = el.dataset.v; ui.offset = 0; render(); },
    'per-step': (el) => { ui.offset = Math.max(0, (ui.offset || 0) + Number(el.dataset.v)); render(); },
    sort: (el) => { ui.sort = el.dataset.v; render(); },
    'new-member': () => { ui.modal = { type: 'member', draft: { id: Store.uid(), name: '', level: 'mid', bank: { bin: '', account: '', name: '' }, active: true, role: 'member', userId: null } }; render(); },
    'edit-member': (el) => {
      if (!canEditMember(member(el.dataset.id))) { act.player(el); return; } const m = member(el.dataset.id); ui.modal = { type: 'member', draft: JSON.parse(JSON.stringify(Object.assign({ bank: { bin: '', account: '', name: '' } }, m))) }; render(); },
    'save-member': () => {
      const d = ui.modal.draft; d.name = d.name.trim();
      if (d.avatar === '|') d.avatar = '';
      if (!d.name) { toast(t('Enter a name')); return; }
      if (db.members.some((m) => m.id !== d.id && m.name.toLowerCase() === d.name.toLowerCase())) { toast(t('Another member already has this name')); return; }
      const i = db.members.findIndex((m) => m.id === d.id);
      if (i >= 0) db.members[i] = d; else db.members.push(d);
      ui.modal = null; commit(t('Saved'));
    },
    'del-session': () => {
      const s = session(ui.sessionId), ms = sessionMatches(s.id);
      if (isClosed(s) || !canDeleteSession(s, ms)) return;
      const costs = PB.formatVnd(sessionTotal(s)), date = ddmm(s.date);
      const what = [s.attendees.length && cnt(s.attendees.length, t('player'), t('players')),
        ms.length && cnt(ms.length, t('match'), t('matches')), sessionTotal(s) && L`costs of ${costs}`].filter(Boolean).join(', ');
      const head = s.venue ? L`Delete the session on ${date} at ${s.venue}?` : L`Delete the session on ${date}?`;
      const also = what ? '\n\n' + L`This also deletes ${what}.` + (ms.length ? ' ' + t('Ratings will be recalculated.') : '') : '';
      const msg = head + also + '\n\n' + t('This cannot be undone.');
      if (!confirm(msg)) return;
      if (!remote) {
        db.matches = db.matches.filter((m) => m.sessionId !== s.id);
        db.sessions = db.sessions.filter((x) => x.id !== s.id);
        ui.sessionId = null; commit(t('Session deleted'));
        return;
      }
      Store.deleteSession(s.id).then((fresh) => { db = fresh; ui.sessionId = null; toast(t('Session deleted')); render(); }, (e) => toast(e.message));
    },
    'pick-icon': (el) => { const d = ui.modal.draft, p = parseAvatar(d.avatar); d.avatar = `${el.dataset.v}|${p.color == null ? '' : p.color}`; renderModal(); },
    'pick-color': (el) => { const d = ui.modal.draft, p = parseAvatar(d.avatar); d.avatar = `${p.icon}|${el.dataset.v}`; renderModal(); },
    'remove-member': () => {
      const m = member(ui.modal.draft.id);
      if (!m || isMe(m.id) || !isAdmin()) return;
      if (!confirm(L`Remove ${m.name} from the group? Their account loses access now; their matches and payments stay in the history.`)) return;
      m.userId = null; m.role = 'member'; m.active = false;
      ui.modal = null; commit(L`${m.name} removed`);
    },
    'approve-req': (el) => {
      el.disabled = true;
      Store.approveRequest(el.dataset.id).then(() => Store.reload()).then((fresh) => { db = fresh; toast(t('Approved – they can open the group now')); render(); },
        (e) => { el.disabled = false; toast(e.message); });
    },
    'decline-req': (el) => {
      const r = (db.joinRequests || []).find((x) => x.id === el.dataset.id);
      if (!r || !confirm(r.email ? L`Decline the request from ${r.email}?` : t('Decline the request from this account?'))) return;
      Store.declineRequest(r.id).then(() => Store.reload()).then((fresh) => { db = fresh; toast(t('Request declined')); render(); }, (e) => toast(e.message));
    },
    'del-member': () => {
      const m = member(ui.modal.draft.id);
      if (!m || memberUsed(m.id) || !confirm(L`Delete ${m.name} completely? This cannot be undone.`)) return;
      const id = m.id;
      db.members = db.members.filter((m) => m.id !== id);
      db.sessions.forEach((s) => { s.attendees = s.attendees.filter((a) => a.id !== id); });
      ui.modal = null; commit(t('Deleted'));
    },
    'copy-invite': () => {
      const link = Store.inviteLink(db);
      const text = L`Join ${db.group.name} on Kitchen King: ${link}`;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(t('Invite link copied – paste it into your group chat')), () => prompt(t('Copy the invite link:'), link));
    },
    logout: () => { Store.signOut(); },
    retry: () => { boot(); },
    'login-google': () => { Store.signInGoogle().catch((e) => toast(e.message)); },
    'login-email': () => {
      const email = ($('#gate-email').value || '').trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { toast(t('Enter a valid email address')); return; }
      Store.signInEmail(email).then(() => { gate.sent = email; render(); }, (e) => toast(e.message));
    },
    'login-code': () => {
      const code = ($('#gate-code').value || '').replace(/\s/g, '');
      if (!/^\d{6,10}$/.test(code)) { toast(t('Enter the code from the email')); return; }
      Store.verifyCode(gate.sent, code).then(() => boot(), (e) => toast(L`The code is wrong or has expired: ${I18N.tr(String(e.message))}`));
    },
    groups: () => { ui.modal = { type: 'groups' }; render(); },
    'rename-group': () => {
      const el = $('#grp-name'), name = (el && el.value || '').trim();
      if (!name) { toast(t('Type a group name')); return; }
      if (name === db.group.name) { act.close(); return; }
      db.group.name = name; ui.modal = null; commit(t('Group name saved'));
    },
    'new-group': () => { ui.modal = { type: 'new-group' }; render(); $('#ng-group').focus(); },
    'switch-group': (el) => {
      // Come back to the same tab in the new group (the page reloads).
      try { sessionStorage.setItem('kk-open-tab', ui.tab); } catch (_) { /* private mode */ }
      Store.switchGroup(el.dataset.id);
    },
    'create-new-group': (el) => {
      const g = $('#ng-group').value.trim(), n = $('#ng-name').value.trim();
      if (!g || !n) { toast(t('Enter a group name and your name')); return; }
      if (myGroups().some((x) => x.name.trim().toLowerCase() === g.toLowerCase()) && !confirm(L`You already have a group called “${g}”. Create another one?`)) return;
      el.disabled = true;
      Store.createGroup(g, n).catch((e) => { el.disabled = false; toast(e.message); });
    },
    'create-group': () => {
      const g = $('#gate-group').value.trim(), n = $('#gate-name').value.trim();
      if (!g || !n) { toast(t('Enter a group name and your name')); return; }
      Store.createGroup(g, n).catch((e) => toast(e.message));
    },
    claim: (el) => {
      if (!confirm(L`Are you ${el.textContent.trim()}? The admin will be asked to approve.`)) return;
      Store.requestJoin(gate.code, el.dataset.id, null).then((r) => { if (r === 'pending') boot(); }, (e) => toast(e.message));
    },
    'claim-new': () => {
      const n = $('#gate-name').value.trim();
      if (!n) { toast(t('Enter your name')); return; }
      Store.requestJoin(gate.code, null, n).then((r) => { if (r === 'pending') boot(); }, (e) => toast(e.message));
    },
    'cancel-req': (el) => {
      if (!confirm(t('Cancel this join request?'))) return;
      Store.cancelRequest(el.dataset.id).then(() => {
        if (me()) { me().pending = (me().pending || []).filter((r) => r.id !== el.dataset.id); render(); } else boot();
      }, (e) => toast(e.message));
    },
    'upload-local': () => {
      const left = Store.localLeftovers();
      if (!left || !confirm(L`Upload ${left.members.length} players, ${left.sessions.length} sessions and ${left.matches.length} matches to the group?`)) return;
      db = Store.mergeLocal(db, left);
      Store.save(db);
      Store.forgetLocal();
      commit(t('Uploading data…'));
    },
    'forget-local': () => {
      if (!confirm(t('Discard the old data on this device? The group’s data in Supabase is not affected.'))) return;
      Store.forgetLocal(); render();
    },
    export: () => {
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `kitchenking-${today()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    lang: (el) => { ui.langOpen = false; I18N.setLang(el.dataset.v); render(); },
    install: async () => {
      if (installEvt) {
        // A prompt can be shown only once; the browser fires a new event if the user can still install.
        const e = installEvt; installEvt = null; e.prompt();
        await e.userChoice.catch(() => null);
        refreshInstall(); return;
      }
      ui.modal = { type: 'install' }; render();
    },
    'lang-open': () => { ui.langOpen = !ui.langOpen; $('#lang-dd').innerHTML = langDropdown(); },
    reset: () => {
      if (!confirm(t('Delete all members, sessions and matches on this device? This cannot be undone unless you have a backup file.'))) return;
      db = Store.empty(); Store.save(db); ui.sessionId = null; commit(t('Data deleted'));
    },
  };

  // Actions that change a session; refused once it is closed.
  const SESSION_EDIT = new Set(['toggle-att', 'record', 'record-next', 'edit-match', 'save-match', 'save-next', 'del-match', 'add-exp', 'del-exp', 'toggle-paid', 'qr', 'del-session', 'pt-add']);
  // Enter in a "new player" box adds them.
  document.addEventListener('toggle', (e) => { if (e.target.id === 'elo') ui.eloOpen = e.target.open; }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'ns-new') { e.preventDefault(); act['ns-add'](); }
    if (e.target.id === 'grp-name') { e.preventDefault(); act['rename-group'](); }
    if (e.target.id === 'pt-new') { e.preventDefault(); if (openSession()) act['pt-add'](); }
  });

  document.addEventListener('click', (e) => {
    if (ui.langOpen && !e.target.closest('#lang-dd')) { ui.langOpen = false; $('#lang-dd').innerHTML = langDropdown(); }
    if (e.target.closest('.rchart')) return; // tapping the chart reads values, it does not open the card
    const el = e.target.closest('[data-act], [data-tab]');
    if (el && !el.disabled) {
      if (SESSION_EDIT.has(el.dataset.act) && ui.sessionId && !openSession()) { toast(t('This session is closed and cannot be changed')); return; }
      (el.dataset.tab ? act.tab : act[el.dataset.act])(el); return;
    }
    if (e.target.id === 'modal') act.close();
  });

  // Rating chart: show the rating after the match under the finger / pointer.
  function chartHover(e) {
    const box = e.target.closest && e.target.closest('.rchart');
    if (!box) return;
    const pts = box.dataset.pts.split(';').map((p) => p.split('|'));
    const rect = box.getBoundingClientRect();
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - rect.left) / rect.width) * (pts.length - 1))));
    const vals = pts.map((p) => +p[0]);
    const lo = Math.min(...vals) - 8, hi = Math.max(...vals) + 8;
    const left = (i / (pts.length - 1)) * 100, top = (1 - (vals[i] - lo) / (hi - lo)) * 100;
    const dot = box.querySelector('.rc-dot'), tip = box.querySelector('.rc-tip');
    dot.style.left = left + '%'; dot.style.top = top + '%';
    tip.hidden = false;
    tip.innerHTML = `<b>${pts[i][0]}</b> ${esc(pts[i][1])}`;
    tip.style.left = Math.min(Math.max(left, 14), 86) + '%';
    box.classList.add('hover');
  }
  document.addEventListener('pointermove', chartHover);
  document.addEventListener('pointerdown', chartHover);
  document.addEventListener('pointerout', (e) => {
    const box = e.target.closest && e.target.closest('.rchart');
    if (!box || box.contains(e.relatedTarget)) return;
    const vals = box.dataset.pts.split(';').map((p) => +p.split('|')[0]);
    const lo = Math.min(...vals) - 8, hi = Math.max(...vals) + 8;
    const dot = box.querySelector('.rc-dot');
    dot.style.left = '100%'; dot.style.top = (1 - (vals[vals.length - 1] - lo) / (hi - lo)) * 100 + '%';
    box.querySelector('.rc-tip').hidden = true;
    box.classList.remove('hover');
  });

  // Field edits. Text fields save on change; nothing re-renders while typing.
  document.addEventListener('change', (e) => {
    const el = e.target, f = el.dataset.f;
    if (!f) return;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    const s = ui.sessionId && session(ui.sessionId);
    const d = ui.modal && ui.modal.draft;
    if (/^(s|e)\./.test(f) && isClosed(s)) { toast(t('This session is closed and cannot be changed')); render(); return; }
    if (f === 's.date' && val) { const old = s.date; s.date = val; moveSessionDate(s, old); commit(); }
    else if (f === 's.venue') { s.venue = val; commit(); }
    else if (f === 's.bookerId') { s.bookerId = val; delete s.paid[val]; commit(); }
    else if (f === 'e.label' || f === 'e.amount') {
      const ex = s.expenses.find((x) => x.id === el.dataset.id);
      if (f === 'e.label') ex.label = val; else ex.amount = Math.max(0, Number(val) || 0);
      commit();
    }
    else if (f === 'vs') { ui.modal.vs = val; renderModal(); }
    else if (d && f.startsWith('d.')) {
      const k = f.slice(2);
      if (k === 'bin') d.bank.bin = val; else if (k === 'account') d.bank.account = val.replace(/\s/g, '');
      else if (k === 'bankName') d.bank.name = val; else if (k === 'admin') d.role = val ? 'admin' : 'member'; else d[k] = val;
    }
    else if (f === 'group.name') { db.group.name = val.trim() || t('Pickleball Group'); commit(); }
    else if (f === 'import' && el.files[0]) {
      el.files[0].text().then((txt) => {
        if (!confirm(t('Replace all data on this device with the backup file?'))) return;
        try { db = Store.importJson(txt); ui.sessionId = null; commit(t('Data imported')); } catch (err) { toast(err.message); }
      });
    }
  });

  // Keep match times on the session's day when the session date is corrected.
  function moveSessionDate(s, oldDate) {
    if (oldDate === s.date) return;
    sessionMatches(s.id).forEach((m) => { m.playedAt = s.date + m.playedAt.slice(10); });
    s.attendees.forEach((a) => { a.at = s.date + a.at.slice(10); });
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Remote changes arrive while someone may be typing: wait until the field loses focus.
  function softRender() {
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { setTimeout(softRender, 1500); return; }
    render();
  }

  let pendingTimer = null;
  async function boot() {
    gate = { state: 'loading' }; render();
    try {
      const r = await Store.start({
        onRemote: (fresh) => { db = fresh; softRender(); },
        onError: (e) => {
          toast(L`Could not save: ${I18N.tr(String(e.message))}`);
          Store.reload().then((fresh) => { db = fresh; render(); }, () => {});
        },
      });
      if (r.state === 'ready') { db = r.db; gate = null; } else gate = r;
      clearTimeout(pendingTimer);
      if (gate && gate.state === 'pending') pendingTimer = setTimeout(() => { if (gate && gate.state === 'pending' && !document.hidden) boot(); else if (gate && gate.state === 'pending') document.addEventListener('visibilitychange', boot, { once: true }); }, 15000);
    } catch (e) {
      gate = { state: 'error', message: e.message || String(e) };
    }
    if (!gate && ui.sessionId && !session(ui.sessionId)) ui.sessionId = null;
    render();
  }
  boot();
})();
