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
    if (gate) { $('#view').innerHTML = viewGate(); renderModal(); return; }
    calc = PB.computeRatings(db.members, db.matches, db.settings);
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
    $('#title').textContent = db.group.name;
    const views = { session: viewSession, rank: viewRank, members: viewMembers, settings: viewSettings };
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
    const body = ui.sub === 'people' ? viewAttendance(s) : ui.sub === 'money' ? viewMoney(s) : viewMatches(s, ms);
    return `
      <button class="link" data-act="back">‹ Tất cả buổi chơi</button>
      <div class="card row wrap">
        <label class="grow">Ngày<input type="date" data-f="s.date" value="${esc(s.date)}"></label>
        <label class="grow">Sân<input data-f="s.venue" value="${esc(s.venue)}" placeholder="vd Sân Cầu Giấy"></label>
      </div>
      <div class="segs">${sub('people', `Có mặt (${s.attendees.length})`)}${sub('matches', `Trận (${ms.length})`)}${sub('money', 'Chi phí')}</div>
      ${body}`;
  }

  function viewSessionList() {
    const list = db.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const rows = list.map((s) => {
      const unpaid = unpaidIds(s).length;
      return `<button class="card item" data-act="open-session" data-id="${s.id}">
        <b>${ddmm(s.date)}</b> ${s.venue ? '· ' + esc(s.venue) : ''}
        <small>${s.attendees.length} người · ${sessionMatches(s.id).length} trận${unpaid ? ` · <span class="warn">${unpaid} chưa trả</span>` : ''}</small>
      </button>`;
    }).join('');
    const hint = db.members.length < 2 ? '<p class="muted">Bắt đầu bằng việc thêm thành viên ở tab Thành viên.</p>' : '';
    return `${hint}<button class="btn primary block" data-act="new-session">+ Tạo buổi chơi hôm nay</button>${rows || '<p class="muted center">Chưa có buổi chơi nào.</p>'}`;
  }

  function viewAttendance(s) {
    const present = new Set(s.attendees.map((a) => a.id));
    const rows = db.members.filter((m) => m.active !== false).sort((a, b) => a.name.localeCompare(b.name, 'vi')).map((m) => {
      const a = s.attendees.find((x) => x.id === m.id);
      return `<button class="card item check ${present.has(m.id) ? 'on' : ''}" data-act="toggle-att" data-id="${m.id}">
        <span class="box">${present.has(m.id) ? '✓' : ''}</span> ${esc(m.name)}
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
    const side = (team, key) => `<div class="side ${m.winner === key ? 'win' : ''}">
      ${team.map((id) => `<span>${esc(nameOf(id))} <small>${d[id] != null ? sign(d[id]) : ''}</small></span>`).join('')}</div>`;
    const score = PB.hasScore(m.scoreA, m.scoreB) ? `${m.scoreA}–${m.scoreB}` : (m.winner === 'A' ? 'Thắng–Thua' : 'Thua–Thắng');
    return `<button class="card match" data-act="edit-match" data-id="${m.id}">
      <small class="muted">#${no} · ${m.format === 'singles' ? 'Đơn' : 'Đôi'} · ${m.playedAt.slice(11, 16)}</small>
      <div class="vs">${side(m.teamA, 'A')}<b class="score">${score}</b>${side(m.teamB, 'B')}</div></button>`;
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

  /* ---------- Ranking ---------- */
  function viewRank() {
    const range = PB.periodRange(ui.period);
    const rec = PB.recordStats(db.members, db.matches, range);
    const hideUntil = db.settings.hideUntil;
    const change = (id) => {
      const h = calc.history[id];
      if (!range.from) return calc.rating[id] - (PB.START_RATING[member(id).level] || 1000);
      const before = h.filter((x) => x.at < range.from).pop();
      const start = before ? before.rating : (PB.START_RATING[member(id).level] || 1000);
      const inside = h.filter((x) => x.at >= range.from && x.at < range.to).pop();
      return inside ? inside.rating - start : 0;
    };
    const ranked = [], fresh = [];
    db.members.forEach((m) => {
      if (calc.games[m.id] < hideUntil) { if (m.active !== false) fresh.push(m); return; }
      if (range.from && !rec[m.id].games) return;
      ranked.push(m);
    });
    const key = {
      rating: (m) => calc.rating[m.id], winRate: (m) => rec[m.id].winRate, wins: (m) => rec[m.id].wins, games: (m) => rec[m.id].games,
    }[ui.sort];
    ranked.sort((a, b) => key(b) - key(a) || calc.rating[b.id] - calc.rating[a.id]);
    const rows = ranked.map((m, i) => {
      const r = rec[m.id], ch = change(m.id), st = r.streak;
      return `<tr data-act="player" data-id="${m.id}">
        <td>${i + 1}</td><td class="name">${esc(m.name)}${st >= 3 ? ' 🔥' : ''}</td>
        <td><b>${Math.round(calc.rating[m.id])}</b> <small class="${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${sign(ch)}</small></td>
        <td>${r.games}</td><td>${r.wins}–${r.losses}</td><td>${r.games ? pct(r.winRate) : '–'}</td>
        <td>${st ? (st > 0 ? 'T' : 'B') + Math.abs(st) : ''}</td></tr>`;
    }).join('');
    const chip = (act, v, cur, label) => `<button class="seg ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
    return `
      <div class="segs">${chip('period', 'month', ui.period, 'Tháng này')}${chip('period', 'year', ui.period, 'Năm nay')}${chip('period', 'all', ui.period, 'Tất cả')}</div>
      <div class="segs small"><span class="muted">Xếp theo</span>${chip('sort', 'rating', ui.sort, 'Rating')}${chip('sort', 'winRate', ui.sort, '% thắng')}${chip('sort', 'wins', ui.sort, 'Số trận thắng')}${chip('sort', 'games', ui.sort, 'Số trận')}</div>
      ${rows ? `<table class="rank"><thead><tr><th>#</th><th>Tên</th><th>Rating</th><th>Trận</th><th>T–B</th><th>%</th><th>Chuỗi</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<p class="muted center">Chưa có ai đủ trận trong khoảng thời gian này.</p>'}
      ${fresh.length ? `<p class="muted">Chưa xếp hạng (cần ${hideUntil} trận): ${fresh.map((m) => `<button class="link" data-act="player" data-id="${m.id}">${esc(m.name)} (${calc.games[m.id]})</button>`).join(', ')}</p>` : ''}
      <p class="muted small">Rating là điểm Elo tính trên toàn bộ lịch sử; cột ± là thay đổi trong khoảng thời gian đã chọn. Số trận, thắng–thua, % thắng tính trong khoảng thời gian đã chọn.</p>`;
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
      <h2>${esc(m.name)}</h2>
      ${chart(h, PB.START_RATING[m.level] || 1000)}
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

  function chart(h, start) {
    if (h.length < 2) return '<p class="muted center">Cần thêm trận để vẽ biểu đồ rating.</p>';
    const pts = [start].concat(h.map((x) => x.rating));
    const lo = Math.min(...pts) - 10, hi = Math.max(...pts) + 10, W = 320, H = 110;
    const xy = pts.map((v, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${(H - (v - lo) / (hi - lo) * H).toFixed(1)}`).join(' ');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${xy}"/></svg>
      <p class="muted small center">Rating qua ${h.length} trận: ${Math.round(start)} → ${Math.round(pts[pts.length - 1])}</p>`;
  }

  /* ---------- Members ---------- */
  function viewMembers() {
    const rows = db.members.slice().sort((a, b) => (a.active === false) - (b.active === false) || a.name.localeCompare(b.name, 'vi')).map((m) => `
      <button class="card item ${m.active === false ? 'dim' : ''}" data-act="edit-member" data-id="${m.id}">
        <b>${esc(m.name)}</b>${isMe(m.id) ? ' <span class="tag">bạn</span>' : ''}${remote && m.role === 'admin' ? ' <span class="tag">admin</span>' : ''} <small>${PB.LEVEL_LABEL[m.level]} · ${Math.round(calc.rating[m.id])} điểm · ${calc.games[m.id]} trận${m.bank && m.bank.account ? ' · 🏦' : ''}${remote && !m.userId ? ' · chưa vào app' : ''}${m.active === false ? ' · ngừng chơi' : ''}</small>
      </button>`).join('');
    const add = isAdmin() ? '<button class="btn primary block" data-act="new-member">+ Thêm thành viên</button>' : '<p class="muted small">Bấm vào tên mình để thêm tài khoản ngân hàng.</p>';
    const invite = remote && isAdmin() ? '<button class="btn block" data-act="copy-invite">🔗 Copy link mời vào nhóm (gửi Zalo)</button>' : '';
    return `${add}${invite}${rows}`;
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
    const logo = '<div class="gate-logo"><img src="icons/icon.svg" alt=""><h2>Pickleball nhóm</h2></div>';
    if (g.state === 'loading') return '<p class="muted center">Đang tải…</p>';
    if (g.state === 'error') return `${logo}<p class="warn center">${esc(g.message)}</p><button class="btn primary block" data-act="retry">Thử lại</button>`;
    if (g.state === 'login') {
      if (g.sent) return `${logo}<div class="card center"><p>📧 Đã gửi link đăng nhập tới <b>${esc(g.sent)}</b>.</p><p class="muted small">Mở email trên máy này và bấm vào link. Không thấy thì xem mục Spam.</p></div><button class="btn block" data-act="retry">Quay lại</button>`;
      const join = new URLSearchParams(location.search).get('join');
      return `${logo}${join ? '<p class="center">Bạn được mời vào nhóm. Đăng nhập để tiếp tục.</p>' : ''}
        <button class="btn primary block" data-act="login-google">Đăng nhập bằng Google</button>
        <p class="muted center small">hoặc nhận link đăng nhập qua email</p>
        <input id="gate-email" type="email" placeholder="email@vidu.com" autocomplete="email">
        <button class="btn block" data-act="login-email">Gửi link đăng nhập</button>`;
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
    const el = e.target.closest('[data-act], [data-tab]');
    if (el && !el.disabled) { (el.dataset.tab ? act.tab : act[el.dataset.act])(el); return; }
    if (e.target.id === 'modal') act.close();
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
