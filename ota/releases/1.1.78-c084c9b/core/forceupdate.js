/* AOMAGA MES — GLOBAL UPDATE MANAGER (CẬP NHẬT BẮT BUỘC / FORCE UPDATE) — v78
   MỘT bộ quản lý duy nhất cho toàn ứng dụng (mọi tab, mọi vai trò, máy tính/TV/điện thoại, trình duyệt/PWA/Windows/Android).
   Không có bộ kiểm tra riêng ở từng tab: các tab chỉ gọi window.AMG_FORCE (xem modules/app/appinner.js).

   NGUỒN SỰ THẬT = MÁY CHỦ ĐANG TRIỂN KHAI ỨNG DỤNG (tệp version.json ở thư mục gốc trang), KHÔNG phải localStorage:
     • Phiên bản ĐANG CHẠY = window.AMG_BUILD.id (do CI nhúng vào bản dựng, nằm cùng bộ mã đang chạy).
     • Phiên bản MỚI NHẤT  = version.json đọc thẳng từ máy chủ (cache:'no-store', Service Worker không chen vào).
     • Chỉ khóa khi bản mới SẴN SÀNG: index.html trên máy chủ đã tham chiếu đúng buildId mới (CDN/Pages đã phục vụ đủ).
   localStorage (amg_force_lock_v1) chỉ để KHÓA NGAY khi F5/mở lại; mọi lần nạp trang đều kiểm tra lại với máy chủ.

   KHI KHÓA: lớp phủ toàn màn hình (DOM thuần, không phụ thuộc React nên vẫn hiện khi React lỗi/ở màn đăng nhập),
   phần còn lại của trang bị `inert` + chặn phím/chuột/điều hướng; KHÔNG có nút đóng/để sau, ESC và bấm ra ngoài vô hiệu.
   MỞ KHÓA chỉ khi: (a) đang chạy đúng buildId mà máy chủ công bố, hoặc (b) máy chủ không còn yêu cầu bắt buộc. Reload trơn KHÔNG đủ.

   AN TOÀN DỮ LIỆU: hàng đợi ghi (core/runtime.js) nằm trong localStorage nên sống sót qua tải lại; trước khi đổi bản
   lưu nháp các ô đang nhập, chờ đẩy hết thay đổi chưa gửi; chỉ xóa cache MÃ (tên bắt đầu "mes-"), không đụng
   localStorage/IndexedDB/dữ liệu nghiệp vụ.
   LƯU Ý: khóa phía trình duyệt là rào chắn trải nghiệm, không phải rào bảo mật — ai mở DevTools vẫn có thể gỡ lớp phủ. */
