/* 냅독 자리 타이머 — 자리별 이용 시간 (주말 2시간 제한)
 *  - 자리 누르기 → 인원 선택 팝업 → 시작 (00:01 부터)
 *  - 제한 시간 넘으면 그 자리 빨간색 깜빡임 · 곧 종료(기본 10분 전)는 노란색
 *  - 사용 중인 자리 다시 누르기 → '타이머 종료할까요?' → 예 = 빈자리
 *  - 이 기기(브라우저)에 저장 → 새로고침 · 화면 꺼짐 후에도 그대로 (시작 시각 기준 계산)
 */
(() => {
  const MAP = window.NAPDOG_SEATS;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SKEY = 'napdogTimer.seats', CKEY = 'napdogTimer.settings';
  const DEFAULTS = { limitMin: 120, warnMin: 10, blinkSec: 1, testMode: false, testSec: 20 };
  const p2 = n => String(n).padStart(2, '0');

  const load = (k, d) => { try { return { ...d, ...(JSON.parse(localStorage.getItem(k) || 'null') || {}) }; } catch { return { ...d }; } };
  let seats = load(SKEY, {});          // { T1: { start, men, women, memo } }
  let cfg = load(CKEY, DEFAULTS);
  const saveSeats = () => localStorage.setItem(SKEY, JSON.stringify(seats));
  const saveCfg = () => localStorage.setItem(CKEY, JSON.stringify(cfg));
  // 다른 탭에서 바꾸면 바로 반영
  window.addEventListener('storage', e => {
    if (e.key === SKEY) seats = load(SKEY, {});
    if (e.key === CKEY) { cfg = load(CKEY, DEFAULTS); applyCfg(); }
    tick();
  });

  let toastT;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); };

  /* ---------- 시간 계산 ---------- */
  const limitMs = () => cfg.testMode ? cfg.testSec * 1000 : cfg.limitMin * 60000;
  const warnMs = () => cfg.testMode ? Math.min(5000, cfg.testSec * 500) : cfg.warnMin * 60000;
  function state(s, now = Date.now()) {
    const el = Math.max(0, now - s.start);
    const lim = limitMs();
    return { el, over: el >= lim, warn: warnMs() > 0 && el >= lim - warnMs() && el < lim, left: lim - el };
  }
  /** 표시: 분:초 (예: 00:00 → … → 120:00 이면 2시간) */
  function fmtEl(el) {
    const s = Math.floor(el / 1000);
    return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`;
  }
  function fmtLeft(ms) {
    if (cfg.testMode) { const s = Math.ceil(Math.abs(ms) / 1000); return ms >= 0 ? `${s}초 남음` : `${s}초 초과`; }
    const m = Math.ceil(Math.abs(ms) / 60000);
    const t = m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60 ? `${m % 60}분` : ''}`.trim() : `${m}분`;
    return ms >= 0 ? `${t} 남음` : `${t} 초과`;
  }
  const party = s => {
    const a = [];
    if (s.men) a.push(`남${s.men}`);
    if (s.women) a.push(`여${s.women}`);
    return a.join(' ');
  };
  const clockOf = ms => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };

  /* ---------- 배치도 그리기 (한 번만 만들고, 매초 글자 · 색만 바꿈) ---------- */
  const svg = $('#map');
  const NS = 'http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox', `0 0 ${MAP.width} ${MAP.height}`);
  svg.innerHTML = `
    <defs>
      <linearGradient id="floor" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2a2119"/><stop offset="100%" stop-color="#1d1711"/></linearGradient>
      <pattern id="wood" width="64" height="18" patternUnits="userSpaceOnUse"><rect width="64" height="18" fill="url(#floor)"/><path d="M0 17.5H64M40 0V18" stroke="rgba(255,255,255,.035)"/></pattern>
      <pattern id="deck" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#18201a"/><path d="M0 21.5H22" stroke="rgba(160,200,150,.08)"/></pattern>
      <linearGradient id="orange" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff7a3d"/><stop offset="100%" stop-color="#e2541b"/></linearGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".45"/></filter>
    </defs>
    <g class="decor">${MAP.decor}</g>
    <g id="seatLayer"></g>`;
  const layer = $('#seatLayer');
  const views = {};
  const mk = (tag, attrs, parent) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent.appendChild(el); return el; };
  for (const seat of MAP.seats) {
    const { x, y, w, h } = seat, cx = x + w / 2, cy = y + h / 2;
    const g = mk('g', { class: `seat ${seat.shape} z${seat.zone}`, 'data-id': seat.id, filter: 'url(#shadow)' }, layer);
    let body;
    const v = { g };
    if (seat.shape === 'stool') {
      body = mk('circle', { cx, cy, r: 25, class: 'body' }, g);
      v.lbl = mk('text', { x: cx, y: cy, class: 'lbl', 'font-size': 15 }, g);
      v.tm = mk('text', { x: cx, y: cy + 7, class: 'tm', 'font-size': 13 }, g);
      v.pty = null;
      v.stool = { cy };
    } else if (seat.shape === 'hall') {
      // 복도: 세로로 긴 자리 → 글자는 위아래로, 시간은 세로로 돌려서
      body = mk('rect', { x: x + 2, y: y + 2, width: w - 4, height: h - 4, rx: 8, class: 'body' }, g);
      v.lbl = mk('text', { x: cx, y: cy - 22, class: 'lbl', 'font-size': 26 }, g);
      v.lbl2 = mk('text', { x: cx, y: cy + 22, class: 'lbl', 'font-size': 26 }, g);
      v.lbl2.textContent = seat.id.slice(1);
      const ty = y + h * 0.64;
      v.tm = mk('text', { x: cx, y: ty, class: 'tm', 'font-size': 19, transform: `rotate(-90 ${cx} ${ty})` }, g);
      v.pty = null;
      v.hall = { cy, top: y + 24 };
    } else {
      body = mk('rect', { x: x + 2, y: y + 2, width: w - 4, height: h - 4, rx: 10, class: 'body' }, g);
      const narrow = w < 70;
      v.lbl = mk('text', { x: cx, y: cy, class: 'lbl', 'font-size': narrow ? 18 : seat.id.length > 2 ? 20 : 23 }, g);
      v.tm = mk('text', { x: cx, y: y + h * 0.56, class: 'tm', 'font-size': narrow ? 14 : 20 }, g);
      v.pty = mk('text', { x: cx, y: y + h * 0.82, class: 'pty', 'font-size': narrow ? 10 : 12 }, g);
      v.table = { cy, top: y + (narrow ? 15 : 17) };
    }
    v.lbl.textContent = seat.shape === 'hall' ? seat.id.slice(0, 1) : seat.id;
    v.body = body;
    views[seat.id] = v;
  }

  // 누른 자리 찾기: 자리 위를 눌렀으면 그 자리, 아니면 가장 가까운 자리 (작은 의자도 누르기 쉽게)
  //  - 태블릿에서 click 이 안 오는 경우가 있어 touchend · pointerup · click 모두 받고, 0.6초 안의 중복은 무시
  //  - 예전 브라우저용으로 DOMPoint 대신 좌표를 직접 계산
  function seatAt(clientX, clientY, target) {
    const g = target && target.closest ? target.closest('.seat') : null;
    if (g && g.getAttribute('data-id')) return g.getAttribute('data-id');
    const m = svg.getScreenCTM(); if (!m) return null;
    const det = m.a * m.d - m.b * m.c; if (!det) return null;
    const px = clientX - m.e, py = clientY - m.f;
    const x = (m.d * px - m.c * py) / det, y = (-m.b * px + m.a * py) / det;
    let best = null, bestD = Infinity;
    for (const s of MAP.seats) {
      const dx = Math.max(s.x - x, 0, x - (s.x + s.w)), dy = Math.max(s.y - y, 0, y - (s.y + s.h));
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best && bestD < 30 ? best.id : null;
  }
  let lastTap = 0, downAt = null;
  function tap(clientX, clientY, target) {
    if (Date.now() - lastTap < 600) return;
    if (!$('#startModal').hidden || !$('#stopModal').hidden || !$('#setModal').hidden) return;
    const id = seatAt(clientX, clientY, target);
    if (!id) return;
    lastTap = Date.now();
    if (moveFrom) { moveTo(id); return; }
    openSeat(id);
  }
  // 손가락이 움직였으면(스크롤) 누른 걸로 보지 않음
  svg.addEventListener('touchstart', e => { const t = e.changedTouches[0]; downAt = t ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  svg.addEventListener('touchend', e => {
    const t = e.changedTouches[0]; if (!t) return;
    if (downAt && Math.abs(t.clientX - downAt.x) + Math.abs(t.clientY - downAt.y) > 25) return;
    e.preventDefault();                                   // 뒤따르는 가짜 click 막기
    tap(t.clientX, t.clientY, document.elementFromPoint(t.clientX, t.clientY));
  }, { passive: false });
  if (window.PointerEvent) svg.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') tap(e.clientX, e.clientY, e.target); });
  svg.addEventListener('click', e => tap(e.clientX, e.clientY, e.target));

  /* ---------- 매초 갱신 ---------- */
  function tick() {
    const now = Date.now();
    let active = 0, overN = 0, warnN = 0;
    for (const seat of MAP.seats) {
      const v = views[seat.id], s = seats[seat.id];
      v.g.classList.toggle('on', !!s);
      if (!s) {
        v.g.classList.remove('over', 'warn');
        v.tm.textContent = ''; if (v.pty) v.pty.textContent = '';
        if (v.stool) { v.lbl.setAttribute('y', v.stool.cy); v.lbl.setAttribute('font-size', 15); }
        if (v.table) v.lbl.setAttribute('y', v.table.cy);
        if (v.hall) { v.lbl.setAttribute('y', v.hall.cy - 22); v.lbl2.setAttribute('y', v.hall.cy + 22); v.lbl.setAttribute('font-size', 26); v.lbl2.setAttribute('font-size', 26); }
        continue;
      }
      const st = state(s, now);
      active++; if (st.over) overN++; else if (st.warn) warnN++;
      v.g.classList.toggle('over', st.over);
      v.g.classList.toggle('warn', st.warn);
      v.tm.textContent = fmtEl(st.el);
      if (v.stool) { v.lbl.setAttribute('y', v.stool.cy - 9); v.lbl.setAttribute('font-size', 11); }
      if (v.hall) { v.lbl.setAttribute('y', v.hall.top); v.lbl2.setAttribute('y', v.hall.top + 22); v.lbl.setAttribute('font-size', 18); v.lbl2.setAttribute('font-size', 18); }
      if (v.table) { v.lbl.setAttribute('y', v.table.top); v.pty.textContent = party(s) + (s.memo ? ' ✎' : ''); }
    }
    $('#stats').innerHTML = `<span>사용 중 <b>${active}</b></span>${warnN ? `<span class="w">곧 종료 <b>${warnN}</b></span>` : ''}${overN ? `<span class="o">초과 <b>${overN}</b></span>` : ''}`;
    $('#clock').textContent = clockOf(now);
    renderList(now);
    if (stopId && seats[stopId]) renderStopInfo();
  }
  let listKey = '';
  function renderList(now) {
    const rows = Object.entries(seats).map(([id, s]) => ({ id, s, st: state(s, now) })).sort((a, b) => b.st.el - a.st.el);
    $('#activeCnt').textContent = rows.length ? `${rows.length}자리` : '';
    const html = rows.length ? rows.map(({ id, s, st }) => `
      <li class="${st.over ? 'over' : st.warn ? 'warn' : ''}" data-id="${esc(id)}">
        <b class="sid">${esc(id)}</b>
        <span class="info"><span class="t">${fmtEl(st.el)} <small>${fmtLeft(st.left)}</small></span>
          <span class="m">${esc(clockOf(s.start))} 시작${party(s) ? ` · ${esc(party(s))}` : ''}${s.memo ? ` · ${esc(s.memo)}` : ''}</span></span>
      </li>`).join('') : '<li class="empty">비어 있어요. 배치도에서 자리를 눌러 시작하세요</li>';
    if (html !== listKey) { listKey = html; $('#list').innerHTML = html; }
  }
  $('#list').addEventListener('click', e => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    if (moveFrom) { toast('배치도에서 이동할 빈자리를 눌러 주세요'); return; }
    openSeat(li.dataset.id);
  });

  /* ---------- 팝업 ---------- */
  let startId = null, stopId = null, men = 0, women = 0;
  const show = (id, on) => { $(id).hidden = !on; };
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeAll));
  document.querySelectorAll('.modalBg').forEach(bg => bg.addEventListener('click', e => { if (e.target === bg) closeAll(); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeAll(); if (moveFrom) setMove(null); } });
  function closeAll() { ['#startModal', '#stopModal', '#setModal'].forEach(m => show(m, false)); startId = stopId = null; }

  function openSeat(id) {
    keepAwake();
    if (seats[id]) { stopId = id; $('#stopSeat').textContent = id; renderStopInfo(); show('#stopModal', true); return; }
    startId = id; men = 0; women = 0;
    $('#startSeat').textContent = id; $('#memo').value = '';
    renderPeople(); show('#startModal', true);
  }
  function renderPeople() {
    $('#menN').textContent = men; $('#womenN').textContent = women;
    document.querySelectorAll('#presets [data-m]').forEach(b => b.classList.toggle('on', Number(b.dataset.m) === men && Number(b.dataset.w) === women));
  }
  $('#presets').addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = Number(b.dataset.m), w = Number(b.dataset.w);
    if (m === men && w === women) { men = 0; women = 0; } else { men = m; women = w; }   // 다시 누르면 해제
    renderPeople();
  });
  document.querySelectorAll('.step [data-k]').forEach(b => b.addEventListener('click', () => {
    const d = Number(b.dataset.d);
    if (b.dataset.k === 'men') men = Math.max(0, Math.min(20, men + d)); else women = Math.max(0, Math.min(20, women + d));
    renderPeople();
  }));
  $('#startGo').addEventListener('click', () => {
    if (!startId) return;
    seats[startId] = { start: Date.now(), men, women, memo: $('#memo').value.trim() };
    saveSeats(); toast(`${startId} 타이머 시작`);
    closeAll(); tick();
  });
  $('#memo').addEventListener('keydown', e => { if (e.key === 'Enter') $('#startGo').click(); });
  function renderStopInfo() {
    const s = seats[stopId]; if (!s) return;
    const st = state(s);
    $('#stopInfo').innerHTML = `
      <div class="big ${st.over ? 'over' : st.warn ? 'warn' : ''}">${fmtEl(st.el)}<small>${fmtLeft(st.left)}</small></div>
      <div class="rows"><span>시작 <b>${clockOf(s.start)}</b></span>${party(s) ? `<span>인원 <b>${esc(party(s))}</b></span>` : ''}${s.memo ? `<span>특이사항 <b>${esc(s.memo)}</b></span>` : ''}</div>`;
  }
  $('#stopGo').addEventListener('click', () => {
    if (!stopId) return;
    const id = stopId;
    delete seats[id]; saveSeats(); toast(`${id} 빈자리로 초기화`);
    closeAll(); tick();
  });

  /* ---------- 자리 이동 (시작 시각 · 인원 · 특이사항 그대로 빈자리로) ---------- */
  let moveFrom = null;
  function setMove(id) {
    moveFrom = id;
    $('#moveBar').hidden = !id;
    $('#moveFrom').textContent = id || '';
    svg.classList.toggle('moving', !!id);
    document.body.classList.toggle('moving', !!id);
    for (const seat of MAP.seats) views[seat.id].g.classList.toggle('target', !!id && !seats[seat.id]);
    if (id) views[id].g.classList.add('from'); else document.querySelectorAll('.seat.from').forEach(g => g.classList.remove('from'));
  }
  $('#moveGo').addEventListener('click', () => {
    if (!stopId || !seats[stopId]) return;
    const id = stopId;
    closeAll(); setMove(id);
  });
  $('#moveCancel').addEventListener('click', () => setMove(null));
  function moveTo(id) {
    const from = moveFrom;
    if (!from || !seats[from]) { setMove(null); return; }
    if (id === from) { setMove(null); toast('자리 이동을 취소했어요'); return; }
    if (seats[id]) { toast(`${id} 는 사용 중이에요. 빈자리를 눌러 주세요`); return; }
    seats[id] = seats[from]; delete seats[from];
    saveSeats(); setMove(null); tick();
    toast(`${from} → ${id} 자리 이동`);
  }

  /* ---------- 설정 ---------- */
  function applyCfg() {
    document.documentElement.style.setProperty('--blink', `${Math.max(0.2, Number(cfg.blinkSec) || 1)}s`);
    $('#testBadge').hidden = !cfg.testMode;
    $('#testBadge').textContent = `🧪 테스트 모드 · ${cfg.testSec}초 제한`;
  }
  $('#gearBtn').addEventListener('click', () => {
    $('#sLimit').value = cfg.limitMin; $('#sWarn').value = cfg.warnMin; $('#sBlink').value = cfg.blinkSec;
    $('#sTest').checked = !!cfg.testMode; $('#sTestSec').value = cfg.testSec;
    show('#setModal', true);
  });
  const clampNum = (v, d, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  $('#setSave').addEventListener('click', () => {
    cfg = {
      limitMin: Math.round(clampNum($('#sLimit').value, 120, 1, 600)),
      warnMin: Math.round(clampNum($('#sWarn').value, 10, 0, 120)),
      blinkSec: Math.round(clampNum($('#sBlink').value, 1, 0.2, 5) * 10) / 10,
      testMode: $('#sTest').checked,
      testSec: Math.round(clampNum($('#sTestSec').value, 20, 3, 3600)),
    };
    saveCfg(); applyCfg(); closeAll(); tick();
    toast(cfg.testMode ? `테스트 모드: ${cfg.testSec}초 지나면 깜빡여요` : `제한 시간 ${cfg.limitMin}분으로 저장했어요`);
  });
  $('#clearAll').addEventListener('click', () => {
    if (!Object.keys(seats).length) { toast('비울 자리가 없어요'); return; }
    if (!confirm('사용 중인 모든 자리의 타이머를 끄고 빈자리로 만들까요?')) return;
    seats = {}; saveSeats(); closeAll(); tick(); toast('모든 자리를 비웠어요');
  });

  /* ---------- 화면 꺼짐 방지 (태블릿) ---------- */
  let wake = null;
  async function keepAwake() { try { if (navigator.wakeLock && (!wake || wake.released)) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* 지원 안 하면 무시 */ } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); tick(); } });

  applyCfg(); tick();
  setInterval(tick, 1000);
})();
