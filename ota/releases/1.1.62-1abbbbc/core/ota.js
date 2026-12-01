/* AOMAGA MES — TRÌNH QUẢN LÝ CẬP NHẬT (Update Manager) phía giao diện. Dùng chung cho Windows, Android, trình duyệt/PWA.
   - Windows/Android: phần tải + kiểm tra chữ ký + đổi phiên bản do lớp native đảm nhiệm (electron/ota.js, native/ota-android.js);
     file này quyết định KHI NÀO được đổi (chỉ khi an toàn), báo trạng thái, quay lại, gửi "nhịp" thiết bị lên Firebase.
   - Trình duyệt/PWA: dùng Service Worker (bản mới tải ngầm vào cache, chỉ kích hoạt khi an toàn).
   AN TOÀN DỮ LIỆU: không bao giờ đổi phiên bản khi còn thay đổi chưa gửi lên máy chủ, đang mở hộp thoại nhập liệu hoặc đang gõ dở.
   Không đụng vào localStorage của nghiệp vụ; chỉ dùng khoá amg_ota_* và sessionStorage amg_ota_handoff (phiếu trao tay phiên đăng nhập, sống ≤ 5 phút). */
(function () {
  'use strict';
  if (window.AMG_OTA) return;
  var CFG = window.AMG_OTA_CONFIG || {};
  var BUILD = window.AMG_BUILD || { id: 'dev', version: (typeof AMG_CONFIG !== 'undefined' && AMG_CONFIG.version) || 'dev', build: 0, commit: 'dev', builtAt: '' };
  var platform = (window.AMG_NATIVE && window.AMG_NATIVE.platform) || 'web';
  var IDLE_APPLY_MS = 45 * 1000;      // chỉ tự đổi bản khi người dùng đã ngừng thao tác ≥ 45 giây
  var TYPING_GUARD_MS = 60 * 1000;    // ô nhập liệu có chữ + vừa gõ trong 60 giây → coi là đang nhập dở
  var POLL_MS = 5 * 60 * 1000;        // trình duyệt: kiểm tra định kỳ (native tự kiểm tra trong lớp native)
  var HEARTBEAT_MS = 30 * 60 * 1000;
  var HANDOFF_KEY = 'amg_ota_handoff', HANDOFF_TTL = 5 * 60 * 1000;
  var lastActivity = Date.now(), lastTyping = 0, subs = [], state = { enabled: false, kind: platform }, bar = null, dismissedFor = '';

  function nat() {
    if (platform === 'electron' && window.amgElectron && window.amgElectron.ota) return window.amgElectron.ota;
    if (platform === 'android' && window.AMG_OTA_NATIVE) return window.AMG_OTA_NATIVE;
    return null;
  }
  function notify() { subs.slice().forEach(function (f) { try { f(state); } catch (e) { /* bỏ qua */ } }); renderBar(); }
  function setState(s) { if (s) { state = s; notify(); } }

  /* ---------- Điều kiện an toàn để đổi phiên bản ---------- */
  function isSafe() {
    var reasons = [], st = window.__rtdbStatus || {};
    if (window.__AMG_USER) { // chưa đăng nhập = chưa có gì để mất
      if (st.pending > 0) reasons.push('Còn ' + st.pending + ' thay đổi chưa gửi lên máy chủ');
      if (document.querySelectorAll('.mes-mobile-modal-backdrop,[role="dialog"],.mes-modal').length) reasons.push('Đang mở hộp thoại nhập liệu');
      var a = document.activeElement;
      if (a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(button|checkbox|radio|submit|range|color)$/i.test(a.type)) || a.isContentEditable) && String(a.value || a.textContent || '').length && Date.now() - lastTyping < TYPING_GUARD_MS) reasons.push('Đang nhập dữ liệu');
    }
    return { safe: reasons.length === 0, reasons: reasons };
  }

  /* ---------- Phiếu trao tay phiên đăng nhập qua lần tải lại ---------- */
  function prepareHandoff() {
    try {
      var u = window.__AMG_USER;
      if (u && (u.username || u.fullName)) sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ u: u.username || u.fullName, tab: window.__AMG_TAB || '', t: Date.now(), from: BUILD.id }));
    } catch (e) { /* bỏ qua */ }
  }
  function takeHandoff() {
    try {
      var raw = sessionStorage.getItem(HANDOFF_KEY); if (!raw) return null;
      sessionStorage.removeItem(HANDOFF_KEY);
      var h = JSON.parse(raw);
      return h && h.u && Date.now() - h.t < HANDOFF_TTL ? h : null;
    } catch (e) { return null; }
  }

  /* ---------- Thanh thông báo (không chặn thao tác) ---------- */
  function renderBar() {
    try {
      var s = state, want = s.staged && s.staged.id !== dismissedFor ? s.staged : null;
      if (!want || !document.body) { if (bar) { bar.remove(); bar = null; } return; }
      if (!bar) {
        bar = document.createElement('div'); bar.id = 'amg-ota-bar';
        bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99998;max-width:94vw;background:#0B2A4A;color:#fff;padding:10px 14px;border-radius:8px;font:600 13px/1.4 system-ui,sans-serif;display:flex;gap:10px;align-items:center;flex-wrap:wrap;box-shadow:0 6px 24px rgba(0,0,0,.3)';
        document.body.appendChild(bar);
      }
      var sf = isSafe();
      bar.innerHTML = '';
      var sp = document.createElement('span');
      sp.textContent = 'Đã tải xong phiên bản ' + (want.version || '') + '. ' + (sf.safe ? 'Sẽ tự áp dụng khi bạn tạm nghỉ thao tác.' : 'Sẽ áp dụng khi xong việc đang làm (' + sf.reasons[0].toLowerCase() + ').');
      bar.appendChild(sp);
      var b1 = document.createElement('button'); b1.textContent = 'Cập nhật ngay';
      b1.style.cssText = 'background:#C8101A;color:#fff;border:0;border-radius:6px;padding:6px 12px;font:700 13px system-ui,sans-serif;cursor:pointer';
      b1.onclick = function () { api.applyNow().then(function (r) { if (r && r.status === 'unsafe') sp.textContent = 'Chưa thể cập nhật: ' + r.reasons.join('; ') + '.'; }); };
      var b2 = document.createElement('button'); b2.textContent = 'Để sau';
      b2.style.cssText = 'background:transparent;color:#fff;border:1px solid #ffffff66;border-radius:6px;padding:6px 10px;font:600 13px system-ui,sans-serif;cursor:pointer';
      b2.onclick = function () { dismissedFor = want.id; renderBar(); };
      bar.appendChild(b1); bar.appendChild(b2);
    } catch (e) { /* bỏ qua */ }
  }

  /* ---------- Trình duyệt/PWA: Service Worker ---------- */
  var swReg = null;
  function webState() {
    var waiting = swReg && swReg.waiting && navigator.serviceWorker.controller;
    return { enabled: true, kind: 'web', channel: 'stable', current: { id: BUILD.id, version: BUILD.version, source: 'web' }, active: null, bundled: null,
      staged: waiting ? { id: 'sw-waiting', version: 'mới', build: 0, notes: [], reason: 'deploy' } : null, prev: [], quarantined: [], history: [], lastCheck: Date.now(), lastError: '', notice: '' };
  }
  function onSwWaiting(reg) { swReg = reg; window.__AMG_SW_REG = reg; setState(webState()); }
  function webCheck() {
    if (!swReg) return Promise.resolve({ status: 'unsupported', state: state });
    return swReg.update().then(function () { setState(webState()); return { status: swReg.waiting ? 'staged' : 'up-to-date', state: state }; }).catch(function () { return { status: 'error', state: state }; });
  }
  function webApply() {
    if (swReg && swReg.waiting) { prepareHandoff(); swReg.waiting.postMessage({ type: 'SKIP_WAITING' }); return Promise.resolve({ status: 'applied', state: state }); }
    return Promise.resolve({ status: 'none', state: state });
  }

  /* ---------- API ---------- */
  var api = {
    platform: platform, build: BUILD, config: CFG,
    info: function () { return { platform: platform, version: BUILD.version, id: BUILD.id, build: BUILD.build, commit: BUILD.commit, builtAt: BUILD.builtAt, shell: (window.AMG_NATIVE && window.AMG_NATIVE.shellVersion) || '', baseUrl: baseUrl() }; },
    getState: function () { return state; },
    subscribe: function (f) { subs.push(f); try { f(state); } catch (e) { /* bỏ qua */ } return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    isSafe: isSafe, takeHandoff: takeHandoff, prepareHandoff: prepareHandoff, onSwWaiting: onSwWaiting,
    refresh: function () { var n = nat(); return n ? n.getState().then(setState) : Promise.resolve(setState(webState())); },
    check: function () { var n = nat(); return (n ? n.check().then(function (r) { if (r && r.state) setState(r.state); return r; }) : webCheck()); },
    applyNow: function () {
      var sf = isSafe();
      if (!sf.safe) return Promise.resolve({ status: 'unsafe', reasons: sf.reasons });
      var n = nat(); prepareHandoff();
      if (!n) return webApply();
      return n.apply().then(function (r) { if (r && r.state) setState(r.state); if (r && r.status === 'unsafe') { try { sessionStorage.removeItem(HANDOFF_KEY); } catch (e) { /* bỏ qua */ } return { status: 'unsafe', reasons: ['Còn thay đổi chưa gửi hoặc đang nhập liệu'] }; } return r; });
    },
    rollback: function () { var n = nat(); if (!n) return Promise.resolve({ status: 'unsupported' }); var sf = isSafe(); if (!sf.safe) return Promise.resolve({ status: 'unsafe', reasons: sf.reasons }); prepareHandoff(); return n.rollback().then(function (r) { if (r && r.state) setState(r.state); return r; }); },
    setChannel: function (ch) { var n = nat(); return n && n.setChannel ? n.setChannel(ch).then(api.refresh) : Promise.resolve(); },
    /* Thông tin từ máy chủ phát hành (chỉ để hiển thị; việc áp dụng luôn qua kiểm tra chữ ký ở lớp native) */
    fetchRemote: function (channel) {
      var base = baseUrl(), ch = channel || state.channel || 'stable';
      function j(u) { return fetch(base + u + (u.indexOf('?') < 0 ? '?t=' + Date.now() : ''), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
      return Promise.all([j('channels/' + ch + '.json'), j('history.json').catch(function () { return { items: [] }; })]).then(function (a) { return { pointer: a[0], history: (a[1] && a[1].items) || [] }; });
    },
    heartbeat: function () { return heartbeat(); },
    // Danh sách thiết bị đã báo cáo (ota_devices ghi dạng đối tượng thô, KHÔNG qua lớp {d:...} của bộ sưu tập) → đọc thẳng bằng REST
    listDevices: function () {
      var u = rtdbUrl('ota_devices'); if (!u) return Promise.reject(new Error('chưa cấu hình máy chủ dữ liệu'));
      return fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (o) { return o && typeof o === 'object' ? Object.keys(o).map(function (k) { return o[k]; }).filter(function (d) { return d && typeof d === 'object'; }) : []; });
    },
    nudgeAll: function () { return rtdbPut('ota_control/nudge', { ts: Date.now(), by: (window.__AMG_USER && (window.__AMG_USER.username || window.__AMG_USER.fullName)) || '' }); }
  };
  function baseUrl() { try { return CFG.baseUrl || new URL('ota/', document.baseURI).href; } catch (e) { return 'ota/'; } }
  window.AMG_OTA = api;

  /* ---------- Firebase: nhịp thiết bị + lệnh "kiểm tra ngay" (đi thẳng REST, KHÔNG qua hàng đợi ghi nghiệp vụ nên không ảnh hưởng số thay đổi chưa gửi) ---------- */
  function rtdbUrl(p) { return typeof AMG_RTDB_URL === 'string' ? AMG_RTDB_URL.replace(/\/+$/, '') + '/amg/' + p + '.json' : ''; }
  function rtdbPut(p, body) {
    var u = rtdbUrl(p); if (!u || navigator.onLine === false) return Promise.resolve(false);
    return fetch(u, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function deviceId() { try { return window.__rtdbDevice ? window.__rtdbDevice().id : localStorage.getItem('amg_mes_device_v1'); } catch (e) { return null; } }
  function heartbeat() {
    var id = deviceId(); if (!id) return Promise.resolve(false);
    var cur = (state.current && state.current.id) || BUILD.id, ver = (state.current && state.current.version) || BUILD.version;
    var u = window.__AMG_USER;
    return rtdbPut('ota_devices/' + id.replace(/[.#$\[\]\/]/g, '_'), { id: id, label: window.__rtdbDevice ? window.__rtdbDevice().label : platform, platform: platform, version: ver, release: cur, build: BUILD.build || 0,
      channel: state.channel || 'stable', shell: (window.AMG_NATIVE && window.AMG_NATIVE.shellVersion) || '', healthy: !(state.active && !state.active.healthy), user: u ? (u.username || u.fullName || '') : '', lastSeen: new Date().toISOString() });
  }
  function watchNudge() {
    var t0 = Date.now(), tries = 0, iv = setInterval(function () {
      if (++tries > 60) return clearInterval(iv);
      try {
        if (!window.__db || !window.__db.collection) return;
        clearInterval(iv);
        window.__db.collection('ota_control').onSnapshot(function (snap) {
          snap.docs.forEach(function (d) { if (d.id === 'nudge' && d.data() && d.data().ts > t0) api.check(); });
        }, function () { /* bỏ qua */ });
      } catch (e) { clearInterval(iv); }
    }, 3000);
  }

  /* ---------- Xác nhận phiên bản "khoẻ" ---------- */
  function watchHealth() {
    var t0 = Date.now(), iv = setInterval(function () {
      var root = document.getElementById('root'), splash = document.getElementById('splash');
      if (root && root.children.length && !splash && Date.now() - t0 > 6000) {
        clearInterval(iv); var n = nat(); if (n && n.healthy) n.healthy().then(api.refresh);
      } else if (Date.now() - t0 > 40000) clearInterval(iv); // không khoẻ: lớp native sẽ tự quay lại
    }, 1000);
  }

  /* ---------- Vòng chính sách ---------- */
  function loop() {
    renderBar();
    var s = state;
    if (s && s.staged && s.staged.id !== dismissedFor) {
      var idle = Date.now() - lastActivity;
      if (isSafe().safe && (idle >= IDLE_APPLY_MS || !window.__AMG_USER)) api.applyNow();
    }
  }
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) { window.addEventListener(ev, function () { lastActivity = Date.now(); }, true); });
  window.addEventListener('input', function () { lastActivity = lastTyping = Date.now(); }, true);
  if (window.__AMG_E2E_IDLE_MS) IDLE_APPLY_MS = window.__AMG_E2E_IDLE_MS;

  function start() {
    var n = nat();
    if (n) {
      n.getState().then(setState).catch(function () { });
      if (n.onEvent) n.onEvent(function (s) { if (s) setState(s); });
      watchHealth();
    } else if ('serviceWorker' in navigator) {
      setState(webState());
      window.addEventListener('online', function () { api.check(); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) api.check(); });
      setInterval(function () { api.check(); }, POLL_MS);
    }
    window.addEventListener('online', function () { if (n) api.check(); heartbeat(); });
    setInterval(loop, 5000);
    setTimeout(heartbeat, 12000); setInterval(heartbeat, HEARTBEAT_MS);
    watchNudge();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