(function () {
  'use strict';
  if (window.AMG_FORCE) return;
  var CFG = window.AMG_OTA_CONFIG || {};
  var BUILD = window.AMG_BUILD || { id: 'dev', version: 'dev' };
  var platform = (window.AMG_NATIVE && window.AMG_NATIVE.platform) || 'web';
  var TEST = window.__AMG_FORCE_TEST || {};
  /* PHIÊN BẢN ĐANG CHẠY phải gắn với MÃ THỰC SỰ ĐƯỢC NẠP, không chỉ với AMG_BUILD: native/ota-config.js không có ?v= nên Service Worker có thể trả bản MỚI của nó
     cho một index.html CŨ lấy từ cache. Tham số ?v=<buildId> trên chính thẻ <script> này do CI ghi theo index.html → đi cùng bộ mã đang chạy. */
  var scriptId = ''; try { var cs = document.currentScript, mm = cs && /[?&]v=([^&#]+)/.exec(cs.src); scriptId = mm ? decodeURIComponent(mm[1]) : ''; } catch (e) { /* bỏ qua */ }
  var RUN_ID = /^\d+\.\d+\.\d+-/.test(scriptId) ? scriptId : BUILD.id;
  var RUN_VERSION = RUN_ID === BUILD.id ? BUILD.version : RUN_ID.split('-')[0];
  var enabled = TEST.enable === true || (!!RUN_ID && RUN_ID !== 'dev' && location.protocol !== 'file:');
  var POLL_MS = TEST.pollMs || 45 * 1000;          // 30–60 giây theo yêu cầu (45s ± nhiễu)
  var KIOSK_AUTO_S = TEST.kioskAutoS || 15;        // TV/trình chiếu không ai bấm: tự cập nhật sau 15 giây
  var LOCK_KEY = 'amg_force_lock_v1', DRAFT_KEY = 'amg_force_draft_v1', TRY_KEY = 'amg_force_try_v1';
  var DRAFT_TTL = 24 * 3600 * 1000, MAX_FIELDS = 60;
  var STEPS = ['Lưu dữ liệu đang nhập', 'Tải bản cập nhật mới', 'Làm mới bộ nhớ đệm mã ứng dụng', 'Khởi động lại bằng phiên bản mới', 'Xác nhận phiên bản'];

  /* phase: idle | locked | updating | error */
  var S = { phase: 'idle', remote: null, lastCheck: 0, lastError: '', realtime: false, kiosk: false, pendingMandatory: false,
    pct: 0, stepIdx: -1, stepState: [], note: '', errorText: '', draftCount: 0, countdown: 0, justUpdated: '' };
  var subs = [], ovl = null, els = {}, inertSet = [], running = false, evalBusy = false, evalAgain = false, lastEval = 0;
  var pollTimer = null, autoTimer = null, bc = null, mo = null, enforceTimer = null, prevOverflow = null, restoreTimer = null;

  function log() { try { if (TEST.debug) console.log.apply(console, ['[AMG_FORCE]'].concat([].slice.call(arguments))); } catch (e) { /* bỏ qua */ } }
  function noop() { }
  function err(msg) { var e = new Error(msg); e.user = true; return e; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } return null; }
  function jparse(s, d) { try { var o = JSON.parse(s); return o == null ? d : o; } catch (e) { return d; } }
  function cmpVer(a, b) {
    var x = String(a || '').split('.').map(function (n) { return parseInt(n, 10) || 0; }), y = String(b || '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
    for (var i = 0; i < Math.max(x.length, y.length, 3); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  function notify() { subs.slice().forEach(function (f) { try { f(api.getState()); } catch (e) { /* bỏ qua */ } }); }

  /* ============================== MÁY CHỦ: đọc phiên bản ============================== */
  function serverBase() {
    try {
      if (TEST.serverBase) return TEST.serverBase;
      if (platform === 'web') return new URL('./', document.baseURI).href;          // chính nơi đang phục vụ trang này
      return CFG.baseUrl ? new URL('../', CFG.baseUrl).href : '';                  // Windows/Android: máy chủ phát hành (…/ota/ → thư mục cha)
    } catch (e) { return ''; }
  }
  function getText(rel) {
    var base = serverBase();
    if (!base) return Promise.reject(err('Chưa cấu hình máy chủ phát hành'));
    if (typeof fetch !== 'function') return Promise.reject(err('Trình duyệt không hỗ trợ fetch'));
    // _fu: Service Worker bỏ qua (đi thẳng mạng); số đổi mỗi 10 giây để không bị bộ đệm biên giữ bản cũ
    return fetch(base + rel + (rel.indexOf('?') < 0 ? '?' : '&') + '_fu=' + Math.floor(Date.now() / 10000), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw err('Máy chủ trả về HTTP ' + r.status); return r.text(); });
  }
  function normalize(v) {
    if (!v || typeof v !== 'object') return null;
    var id = String(v.buildId || v.id || ''); if (!id) return null;
    // Không ghi rõ mandatory/releaseType (version.json cũ) → coi là cập nhật thường, KHÔNG tự ép buộc
    var type = /^(mandatory|normal|silent)$/.test(v.releaseType) ? v.releaseType : (v.mandatory === true ? 'mandatory' : 'normal');
    return { buildId: id, version: String(v.version || ''), releaseDate: String(v.releaseDate || v.builtAt || ''), releaseType: type, mandatory: type === 'mandatory',
      title: String(v.title || '').slice(0, 120), message: String(v.message || '').slice(0, 400), minimumVersion: String(v.minimumVersion || ''), reason: String(v.reason || ''),
      releaseNotes: (Array.isArray(v.releaseNotes) ? v.releaseNotes : []).map(function (n) { return String(n).slice(0, 300); }).filter(Boolean).slice(0, 20) };
  }
  // Đọc version.json + xác nhận bản mới đã SẴN SÀNG phục vụ (index.html trên máy chủ tham chiếu đúng buildId).
  function probe() {
    return getText('version.json').then(function (t) {
      var r = normalize(jparse(t, null)); if (!r) throw err('version.json không hợp lệ');
      return getText('index.html').then(function (html) { r.ready = html.indexOf('?v=' + r.buildId) >= 0; r._html = html; return r; });
    });
  }
  function decide(r) {
    if (!r || !r.buildId || r.buildId === RUN_ID) return 'none';
    if (r.minimumVersion && RUN_VERSION && RUN_VERSION !== 'dev' && cmpVer(RUN_VERSION, r.minimumVersion) < 0) return 'mandatory'; // dưới mức tối thiểu: chặn bất kể loại bản
    if (r.releaseType === 'silent') return 'silent';
    return r.mandatory ? 'mandatory' : 'normal';
  }
  function slim(r) { return { buildId: r.buildId, version: r.version, releaseDate: r.releaseDate, releaseType: r.releaseType, mandatory: r.mandatory, title: r.title, message: r.message, minimumVersion: r.minimumVersion, releaseNotes: r.releaseNotes }; }

  /* ============================== Vòng kiểm tra (một nơi duy nhất) ============================== */
  function evaluate(source) {
    if (!enabled) return Promise.resolve('disabled');
    if (running) return Promise.resolve('updating');        // đang cập nhật: không chen ngang
    try { var ost = window.AMG_OTA && window.AMG_OTA.getState && window.AMG_OTA.getState(); if (platform !== 'web' && ost && ost.channel === 'staging') return Promise.resolve('beta-channel'); } catch (e) { /* bỏ qua */ } // EXE/APK kênh Beta chạy bản staging: không ép về bản stable
    if (evalBusy) { evalAgain = true; return Promise.resolve('busy'); }
    evalBusy = true; lastEval = Date.now();
    return probe().then(function (r) {
      S.lastCheck = Date.now(); S.lastError = '';
      var d = decide(r); S.pendingMandatory = d === 'mandatory';
      log('evaluate', source, RUN_ID, '→', r.buildId, d, 'ready=' + r.ready);
      if (d === 'mandatory') {
        if (!r.ready) { return 'not-ready'; }                  // chưa phục vụ đủ → không khóa (tránh khóa người dùng vào bản dở dang)
        S.remote = r; lockFor(r); return 'locked';
      }
      S.remote = r;
      if (S.phase !== 'idle') unlock(d === 'none' ? 'verified' : 'not-required');
      return d;
    }).catch(function (e) {
      S.lastCheck = Date.now(); S.lastError = (e && e.message) || String(e);
      log('evaluate lỗi', S.lastError);
      return 'error';                                           // không biết → không khóa mới; nếu đang khóa thì giữ nguyên
    }).then(function (res) { evalBusy = false; if (evalAgain) { evalAgain = false; setTimeout(function () { evaluate('again'); }, 800); } notify(); return res; });
  }
  function schedule() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(function () { evaluate('poll').then(schedule); }, POLL_MS + Math.floor(Math.random() * 6000) - 3000);
  }

  /* ============================== Khóa / mở khóa ============================== */
  function lockFor(r) {
    var was = S.phase;
    S.remote = r;
    ls(LOCK_KEY, JSON.stringify({ t: Date.now(), from: RUN_ID, remote: slim(r) }));
    if (was === 'idle') { saveDrafts(); setPhase('locked'); try { bc && bc.postMessage({ type: 'lock', id: r.buildId }); } catch (e) { /* bỏ qua */ } }
    else render();
  }
  function unlock(why) {
    clearInterval(enforceTimer); clearTimeout(autoTimer); S.countdown = 0;
    ls(LOCK_KEY, null);
    var just = why === 'verified' && S.remote ? (S.remote.version || S.remote.buildId) : '';
    setPhase('idle');
    try { bc && bc.postMessage({ type: 'unlock' }); } catch (e) { /* bỏ qua */ }
    if (just) toast('Đã cập nhật lên phiên bản v' + just + ' thành công.');
  }
  function setPhase(p) {
    S.phase = p;
    if (p === 'idle') { removeOverlay(); } else { ensureOverlay(); render(); if (p === 'locked' && S.kiosk) startCountdown(); }
    heartbeat(); notify();
  }
  function heartbeat() { try { if (window.AMG_OTA && window.AMG_OTA.heartbeat) window.AMG_OTA.heartbeat(); } catch (e) { /* bỏ qua */ } }

  /* ============================== Giao diện lớp phủ ============================== */
  var CSS = '.amgf-root{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(7,18,38,.76);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overscroll-behavior:contain;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.amgf-card{width:min(580px,100%);max-height:100%;display:flex;flex-direction:column;background:#fff;color:#14233B;border-radius:18px;box-shadow:0 30px 80px rgba(2,12,32,.55),0 2px 8px rgba(2,12,32,.25);overflow:hidden;animation:amgfIn .32s cubic-bezier(.2,.8,.2,1) both}' +
    '.amgf-top{background:linear-gradient(135deg,#0B2A4A 0%,#123F73 55%,#1D5FBF 100%);color:#fff;padding:16px 22px;display:flex;align-items:center;gap:14px;flex:none}' +
    '.amgf-logo{height:42px;max-width:150px;border-radius:10px;background:#fff;padding:4px 8px;object-fit:contain;flex:none}' +
    '.amgf-brand{display:flex;flex-direction:column;min-width:0}.amgf-brand b{font-size:15px;letter-spacing:.04em}.amgf-brand span{font-size:12px;opacity:.85}' +
    '.amgf-badge{margin-left:auto;font-size:11px;font-weight:700;letter-spacing:.06em;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);white-space:nowrap}' +
    '.amgf-body{padding:22px;overflow:auto;overflow-x:hidden;touch-action:pan-y;-webkit-overflow-scrolling:touch}' +
    '.amgf-hero{display:flex;align-items:center;gap:14px;margin-bottom:6px}' +
    '.amgf-ic{width:54px;height:54px;border-radius:16px;background:#E8F0FE;color:#1D5FBF;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.amgf-ic svg{width:28px;height:28px}.amgf-root[data-phase="updating"] .amgf-ic svg{animation:amgfSpin 1.1s linear infinite}' +
    '.amgf-root[data-phase="error"] .amgf-ic{background:#FDECEC;color:#C8101A}' +
    '.amgf-h{font-size:22px;line-height:1.2;font-weight:800;color:#0B2A4A;margin:0}.amgf-msg{font-size:14px;line-height:1.5;color:#44546B;margin:4px 0 0}' +
    '.amgf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0}' +
    '.amgf-kv{background:#F4F7FC;border:1px solid #DCE5F3;border-radius:12px;padding:10px 12px;min-width:0}' +
    '.amgf-kv small{display:block;font-size:11px;font-weight:600;color:#6A7B93;text-transform:uppercase;letter-spacing:.04em}' +
    '.amgf-kv b{display:block;font-size:16px;color:#0B2A4A;margin-top:2px;overflow-wrap:anywhere}.amgf-kv em{display:block;font-style:normal;font-size:11px;color:#6A7B93;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere;margin-top:1px}' +
    '.amgf-kv--new{background:#EAF2FF;border-color:#BBD3F7}' +
    '.amgf-notes{margin:0 0 14px}.amgf-notes h4{margin:0 0 6px;font-size:12px;letter-spacing:.05em;color:#1D5FBF;text-transform:uppercase}' +
    '.amgf-notes ul{margin:0;padding:0 0 0 18px;font-size:13.5px;line-height:1.5;color:#2B3B52;max-height:150px;overflow:auto}.amgf-notes li{margin:2px 0}' +
    '.amgf-prog{margin:4px 0 14px}.amgf-bar{height:8px;background:#E3EAF5;border-radius:99px;overflow:hidden}' +
    '.amgf-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#1D5FBF,#3B8BFF);border-radius:99px;transition:width .35s ease}' +
    '.amgf-bar.is-ind i{width:35%;animation:amgfInd 1.4s ease-in-out infinite}' +
    '.amgf-pl{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;color:#44546B;margin-top:6px}' +
    '.amgf-steps{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:4px;font-size:13px;color:#6A7B93}' +
    '.amgf-steps li{display:flex;gap:8px;align-items:center}.amgf-steps li span{width:18px;height:18px;border-radius:50%;border:2px solid #C6D3E6;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex:none;color:#fff}' +
    '.amgf-steps li.is-run{color:#0B2A4A;font-weight:700}.amgf-steps li.is-run span{border-color:#1D5FBF;border-top-color:transparent;animation:amgfSpin .9s linear infinite}' +
    '.amgf-steps li.is-ok{color:#1B7F4B}.amgf-steps li.is-ok span{background:#1B7F4B;border-color:#1B7F4B}.amgf-steps li.is-err{color:#C8101A;font-weight:700}.amgf-steps li.is-err span{background:#C8101A;border-color:#C8101A}' +
    '.amgf-alert{display:none;margin:0 0 14px;padding:10px 12px;border-radius:12px;font-size:13.5px;line-height:1.45}' +
    '.amgf-alert.is-on{display:block}.amgf-err{background:#FDECEC;border:1px solid #F4B8BB;color:#8E0F16}.amgf-info{background:#EAF2FF;border:1px solid #BBD3F7;color:#17406F}' +
    '.amgf-act{display:flex;gap:10px;flex-wrap:wrap}' +
    '.amgf-btn{flex:1 1 200px;min-height:50px;border:0;border-radius:12px;font-weight:800;font-size:15px;line-height:1;font-family:inherit;letter-spacing:.04em;cursor:pointer;padding:0 18px;transition:filter .15s,transform .05s;touch-action:manipulation}' +
    '.amgf-btn:focus-visible{outline:3px solid #8FB8F5;outline-offset:2px}.amgf-btn:active{transform:translateY(1px)}' +
    '.amgf-go{background:linear-gradient(135deg,#123F73,#1D5FBF);color:#fff;box-shadow:0 8px 20px rgba(29,95,191,.35)}.amgf-go:hover{filter:brightness(1.07)}.amgf-go[disabled]{filter:grayscale(.3) brightness(.9);cursor:progress;box-shadow:none}' +
    '.amgf-alt{background:#fff;color:#123F73;border:2px solid #BBD3F7}.amgf-alt:hover{background:#F2F7FF}' +
    '.amgf-foot{margin:14px 0 0;font-size:12px;color:#6A7B93;line-height:1.45}' +
    '.amgf-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483601;background:#0B2A4A;color:#fff;padding:11px 18px;border-radius:12px;font:600 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:92vw;animation:amgfIn .3s both}' +
    '@keyframes amgfIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}@keyframes amgfSpin{to{transform:rotate(360deg)}}@keyframes amgfInd{0%{margin-left:-35%}100%{margin-left:100%}}' +
    '@media (max-width:520px){.amgf-grid{grid-template-columns:1fr}.amgf-body{padding:16px}.amgf-top{padding:12px 16px}.amgf-h{font-size:19px}.amgf-badge{display:none}.amgf-btn{flex-basis:100%}}' +
    '@media (max-height:560px){.amgf-notes ul{max-height:70px}.amgf-ic{display:none}}' +
    '@media (min-width:1500px){.amgf-card{width:min(760px,100%)}.amgf-h{font-size:28px}.amgf-msg{font-size:17px}.amgf-kv b{font-size:20px}.amgf-notes li{font-size:16px}.amgf-btn{min-height:64px;font-size:19px}.amgf-steps{font-size:15px}}' +
    '@media (prefers-reduced-motion:reduce){.amgf-card,.amgf-toast{animation:none}.amgf-ic svg,.amgf-steps li.is-run span{animation:none!important}}';
  var SVG_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 12A9 9 0 0 1 18.4 5.6L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/></svg>';
  var SVG_WARN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function logoSrc() { try { return typeof LOGO_DATA_URI === 'string' ? LOGO_DATA_URI : ''; } catch (e) { return ''; } }
  function fmtDate(v) { try { var d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleString('vi-VN') : '—'; } catch (e) { return '—'; } }
  function kv(label, big, small, cls) { var d = el('div', 'amgf-kv' + (cls ? ' ' + cls : '')); d.appendChild(el('small', '', label)); var b = el('b', '', big); d.appendChild(b); if (small != null) d.appendChild(el('em', '', small)); return { box: d, b: b, em: d.lastChild }; }

  function ensureOverlay() {
    if (ovl && ovl.isConnected) return;
    if (!document.getElementById('amg-force-css')) { var st = el('style'); st.id = 'amg-force-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }
    ovl = el('div', 'amgf-root'); ovl.id = 'amg-force-update'; ovl.setAttribute('role', 'alertdialog'); ovl.setAttribute('aria-modal', 'true');
    ovl.setAttribute('aria-labelledby', 'amgf-title'); ovl.setAttribute('aria-describedby', 'amgf-msg'); ovl.setAttribute('data-testid', 'force-update');
    var card = el('div', 'amgf-card'), top = el('div', 'amgf-top');
    var img = el('img', 'amgf-logo'); img.alt = 'AOMAGA'; img.setAttribute('data-logo', '1'); var src = logoSrc(); if (src) img.src = src; else img.style.display = 'none';
    var brand = el('div', 'amgf-brand'); brand.appendChild(el('b', '', 'AOMAGA VIỆT NAM')); brand.appendChild(el('span', '', 'Hệ thống quản lý sản xuất · MES'));
    els.badge = el('div', 'amgf-badge', 'CẬP NHẬT BẮT BUỘC');
    top.appendChild(img); top.appendChild(brand); top.appendChild(els.badge);
    var body = el('div', 'amgf-body'), hero = el('div', 'amgf-hero');
    els.ic = el('div', 'amgf-ic'); els.ic.innerHTML = SVG_REFRESH;
    var ht = el('div'); els.title = el('h2', 'amgf-h', 'Đã có phiên bản mới!'); els.title.id = 'amgf-title'; els.msg = el('p', 'amgf-msg'); els.msg.id = 'amgf-msg';
    ht.appendChild(els.title); ht.appendChild(els.msg); hero.appendChild(els.ic); hero.appendChild(ht);
    var grid = el('div', 'amgf-grid'); els.cur = kv('Phiên bản hiện tại', '', ''); els.nw = kv('Phiên bản mới', '', '', 'amgf-kv--new'); els.dt = kv('Ngày phát hành', '', null);
    grid.appendChild(els.cur.box); grid.appendChild(els.nw.box); grid.appendChild(els.dt.box);
    els.notes = el('div', 'amgf-notes'); els.notes.appendChild(el('h4', '', 'Nội dung cập nhật')); els.noteList = el('ul'); els.notes.appendChild(els.noteList);
    els.prog = el('div', 'amgf-prog'); els.bar = el('div', 'amgf-bar'); els.bar.setAttribute('role', 'progressbar'); els.bar.setAttribute('aria-valuemin', '0'); els.bar.setAttribute('aria-valuemax', '100'); els.fill = el('i'); els.bar.appendChild(els.fill);
    var pl = el('div', 'amgf-pl'); els.pnote = el('span'); els.ppct = el('b'); pl.appendChild(els.pnote); pl.appendChild(els.ppct);
    els.steps = el('ul', 'amgf-steps'); els.stepLi = STEPS.map(function (t) { var li = el('li'); var sp = el('span'); li.appendChild(sp); li.appendChild(el('div', '', t)); els.steps.appendChild(li); return li; });
    els.prog.appendChild(els.bar); els.prog.appendChild(pl); els.prog.appendChild(els.steps);
    els.err = el('div', 'amgf-alert amgf-err'); els.err.setAttribute('role', 'alert'); els.info = el('div', 'amgf-alert amgf-info'); els.info.setAttribute('role', 'status');
    var act = el('div', 'amgf-act');
    els.go = el('button', 'amgf-btn amgf-go', 'CẬP NHẬT NGAY'); els.go.type = 'button'; els.go.setAttribute('data-testid', 'force-update-go');
    els.retry = el('button', 'amgf-btn amgf-go', 'THỬ LẠI'); els.retry.type = 'button'; els.retry.setAttribute('data-testid', 'force-update-retry');
    els.reload = el('button', 'amgf-btn amgf-alt', 'TẢI LẠI ỨNG DỤNG'); els.reload.type = 'button'; els.reload.setAttribute('data-testid', 'force-update-reload');
    els.go.addEventListener('click', function () { startUpdate(); }); els.retry.addEventListener('click', function () { startUpdate(); });
    els.reload.addEventListener('click', function () { if (!running) { running = true; hardRefresh().catch(function (e) { running = false; fail(e); }); } });
    act.appendChild(els.go); act.appendChild(els.retry); act.appendChild(els.reload);
    els.foot = el('p', 'amgf-foot', 'Bạn cần cập nhật để tiếp tục sử dụng. Dữ liệu và thao tác chưa lưu được giữ lại an toàn; phiên đăng nhập được giữ nguyên.');
    [hero, grid, els.notes, els.err, els.info, els.prog, act, els.foot].forEach(function (n) { body.appendChild(n); });
    card.appendChild(top); card.appendChild(body); ovl.appendChild(card);
    ['mousedown', 'click', 'dblclick', 'contextmenu', 'touchstart'].forEach(function (ev) { ovl.addEventListener(ev, function (e) { if (e.target === ovl || e.type === 'contextmenu') { e.preventDefault(); e.stopPropagation(); } }); });
    document.body.appendChild(ovl);
    applyInert(); installGuards();
    prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    document.documentElement.setAttribute('data-amg-forced', '1');
  }
  function removeOverlay() {
    removeGuards();
    inertSet.forEach(function (n) { try { n.removeAttribute('inert'); if (n.__amgfAria == null) n.removeAttribute('aria-hidden'); else n.setAttribute('aria-hidden', n.__amgfAria); delete n.__amgfAria; } catch (e) { /* bỏ qua */ } }); inertSet = [];
    if (ovl) { try { ovl.remove(); } catch (e) { /* bỏ qua */ } } ovl = null; els = {};
    if (prevOverflow !== null) { document.documentElement.style.overflow = prevOverflow; prevOverflow = null; }
    document.documentElement.removeAttribute('data-amg-forced');
  }
  function applyInert() {
    [].slice.call(document.body.children).forEach(function (n) {
      if (n === ovl || /^(SCRIPT|STYLE|LINK|NOSCRIPT)$/.test(n.tagName) || n.classList.contains('amgf-toast') || inertSet.indexOf(n) >= 0) return;
      n.__amgfAria = n.getAttribute('aria-hidden'); n.setAttribute('inert', ''); n.setAttribute('aria-hidden', 'true'); inertSet.push(n);
    });
  }
  function render() {
    if (!ovl || !els.title) return;
    var r = S.remote || {}, ph = S.phase;
    ovl.setAttribute('data-phase', ph);
    els.ic.innerHTML = ph === 'error' ? SVG_WARN : SVG_REFRESH;
    var img = ovl.querySelector('img[data-logo]'); if (img && !img.src) { var s = logoSrc(); if (s) { img.src = s; img.style.display = ''; } }
    els.title.textContent = ph === 'error' ? 'Cập nhật chưa hoàn tất' : (r.title || 'Đã có phiên bản mới!');
    els.msg.textContent = ph === 'error' ? 'Ứng dụng vẫn bị khóa cho tới khi cập nhật thành công.' : (r.message || 'AOMAGA MES vừa phát hành phiên bản mới. Bạn cần cập nhật để tiếp tục sử dụng.');
    els.cur.b.textContent = RUN_VERSION && RUN_VERSION !== 'dev' ? 'v' + RUN_VERSION : '—'; els.cur.em.textContent = RUN_ID || '';
    els.nw.b.textContent = r.version ? 'v' + r.version : '—'; els.nw.em.textContent = r.buildId || '';
    els.dt.b.textContent = fmtDate(r.releaseDate);
    var notes = r.releaseNotes || []; els.noteList.textContent = '';
    notes.slice(0, 8).forEach(function (n) { els.noteList.appendChild(el('li', '', n)); });
    if (notes.length > 8) els.noteList.appendChild(el('li', '', '… và ' + (notes.length - 8) + ' thay đổi khác'));
    els.notes.style.display = notes.length ? '' : 'none';
    var busy = ph === 'updating';
    els.prog.style.display = ph === 'locked' ? 'none' : '';
    if (busy || ph === 'error') {
      var pct = Math.max(0, Math.min(100, Math.round(S.pct)));
      els.fill.style.width = pct + '%'; els.bar.classList.toggle('is-ind', busy && pct < 4); els.bar.setAttribute('aria-valuenow', String(pct));
      els.pnote.textContent = S.note || ''; els.ppct.textContent = busy ? pct + '%' : '';
      els.stepLi.forEach(function (li, i) { var st = S.stepState[i] || 'wait'; li.className = st === 'run' ? 'is-run' : st === 'ok' ? 'is-ok' : st === 'err' ? 'is-err' : ''; li.firstChild.textContent = st === 'ok' ? '✓' : st === 'err' ? '!' : ''; });
    }
    els.err.textContent = S.errorText || ''; els.err.classList.toggle('is-on', ph === 'error' && !!S.errorText);
    var inf = ''; if (S.draftCount > 0 && ph !== 'error') inf = 'Đã lưu nháp ' + S.draftCount + ' ô đang nhập dở — sẽ khôi phục sau khi cập nhật.';
    if (ph === 'locked' && S.countdown > 0) inf = (inf ? inf + ' ' : '') + 'Màn hình trình chiếu sẽ tự cập nhật sau ' + S.countdown + ' giây.';
    els.info.textContent = inf; els.info.classList.toggle('is-on', !!inf);
    els.go.style.display = ph === 'error' ? 'none' : ''; els.go.disabled = busy; els.go.textContent = busy ? 'ĐANG CẬP NHẬT…' : 'CẬP NHẬT NGAY';
    els.retry.style.display = ph === 'error' ? '' : 'none'; els.reload.style.display = ph === 'error' ? '' : 'none';
    if (ph === 'locked' || ph === 'error') focusPrimary();
  }
  function focusPrimary() { try { var b = ph() === 'error' ? els.retry : els.go; if (b && ovl && !ovl.contains(document.activeElement)) b.focus({ preventScroll: true }); } catch (e) { /* bỏ qua */ } }
  function ph() { return S.phase; }
  function toast(text) {
    try { var t = el('div', 'amgf-toast', text); t.setAttribute('role', 'status'); if (!document.getElementById('amg-force-css')) { var st = el('style'); st.id = 'amg-force-css'; st.textContent = CSS; document.head.appendChild(st); } document.body.appendChild(t); setTimeout(function () { try { t.remove(); } catch (e) { /* bỏ qua */ } }, 6500); } catch (e) { /* bỏ qua */ }
  }

  /* ============================== Chặn thao tác phía sau ============================== */
  function onKey(e) {
    if (S.phase === 'idle' || !ovl) return;
    var k = e.key, inside = ovl.contains(e.target);
    if (k === 'F5' || ((e.ctrlKey || e.metaKey) && (k === 'r' || k === 'R'))) return;          // F5 / Ctrl+R: được phép (sẽ kiểm tra lại)
    if (k === 'Escape' || k === 'Esc') { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (inside) { if (k === 'Tab' && e.type === 'keydown') trapTab(e); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (k === 'Tab' && e.type === 'keydown') { try { var b = ph() === 'error' ? els.retry : els.go; if (b && !b.disabled) b.focus({ preventScroll: true }); } catch (x) { /* bỏ qua */ } } // Tab từ ngoài: đưa tiêu điểm vào cửa sổ cập nhật
  }
  function trapTab(e) {
    var f = [els.go, els.retry, els.reload].filter(function (b) { return b && b.style.display !== 'none' && !b.disabled; });
    if (!f.length) { e.preventDefault(); return; }
    var i = f.indexOf(document.activeElement);
    if (e.shiftKey) { if (i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } } else if (i === f.length - 1 || i < 0) { e.preventDefault(); f[0].focus(); }
  }
  function onFocusIn(e) { if (S.phase !== 'idle' && ovl && !ovl.contains(e.target)) { e.stopImmediatePropagation(); focusPrimary(); } }
  function onNav(e) { if (S.phase !== 'idle') { try { e.stopImmediatePropagation(); } catch (x) { /* bỏ qua */ } } }
  function installGuards() {
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) { window.addEventListener(ev, onKey, true); });
    window.addEventListener('focusin', onFocusIn, true); window.addEventListener('popstate', onNav, true); window.addEventListener('hashchange', onNav, true);
    try {
      mo = new MutationObserver(function () { if (S.phase === 'idle') return; if (!ovl || !ovl.isConnected) { if (ovl) document.body.appendChild(ovl); } applyInert(); });
      mo.observe(document.body, { childList: true });
      mo.observe(ovl, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'aria-hidden'] });
    } catch (e) { /* bỏ qua */ }
    clearInterval(enforceTimer); enforceTimer = setInterval(enforce, 1000);
  }
  function removeGuards() {
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) { window.removeEventListener(ev, onKey, true); });
    window.removeEventListener('focusin', onFocusIn, true); window.removeEventListener('popstate', onNav, true); window.removeEventListener('hashchange', onNav, true);
    try { mo && mo.disconnect(); } catch (e) { /* bỏ qua */ } mo = null; clearInterval(enforceTimer);
  }
  function enforce() { // chống gỡ/ẩn lớp phủ bằng DevTools (chỉ là rào chắn trải nghiệm)
    if (S.phase === 'idle') return;
    try {
      if (!ovl || !ovl.isConnected) { ensureOverlay(); render(); return; }
      var cs = getComputedStyle(ovl);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.5 || cs.position !== 'fixed') { ovl.removeAttribute('style'); ovl.removeAttribute('hidden'); ovl.className = 'amgf-root'; }
      if (ovl.hasAttribute('inert') || ovl.getAttribute('aria-hidden') === 'true') { ovl.removeAttribute('inert'); ovl.removeAttribute('aria-hidden'); }
      applyInert();
    } catch (e) { /* bỏ qua */ }
  }

  /* ============================== Lưu nháp / khôi phục ô đang nhập ============================== */
  var CONT_SEL = '[role="dialog"],.mes-modal,.mes-mobile-modal-backdrop,form';
  function contTitle(c) { try { var h = c && c.querySelector && c.querySelector('h1,h2,h3,[class*="title"]'); return h ? String(h.textContent || '').trim().slice(0, 60) : ''; } catch (e) { return ''; } }
  function saveDrafts() {
    try {
      var u = window.__AMG_USER; if (!u) return 0;
      var set = [], act = document.activeElement;
      [].slice.call(document.querySelectorAll(CONT_SEL)).forEach(function (c) { [].slice.call(c.querySelectorAll('input,textarea,select')).forEach(function (e) { if (set.indexOf(e) < 0) set.push(e); }); });
      if (act && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName) && set.indexOf(act) < 0) set.push(act);
      var items = [];
      set.forEach(function (e) {
        if (items.length >= MAX_FIELDS || (ovl && ovl.contains(e))) return;
        var ty = (e.type || e.tagName).toLowerCase(); if (/^(password|file|hidden|button|submit|reset|image)$/.test(ty)) return;
        var c = e.closest(CONT_SEL) || document.body, all = [].slice.call(c.querySelectorAll('input,textarea,select')), v;
        if (ty === 'checkbox' || ty === 'radio') { if (e.checked === e.defaultChecked) return; v = !!e.checked; } else { v = String(e.value == null ? '' : e.value); if (!v || v.length > 5000) return; }
        items.push({ tab: window.__AMG_TAB || '', ct: contTitle(c), i: all.indexOf(e), id: e.id || '', nm: e.name || '', ph: e.placeholder || '', al: e.getAttribute('aria-label') || '', ty: ty, v: v });
      });
      S.draftCount = items.length;
      if (items.length) ls(DRAFT_KEY, JSON.stringify({ u: String(u.username || u.fullName || ''), t: Date.now(), from: RUN_ID, items: items }));
      return items.length;
    } catch (e) { return 0; }
  }
  function setNative(e, v) {
    try {
      var proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : e.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      var d = Object.getOwnPropertyDescriptor(proto, typeof v === 'boolean' ? 'checked' : 'value'); d.set.call(e, v);
      e.dispatchEvent(new Event(typeof v === 'boolean' ? 'click' : 'input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (x) { /* bỏ qua */ }
  }
  // Khôi phục THẬN TRỌNG: chỉ điền khi cùng người dùng, cùng tab, cùng hộp thoại (tiêu đề), cùng vị trí/nhãn ô và ô đang trống.
  function restoreDrafts(user) {
    var d = jparse(ls(DRAFT_KEY), null); if (!d || !user) return;
    var who = String(user.username || user.fullName || '');
    if (d.u !== who || Date.now() - d.t > DRAFT_TTL || !Array.isArray(d.items)) { if (Date.now() - (d.t || 0) > DRAFT_TTL) ls(DRAFT_KEY, null); return; }
    var items = d.items.slice(), t0 = Date.now(), done = 0;
    clearInterval(restoreTimer);
    restoreTimer = setInterval(function () {
      try {
        items = items.filter(function (it) {
          if (it.tab && it.tab !== (window.__AMG_TAB || '')) return true;
          var cs = [].slice.call(document.querySelectorAll(CONT_SEL)); if (!cs.length && it.ct === '') cs = [document.body];
          for (var k = 0; k < cs.length; k++) {
            var c = cs[k]; if (contTitle(c) !== it.ct) continue;
            var e = [].slice.call(c.querySelectorAll('input,textarea,select'))[it.i]; if (!e) continue;
            if ((e.id || '') !== it.id || (e.name || '') !== it.nm || (e.placeholder || '') !== it.ph || (e.getAttribute('aria-label') || '') !== it.al) continue;
            if (typeof it.v === 'boolean') { if (e.checked !== it.v) setNative(e, it.v); } else { if (String(e.value || '') !== '') continue; setNative(e, it.v); }
            done++; return false;
          }
          return true;
        });
      } catch (x) { /* bỏ qua */ }
      if (!items.length || Date.now() - t0 > 120000) {
        clearInterval(restoreTimer); ls(DRAFT_KEY, null);
        if (done) toast('Đã khôi phục ' + done + ' ô đang nhập dở trước khi cập nhật.');
      }
    }, 1000);
  }
  function waitPending(ms) {
    return new Promise(function (res) { var t0 = Date.now(); (function tick() { var p = ((window.__rtdbStatus || {}).pending | 0); if (!p || Date.now() - t0 > ms) return res(p); setTimeout(tick, 300); })(); });
  }

  /* ============================== Quy trình cập nhật ============================== */
  function setStep(i, st, note) { S.stepIdx = i; S.stepState[i] = st; if (note != null) S.note = note; S.pct = Math.max(S.pct, i * 20 + (st === 'ok' ? 20 : st === 'run' ? 2 : 0)); render(); }
  function runStep(i, note, fn) {
    setStep(i, 'run', note);
    return Promise.resolve().then(fn).then(function (v) { setStep(i, 'ok'); return v; }, function (e) { setStep(i, 'err'); throw e; });
  }
  function fail(e) {
    var raw = String((e && e.message) || ''), net = /failed to fetch|networkerror|load failed|network request failed|timeout|fetch/i.test(raw) && !(e && e.user);
    var m = e && e.user ? e.message
      : net ? 'Không kết nối được tới máy chủ. Hãy kiểm tra mạng (Wi-Fi/dây mạng) rồi bấm Thử lại — ứng dụng vẫn được giữ nguyên, dữ liệu của bạn không bị mất.'
      : 'Chưa cập nhật được' + (raw ? ' (' + raw.slice(0, 120) + ')' : '') + '. Bấm Thử lại; nếu vẫn lỗi hãy bấm Tải lại ứng dụng.';
    S.errorText = m; S.lastError = m; log('fail', m); setPhase('error');
    if (S.kiosk) startCountdown(60, true);
  }
  function startUpdate() {
    if (running || S.phase === 'idle') return Promise.resolve();
    running = true; clearTimeout(autoTimer); S.countdown = 0; S.errorText = ''; S.pct = 0; S.stepState = []; S.note = ''; setPhase('updating');
    var target = '', tries = jparse(ls(TRY_KEY), {});
    return runStep(0, 'Đang lưu dữ liệu đang nhập…', function () {
      try { var a = document.activeElement; saveDrafts(); if (a && a !== document.body && !(ovl && ovl.contains(a))) a.blur(); } catch (e) { /* bỏ qua */ }
      return waitPending(platform === 'web' ? 15000 : 60000).then(function (p) {
        if (p > 0 && platform !== 'web') throw err('Còn ' + p + ' thay đổi chưa gửi lên máy chủ. Hãy giữ kết nối mạng — ứng dụng sẽ không đổi phiên bản khi dữ liệu chưa an toàn. Bấm Thử lại sau ít giây.');
      });
    }).then(function () {
      return runStep(1, 'Đang kết nối máy chủ và tải bản cập nhật…', function () {
        return probe().then(function (r) {
          if (!r.ready) throw err('Máy chủ chưa phục vụ đủ tệp của bản mới. Vui lòng thử lại sau ít giây.');
          S.remote = r; target = r.buildId; S.pct = Math.max(S.pct, 22); render();
          tries = tries.t === target && Date.now() - (tries.at || 0) < 600000 ? { t: target, n: (tries.n || 0) + 1, at: Date.now() } : { t: target, n: 1, at: Date.now() }; ls(TRY_KEY, JSON.stringify(tries));
          return platform === 'web' ? webDownload(target, r) : nativeDownload(target);
        });
      });
    }).then(function (mode) {
      return runStep(2, 'Đang làm mới bộ nhớ đệm mã ứng dụng…', function () { return mode === 'hard' ? null : verifyCache(target, S.remote); }).then(function () { return mode; });
    }).then(function (mode) {
      return runStep(3, 'Đang khởi động lại bằng phiên bản mới…', function () { return restart(target, mode); });
    }).catch(function (e) {
      running = false;
      if (e && e.fallbackHard) { S.stepState = S.stepState.map(function (x) { return x === 'err' ? 'ok' : x; }); running = true; return hardRefresh().catch(function (x) { running = false; fail(x); }); }
      fail(e);
    });
  }
  function prep() { try { window.AMG_OTA && window.AMG_OTA.prepareHandoff && window.AMG_OTA.prepareHandoff(); } catch (e) { /* bỏ qua */ } }
  function doReload() { prep(); if (TEST.reload) return TEST.reload(); location.reload(); }

  /* ---- Web/PWA: Service Worker ---- */
  function getReg() {
    if (window.__AMG_SW_REG) return Promise.resolve(window.__AMG_SW_REG);
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration().then(function (r) { return r || null; }, function () { return null; });
  }
  function onProgressMsg(e) { var d = e && e.data; if (d && d.type === 'SW_PROGRESS' && d.total) { S.pct = Math.max(S.pct, 22 + (d.done / d.total) * 38); S.note = 'Đang tải bản cập nhật… (' + d.done + '/' + d.total + ' tệp)'; render(); } }
  function webDownload(target) {
    return getReg().then(function (reg) {
      if (!reg || !navigator.serviceWorker.controller) { var e0 = err('no-sw'); e0.fallbackHard = true; throw e0; }
      navigator.serviceWorker.addEventListener('message', onProgressMsg);
      return reg.update().catch(noop).then(function () {
        if (!reg.waiting && !reg.installing) { var e1 = err('no-new-sw'); e1.fallbackHard = true; throw e1; }
        return new Promise(function (resolve, reject) {
          var done = false, timer = setTimeout(function () { fin(Object.assign(err('timeout'), { fallbackHard: true })); }, 120000);
          function fin(er) { if (done) return; done = true; clearTimeout(timer); navigator.serviceWorker.removeEventListener('message', onProgressMsg); er ? reject(er) : resolve('sw'); }
          function watch(w) { if (!w) return; if (w.state === 'installed') return fin(); w.addEventListener('statechange', function () { if (w.state === 'installed') fin(); else if (w.state === 'redundant') fin(Object.assign(err('redundant'), { fallbackHard: true })); }); }
          if (reg.waiting) return fin(); watch(reg.installing); reg.addEventListener('updatefound', function () { watch(reg.installing); });
        });
      });
    });
  }
  // Xác nhận bản mới đã TẢI ĐỦ: bộ nhớ đệm mes-<buildId> chứa mọi script mà index.html của máy chủ yêu cầu
  function verifyCache(target, r) {
    if (platform !== 'web') return null;
    if (typeof caches === 'undefined') { var e0 = err('no-cache-api'); e0.fallbackHard = true; throw e0; }
    var need = Array.from(String((r && r._html) || '').matchAll(/<script[^>]+src="([^"#]+)"/g)).map(function (m) { return m[1]; }).filter(function (u) { return !/^(https?:|data:)/.test(u); });
    return caches.has('mes-' + target).then(function (has) {
      if (!has) throw Object.assign(err('Bản tải về không khớp phiên bản mới (thiếu bộ nhớ đệm mes-' + target + ')'), { fallbackHard: true });
      return caches.open('mes-' + target).then(function (c) {
        return Promise.all(need.map(function (u) { return c.match(new URL(u, serverBase()).href, { ignoreSearch: true }).then(function (hit) { return hit ? null : u; }); })).then(function (miss) {
          miss = miss.filter(Boolean);
          if (miss.length) throw Object.assign(err('Bản tải về chưa đủ tệp (' + miss.length + ' tệp thiếu)'), { fallbackHard: true });
        });
      });
    });
  }
  function restart(target, mode) {
    if (mode === 'hard') return hardRefresh();
    if (mode === 'native') return nativeApply(target);
    return getReg().then(function (reg) {
      if (!reg || !reg.waiting) { var e = err('no-waiting'); e.fallbackHard = true; throw e; }
      return new Promise(function (resolve, reject) {
        var timer = setTimeout(function () { reject(Object.assign(err('Service Worker mới chưa kích hoạt'), { fallbackHard: true })); }, 20000);
        navigator.serviceWorker.addEventListener('controllerchange', function () { clearTimeout(timer); doReload(); resolve(); }, { once: true });
        prep(); reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      });
    });
  }
  // Đường dự phòng cứng: gỡ Service Worker + xóa cache MÃ (mes-*), làm mới index.html trong bộ đệm HTTP rồi tải lại.
  // KHÔNG đụng localStorage/IndexedDB (dữ liệu nghiệp vụ, hàng đợi ghi, phiên đăng nhập).
  function hardRefresh() {
    if (S.phase !== 'updating') { S.pct = 0; S.stepState = []; setPhase('updating'); }
    setStep(2, 'run', 'Đang xóa bộ nhớ đệm mã cũ và tải lại từ máy chủ…');
    var regs = ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) ? navigator.serviceWorker.getRegistrations().catch(function () { return []; }) : Promise.resolve([]);
    return regs.then(function (rs) {
      rs.forEach(function (r) { try { var w = r.active || r.waiting || r.installing; if (w) w.postMessage({ type: 'PURGE_CODE_CACHE' }); } catch (e) { /* bỏ qua */ } });
      return sleep(400).then(function () { return Promise.all(rs.map(function (r) { return r.unregister().catch(noop); })); });
    }).then(function () {
      return (typeof caches !== 'undefined' ? caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^mes-/.test(k); }).map(function (k) { return caches.delete(k); })); }) : null);
    }).then(function () {
      // Không gọi fetch(index.html) ở đây: Service Worker cũ còn sống sẽ chặn và tạo lại cache cũ. Tải lại trang (reload) tự kiểm tra lại index.html với máy chủ.
      setStep(2, 'ok'); setStep(3, 'run', 'Đang khởi động lại…');
    }).then(function () { doReload(); return sleep(15000).then(function () { throw err('Ứng dụng chưa tải lại được. Bấm "Tải lại ứng dụng" hoặc nhấn F5.'); }); });
  }

  /* ---- Windows (Electron) / Android: lớp native tải + kiểm tra chữ ký; chỉ đổi khi dữ liệu đã đẩy hết ---- */
  function nativeDownload(target) {
    var OTA = window.AMG_OTA; if (!OTA) throw err('Lớp cập nhật (core/ota.js) chưa nạp');
    var t0 = Date.now();
    function stagedOk() { var s = (OTA.getState() || {}).staged; return s && s.id === target; }
    return (function loop() {
      return OTA.check().catch(noop).then(function () {
        var p = OTA.getProgress ? OTA.getProgress() : null;
        if (p && p.total) { S.pct = Math.max(S.pct, 22 + (p.done / p.total) * 38); S.note = 'Đang tải bản cập nhật… (' + p.done + '/' + p.total + ' tệp)'; render(); }
        if (stagedOk()) return 'native';
        if (Date.now() - t0 > 180000) throw err('Chưa tải được bản cập nhật từ máy chủ phát hành. Kiểm tra kết nối mạng rồi bấm Thử lại.');
        return sleep(4000).then(loop);
      });
    })();
  }
  function nativeApply() {
    var OTA = window.AMG_OTA, t0 = Date.now();
    return (function loop() {
      return waitPending(60000).then(function (p) {
        if (p > 0) { if (Date.now() - t0 > 180000) throw err('Còn ' + p + ' thay đổi chưa gửi lên máy chủ nên chưa thể đổi phiên bản. Giữ kết nối mạng rồi bấm Thử lại.'); return loop(); }
        return OTA.applyForced().then(function (r) {
          if (r && r.status === 'applied') return sleep(20000).then(function () { throw err('Ứng dụng chưa khởi động lại được. Bấm "Tải lại ứng dụng".'); });
          if (r && r.status === 'unsafe' && Date.now() - t0 < 180000) return sleep(3000).then(loop);
          throw err('Không áp dụng được bản mới (' + ((r && (r.status || r.error)) || 'không rõ') + '). Bấm Thử lại.');
        });
      });
    })();
  }

  /* ============================== TV / trình chiếu ============================== */
  function startCountdown(sec, afterError) {
    clearTimeout(autoTimer); S.countdown = sec || KIOSK_AUTO_S; render();
    (function tick() {
      if (S.phase !== 'locked' && !(afterError && S.phase === 'error')) { S.countdown = 0; return; }
      if (!S.kiosk) { S.countdown = 0; render(); return; }
      if (S.countdown <= 0) { startUpdate(); return; }
      render(); autoTimer = setTimeout(function () { S.countdown--; tick(); }, 1000);
    })();
  }

  /* ============================== Nhiều tab / thiết bị ============================== */
  function startRealtime() {
    if (TEST.noRealtime || typeof EventSource !== 'function' || typeof AMG_RTDB_URL !== 'string') return;
    var url = AMG_RTDB_URL.replace(/\/+$/, '') + '/amg/ota_control.json', es = null, retry = 0, timer = null, deb = null;
    function hit() { retry = 0; clearTimeout(deb); deb = setTimeout(function () { evaluate('realtime'); }, 300 + Math.floor(Math.random() * 2500)); }  // nhiễu: không dồn cả đội máy cùng lúc
    function later() { clearTimeout(timer); retry = Math.min(retry + 1, 6); timer = setTimeout(open, Math.min(15000, 2000 * retry)); }   // luồng Firebase đóng theo chu kỳ là bình thường → nối lại nhanh; lỗi liên tiếp thì giãn dần (tối đa 15 giây)
    function open() {
      try { es = new EventSource(url); } catch (e) { return later(); }
      es.addEventListener('open', function () { retry = 0; S.realtime = true; notify(); });
      es.addEventListener('put', hit); es.addEventListener('patch', hit);
      es.onerror = function () { S.realtime = false; try { es.close(); } catch (e) { /* bỏ qua */ } notify(); later(); };
    }
    open();
  }
  function startChannels() {
    try {
      if (typeof BroadcastChannel === 'function') {
        bc = new BroadcastChannel('amg-force-update');
        bc.onmessage = function (e) {
          var m = (e && e.data) || {};
          // Một tab khác VỪA cập nhật xong (đang chạy bản m.id): tab này đang khóa với mã cũ thì tự nạp lại (không phụ thuộc controllerchange — SW cũ có thể còn phục vụ tab này).
          // Chốt chống lặp: tối đa 1 lần/20 giây.
          if (m.type === 'updated' && S.phase !== 'idle' && !running && m.id && m.id !== RUN_ID) {
            var last = +ls('amg_force_peer_reload') || 0;
            if (Date.now() - last > 20000) { ls('amg_force_peer_reload', String(Date.now())); doReload(); return; }
          }
          evaluate('tab');
        };
      }
    } catch (e) { /* bỏ qua */ }
    window.addEventListener('storage', function (e) { if (e.key === LOCK_KEY) evaluate('storage'); });
    // Tab khác vừa kích hoạt Service Worker mới: tab này (đang khóa) phải nạp lại để chạy đúng bản mới
    try { if ('serviceWorker' in navigator && platform === 'web') navigator.serviceWorker.addEventListener('controllerchange', function () { if (S.phase !== 'idle' && !running) { doReload(); } }); } catch (e) { /* bỏ qua */ }
    function soon(src) { return function () { if (document.visibilityState === 'hidden' && src === 'visible') return; if (Date.now() - lastEval > 4000) evaluate(src); }; }
    document.addEventListener('visibilitychange', soon('visible')); window.addEventListener('focus', soon('focus')); window.addEventListener('online', function () { evaluate('online'); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) evaluate('pageshow'); });
  }

  /* ============================== API công khai ============================== */
  var api = {
    enabled: enabled, build: BUILD,
    isActive: function () { return S.phase !== 'idle'; },
    isMandatoryPending: function () { return S.phase !== 'idle' || S.pendingMandatory; },
    getState: function () { return { enabled: enabled, phase: S.phase, current: { id: RUN_ID, version: RUN_VERSION }, remote: S.remote ? slim(S.remote) : null, lastCheck: S.lastCheck, lastError: S.lastError, realtime: S.realtime, kiosk: S.kiosk, pct: S.pct, errorText: S.errorText }; },
    subscribe: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    check: function () { return evaluate('manual'); },
    startUpdate: startUpdate,
    // Gọi từ appinner.js khi có/đổi người dùng đăng nhập: kiểm tra phiên bản NGAY khi đăng nhập + khôi phục ô nhập nháp
    onSession: function (user) { if (!enabled) return; if (user) { evaluate('login'); restoreDrafts(user); } },
    setKiosk: function (on) { S.kiosk = !!on; if (!on) { clearTimeout(autoTimer); S.countdown = 0; render(); } else if (S.phase === 'locked') startCountdown(); }
  };
  window.AMG_FORCE = api;

  /* ============================== Khởi động ============================== */
  function start() {
    if (!enabled) return;
    var lk = jparse(ls(LOCK_KEY), null);
    if (lk && lk.remote && lk.remote.buildId) {
      if (lk.remote.buildId === RUN_ID) {               // vừa cập nhật xong: đang chạy ĐÚNG buildId máy chủ đã công bố → xác nhận tại chỗ, mở khóa
        ls(LOCK_KEY, null); S.remote = lk.remote; S.justUpdated = lk.remote.version || lk.remote.buildId; ls(TRY_KEY, null);
        toast('Đã cập nhật lên phiên bản v' + S.justUpdated + ' thành công.'); heartbeat();
      } else {                                            // F5/mở lại khi chưa cập nhật được: khóa NGAY, rồi xác minh lại với máy chủ
        S.remote = lk.remote; S.pendingMandatory = true; setPhase('locked');
      }
    }
    startChannels(); startRealtime();
    if (S.justUpdated) { try { bc && bc.postMessage({ type: 'updated', id: RUN_ID }); } catch (e) { /* bỏ qua */ } }   // báo các tab khác đang khóa: bản mới đã chạy
    evaluate('boot').then(schedule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
