/* Pickleball group app - screens. All data access goes through window.Store, all rules
   (Elo, queue, money) live in logic.js. */
(function () {
  'use strict';
  const PB = window.PB, Store = window.Store;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const ddmm = (iso) => { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; };
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(Math.round(n));
  const pct = (x) => Math.round(x * 100) + '%';

  let db = null;
  let gate = { state: 'loading' }; // login / nogroup / join / error screens before the app itself
  const remote = Store.mode === 'remote';
  const ui = { tab: 'session', sessionId: null, sub: 'matches', period: 'month', sort: 'rating', form: null, modal: null };
  let calc = null;

  /* ---------- helpers ---------- */
  const member = (id) => db.members.find((m) => m.id === id);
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

  // Line icons (stroke follows the text colour).
  const svg = (d, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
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

  // Round initial badge; the colour is fixed per member (from the id) so it never changes with rank.
  const AV = [['#e3edfa', '#2b5a8a'], ['#ece6fa', '#5a4494'], ['#fbefd6', '#80600f'], ['#dff1e6', '#2c6643'], ['#fce7df', '#94462a'], ['#e7ece6', '#4b574e']];
  function avatar(id, size = '') {
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
    const [bg, fg] = AV[Math.abs(h) % AV.length];
    const n = nameOf(id).trim();
    return `<span class="av ${size}" style="background:${bg};color:${fg}">${esc((n[0] || '?').toUpperCase())}</span>`;
  }

  const pageHead = () => `<div class="page-head"><div class="eyebrow">Nhóm</div><h1>${esc(db.group.name)}</h1></div>`;

  function commit(msg) {
    if (!Store.save(db)) toast('Không lưu được: bộ nhớ đầy hoặc bị chặn');
    else if (msg) toast(msg);
    render();
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ---------- render ---------- */
  function render() {
    document.body.classList.toggle('gated', !!gate);
    if (gate) { $('#me-btn').hidden = true; $('#view').innerHTML = viewGate(); renderModal(); return; }
    calc = PB.computeRatings(db.members, db.matches, db.settings);
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
    document.title = db.group.name + ' · Pickleball';
    const mine = me() && member(me().memberId);
    $('#me-btn').hidden = false;
    $('#me-btn').innerHTML = mine ? avatar(mine.id) : '<span class="av">⚙</span>';
    const views = { session: viewSession, dash: viewDashboard, members: viewMembers, settings: viewSettings };
    $('#view').innerHTML = views[ui.tab]();
    renderModal();
  }

  function renderModal() {
    const box = $('#modal');
    if (!ui.modal || gate) { box.hidden = true; box.innerHTML = ''; return; }
    const views = { record: viewRecord, qr: viewQr, member: viewMemberForm, player: viewPlayer };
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
    const body = ui.sub === 'people' ? viewAttendance(s) : ui.sub === 'money' ? viewMoney(s) : ui.sub === 'rank' ? viewSessionRank(s, ms) : viewMatches(s, ms);
    return `
      <button class="link" data-act="back">‹ Tất cả buổi chơi</button>
      <div class="card row wrap">
        <label class="grow">Ngày<input type="date" data-f="s.date" value="${esc(s.date)}"></label>
        <label class="grow">Sân<input data-f="s.venue" value="${esc(s.venue)}" placeholder="vd Sân Cầu Giấy"></label>
      </div>
      <div class="segs seg-group sub4">${sub('people', `Có mặt (${s.attendees.length})`)}${sub('matches', `Trận (${ms.length})`)}${sub('rank', 'Xếp hạng')}${sub('money', 'Chi phí')}</div>
      ${body}`;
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
        ${it.tied ? '<span class="tag mini">Đồng hạng</span>' : ''}
        <span class="pod-step"><b class="pod-val">${it.value}</b><small>${it.sub}</small>${it.extra || ''}</span>
      </button>`;
    };
    const order = [[items[1], 2], [items[0], 1], [items[2], 3]].filter(([it]) => it);
    return `<div class="podium">${order.map(([it, slot]) => col(it, slot)).join('')}</div>`;
  }

  // Standings for this session only.
  function viewSessionRank(s, ms) {
    const rows = PB.sessionStandings(db.members, ms, calc.deltas);
    if (!rows.length) return '<p class="muted center">Chưa có trận nào trong buổi này.</p>';
    const elo = (r) => `<small class="${r.elo > 0 ? 'up' : r.elo < 0 ? 'down' : 'muted'}">Elo ${sign(r.elo)}</small>`;
    const top = rows.length >= 2 ? rows.slice(0, 3) : [];
    const stage = podium(top.map((r) => ({ id: r.id, place: r.place, tied: r.tied, value: pct(r.winRate),
      sub: `${r.wins}T – ${r.losses}B · ${sign(r.pointDiff)}`, extra: elo(r) })));
    const list = rows.slice(top.length).map((r) => {
      return `<button class="card sr" data-act="player" data-id="${r.id}">
        <span class="rk-no">${r.place}</span>${avatar(r.id)}
        <span class="grow rk-who"><b>${esc(nameOf(r.id))}${r.tied ? ' <span class="tag mini">Đồng hạng</span>' : ''}</b>
          <small>${r.games} trận · hiệu số ${sign(r.pointDiff)}</small></span>
        <span class="rk-val"><b>${pct(r.winRate)}</b><small class="muted">${r.wins}T – ${r.losses}B</small>
          <small class="${r.elo > 0 ? 'up' : r.elo < 0 ? 'down' : 'muted'}">Elo ${sign(r.elo)}</small></span></button>`;
    }).join('');
    return `${stage}${list}<p class="muted small">ⓘ Xếp theo % thắng, rồi số trận thắng, rồi hiệu số điểm. Bằng cả ba thì đồng hạng.</p>`;
  }

  function sessionStatus(s) {
    const total = sessionTotal(s), unpaid = unpaidIds(s).length;
    if (!s.attendees.length) return '<span class="pill">Chưa điểm danh</span>';
    if (!total) return '<span class="pill">Chưa nhập chi phí</span>';
    return unpaid ? `<span class="pill warn">${unpaid} chưa trả</span>` : `<span class="pill ok">${ICON.check} Đã thu đủ</span>`;
  }

  function viewSessionList() {
    const list = db.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const t = today();
    const hero = list.find((s) => s.date === t);
    const meta = (s) => `${s.attendees.length} người · ${sessionMatches(s.id).length} trận`;
    const heroCard = hero ? `<section><h2 class="sec">Hôm nay</h2>
      <button class="hero" data-act="open-session" data-id="${hero.id}">
        <div class="hero-top"><b>${weekday(hero.date)} ${ddmm(hero.date).slice(0, 5)}</b><span class="live">● Đang chơi</span></div>
        <div class="hero-meta">${ICON.pin} ${esc(hero.venue || 'Chưa nhập sân')}</div>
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
          <div class="sess-title">${esc(s.venue || 'Buổi chơi')}</div>
          <div class="meta">${ICON.people} ${meta(s)}</div>
          <div class="sess-money">${PB.formatVnd(sessionTotal(s))}</div></button>`).join('');
      return `<section><div class="sec-row"><h2 class="sec">Tháng ${+m}/${y}</h2><span class="muted small">${months[k].length} buổi</span></div>${cards}</section>`;
    }).join('');
    const hint = db.members.length < 2 ? '<p class="muted">Bắt đầu bằng việc thêm thành viên ở tab Thành viên.</p>' : '';
    const create = `<button class="btn ${hero ? '' : 'primary'} block" data-act="new-session">+ Tạo buổi chơi ${hero ? 'mới' : 'hôm nay'}</button>`;
    return `${pageHead()}${hint}${hero ? heroCard + create : create}
      ${groups || (hero ? '' : '<p class="muted center">Chưa có buổi chơi nào.</p>')}`;
  }

  function viewAttendance(s) {
    const present = new Set(s.attendees.map((a) => a.id));
    const rows = db.members.filter((m) => m.active !== false).sort((a, b) => a.name.localeCompare(b.name, 'vi')).map((m) => {
      const a = s.attendees.find((x) => x.id === m.id);
      return `<button class="card item check ${present.has(m.id) ? 'on' : ''}" data-act="toggle-att" data-id="${m.id}">
        <span class="box">${present.has(m.id) ? '✓' : ''}</span>${avatar(m.id)} <span class="grow">${esc(m.name)}</span>
        <small>${a ? 'đến lúc ' + a.at.slice(11, 16) : ''}</small></button>`;
    }).join('');
    return `<p class="muted">Bấm để điểm danh. Giờ đến dùng để xếp hàng chờ.</p>${rows || '<p class="muted">Chưa có thành viên.</p>'}`;
  }

  function viewMatches(s, ms) {
    const fmt = db.settings.lastFormat || 'doubles';
    const need = fmt === 'singles' ? 2 : 4;
    let queue = '';
    if (s.attendees.length >= need) {
      const next = PB.suggestNext(s.attendees, ms, calc.rating, fmt);
      const order = PB.queueOrder(s.attendees, ms);
      const nextIds = next.teamA.concat(next.teamB);
      const waiting = order.filter((p) => !nextIds.includes(p.id))
        .map((p) => `${esc(nameOf(p.id))} <small>(${p.played})</small>`).join(', ');
      queue = `<div class="card queue">
        <div class="muted">Trận tiếp theo (${fmt === 'singles' ? 'đơn' : 'đôi'}) – ưu tiên người chờ lâu, chia đội cân bằng</div>
        <div class="vs"><b>${teamText(next.teamA)}</b><span>vs</span><b>${teamText(next.teamB)}</b></div>
        ${waiting ? `<div class="muted">Chờ: ${waiting}</div>` : ''}
        <button class="btn primary block" data-act="record-next">Ghi trận này</button>
      </div>`;
    } else if (s.attendees.length) {
      queue = `<p class="muted">Cần ít nhất ${need} người có mặt để xếp hàng chờ.</p>`;
    } else {
      queue = '<p class="muted">Điểm danh ở tab "Có mặt" để app tự xếp người ra sân.</p>';
    }
    const list = PB.sortMatches(ms).reverse().map((m, i) => matchRow(m, ms.length - i)).join('');
    return `${queue}<button class="btn block" data-act="record">+ Ghi kết quả</button>${list}`;
  }

  function matchRow(m, no) {
    const d = calc.deltas[m.id] || {};
    const scored = PB.hasScore(m.scoreA, m.scoreB);
    const side = (team, key) => `<div class="m-side m-${key} ${m.winner === key ? 'win' : ''}">
        <div class="m-lab"><span class="t-${key}">Đội ${key}</span>${m.winner === key ? `<span class="won">${ICON.trophy} Thắng</span>` : ''}</div>
        ${team.map((id) => `<div class="m-p">${avatar(id, 'sm')}<span class="m-n">${esc(nameOf(id))}</span><small class="${(d[id] || 0) >= 0 ? 'up' : 'down'}">${d[id] != null ? sign(d[id]) : ''}</small></div>`).join('')}
      </div>`;
    const score = scored
      ? `<span class="${m.winner === 'A' ? 'w' : ''}">${m.scoreA}</span><i>:</i><span class="${m.winner === 'B' ? 'w' : ''}">${m.scoreB}</span>`
      : '<span class="na">–</span>';
    return `<button class="card match" data-act="edit-match" data-id="${m.id}">
      <div class="m-head"><span>#${no} · ${m.playedAt.slice(11, 16)}</span><span>${m.format === 'singles' ? 'Đơn' : 'Đôi'}</span></div>
      <div class="m-body">${side(m.teamA, 'A')}<div class="m-score">${score}</div>${side(m.teamB, 'B')}</div></button>`;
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
    const edit = canMoney(s), dis = edit ? '' : 'disabled';
    const exp = s.expenses.map((e) => `<div class="row">
      <input class="grow" data-f="e.label" data-id="${e.id}" value="${esc(e.label)}" placeholder="Khoản" ${dis}>
      <input class="amt" type="number" inputmode="numeric" step="1000" data-f="e.amount" data-id="${e.id}" value="${e.amount || ''}" placeholder="0" ${dis}>
      ${edit ? `<button class="icon" data-act="del-exp" data-id="${e.id}" title="Xoá">✕</button>` : ''}</div>`).join('');
    const quick = ['Tiền sân', 'Nước', 'Bóng'].map((l) => `<button class="chip" data-act="add-exp" data-v="${l}">+ ${l}</button>`).join('');
    const booker = member(s.bookerId);
    const people = s.attendees.map((a) => {
      const isBooker = a.id === s.bookerId, paid = s.paid[a.id];
      const status = isBooker ? '<span class="tag">Book sân</span>'
        : paid ? `<button class="tag ok" data-act="toggle-paid" data-id="${a.id}">Đã trả ✓</button>`
          : `<button class="chip" data-act="qr" data-id="${a.id}">QR</button><button class="chip" data-act="toggle-paid" data-id="${a.id}">Đánh dấu đã trả</button>`;
      return `<div class="card row item"><span class="grow">${esc(nameOf(a.id))}</span>${status}</div>`;
    }).join('');
    const unpaid = unpaidIds(s);
    return `
      <div class="card">
        <label>Người book sân (nhận tiền)<select data-f="s.bookerId"><option value="">– chọn –</option>${opts}</select></label>
        ${booker && !(booker.bank && booker.bank.account) ? '<p class="warn">Người này chưa có thông tin ngân hàng, hãy thêm ở tab Thành viên để tạo QR.</p>' : ''}
      </div>
      <div class="card">${exp}${edit ? `<div class="row wrap">${quick}</div>` : '<p class="muted small">Chỉ admin hoặc người book sân sửa được chi phí.</p>'}</div>
      <div class="card summary"><div>Tổng <b>${PB.formatVnd(total)}</b></div>
        <div>${s.attendees.length} người · mỗi người <b>${PB.formatVnd(share)}</b></div></div>
      ${s.attendees.length ? people : '<p class="muted">Chưa điểm danh ai.</p>'}
      ${unpaid.length ? `<button class="btn block" data-act="copy-remind">Copy tin nhắc nợ (${unpaid.length} người) để gửi Zalo</button>` : ''}`;
  }

  function viewQr() {
    const s = session(ui.sessionId), payer = member(ui.modal.id), booker = member(s.bookerId);
    const amount = PB.sharePerPerson(sessionTotal(s), s.attendees.length);
    const note = PB.transferNote(s.date, payer.name);
    const url = booker && booker.bank ? PB.vietqrUrl(booker.bank, amount, note) : '';
    const bankName = booker && booker.bank ? (PB.BANKS.find((b) => b[0] === booker.bank.bin) || [, ''])[1] : '';
    return `<h2>Chuyển tiền cho ${esc(booker ? booker.name : '?')}</h2>
      ${url ? `<img class="qr" src="${esc(url)}" alt="Mã VietQR">
        <p class="center">${esc(bankName)} · ${esc(booker.bank.account)}<br>${esc(booker.bank.name)}</p>
        <p class="center">Số tiền <b>${PB.formatVnd(amount)}</b><br>Nội dung: <b>${esc(note)}</b></p>`
        : '<p class="warn">Chưa chọn người book sân hoặc người đó chưa có thông tin ngân hàng.</p>'}
      <div class="row"><button class="btn grow" data-act="close">Đóng</button>
      <button class="btn primary grow" data-act="toggle-paid" data-id="${payer.id}" data-close="1">${esc(payer.name)} đã trả</button></div>`;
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
      ${esc(nameOf(p.id))} <small>${p.played ? p.played + ' trận' : 'chưa ra sân'}</small></button>`).join('');
    const slot = (team, i) => {
      const id = f[team][i], key = team + i;
      return `<button class="spot ${f.active === key ? 'on' : ''} ${id ? 'full' : ''}" data-act="slot" data-v="${key}">
        ${id ? `<span class="avatar">${esc(nameOf(id).slice(0, 1).toUpperCase())}</span><b>${esc(nameOf(id))}</b><small>${Math.round(calc.rating[id])}</small>`
          : '<span class="plus">+</span><small>Chọn</small>'}</button>`;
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
        <div class="team-name">Đội ${key}</div>
        <div class="score-ctl">
          <button class="step" data-act="score" data-v="${key}" data-d="-1" aria-label="Bớt 1 điểm">−</button>
          <span class="num ${PB.hasScore(f.scoreA, f.scoreB) ? '' : 'empty'}">${PB.hasScore(f.scoreA, f.scoreB) ? f['score' + key] : '—'}</span>
          <button class="step" data-act="score" data-v="${key}" data-d="1" aria-label="Thêm 1 điểm">+</button>
        </div>
        <button class="chip mini" data-act="score-set" data-v="${key}">= ${f.gameTo}</button>
      </div>`;
    const winOpt = (key) => `<button class="win-opt team-${key} ${winner === key ? 'on' : ''}" data-act="winner" data-v="${key}" ${auto ? 'disabled' : ''}>
        <span>🏆 Đội ${key} thắng</span><span class="radio"></span></button>`;
    const seg = (act, v, cur, label) => `<button class="seg ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
    const no = ms.length + 1;
    return `
      <div class="rec-head">
        <button class="link" data-act="close">‹ Quay lại</button>
        <span class="badge">${f.id ? 'Sửa trận' : 'Trận ' + no}</span>
      </div>
      <div class="muted small">${weekday(s.date)} ${ddmm(s.date).slice(0, 5)}${s.venue ? ' · ' + esc(s.venue) : ''}</div>
      <h2 class="rec-title">${f.id ? 'Sửa kết quả' : 'Ghi kết quả'}</h2>

      <div class="sec-head"><h3>Đội hình ra sân</h3>
        <div class="mini-segs">${seg('format', 'doubles', f.format, 'Đôi')}${seg('format', 'singles', f.format, 'Đơn')}</div>
        <span class="muted small">${chosen.length}/${need} người</span></div>
      <div class="court-card">
        <div class="court-labels"><span class="lab-A">● ĐỘI A</span><span class="lab-B">ĐỘI B ●</span></div>
        <div class="court">${half('A')}<div class="net"></div>${half('B')}</div>
        ${predict}
      </div>
      <p class="hint">👆 Chạm vị trí trên sân rồi chọn người bên dưới. Chạm lại tên để bỏ chọn.</p>
      <div class="row wrap">
        ${!f.id && s.attendees.length ? '<button class="chip" data-act="suggest">✨ Gợi ý từ hàng chờ</button>' : ''}
        ${f.prev ? '<button class="chip" data-act="keep">↺ Giữ đội hình trận trước</button>' : ''}
        ${chosen.length ? '<button class="chip" data-act="clear-slots">Xoá hết</button>' : ''}
      </div>
      <div class="picker">${chips}</div>

      <div class="sec-head"><h3>Tỉ số trận đấu</h3><span class="muted small">Không bắt buộc</span></div>
      <div class="scores">${scoreBox('A')}<span class="colon">:</span>${scoreBox('B')}</div>
      <div class="segs small"><span class="muted">Chơi tới</span>${[11, 15, 21].map((n) => seg('game-to', String(n), String(f.gameTo), n)).join('')}</div>
      ${check.msg ? `<p class="warn">⚠ ${esc(check.msg)} <small>(vẫn lưu được)</small></p>` : ''}

      <div class="sec-head"><h3>Đội nào thắng?</h3><span class="muted small">${auto ? 'Tự chọn theo tỉ số' : 'Bắt buộc'}</span></div>
      <div class="win-opts">${winOpt('A')}${winOpt('B')}</div>

      <div class="save-bar">
        ${f.id ? (isAdmin() ? '<button class="btn danger" data-act="del-match">Xoá</button>' : '') : '<button class="btn" data-act="save-match">Lưu</button>'}
        <button class="btn primary grow" data-act="${f.id ? 'save-match' : 'save-next'}">✓ ${f.id ? 'Lưu thay đổi' : 'Lưu & ghi trận tiếp'}</button>
      </div>`;
  }

  function weekday(iso) {
    const d = new Date(iso + 'T00:00:00');
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()];
  }

  function saveMatch() {
    const f = ui.form;
    const teamA = f.A.filter(Boolean), teamB = f.B.filter(Boolean);
    if (teamA.length !== f.A.length || teamB.length !== f.B.length) { toast('Chưa chọn đủ người'); return null; }
    const winner = formWinner(f);
    if (!winner) { toast(f.scoreA === f.scoreB && f.scoreA ? 'Tỉ số hoà – sửa lại tỉ số' : 'Chọn đội thắng'); return null; }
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
  const startOf = (id) => PB.START_RATING[(member(id) || {}).level] || 1000;

  // Ranked members for the chosen period, sorted by ui.sort, plus those hidden until they have played enough.
  function rankData(range) {
    const rec = PB.recordStats(db.members, db.matches, range);
    const change = (id) => PB.ratingChange(calc.history[id], startOf(id), range);
    const ranked = [], fresh = [];
    db.members.forEach((m) => {
      if (calc.games[m.id] < db.settings.hideUntil) { if (m.active !== false) fresh.push(m); return; }
      if (range.from && !rec[m.id].games) return;
      ranked.push(m);
    });
    const byRating = ranked.slice().sort((a, b) => calc.rating[b.id] - calc.rating[a.id]);
    const key = {
      rating: (m) => calc.rating[m.id], winRate: (m) => rec[m.id].winRate, wins: (m) => rec[m.id].wins, games: (m) => rec[m.id].games,
    }[ui.sort];
    ranked.sort((a, b) => key(b) - key(a) || calc.rating[b.id] - calc.rating[a.id]);
    // Equal values share a place (1, 2, 2, 4).
    const place = {};
    ranked.forEach((m, i) => { place[m.id] = i && key(m) === key(ranked[i - 1]) ? place[ranked[i - 1].id] : i + 1; });
    return { rec, change, ranked, byRating, fresh, place, key };
  }

  function periodLabel() {
    const d = new Date();
    return ui.period === 'month' ? `Tháng ${d.getMonth() + 1}/${d.getFullYear()}` : ui.period === 'year' ? `Năm ${d.getFullYear()}` : 'Từ trước đến nay';
  }

  function viewDashboard() {
    const range = PB.periodRange(ui.period);
    const inP = (iso) => !range.from || (iso >= range.from && iso < range.to);
    const sessions = db.sessions.filter((s) => inP(s.date));
    const hl = PB.highlights(db.members, db.matches, range);
    const R = rankData(range);
    const players = db.members.filter((m) => R.rec[m.id].games).length;
    const money = sessions.reduce((t, s) => t + sessionTotal(s), 0);
    const chip = (act, v, cur, label) => `<button class="seg ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
    const kpi = (label, v, icon) => `<div class="kpi"><small>${icon} ${label}</small><b>${v}</b></div>`;

    // You
    const mine = me() && member(me().memberId);
    let you = '';
    if (mine) {
      const id = mine.id, r = R.rec[id], ch = R.change(id), pos = R.byRating.findIndex((m) => m.id === id);
      you = `<section class="card you" data-act="player" data-id="${id}">
        <div class="you-top">${avatar(id, 'lg')}<div class="grow"><small class="muted">Của bạn · ${periodLabel()}</small>
          <div class="you-name">${esc(mine.name)}</div></div>
          <div class="you-rank">${pos >= 0 ? `<small>Hạng</small><b>#${pos + 1}</b>` : `<small>Chưa xếp hạng</small><b>${calc.games[id]}/${db.settings.hideUntil}</b>`}</div></div>
        <div class="you-stats">
          <div><small>Rating</small><b>${Math.round(calc.rating[id])}</b><small class="${ch > 0 ? 'up' : ch < 0 ? 'down' : 'muted'}">${sign(ch)}</small></div>
          <div><small>Thắng–Thua</small><b>${r.wins}–${r.losses}</b><small class="muted">${r.games ? pct(r.winRate) : '–'}</small></div>
          <div><small>Chuỗi</small><b>${r.streak ? (r.streak > 0 ? 'T' : 'B') + Math.abs(r.streak) : '–'}</b><small class="muted">dài nhất ${r.bestStreak}</small></div>
        </div>
        ${ratingChart(calc.history[id], startOf(id), range)}
      </section>`;
    }

    // Podium (top 3 by rating)
    const top = R.byRating.slice(0, 3);
    const stage = podium(top.map((m, i) => {
      const r = R.rec[m.id], ch = R.change(m.id);
      return { id: m.id, place: i + 1, value: Math.round(calc.rating[m.id]), sub: `${r.wins}T – ${r.losses}B`,
        extra: `<small class="${ch > 0 ? 'up' : ch < 0 ? 'down' : 'muted'}">${sign(ch)}</small>` };
    }));
    const podiumSec = stage ? `<section><h2 class="sec">Top rating · ${periodLabel()}</h2>${stage}</section>` : '';

    // Highlights
    const tile = (icon, label, who, detail) => `<div class="hl"><span class="hl-ic">${icon}</span><small>${label}</small><b>${who}</b><small class="muted">${detail}</small></div>`;
    const names = (ids) => ids.map((x) => esc(nameOf(x))).join(' & ');
    const tiles = [
      hl.hotStreak && tile('🔥', 'Đang thắng liền', esc(nameOf(hl.hotStreak.id)), `${hl.hotStreak.streak} trận liên tiếp`),
      hl.mostGames && tile('🏃', 'Chăm chỉ nhất', esc(nameOf(hl.mostGames.id)), `${hl.mostGames.games} trận`),
      hl.bestPair && tile('🤝', 'Cặp ăn ý nhất', names(hl.bestPair.ids), `thắng ${hl.bestPair.wins}/${hl.bestPair.games} trận`),
      hl.biggestWin && tile('💥', 'Thắng đậm nhất', names(hl.biggestWin.match.winner === 'A' ? hl.biggestWin.match.teamA : hl.biggestWin.match.teamB),
        `${Math.max(hl.biggestWin.match.scoreA, hl.biggestWin.match.scoreB)}–${Math.min(hl.biggestWin.match.scoreA, hl.biggestWin.match.scoreB)} · ${ddmm(hl.biggestWin.match.playedAt.slice(0, 10)).slice(0, 5)}`),
    ].filter(Boolean).join('');

    // Ranking list
    const value = (m) => {
      const r = R.rec[m.id];
      if (ui.sort === 'winRate') return [r.games ? pct(r.winRate) : '–', `${Math.round(calc.rating[m.id])} điểm`, ''];
      if (ui.sort === 'wins') return [r.wins, 'trận thắng', ''];
      if (ui.sort === 'games') return [r.games, 'trận', ''];
      const ch = R.change(m.id);
      return [Math.round(calc.rating[m.id]), sign(ch), ch > 0 ? 'up' : ch < 0 ? 'down' : 'muted'];
    };
    const rows = R.ranked.map((m) => {
      const r = R.rec[m.id], [v, sub, cls] = value(m), p = R.place[m.id];
      return `<button class="rk-row" data-act="player" data-id="${m.id}">
        <span class="rk-no ${p <= 3 ? 'rk-top' : ''}">${p}</span>${avatar(m.id)}
        <span class="grow rk-who"><b>${esc(m.name)}${r.streak >= 3 ? ' 🔥' : ''}${isMe(m.id) ? ' <span class="tag mini">bạn</span>' : ''}</b>
          <small>${r.wins}T – ${r.losses}B · ${r.games} trận · ${r.sessions} buổi</small></span>
        <span class="rk-val"><b>${v}</b><small class="${cls}">${sub}</small></span></button>`;
    }).join('');

    return `${pageHead()}
      <div class="segs seg-group">${chip('period', 'month', ui.period, 'Tháng này')}${chip('period', 'year', ui.period, 'Năm nay')}${chip('period', 'all', ui.period, 'Tất cả')}</div>
      <div class="kpis">${kpi('Buổi chơi', sessions.length, ICON.cal)}${kpi('Trận', hl.matches, ICON.paddleSm)}${kpi('Người chơi', players, ICON.people)}${kpi('Tiền sân', PB.formatVnd(money), ICON.coin)}</div>
      ${you}${podiumSec}
      ${tiles ? `<section><h2 class="sec">Điểm nhấn · ${periodLabel()}</h2><div class="hls">${tiles}</div></section>` : ''}
      <section class="card board">
        <div class="board-head"><h2 class="sec">${ICON.chart} Bảng xếp hạng</h2><small class="muted">${periodLabel()} · ${hl.matches} trận</small></div>
        <div class="segs small"><span class="muted">Xếp theo</span>${chip('sort', 'rating', ui.sort, 'Rating')}${chip('sort', 'winRate', ui.sort, '% thắng')}${chip('sort', 'wins', ui.sort, 'Thắng')}${chip('sort', 'games', ui.sort, 'Số trận')}</div>
        ${rows || '<p class="muted center">Chưa có ai đủ trận trong khoảng thời gian này.</p>'}
        ${R.fresh.length ? `<p class="muted small fresh">Chưa xếp hạng (cần ${db.settings.hideUntil} trận): ${R.fresh.map((m) => `<button class="link" data-act="player" data-id="${m.id}">${esc(m.name)} (${calc.games[m.id]})</button>`).join(', ')}</p>` : ''}
        <p class="muted small foot">ⓘ Rating là điểm Elo tính trên toàn bộ lịch sử; số ± là thay đổi trong ${periodLabel().toLowerCase()}.</p>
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
    return `
      <div class="player-head">${avatar(id, 'lg')}<div><h2>${esc(m.name)}</h2><small class="muted">${PB.LEVEL_LABEL[m.level]} · ${Math.round(calc.rating[id])} điểm</small></div></div>
      ${ratingChart(h, startOf(id))}
      <div class="stats">
        ${box('Rating', Math.round(calc.rating[id]))}${box('Số trận', all.games)}${box('Thắng–Thua', `${all.wins}–${all.losses}`)}
        ${box('% thắng', all.games ? pct(all.winRate) : '–')}${box('Điểm ghi–mất', `${all.pointsFor}–${all.pointsAgainst}`)}${box('Hiệu số', sign(all.pointDiff))}
        ${box('Chuỗi hiện tại', all.streak ? (all.streak > 0 ? `Thắng ${all.streak}` : `Thua ${-all.streak}`) : '–')}${box('Chuỗi thắng dài nhất', all.bestStreak)}${box('Số buổi', all.sessions)}
      </div>
      <p>🤝 Cặp ăn ý nhất: ${st.bestPartner ? `<b>${esc(nameOf(st.bestPartner.id))}</b> (thắng ${st.bestPartner.wins}/${st.bestPartner.games})` : '<span class="muted">chưa có</span>'}</p>
      <p>😈 Khắc tinh: ${st.nemesis ? `<b>${esc(nameOf(st.nemesis.id))}</b> (thua ${st.nemesis.losses}/${st.nemesis.games})` : '<span class="muted">chưa có</span>'}</p>
      <label>Đối đầu với<select data-f="vs"><option value="">– chọn –</option>${others}</select></label>
      ${h2h ? `<p class="center big">${esc(m.name)} <b>${h2h.aWins} – ${h2h.bWins}</b> ${esc(nameOf(vsId))}</p>` : ''}
      <button class="btn block" data-act="close">Đóng</button>`;
  }

  // Rating line (one series). Hover or touch shows the rating after each match.
  function ratingChart(h, start, range) {
    const r = range || {};
    let pts = [{ v: start, at: '' }].concat(h.map((x) => ({ v: x.rating, at: x.at })));
    if (r.from) {
      const before = pts.filter((p) => p.at && p.at < r.from).pop() || pts[0];
      pts = [before].concat(pts.filter((p) => p.at >= r.from && p.at < r.to));
    }
    if (pts.length < 3) return '<p class="muted small center chart-empty">Cần thêm trận để vẽ biểu đồ rating.</p>';
    const vs = pts.map((p) => p.v);
    const lo = Math.min(...vs) - 8, hi = Math.max(...vs) + 8;
    const x = (i) => (i / (pts.length - 1)) * 100, y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
    const line = pts.map((p, i) => `${x(i).toFixed(2)},${y(p.v).toFixed(2)}`).join(' ');
    const last = pts[pts.length - 1];
    const data = pts.map((p, i) => `${Math.round(p.v)}|${i ? ddmm(p.at.slice(0, 10)).slice(0, 5) + ' ' + p.at.slice(11, 16) : 'Bắt đầu'}`).join(';');
    return `<div class="rchart" data-pts="${esc(data)}">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid" x1="0" x2="100" y1="${y(start).toFixed(2)}" y2="${y(start).toFixed(2)}"/>
          <polygon class="area" points="0,100 ${line} 100,100"/><polyline points="${line}"/></svg>
        <span class="rc-dot" style="left:100%;top:${y(last.v).toFixed(2)}%"></span>
        <span class="rc-tip" hidden></span>
      </div>
      <p class="muted small center">Rating qua ${pts.length - 1} trận: ${Math.round(pts[0].v)} → <b>${Math.round(last.v)}</b> · chạm vào biểu đồ để xem từng trận</p>`;
  }

  /* ---------- Members ---------- */
  function viewMembers() {
    const list = db.members.slice().sort((a, b) => (a.active === false) - (b.active === false) || a.name.localeCompare(b.name, 'vi'));
    const linked = db.members.filter((m) => m.userId).length;
    const rows = list.map((m) => `
      <button class="mem ${m.active === false ? 'dim' : ''}" data-act="edit-member" data-id="${m.id}">
        ${avatar(m.id)}
        <span class="grow"><b>${esc(m.name)}</b>${isMe(m.id) ? ' <span class="tag mini">bạn</span>' : ''}${remote && m.role === 'admin' ? ' <span class="tag mini ok">Admin</span>' : ''}${remote && m.userId ? ` <span class="linked" title="Đã vào app">${ICON.link}</span>` : ''}
          <small>${PB.LEVEL_LABEL[m.level]} · ${Math.round(calc.rating[m.id])} điểm · ${calc.games[m.id]} trận${m.bank && m.bank.account ? ' · 🏦' : ''}${m.active === false ? ' · ngừng chơi' : ''}</small></span>
        <span class="chev">›</span>
      </button>`).join('');
    const add = isAdmin() ? '<button class="btn primary grow" data-act="new-member">+ Thêm thành viên</button>' : '';
    const invite = remote && isAdmin() ? `<button class="btn grow" data-act="copy-invite">${ICON.link} Copy link mời</button>` : '';
    return `${pageHead()}
      ${add || invite ? `<div class="row">${add}${invite}</div>` : '<p class="muted small">Bấm vào tên mình để thêm tài khoản ngân hàng.</p>'}
      <div class="sec-row"><h2 class="sec">Thành viên (${db.members.length})</h2>${remote ? `<span class="muted small">${linked} đã vào app</span>` : ''}</div>
      <div class="card list">${rows || '<p class="muted center">Chưa có thành viên.</p>'}</div>`;
  }

  function viewMemberForm() {
    const m = ui.modal.draft;
    const used = db.matches.some((x) => x.teamA.includes(m.id) || x.teamB.includes(m.id));
    const banks = PB.BANKS.map(([bin, n]) => `<option value="${bin}" ${m.bank.bin === bin ? 'selected' : ''}>${n}</option>`).join('');
    const levels = Object.keys(PB.START_RATING).map((k) => `<option value="${k}" ${m.level === k ? 'selected' : ''}>${PB.LEVEL_LABEL[k]} (${PB.START_RATING[k]})</option>`).join('');
    return `<h2>${member(m.id) ? 'Sửa thành viên' : 'Thêm thành viên'}</h2>
      <label>Tên<input data-f="d.name" value="${esc(m.name)}" placeholder="vd Tuna"></label>
      <label>Trình độ ban đầu (điểm khởi đầu)<select data-f="d.level" ${isAdmin() ? '' : 'disabled'}>${levels}</select></label>
      <fieldset><legend>Tài khoản nhận tiền (dùng khi người này book sân)</legend>
        <label>Ngân hàng<select data-f="d.bin"><option value="">– chưa có –</option>${banks}</select></label>
        <label>Số tài khoản<input data-f="d.account" inputmode="numeric" value="${esc(m.bank.account)}"></label>
        <label>Tên chủ tài khoản<input data-f="d.bankName" value="${esc(m.bank.name)}" placeholder="NGUYEN VAN A"></label>
      </fieldset>
      ${member(m.id) && isAdmin() ? `<label class="row"><input type="checkbox" data-f="d.active" ${m.active !== false ? 'checked' : ''}> Đang chơi</label>` : ''}
      ${remote && isAdmin() && m.userId && !isMe(m.id) ? `<label class="row"><input type="checkbox" data-f="d.admin" ${m.role === 'admin' ? 'checked' : ''}> Quyền admin (sửa chi phí, xoá trận, quản lý thành viên)</label>` : ''}
      <div class="row">
        ${member(m.id) && !used && isAdmin() && !m.userId ? '<button class="btn danger" data-act="del-member">Xoá</button>' : ''}
        <button class="btn grow" data-act="close">Huỷ</button>
        <button class="btn primary grow" data-act="save-member">Lưu</button>
      </div>`;
  }

  /* ---------- Settings ---------- */
  function viewSettings() {
    const s = db.settings;
    const dis = isAdmin() ? '' : 'disabled';
    const num = (k, label) => `<label>${label}<input type="number" data-f="set.${k}" value="${s[k]}" ${dis}></label>`;
    return `
      ${remote ? viewAccount() : ''}
      <div class="card"><label>Tên nhóm<input data-f="group.name" value="${esc(db.group.name)}" ${dis}></label></div>
      <div class="card"><h3>Cách tính Elo</h3>
        ${num('k', 'Hệ số K')}${num('kNew', 'Hệ số K cho người mới')}${num('newGames', 'Số trận đầu được tính là người mới')}
        ${num('hideUntil', 'Ẩn khỏi bảng xếp hạng cho đến khi đủ (trận)')}
        <label class="row"><input type="checkbox" data-f="set.marginBonus" ${s.marginBonus ? 'checked' : ''} ${dis}> Tính cách biệt tỉ số (thắng đậm 11–2 được ×1.5)</label>
        <p class="muted small">Đổi cách tính thì rating được tính lại cho toàn bộ trận.</p></div>
      <div class="card"><h3>Dữ liệu</h3>
        ${remote ? '<p class="muted small">Dữ liệu lưu trên Supabase, cả nhóm dùng chung và tự cập nhật.</p><div class="row wrap"><button class="btn" data-act="export">Tải file sao lưu</button></div></div>'
          : `<p class="muted small">Dữ liệu chỉ lưu trên máy này. Điền config.js để cả nhóm dùng chung qua Supabase.</p>
        <div class="row wrap"><button class="btn" data-act="export">Tải file sao lưu</button>
        <label class="btn">Nhập file sao lưu<input type="file" accept="application/json" data-f="import" hidden></label>
        <button class="btn danger" data-act="reset">Xoá toàn bộ dữ liệu</button></div></div>`}`;
  }

  function viewAccount() {
    const m = member(me().memberId);
    const left = isAdmin() && Store.localLeftovers();
    return `<div class="card"><h3>Tài khoản</h3>
      <p>${esc(me().email || '')}<br>Trong nhóm là <b>${esc(m ? m.name : '?')}</b> · ${isAdmin() ? 'admin' : 'thành viên'}</p>
      <div class="row wrap">
        ${isAdmin() ? '<button class="btn" data-act="copy-invite">🔗 Copy link mời</button>' : ''}
        <button class="btn" data-act="logout">Đăng xuất</button>
      </div>
      ${left ? `<p class="muted small">Máy này còn dữ liệu cũ chưa đưa lên nhóm: ${left.members.length} người, ${left.sessions.length} buổi, ${left.matches.length} trận. Người trùng tên sẽ được gộp.</p>
        <div class="row wrap"><button class="btn primary" data-act="upload-local">Đưa lên nhóm</button><button class="btn" data-act="forget-local">Bỏ dữ liệu cũ</button></div>` : ''}
    </div>`;
  }

  /* ---------- Sign-in / group gate ---------- */
  function viewGate() {
    const g = gate;
    const logo = `<div class="gate-logo"><img src="icons/icon.svg" alt=""><h2>pickle<em>ball</em> nhóm</h2>
      <p class="muted">Xếp hạng Elo · xếp sân công bằng · chia tiền sân</p></div>`;
    const foot = '<p class="gate-foot">🛡 Dữ liệu cả nhóm dùng chung, đồng bộ an toàn · <a href="privacy.html">Quyền riêng tư</a></p>';
    const google = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
    if (g.state === 'loading') return '<p class="muted center">Đang tải…</p>';
    if (g.state === 'error') return `${logo}<p class="warn center">${esc(g.message)}</p><button class="btn primary block" data-act="retry">Thử lại</button>`;
    if (g.state === 'login') {
      if (g.sent) return `${logo}<div class="card center gate-card"><p>📧 Đã gửi email đăng nhập tới <b>${esc(g.sent)}</b>.</p>
        <p class="muted small">Bấm link trong email trên máy này. Nếu email có mã số thì nhập mã ở đây (dùng được cả khi app đã cài lên màn hình chính). Không thấy email thì xem mục Spam.</p>
        <input id="gate-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Mã số trong email (nếu có)">
        <button class="btn primary block" data-act="login-code">Xác nhận mã</button></div>
        <button class="btn block" data-act="retry">Quay lại</button>`;
      const join = new URLSearchParams(location.search).get('join');
      return `<div class="gate">${logo}
        <div class="card gate-card">
          ${join ? '<p class="invite">🎉 Bạn được mời vào nhóm. Đăng nhập để tiếp tục.</p>' : ''}
          <button class="btn google block" data-act="login-google">${google} Đăng nhập bằng Google</button>
          <div class="or"><span>hoặc nhận link qua email</span></div>
          <input id="gate-email" type="email" placeholder="email@vidu.com" autocomplete="email">
          <button class="btn primary block" data-act="login-email">Gửi link đăng nhập</button>
        </div>${foot}</div>`;
    }
    if (g.state === 'nogroup') {
      return `${logo}<p class="center">Bạn chưa ở nhóm nào. Nếu được mời, hãy mở <b>link mời</b> admin gửi qua Zalo.</p>
        <div class="card"><h3>Hoặc tạo nhóm mới (bạn là admin)</h3>
          <label>Tên nhóm<input id="gate-group" value="Nhóm Pickleball"></label>
          <label>Tên của bạn trong nhóm<input id="gate-name" placeholder="vd Tuna"></label>
          <button class="btn primary block" data-act="create-group">Tạo nhóm</button></div>
        <button class="btn block" data-act="logout">Đăng xuất</button>`;
    }
    if (g.state === 'join') {
      const names = g.info.members.map((m) => `<button class="chip" data-act="claim" data-id="${m.id}">${esc(m.name)}</button>`).join('');
      return `${logo}<p class="center">Vào nhóm <b>${esc(g.info.name)}</b></p>
        <div class="card"><h3>Bạn là ai trong danh sách?</h3>
          ${names ? `<div class="picker">${names}</div>` : '<p class="muted">Chưa có tên nào trống.</p>'}</div>
        <div class="card"><h3>Chưa có tên mình</h3>
          <label>Tên của bạn<input id="gate-name" placeholder="vd Tuna"></label>
          <button class="btn primary block" data-act="claim-new">Vào nhóm</button></div>`;
    }
    return '';
  }

  /* ---------- actions ---------- */
  const act = {
    tab: (el) => { ui.tab = el.dataset.tab; ui.modal = null; render(); },
    back: () => { ui.sessionId = null; render(); },
    sub: (el) => { ui.sub = el.dataset.v; render(); },
    'new-session': () => {
      const last = db.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      const s = { id: Store.uid(), date: today(), venue: last ? last.venue : '', outdoor: false, bookerId: last ? last.bookerId : '',
        attendees: [], expenses: [{ id: Store.uid(), label: 'Tiền sân', amount: 0 }], paid: {} };
      db.sessions.push(s); ui.sessionId = s.id; ui.sub = 'people'; commit();
    },
    'open-session': (el) => { ui.sessionId = el.dataset.id; ui.sub = 'matches'; render(); },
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
      if (!key) { toast('Đủ người rồi – chạm vào vị trí trên sân để đổi'); return; }
      put(key, id);
      f.active = keys.find((k) => !at(k)) || null;
      renderModal();
    },
    suggest: () => {
      const f = ui.form, s = session(f.sessionId);
      const next = PB.suggestNext(s.attendees, sessionMatches(s.id), calc.rating, f.format);
      if (!next) { toast('Chưa đủ người có mặt'); return; }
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
    'save-match': () => { if (saveMatch()) { ui.modal = null; ui.form = null; commit('Đã lưu trận'); } },
    'save-next': () => {
      const saved = saveMatch();
      if (!saved) return;
      Store.save(db);
      calc = PB.computeRatings(db.members, db.matches, db.settings);
      const s = session(saved.sessionId);
      const next = s.attendees.length ? PB.suggestNext(s.attendees, sessionMatches(s.id), calc.rating, saved.format) : null;
      ui.form = newForm(s.id, next || saved, { teamA: saved.teamA, teamB: saved.teamB });
      ui.form.gameTo = saved.gameTo;
      ui.modal = { type: 'record' };
      commit(next ? 'Đã lưu – đã xếp người cho trận tiếp' : 'Đã lưu');
    },
    'del-match': () => {
      if (!confirm('Xoá trận này? Rating của mọi người sẽ được tính lại.')) return;
      db.matches = db.matches.filter((m) => m.id !== ui.form.id); ui.modal = null; ui.form = null; commit('Đã xoá trận');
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
      const text = `🏓 Tiền sân ${ddmm(s.date)}: mỗi người ${PB.formatVnd(amount)}` +
        (booker ? ` – chuyển cho ${booker.name}${booker.bank && booker.bank.account ? ` (${(PB.BANKS.find((b) => b[0] === booker.bank.bin) || [, ''])[1]} ${booker.bank.account})` : ''}` : '') +
        `\nCòn chưa trả: ${unpaidIds(s).map(nameOf).join(', ')}`;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Đã copy, dán vào Zalo nhé'), () => prompt('Copy đoạn này:', text));
    },
    player: (el) => { ui.modal = { type: 'player', id: el.dataset.id }; render(); },
    period: (el) => { ui.period = el.dataset.v; render(); },
    sort: (el) => { ui.sort = el.dataset.v; render(); },
    'new-member': () => { ui.modal = { type: 'member', draft: { id: Store.uid(), name: '', level: 'mid', bank: { bin: '', account: '', name: '' }, active: true, role: 'member', userId: null } }; render(); },
    'edit-member': (el) => {
      if (!canEditMember(member(el.dataset.id))) { act.player(el); return; } const m = member(el.dataset.id); ui.modal = { type: 'member', draft: JSON.parse(JSON.stringify(Object.assign({ bank: { bin: '', account: '', name: '' } }, m))) }; render(); },
    'save-member': () => {
      const d = ui.modal.draft; d.name = d.name.trim();
      if (!d.name) { toast('Nhập tên'); return; }
      if (db.members.some((m) => m.id !== d.id && m.name.toLowerCase() === d.name.toLowerCase())) { toast('Trùng tên với người khác'); return; }
      const i = db.members.findIndex((m) => m.id === d.id);
      if (i >= 0) db.members[i] = d; else db.members.push(d);
      ui.modal = null; commit('Đã lưu');
    },
    'del-member': () => {
      if (!confirm('Xoá thành viên này?')) return;
      const id = ui.modal.draft.id;
      db.members = db.members.filter((m) => m.id !== id);
      db.sessions.forEach((s) => { s.attendees = s.attendees.filter((a) => a.id !== id); });
      ui.modal = null; commit('Đã xoá');
    },
    'copy-invite': () => {
      const link = Store.inviteLink(db);
      const text = `Vào nhóm ${db.group.name} trên app Pickleball: ${link}`;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Đã copy link mời, dán vào Zalo nhé'), () => prompt('Copy link mời:', link));
    },
    logout: () => { Store.signOut(); },
    retry: () => { boot(); },
    'login-google': () => { Store.signInGoogle().catch((e) => toast(e.message)); },
    'login-email': () => {
      const email = ($('#gate-email').value || '').trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Nhập email đúng dạng'); return; }
      Store.signInEmail(email).then(() => { gate.sent = email; render(); }, (e) => toast(e.message));
    },
    'login-code': () => {
      const code = ($('#gate-code').value || '').replace(/\s/g, '');
      if (!/^\d{6,10}$/.test(code)) { toast('Nhập mã số trong email'); return; }
      Store.verifyCode(gate.sent, code).then(() => boot(), (e) => toast('Mã không đúng hoặc đã hết hạn: ' + e.message));
    },
    'create-group': () => {
      const g = $('#gate-group').value.trim(), n = $('#gate-name').value.trim();
      if (!g || !n) { toast('Nhập tên nhóm và tên của bạn'); return; }
      Store.createGroup(g, n).catch((e) => toast(e.message));
    },
    claim: (el) => {
      if (!confirm(`Bạn là ${el.textContent.trim()}?`)) return;
      Store.claim(gate.code, el.dataset.id, null).catch((e) => toast(e.message));
    },
    'claim-new': () => {
      const n = $('#gate-name').value.trim();
      if (!n) { toast('Nhập tên của bạn'); return; }
      Store.claim(gate.code, null, n).catch((e) => toast(e.message));
    },
    'upload-local': () => {
      const left = Store.localLeftovers();
      if (!left || !confirm(`Đưa ${left.members.length} người, ${left.sessions.length} buổi, ${left.matches.length} trận lên nhóm?`)) return;
      db = Store.mergeLocal(db, left);
      Store.save(db);
      Store.forgetLocal();
      commit('Đang đưa dữ liệu lên…');
    },
    'forget-local': () => {
      if (!confirm('Bỏ dữ liệu cũ trên máy này? Dữ liệu của nhóm trên Supabase không bị ảnh hưởng.')) return;
      Store.forgetLocal(); render();
    },
    export: () => {
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `pickleball-${today()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    reset: () => {
      if (!confirm('Xoá toàn bộ thành viên, buổi chơi, trận đấu trên máy này? Không khôi phục được (trừ khi có file sao lưu).')) return;
      db = Store.empty(); Store.save(db); ui.sessionId = null; commit('Đã xoá dữ liệu');
    },
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('.rchart')) return; // tapping the chart reads values, it does not open the card
    const el = e.target.closest('[data-act], [data-tab]');
    if (el && !el.disabled) { (el.dataset.tab ? act.tab : act[el.dataset.act])(el); return; }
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
    else if (f === 'group.name') { db.group.name = val.trim() || 'Nhóm Pickleball'; commit(); }
    else if (f.startsWith('set.')) {
      const k = f.slice(4);
      db.settings[k] = typeof val === 'boolean' ? val : Math.max(0, Number(val) || 0);
      commit('Đã tính lại rating');
    }
    else if (f === 'import' && el.files[0]) {
      el.files[0].text().then((t) => {
        if (!confirm('Thay toàn bộ dữ liệu trên máy này bằng file sao lưu?')) return;
        try { db = Store.importJson(t); ui.sessionId = null; commit('Đã nhập dữ liệu'); } catch (err) { toast(err.message); }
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

  async function boot() {
    gate = { state: 'loading' }; render();
    try {
      const r = await Store.start({
        onRemote: (fresh) => { db = fresh; softRender(); },
        onError: (e) => {
          toast('Không lưu được: ' + e.message);
          Store.reload().then((fresh) => { db = fresh; render(); }, () => {});
        },
      });
      if (r.state === 'ready') { db = r.db; gate = null; } else gate = r;
    } catch (e) {
      gate = { state: 'error', message: e.message || String(e) };
    }
    if (!gate && ui.sessionId && !session(ui.sessionId)) ui.sessionId = null;
    render();
  }
  boot();
})();
