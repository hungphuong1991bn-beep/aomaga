/* AOMAGA MES — GLOBAL UPDATE MANAGER (SMART FORCE UPDATE ENTERPRISE) — v79
   MỘT bộ quản lý duy nhất cho toàn ứng dụng (mọi tab, mọi vai trò, máy tính/TV/điện thoại, trình duyệt/PWA/Windows/Android).
   NHANH: realtime Firebase (tab chính giữ MỘT luồng) + polling dự phòng 12 giây + kiểm tra ngay khi mở/hiện lại/có mạng/chuyển tab; mỗi lần kiểm tra chỉ tải version.json (~0,8 KB).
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
  // v87: GIỚI HẠN THỜI GIAN — không bước nào được "xoay mãi". Có thể rút ngắn khi kiểm thử qua __AMG_FORCE_TEST.limits.
  var LIM = Object.assign({ fetch: 20000, reg: 8000, regUpdate: 20000, swInstall: 90000, nativeCheck: 90000, nativeTotal: 240000, stuckAfter: 40000,
    step0: 60000, step1web: 150000, step1native: 270000, step2: 60000, step3: 60000, step3native: 300000 }, TEST.limits || {});
  function raceTo(p, ms, onTimeout) { return new Promise(function (res, rej) { var t = setTimeout(function () { try { res(onTimeout()); } catch (e) { rej(e); } }, ms); Promise.resolve(p).then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); }); }); }
  /* PHIÊN BẢN ĐANG CHẠY phải gắn với MÃ THỰC SỰ ĐƯỢC NẠP, không chỉ với AMG_BUILD: native/ota-config.js không có ?v= nên Service Worker có thể trả bản MỚI của nó
     cho một index.html CŨ lấy từ cache. Tham số ?v=<buildId> trên chính thẻ <script> này do CI ghi theo index.html → đi cùng bộ mã đang chạy. */
  var scriptId = ''; try { var cs = document.currentScript, mm = cs && /[?&]v=([^&#]+)/.exec(cs.src); scriptId = mm ? decodeURIComponent(mm[1]) : ''; } catch (e) { /* bỏ qua */ }
  var RUN_ID = /^\d+\.\d+\.\d+-/.test(scriptId) ? scriptId : BUILD.id;
  var RUN_VERSION = RUN_ID === BUILD.id ? BUILD.version : RUN_ID.split('-')[0];
  var enabled = TEST.enable === true || (!!RUN_ID && RUN_ID !== 'dev' && location.protocol !== 'file:');
  var FAST_MS = TEST.pollMs || 12000;                      // polling dự phòng NHANH khi KHÔNG có realtime: 10–15 giây/lần (12s ± 10%)
  var SAFE_MS = TEST.pollSafeMs || TEST.pollMs || 20000;   // đang nghe realtime: kiểm tra an toàn thưa hơn một chút (phòng khi CI không ghi được tín hiệu)
  var HIDDEN_MS = TEST.hiddenMs || 60000;                  // tab bị ẩn: thưa hơn (kiểm tra NGAY khi hiện lại)
  var FOLLOW_MS = TEST.followMs || 30000;                  // tab phụ (không giữ kênh realtime): nhận kết quả từ tab chính qua BroadcastChannel
  var MIN_GAP_MS = 1200;                                   // chặn kiểm tra dồn dập (nhiều sự kiện cùng lúc chỉ tạo MỘT lần kiểm tra)
  var RAPID_MS = TEST.rapidMs || 3000, RAPID_MAX = 40;     // đã báo có bản mới nhưng máy chủ chưa phục vụ đủ → dò dày 3s/lần (tối đa ~2 phút)
  var KIOSK_AUTO_S = TEST.kioskAutoS || 15;                // TV/trình chiếu không ai bấm: tự cập nhật sau 15 giây
  var DONE_MS = TEST.doneMs !== undefined ? TEST.doneMs : 1400; // màn hình "Hoàn tất cập nhật" hiện ngắn sau khi xác nhận
  var LOCK_KEY = 'amg_force_lock_v1', DRAFT_KEY = 'amg_force_draft_v1', TRY_KEY = 'amg_force_try_v1', UPD_KEY = 'amg_force_updating_v1';
  var TAB_ID = Math.random().toString(36).slice(2, 9);
  var DRAFT_TTL = 24 * 3600 * 1000, MAX_FIELDS = 60;
  var STEPS = ['Đang kết nối máy chủ', 'Đang tải phiên bản mới', 'Đang cập nhật tài nguyên', 'Đang kiểm tra phiên bản', 'Hoàn tất cập nhật'];
  var DEFAULT_TITLE = 'Đã có phiên bản mới!';
  var DEFAULT_MSG = 'Hệ thống vừa phát hành phiên bản mới. Vui lòng cập nhật để tiếp tục sử dụng AOMAGA MES.';

  /* phase: idle | locked | updating | error | done */
  var S = { phase: 'idle', remote: null, lastCheck: 0, lastError: '', realtime: false, kiosk: false, pendingMandatory: false, leader: true, peerUpdating: false,
    dl: null, stepIdx: -1, stepState: [], note: '', errorText: '', draftCount: 0, countdown: 0, justUpdated: '', lastSignal: 0 };
  var subs = [], ovl = null, els = {}, inertSet = [], running = false, evalBusy = false, evalAgain = false, lastEval = 0;
  var bc = null, mo = null, enforceTimer = null, prevOverflow = null, restoreTimer = null, peerTimer = null;
  var es = null, esRetry = 0, isLeader = true, rapidN = 0, rapidFor = '', lastTxt = '', lastR = null;
  var hintId = '', hintAt = 0;                              // buildId do tín hiệu realtime báo trước (máy chủ có thể chưa phục vụ kịp)
  var timers = {}, listeners = [], stats = { requests: 0, bytes: 0, checks: 0, totalMs: 0, lastCheckMs: 0, signals: 0, peerMsgs: 0 };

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

  /* Bộ hẹn giờ có TÊN: mỗi tên chỉ có MỘT bộ đếm đang chạy (không nhân đôi interval/timeout), có thể đếm và dọn toàn bộ */
  function setT(name, fn, ms) { clearTimeout(timers[name]); timers[name] = setTimeout(function () { delete timers[name]; fn(); }, ms); }
  function clrT(name) { clearTimeout(timers[name]); delete timers[name]; }
  function listen(target, ev, fn, opt) { target.addEventListener(ev, fn, opt); listeners.push([target, ev, fn, opt]); }
  function unlistenAll() { listeners.forEach(function (l) { try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) { /* bỏ qua */ } }); listeners = []; }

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
    var t0 = Date.now(), ac = (typeof AbortController === 'function') ? new AbortController() : null, to = ac ? setTimeout(function () { try { ac.abort(); } catch (e) { /* bỏ qua */ } }, LIM.fetch) : 0;
    // _fu=<mili giây + số ngẫu nhiên>: URL LUÔN MỚI → bộ đệm biên/CDN không thể trả bản metadata cũ; Service Worker bỏ qua yêu cầu có _fu; cache:'no-store' bỏ qua cả bộ đệm HTTP
    return fetch(base + rel + (rel.indexOf('?') < 0 ? '?' : '&') + '_fu=' + t0 + Math.floor(Math.random() * 1000), { cache: 'no-store', credentials: 'omit', signal: ac ? ac.signal : undefined })
      .then(function (r) { if (!r.ok) throw err('Máy chủ trả về HTTP ' + r.status); return r.text(); })
      .then(function (t) { clearTimeout(to); stats.requests++; stats.bytes += t.length; return t; }, function (e) { clearTimeout(to); throw (ac && ac.signal.aborted) ? err('Máy chủ phản hồi quá chậm (timeout ' + Math.round(LIM.fetch / 1000) + ' giây)') : e; });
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
  // MỖI lần kiểm tra chỉ tải version.json (~0,8 KB). index.html (~20 KB) chỉ tải khi có buildId KHÁC bản đang chạy để xác nhận bản mới đã sẵn sàng,
  // và chỉ tải lại khi nội dung version.json đổi hoặc bản mới còn chưa sẵn sàng. Nội dung giống hệt lần trước → dùng lại kết quả.
  function probe() {
    var t0 = Date.now();
    return getText('version.json').then(function (t) {
      var r;
      if (lastR && t === lastTxt) r = lastR;
      else { r = normalize(jparse(t, null)); if (!r) throw err('version.json không hợp lệ'); lastTxt = t; lastR = r; r.ready = false; r._html = ''; }
      if (r.buildId === RUN_ID) { r.ready = true; return r; }
      if (r.ready && r._html) return r;
      return getText('index.html').then(function (html) { r.ready = html.indexOf('?v=' + r.buildId) >= 0; r._html = r.ready ? html : ''; return r; });
    }).then(function (r) { stats.checks++; stats.lastCheckMs = Date.now() - t0; stats.totalMs += stats.lastCheckMs; return r; });
  }
  function decide(r) {
    if (!r || !r.buildId || r.buildId === RUN_ID) return 'none';
    if (r.minimumVersion && RUN_VERSION && RUN_VERSION !== 'dev' && cmpVer(RUN_VERSION, r.minimumVersion) < 0) return 'mandatory'; // dưới mức tối thiểu: chặn bất kể loại bản
    if (r.releaseType === 'silent') return 'silent';
    return r.mandatory ? 'mandatory' : 'normal';
  }
  function slim(r) { return { buildId: r.buildId, version: r.version, releaseDate: r.releaseDate, releaseType: r.releaseType, mandatory: r.mandatory, title: r.title, message: r.message, minimumVersion: r.minimumVersion, releaseNotes: r.releaseNotes }; }

  /* ============================== Vòng kiểm tra (một nơi duy nhất) ============================== */
  // Xử lý kết quả máy chủ (dùng chung cho kiểm tra trực tiếp và kết quả nhận từ tab chính)
  function handle(r, source) {
    S.lastCheck = Date.now(); S.lastError = '';
    var d = decide(r); S.pendingMandatory = d === 'mandatory';
    log('evaluate', source, RUN_ID, '→', r.buildId, d, 'ready=' + r.ready);
    if (hintId && r.buildId === hintId) hintId = '';                       // máy chủ đã chuyển sang đúng bản được báo
    if (d === 'mandatory') {
      if (!r.ready) { scheduleRapid(r.buildId); return 'not-ready'; }   // chưa phục vụ đủ → KHÔNG khóa (tránh khóa người dùng vào bản dở dang); dò dày tới khi sẵn sàng
      rapidN = 0; clrT('rapid'); S.remote = r; lockFor(r); return 'locked';
    }
    rapidN = 0; clrT('rapid'); S.remote = r;
    if (hintId && Date.now() - hintAt >= 150000) hintId = '';
    if (d === 'none' && hintId) setT('rapid', function () { evaluate('rapid'); }, RAPID_MS);   // đã được báo có bản mới nhưng máy chủ chưa phục vụ → dò dày (3 giây/lần, tối đa 150 giây) tới khi có
    if (S.phase !== 'idle' && S.phase !== 'done') unlock(d === 'none' ? 'verified' : 'not-required');   // 'done' = màn hình hoàn tất đang hiện (tự tắt theo bộ hẹn giờ)
    return d;
  }
  function scheduleRapid(id) {
    if (rapidFor !== id) { rapidFor = id; rapidN = 0; }
    if (rapidN >= RAPID_MAX) return;
    rapidN++; setT('rapid', function () { evaluate('rapid'); }, RAPID_MS);
  }
  function evaluate(source) {
    if (!enabled) return Promise.resolve('disabled');
    if (running) return Promise.resolve('updating');        // đang cập nhật: không chen ngang
    try { var ost = window.AMG_OTA && window.AMG_OTA.getState && window.AMG_OTA.getState(); if (platform !== 'web' && ost && ost.channel === 'staging') return Promise.resolve('beta-channel'); } catch (e) { /* bỏ qua */ } // EXE/APK kênh Beta chạy bản staging: không ép về bản stable
    var gap = Date.now() - lastEval, urgent = source === 'manual' || source === 'login' || source === 'boot';
    if (evalBusy || (!urgent && gap < MIN_GAP_MS)) {          // gộp các sự kiện đến cùng lúc thành MỘT lần kiểm tra sau đó
      evalAgain = true; if (!evalBusy) setT('again', function () { if (evalAgain) { evalAgain = false; evaluate('again'); } }, MIN_GAP_MS - gap + 50);
      return Promise.resolve('busy');
    }
    evalBusy = true; lastEval = Date.now();
    return probe().then(function (r) {
      var res = handle(r, source); share(r); return res;
    }).catch(function (e) {
      S.lastCheck = Date.now(); S.lastError = (e && e.message) || String(e);
      log('evaluate lỗi', S.lastError);
      return 'error';                                           // không biết → không khóa mới; nếu đang khóa thì giữ nguyên
    }).then(function (res) { evalBusy = false; if (evalAgain && !timers.again) { evalAgain = false; setT('again', function () { evaluate('again'); }, MIN_GAP_MS); } notify(); return res; });
  }
  // Tab chính chia sẻ kết quả cho các tab phụ (tab phụ không tự gọi máy chủ dày đặc)
  function share(r) { try { if (bc && isLeader) bc.postMessage({ type: 'remote', from: TAB_ID, r: Object.assign(slim(r), { ready: !!r.ready }) }); } catch (e) { /* bỏ qua */ } }
  function nextDelay() {
    var base = document.visibilityState === 'hidden' ? HIDDEN_MS : (!isLeader ? FOLLOW_MS : (S.realtime ? SAFE_MS : FAST_MS));
    return Math.round(base * (0.9 + Math.random() * 0.2));
  }
  function schedule() { setT('poll', function () { evaluate('poll').then(schedule); }, nextDelay()); }
  // Bầu TAB CHÍNH (Web Locks): chỉ một tab mỗi trình duyệt giữ kênh realtime + polling nhanh; tab chính đóng thì tab khác tự lên thay
  function electLeader() {
    var L = navigator.locks;
    if (TEST.noLeader || !L || !L.request) { isLeader = true; S.leader = true; startRealtime(); return; }
    isLeader = false; S.leader = false;
    L.request('amg-force-leader', function () { isLeader = true; S.leader = true; startRealtime(); schedule(); evaluate('leader'); return new Promise(function () { }); }).catch(noop);
  }

  /* ============================== Khóa / mở khóa ============================== */
  function lockFor(r) {
    var was = S.phase;
    S.remote = r;
    ls(LOCK_KEY, JSON.stringify({ t: Date.now(), from: RUN_ID, remote: slim(r) }));
    if (was === 'idle') { saveDrafts(); setPhase('locked'); try { bc && bc.postMessage({ type: 'lock', id: r.buildId }); } catch (e) { /* bỏ qua */ } }
    else if (was === 'done') { clrT('done'); setPhase('locked'); }
    else render();
  }
  function unlock(why) {
    clearInterval(enforceTimer); clrT('auto'); clrT('done'); clearInterval(peerTimer); S.countdown = 0; S.peerUpdating = false;
    ls(LOCK_KEY, null); ls(UPD_KEY, null);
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

  /* ============================== Giao diện lớp phủ — AOMAGA MES ENTERPRISE UPDATE CENTER ============================== */
  /* Thiết kế theo đơn vị em (kích thước chữ gốc đổi theo màn hình) → không dùng transform:scale, không đặt chiều cao cố định, không position:absolute cho chữ.
     Khung thẻ: header cố định + vùng nội dung (chỉ DANH SÁCH CẬP NHẬT cuộn) + chân chứa nút luôn nhìn thấy. Có safe-area cho tai thỏ/thanh điều hướng. */
  var CSS = [
    '.amgf-root{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;box-sizing:border-box;',
    'padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));',
    'font-size:15px;line-height:1.45;color:#14233B;background:rgba(7,18,38,.8);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);-webkit-text-size-adjust:100%;text-size-adjust:100%;',
    'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;overscroll-behavior:contain;touch-action:none;-webkit-user-select:none;user-select:none}',
    '.amgf-root *,.amgf-root *::before,.amgf-root *::after{box-sizing:border-box;min-width:0}',
    '@supports (height:100dvh){.amgf-root{height:100dvh}}',
    '.amgf-card{width:min(100%,35em);max-height:100%;display:flex;flex-direction:column;background:#fff;border:1px solid #D2DEF0;border-radius:1.4em;overflow:hidden;',
    'box-shadow:0 2em 5em rgba(2,12,32,.5),0 .15em .7em rgba(2,12,32,.22);animation:amgfIn .28s ease-out both}',
    /* HEADER */
    '.amgf-top{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:.6em .9em;padding:.95em 1.3em;color:#fff;background:linear-gradient(135deg,#0B2A4A 0%,#123F73 55%,#1D5FBF 100%)}',
    '.amgf-id{display:flex;align-items:center;gap:.8em;flex:1 1 12em}',
    '.amgf-logo{height:2.7em;max-width:9em;width:auto;flex:none;border-radius:.6em;background:#fff;padding:.25em .5em;object-fit:contain}',
    '.amgf-brand{display:flex;flex-direction:column;line-height:1.2}.amgf-brand b{font-size:1.08em;letter-spacing:.04em}',
    '.amgf-brand span{font-size:.68em;letter-spacing:.13em;opacity:.88;text-transform:uppercase;overflow-wrap:break-word}',
    '.amgf-badge{flex:0 0 auto;font-size:.68em;font-weight:800;letter-spacing:.07em;padding:.55em 1em;border-radius:99px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.36);white-space:nowrap;text-transform:uppercase}',
    /* NỘI DUNG */
    '.amgf-main{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:.85em;padding:1.15em 1.3em .7em;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}',
    '.amgf-main>*{flex:none}',
    '.amgf-hero{display:flex;align-items:center;gap:.9em}',
    '.amgf-ic{width:3.3em;height:3.3em;flex:none;border-radius:1em;background:#E8F0FE;color:#1D5FBF;display:flex;align-items:center;justify-content:center}',
    '.amgf-ic svg{width:1.7em;height:1.7em}.amgf-root[data-phase="updating"] .amgf-ic svg{animation:amgfSpin 1.1s linear infinite}',
    '.amgf-root[data-phase="error"] .amgf-ic{background:#FDECEC;color:#C8101A}.amgf-root[data-phase="done"] .amgf-ic{background:#E5F6EC;color:#1B7F4B}',
    '.amgf-h{margin:0;font-size:1.5em;line-height:1.15;font-weight:800;color:#0B2A4A;letter-spacing:.01em;text-transform:uppercase;overflow-wrap:break-word;text-wrap:balance}',
    '.amgf-msg{margin:.35em 0 0;font-size:.95em;line-height:1.45;color:#44546B;overflow-wrap:break-word}',
    '.amgf-ver{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6em}',
    '.amgf-kv{display:flex;flex-direction:column;gap:.15em;padding:.7em .85em;border-radius:.95em;background:#F4F7FC;border:1px solid #DCE5F3}',
    '.amgf-kv--new{background:#EAF2FF;border-color:#B7D1F6}',
    '.amgf-kv small{font-size:.66em;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#5E708A}',
    '.amgf-kv b{font-size:1.28em;line-height:1.2;color:#0B2A4A;overflow-wrap:break-word}',
    '.amgf-kv em{font-style:normal;font-size:.7em;line-height:1.3;color:#5E708A;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}',
    '.amgf-meta{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.2em .8em;padding:.6em .85em;border-radius:.95em;border:1px solid #DCE5F3}',
    '.amgf-meta small{font-size:.66em;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#5E708A}.amgf-meta b{font-size:.95em;color:#0B2A4A;overflow-wrap:break-word}',
    /* NỘI DUNG CẬP NHẬT — vùng cuộn riêng */
    '.amgf-main>.amgf-notes{flex:0 1 auto;display:flex;flex-direction:column;min-height:5.6em;gap:.45em}',
    '.amgf-notes h4{flex:none;margin:0;font-size:.72em;font-weight:800;letter-spacing:.07em;color:#1D5FBF;text-transform:uppercase}',
    '.amgf-notes ul{flex:1 1 auto;min-height:3.4em;max-height:13em;margin:0;padding:0 .25em 0 0;list-style:none;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}',
    '.amgf-notes li{display:flex;align-items:flex-start;gap:.65em;padding:.4em 0;font-size:.92em;line-height:1.4;color:#2B3B52}',
    '.amgf-notes li+li{border-top:1px solid #EDF2FA}',
    '.amgf-ni{flex:none;width:1.65em;height:1.65em;border-radius:.5em;background:#E8F0FE;color:#1D5FBF;display:flex;align-items:center;justify-content:center}.amgf-ni svg{width:1em;height:1em}',
    '.amgf-nt{flex:1 1 0;overflow-wrap:anywhere}',
    /* TIẾN TRÌNH */
    '.amgf-prog{display:flex;flex-direction:column;gap:.55em}',
    '.amgf-seg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.3em}',
    '.amgf-seg i{display:block;height:.5em;border-radius:99px;background:#E1E9F5}.amgf-seg i.is-ok{background:#1D5FBF}.amgf-seg i.is-err{background:#C8101A}',
    '.amgf-seg i.is-run{background:linear-gradient(90deg,#1D5FBF,#8FB8F5,#1D5FBF);background-size:200% 100%;animation:amgfSlide 1.2s linear infinite}',
    '.amgf-root[data-phase="done"] .amgf-seg i{background:#1B7F4B}',
    '.amgf-dl{height:.5em;border-radius:99px;background:#E1E9F5;overflow:hidden}.amgf-dl i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#1D5FBF,#3B8BFF);transition:width .25s ease}',
    '.amgf-cur{display:flex;justify-content:space-between;gap:.6em;font-size:.88em;line-height:1.35;color:#2B3B52}.amgf-cur span{overflow-wrap:break-word}.amgf-cur b{flex:none;font-weight:700;color:#0B2A4A}',
    '.amgf-steps{list-style:none;margin:0;padding:0;display:grid;gap:.25em;font-size:.84em;color:#6A7B93}',
    '.amgf-steps li{display:flex;gap:.55em;align-items:center}',
    '.amgf-steps li span{width:1.3em;height:1.3em;flex:none;border-radius:50%;border:.14em solid #C6D3E6;display:inline-flex;align-items:center;justify-content:center;font-size:.75em;font-weight:800;color:#fff}',
    '.amgf-steps li.is-run{color:#0B2A4A;font-weight:700}.amgf-steps li.is-run span{border-color:#1D5FBF;border-top-color:transparent;animation:amgfSpin .9s linear infinite}',
    '.amgf-steps li.is-ok{color:#1B7F4B}.amgf-steps li.is-ok span{background:#1B7F4B;border-color:#1B7F4B}.amgf-steps li.is-err{color:#C8101A;font-weight:700}.amgf-steps li.is-err span{background:#C8101A;border-color:#C8101A}',
    '.amgf-alert{display:none;padding:.65em .85em;border-radius:.9em;font-size:.88em;line-height:1.45;overflow-wrap:break-word}.amgf-alert.is-on{display:block}',
    '.amgf-err{background:#FDECEC;border:1px solid #F4B8BB;color:#8E0F16}.amgf-info{background:#EAF2FF;border:1px solid #B7D1F6;color:#17406F}',
    /* CHÂN: nút luôn nhìn thấy */
    '.amgf-foot{flex:none;display:flex;flex-direction:column;gap:.6em;padding:.85em 1.3em 1.1em;background:#fff;border-top:1px solid #E3EAF5}',
    '.amgf-act{display:flex;flex-wrap:wrap;gap:.6em}',
    '.amgf-btn{flex:1 1 100%;min-height:3.3em;display:inline-flex;align-items:center;justify-content:center;gap:.6em;border:0;border-radius:.95em;padding:.75em 1.1em;cursor:pointer;',
    'font-family:inherit;font-weight:800;font-size:1.05em;line-height:1.2;letter-spacing:.04em;text-align:center;overflow-wrap:break-word;touch-action:manipulation;transition:filter .15s}',
    '.amgf-btn svg{width:1.25em;height:1.25em;flex:none}.amgf-btn:focus-visible{outline:.2em solid #8FB8F5;outline-offset:.15em}',
    '.amgf-go{color:#fff;background:linear-gradient(135deg,#123F73,#1D5FBF);box-shadow:0 .5em 1.2em rgba(29,95,191,.35)}.amgf-go:hover{filter:brightness(1.07)}',
    '.amgf-go[disabled]{filter:grayscale(.3) brightness(.92);cursor:progress;box-shadow:none}',
    '.amgf-alt{color:#123F73;background:#fff;border:.14em solid #B7D1F6}.amgf-alt:hover{background:#F2F7FF}',
    '.amgf-root[data-phase="error"] .amgf-act .amgf-btn{flex:1 1 9em}',
    '.amgf-note{margin:0;font-size:.74em;line-height:1.4;color:#5E708A}',
    '.amgf-toast{position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483601;max-width:min(92vw,32em);padding:.75em 1.2em;border-radius:.9em;',
    'background:#0B2A4A;color:#fff;font:600 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);animation:amgfIn .28s both}',
    '@keyframes amgfIn{from{opacity:0;transform:translateY(.8em)}to{opacity:1;transform:none}}@keyframes amgfSpin{to{transform:rotate(360deg)}}@keyframes amgfSlide{to{background-position:-200% 0}}',
    /* ĐIỆN THOẠI: bố cục dọc, huy hiệu xuống hàng riêng, nút toàn chiều rộng */
    '@media (max-width:480px){.amgf-top{padding:.8em 1em}.amgf-badge{flex:1 1 100%;text-align:center;white-space:normal}.amgf-main{padding:1em 1em .5em}.amgf-foot{padding:.75em 1em .95em}',
    '.amgf-hero{flex-direction:column;align-items:flex-start;gap:.6em}.amgf-ic{width:2.8em;height:2.8em}.amgf-h{font-size:1.4em}}',
    '@media (max-width:380px){.amgf-root{font-size:13.5px}.amgf-kv{padding:.6em .7em}}',
    /* khi đang cập nhật/lỗi, danh sách nội dung được phép co nhỏ (trên điện thoại thì ẩn) để vùng nội dung không phải cuộn và nút luôn nhìn thấy */
    '.amgf-root[data-phase="updating"] .amgf-main>.amgf-notes,.amgf-root[data-phase="error"] .amgf-main>.amgf-notes{min-height:0}',
    '.amgf-root[data-phase="updating"] .amgf-notes ul,.amgf-root[data-phase="error"] .amgf-notes ul{min-height:2.2em}',
    /* điện thoại đang cập nhật/lỗi/hoàn tất: ưu tiên tiến trình — chỉ giữ bước hiện tại, ẩn khối phụ */
    '@media (max-width:520px){.amgf-root[data-phase="updating"] .amgf-notes,.amgf-root[data-phase="error"] .amgf-notes,.amgf-root[data-phase="done"] .amgf-notes{display:none}',
    '.amgf-root[data-phase="updating"] .amgf-meta,.amgf-root[data-phase="error"] .amgf-meta,.amgf-root[data-phase="updating"] .amgf-ic,.amgf-root[data-phase="error"] .amgf-ic{display:none}',
    '.amgf-root[data-phase="updating"] .amgf-msg,.amgf-root[data-phase="error"] .amgf-msg,.amgf-root[data-phase="updating"] .amgf-kv em,.amgf-root[data-phase="error"] .amgf-kv em{display:none}',
    '.amgf-root[data-phase="updating"] .amgf-note,.amgf-root[data-phase="error"] .amgf-note,.amgf-root[data-phase="done"] .amgf-note{display:none}',
    '.amgf-steps{display:none}}',
    '@media (max-height:720px){.amgf-ic{display:none}.amgf-note{display:none}.amgf-root[data-phase="updating"] .amgf-notes,.amgf-root[data-phase="done"] .amgf-notes{display:none}',
    '.amgf-steps li:not(.is-run):not(.is-err){display:none}.amgf-hero{gap:0}}',
    '@media (max-height:520px){.amgf-top{padding:.5em 1em}.amgf-logo{height:2em}.amgf-main{gap:.55em;padding-top:.7em}.amgf-msg{font-size:.85em;margin-top:.15em}.amgf-h{font-size:1.2em}.amgf-kv{padding:.45em .7em}.amgf-btn{min-height:2.8em;padding:.5em 1em}}',
    /* ĐIỆN THOẠI NẰM NGANG (thấp): 2 cột — thông tin phiên bản bên trái, nội dung cập nhật (cuộn riêng) bên phải; tiến trình/cảnh báo chiếm cả hàng */
    '@media (max-height:520px) and (min-width:600px){.amgf-card{width:min(100%,52em)}',
    '.amgf-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-rows:min-content;column-gap:1em;row-gap:.5em;align-content:start}',
    '.amgf-hero{grid-column:1;grid-row:1}.amgf-ver{grid-column:1;grid-row:2}.amgf-meta{grid-column:1;grid-row:3}',
    '.amgf-main>.amgf-notes{grid-column:2;grid-row:1 / span 3;min-height:0}.amgf-notes ul{max-height:9em}',
    '.amgf-prog,.amgf-err,.amgf-info{grid-column:1 / -1}}',
    /* MÀN HÌNH LỚN / TV: tăng cỡ chữ gốc để đọc từ xa */
    '@media (min-width:1500px){.amgf-root{font-size:18px}}@media (min-width:1900px){.amgf-root{font-size:20px}}',
    '@media (min-width:2400px){.amgf-root{font-size:28px}.amgf-card{width:min(100%,32em)}}@media (min-width:3200px){.amgf-root{font-size:44px}}',
    '@media (prefers-reduced-motion:reduce){.amgf-card,.amgf-toast{animation:none}.amgf-ic svg,.amgf-steps li.is-run span,.amgf-seg i.is-run{animation:none!important}}'
  ].join('');
  function svg(inner) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>'; }
  var IC = {
    refresh: svg('<path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 12A9 9 0 0 1 18.4 5.6L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/>'),
    warn: svg('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),
    done: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>'),
    fix: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    add: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    speed: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    ui: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>'),
    sec: svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
    data: svg('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>')
  };
  // Mỗi mục trong releaseNotes có biểu tượng riêng theo nội dung
  function noteKind(t) {
    t = String(t).toLowerCase();
    if (/lỗi|sửa|khắc phục|fix|bug/.test(t)) return 'fix';
    if (/tối ưu|tốc độ|nhanh|hiệu năng|mượt|perf/.test(t)) return 'speed';
    if (/giao diện|hiển thị|màn hình|popup|bố cục|mobile|điện thoại|ui\b/.test(t)) return 'ui';
    if (/bảo mật|quyền|an toàn|security/.test(t)) return 'sec';
    if (/dữ liệu|đồng bộ|sao lưu|sync|data/.test(t)) return 'data';
    if (/thêm|mới|bổ sung|tính năng|add|new/.test(t)) return 'add';
    return 'check';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function logoSrc() { try { return typeof LOGO_DATA_URI === 'string' ? LOGO_DATA_URI : ''; } catch (e) { return ''; } }
  function fmtDate(v) {
    try { var d = v ? new Date(v) : null; if (!d || isNaN(d)) return '—'; return d.toLocaleDateString('vi-VN') + ' · ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return '—'; }
  }
  function kv(label, big, small, cls) { var d = el('div', 'amgf-kv' + (cls ? ' ' + cls : '')); d.appendChild(el('small', '', label)); var b = el('b', '', big); d.appendChild(b); var em = el('em', '', small || ''); d.appendChild(em); return { box: d, b: b, em: em }; }
  function btn(cls, testid, iconHtml, text) { var b = el('button', 'amgf-btn ' + cls); b.type = 'button'; b.setAttribute('data-testid', testid); var i = el('span'); i.style.display = 'inline-flex'; i.innerHTML = iconHtml; var t = el('span', '', text); b.appendChild(i); b.appendChild(t); b._ic = i; b._tx = t; return b; }

  function ensureOverlay() {
    if (ovl && ovl.isConnected) return;
    if (!document.getElementById('amg-force-css')) { var st = el('style'); st.id = 'amg-force-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }
    ovl = el('div', 'amgf-root'); ovl.id = 'amg-force-update'; ovl.setAttribute('role', 'alertdialog'); ovl.setAttribute('aria-modal', 'true');
    ovl.setAttribute('aria-labelledby', 'amgf-title'); ovl.setAttribute('aria-describedby', 'amgf-msg'); ovl.setAttribute('data-testid', 'force-update');
    var card = el('div', 'amgf-card'), top = el('div', 'amgf-top');
    var idb = el('div', 'amgf-id'), img = el('img', 'amgf-logo'); img.alt = 'AOMAGA'; img.setAttribute('data-logo', '1'); var src = logoSrc(); if (src) img.src = src; else img.style.display = 'none';
    var brand = el('div', 'amgf-brand'); brand.appendChild(el('b', '', 'AOMAGA MES')); brand.appendChild(el('span', '', 'Enterprise Update Center'));
    idb.appendChild(img); idb.appendChild(brand); els.badge = el('div', 'amgf-badge', 'Bản cập nhật bắt buộc'); top.appendChild(idb); top.appendChild(els.badge);
    var main = el('div', 'amgf-main'), hero = el('div', 'amgf-hero');
    els.ic = el('div', 'amgf-ic'); els.ic.innerHTML = IC.refresh;
    var ht = el('div'); els.title = el('h2', 'amgf-h', DEFAULT_TITLE); els.title.id = 'amgf-title'; els.msg = el('p', 'amgf-msg'); els.msg.id = 'amgf-msg'; ht.appendChild(els.title); ht.appendChild(els.msg);
    hero.appendChild(els.ic); hero.appendChild(ht);
    var ver = el('div', 'amgf-ver'); els.cur = kv('Phiên bản hiện tại', '', ''); els.nw = kv('Phiên bản mới', '', '', 'amgf-kv--new'); ver.appendChild(els.cur.box); ver.appendChild(els.nw.box);
    var meta = el('div', 'amgf-meta'); meta.appendChild(el('small', '', 'Ngày phát hành')); els.dt = el('b'); meta.appendChild(els.dt);
    els.notes = el('div', 'amgf-notes'); els.notes.appendChild(el('h4', '', 'Nội dung cập nhật')); els.noteList = el('ul'); els.notes.appendChild(els.noteList);
    els.prog = el('div', 'amgf-prog'); els.seg = el('div', 'amgf-seg'); els.segI = STEPS.map(function () { var i = el('i'); els.seg.appendChild(i); return i; });
    els.dl = el('div', 'amgf-dl'); els.dl.setAttribute('role', 'progressbar'); els.dl.setAttribute('aria-valuemin', '0'); els.dl.setAttribute('aria-valuemax', '100'); els.dlFill = el('i'); els.dl.appendChild(els.dlFill);
    var cur = el('div', 'amgf-cur'); els.pnote = el('span'); els.pstep = el('b'); cur.appendChild(els.pnote); cur.appendChild(els.pstep);
    els.steps = el('ul', 'amgf-steps'); els.stepLi = STEPS.map(function (t) { var li = el('li'); li.appendChild(el('span')); li.appendChild(el('div', '', t)); els.steps.appendChild(li); return li; });
    els.prog.appendChild(els.seg); els.prog.appendChild(els.dl); els.prog.appendChild(cur); els.prog.appendChild(els.steps);
    els.err = el('div', 'amgf-alert amgf-err'); els.err.setAttribute('role', 'alert'); els.info = el('div', 'amgf-alert amgf-info'); els.info.setAttribute('role', 'status');
    [hero, ver, meta, els.notes, els.prog, els.err, els.info].forEach(function (n) { main.appendChild(n); });
    var foot = el('div', 'amgf-foot'), act = el('div', 'amgf-act');
    els.go = btn('amgf-go', 'force-update-go', IC.refresh, 'CẬP NHẬT NGAY'); els.retry = btn('amgf-go', 'force-update-retry', IC.refresh, 'THỬ LẠI'); els.reload = btn('amgf-alt', 'force-update-reload', '', 'TẢI LẠI ỨNG DỤNG');
    els.reload._ic.style.display = 'none';
    els.go.addEventListener('click', function () { startUpdate(); }); els.retry.addEventListener('click', function () { startUpdate(); });
    els.reload.addEventListener('click', function () { if (!running || S.phase === 'updating') { running = true; hardRefresh().catch(function (e) { running = false; fail(e); }); } });
    act.appendChild(els.go); act.appendChild(els.retry); act.appendChild(els.reload);
    els.foot = el('p', 'amgf-note', 'Dữ liệu và thao tác chưa lưu được giữ lại an toàn; phiên đăng nhập được giữ nguyên.');
    foot.appendChild(act); foot.appendChild(els.foot);
    card.appendChild(top); card.appendChild(main); card.appendChild(foot); ovl.appendChild(card);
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
  function setBtn(b, icon, text, show, disabled) { if (!b) return; b.style.display = show ? '' : 'none'; b.disabled = !!disabled; if (icon != null && b._ic._k !== icon) { b._ic.innerHTML = icon; b._ic._k = icon; } if (b._tx.textContent !== text) b._tx.textContent = text; }
  function render() {
    if (!ovl || !els.title) return;
    var r = S.remote || {}, p = S.phase, busy = p === 'updating', done = p === 'done';
    ovl.setAttribute('data-phase', p);
    var icon = p === 'error' ? IC.warn : done ? IC.done : IC.refresh; if (els.ic._k !== icon) { els.ic.innerHTML = icon; els.ic._k = icon; }
    var img = ovl.querySelector('img[data-logo]'); if (img && !img.getAttribute('src')) { var s = logoSrc(); if (s) { img.src = s; img.style.display = ''; } }
    els.title.textContent = p === 'error' ? 'Cập nhật chưa hoàn tất' : done ? 'Hoàn tất cập nhật' : (r.title || DEFAULT_TITLE);
    els.msg.textContent = p === 'error' ? 'Ứng dụng vẫn bị khóa cho tới khi cập nhật thành công.' : done ? 'Đang chạy phiên bản v' + (r.version || RUN_VERSION) + '. Ứng dụng sẵn sàng sử dụng.' : (r.message || DEFAULT_MSG);
    els.badge.textContent = done ? 'Đã xác nhận phiên bản' : 'Bản cập nhật bắt buộc';
    els.cur.b.textContent = RUN_VERSION && RUN_VERSION !== 'dev' ? 'v' + RUN_VERSION : '—'; els.cur.em.textContent = 'Mã build: ' + (RUN_ID || '—');
    els.nw.b.textContent = r.version ? 'v' + r.version : '—'; els.nw.em.textContent = 'Mã build: ' + (r.buildId || '—');
    els.dt.textContent = fmtDate(r.releaseDate);
    var rel = window.AMG_RELEASES && window.AMG_RELEASES.get(r.version);
    var notes = r.releaseNotes || [];
    if (rel) {
      notes = (rel.intro ? [rel.intro] : []).concat(rel.items.slice().sort(function (a, b) { return !!b.important - !!a.important; }).map(function (i) {
        return i.feature + ': ' + i.change.split('\n').join('; ') + (i.guide ? ' — Cách thao tác: ' + i.guide : '');
      }));
    }
    var key = notes.join('\u0001');   // chỉ dựng lại danh sách khi nội dung đổi → giữ nguyên vị trí cuộn
    if (els._notesKey !== key) {
      els._notesKey = key; els.noteList.textContent = '';
      notes.forEach(function (n) { var li = el('li'), ic = el('span', 'amgf-ni'); ic.innerHTML = IC[noteKind(n)]; li.appendChild(ic); li.appendChild(el('span', 'amgf-nt', n)); els.noteList.appendChild(li); });
    }
    els.notes.style.display = notes.length && !done ? '' : 'none';
    els.prog.style.display = p === 'locked' ? 'none' : '';
    if (p !== 'locked') {
      var st = done ? [1, 1, 1, 1, 1].map(function () { return 'ok'; }) : S.stepState, cur = done ? 4 : Math.max(0, S.stepIdx), real = busy && S.dl && S.dl.total > 0;
      els.segI.forEach(function (i, k) { var v = st[k] || 'wait'; i.className = v === 'ok' ? 'is-ok' : v === 'run' ? 'is-run' : v === 'err' ? 'is-err' : ''; });
      els.stepLi.forEach(function (li, k) { var v = st[k] || 'wait'; li.className = v === 'run' ? 'is-run' : v === 'ok' ? 'is-ok' : v === 'err' ? 'is-err' : ''; li.firstChild.textContent = v === 'ok' ? '✓' : v === 'err' ? '!' : ''; });
      // KHÔNG giả lập phần trăm: thanh % chỉ hiện khi có số tệp tải thực tế; còn lại hiển thị theo từng bước
      els.dl.style.display = real ? '' : 'none';
      if (real) { var pc = Math.round(S.dl.done / S.dl.total * 100); els.dlFill.style.width = pc + '%'; els.dl.setAttribute('aria-valuenow', String(pc)); }
      els.pnote.textContent = done ? STEPS[4] : (S.note || STEPS[cur] || '') + (busy && S.t0 ? ' · ' + Math.round((Date.now() - S.t0) / 1000) + ' giây' : '');
      els.pstep.textContent = real ? S.dl.done + '/' + S.dl.total + ' tệp' : done ? '5/5' : (cur + 1) + '/' + STEPS.length;
    }
    els.err.textContent = S.errorText || ''; els.err.classList.toggle('is-on', p === 'error' && !!S.errorText);
    var inf = []; if (S.draftCount > 0 && p !== 'error' && !done) inf.push('Đã lưu nháp ' + S.draftCount + ' ô đang nhập dở — sẽ khôi phục sau khi cập nhật.');
    if (S.peerUpdating && p !== 'error' && !done) inf.push('Một cửa sổ/tab khác của AOMAGA MES đang cập nhật. Tab này sẽ tự tải lại khi hoàn tất.');
    if (p === 'locked' && S.countdown > 0) inf.push('Màn hình trình chiếu sẽ tự cập nhật sau ' + S.countdown + ' giây.');
    els.info.textContent = inf.join(' '); els.info.classList.toggle('is-on', inf.length > 0);
    setBtn(els.go, IC.refresh, busy ? 'ĐANG CẬP NHẬT…' : S.peerUpdating ? 'ĐANG CHỜ TAB KHÁC CẬP NHẬT…' : 'CẬP NHẬT NGAY', p !== 'error' && !done, busy || S.peerUpdating);
    setBtn(els.retry, IC.refresh, 'THỬ LẠI', p === 'error', false);
    var stuck = busy && S.t0 && Date.now() - S.t0 > LIM.stuckAfter;   // quá lâu: luôn có đường thoát (xóa cache mã + tải lại; KHÔNG đụng dữ liệu)
    setBtn(els.reload, '', 'TẢI LẠI ỨNG DỤNG', p === 'error' || stuck, false);
    if (busy) { clearInterval(S._tick); S._tick = setInterval(function () { if (S.phase !== 'updating') { clearInterval(S._tick); return; } render(); }, 1000); }
    els.foot.style.display = done ? 'none' : '';
    if (p === 'locked' || p === 'error') focusPrimary();
  }
  function focusPrimary() { try { var b = ph() === 'error' ? els.retry : els.go; if (b && !b.disabled && ovl && !ovl.contains(document.activeElement)) b.focus({ preventScroll: true }); } catch (e) { /* bỏ qua */ } }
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
  function setStep(i, st, note) { S.stepIdx = i; S.stepState[i] = st; if (note != null) S.note = note; render(); }
  function runStep(i, note, fn) {
    setStep(i, 'run', note);
    var web = platform === 'web', ms = i === 0 ? LIM.step0 : i === 1 ? (web ? LIM.step1web : LIM.step1native) : i === 2 ? LIM.step2 : (web ? LIM.step3 : LIM.step3native);
    var gt, guard = new Promise(function (res, rej) { gt = setTimeout(function () {
      var e = err('Bước "' + STEPS[i] + '" quá thời gian (' + Math.round(ms / 1000) + ' giây) — mạng chậm hoặc máy chủ không phản hồi.' + (S.diag ? ' Chi tiết: ' + S.diag : '')); e.user = true; e.timeout = true; if (web && (i === 1 || i === 2)) e.fallbackHard = true; rej(e);
    }, ms); });
    return Promise.race([Promise.resolve().then(fn), guard]).then(function (v) { clearTimeout(gt); setStep(i, 'ok'); return v; }, function (e) { clearTimeout(gt); setStep(i, 'err'); throw e; });
  }
  function fail(e) {
    var raw = String((e && e.message) || ''), net = /failed to fetch|networkerror|load failed|network request failed|timeout|fetch/i.test(raw) && !(e && e.user);
    var m = e && e.user ? e.message
      : net ? 'Không kết nối được tới máy chủ. Hãy kiểm tra mạng (Wi-Fi/dây mạng) rồi bấm Thử lại — ứng dụng vẫn được giữ nguyên, dữ liệu của bạn không bị mất.'
      : 'Chưa cập nhật được' + (raw ? ' (' + raw.slice(0, 120) + ')' : '') + '. Bấm Thử lại; nếu vẫn lỗi hãy bấm Tải lại ứng dụng.';
    S.errorText = m; S.lastError = m; log('fail', m); ls(UPD_KEY, null); try { bc && bc.postMessage({ type: 'updating-end', from: TAB_ID }); } catch (x) { /* bỏ qua */ } setPhase('error');
    if (S.kiosk) startCountdown(60, true);
  }
  // Chỉ MỘT tab trong trình duyệt được tải/cập nhật tại một thời điểm; các tab khác chờ rồi tự tải lại khi tab đó xong (không tải trùng)
  function peerBusy() { var u = jparse(ls(UPD_KEY), null); return !!(u && u.tab !== TAB_ID && Date.now() - u.t < 120000 && !TEST.ignorePeer); }
  function armPeerWatch() {
    clearInterval(peerTimer);
    peerTimer = setInterval(function () { if (!peerBusy()) { clearInterval(peerTimer); S.peerUpdating = false; render(); } }, 2000);
  }
  function startUpdate() {
    if (running || S.phase === 'idle' || S.phase === 'done') return Promise.resolve();
    if (peerBusy()) { S.peerUpdating = true; render(); armPeerWatch(); return Promise.resolve(); }
    ls(UPD_KEY, JSON.stringify({ tab: TAB_ID, t: Date.now() })); try { bc && bc.postMessage({ type: 'updating', from: TAB_ID }); } catch (x) { /* bỏ qua */ }
    running = true; S.t0 = Date.now(); S.diag = ''; clrT('auto'); S.countdown = 0; S.errorText = ''; S.dl = null; S.stepState = []; S.stepIdx = -1; S.note = ''; S.peerUpdating = false; setPhase('updating');
    var target = '', tries = jparse(ls(TRY_KEY), {});
    return runStep(0, 'Đang kết nối máy chủ…', function () {
      try { var a = document.activeElement; saveDrafts(); if (a && a !== document.body && !(ovl && ovl.contains(a))) a.blur(); } catch (e) { /* bỏ qua */ }
      return waitPending(platform === 'web' ? 15000 : 60000).then(function (p) {
        if (p > 0 && platform !== 'web') throw err('Còn ' + p + ' thay đổi chưa gửi lên máy chủ. Hãy giữ kết nối mạng — ứng dụng sẽ không đổi phiên bản khi dữ liệu chưa an toàn. Bấm Thử lại sau ít giây.');
        return probe();
      }).then(function (r) {
        if (!r.ready) throw err('Máy chủ chưa phục vụ đủ tệp của bản mới. Vui lòng thử lại sau ít giây.');
        S.remote = r; target = r.buildId; render();
        tries = tries.t === target && Date.now() - (tries.at || 0) < 600000 ? { t: target, n: (tries.n || 0) + 1, at: Date.now() } : { t: target, n: 1, at: Date.now() }; ls(TRY_KEY, JSON.stringify(tries));
      });
    }).then(function () {
      return runStep(1, 'Đang tải phiên bản mới…', function () { return platform === 'web' ? webDownload(target, S.remote) : nativeDownload(target); });
    }).then(function (mode) {
      return runStep(2, 'Đang cập nhật tài nguyên…', function () { return mode === 'hard' ? null : verifyCache(target, S.remote); }).then(function () { return mode; });
    }).then(function (mode) {
      return runStep(3, 'Đang kiểm tra phiên bản…', function () { return restart(target, mode); });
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
  function onProgressMsg(e) { var d = e && e.data; if (d && d.type === 'SW_PROGRESS' && d.total) { S.dl = { done: d.done, total: d.total }; S.note = 'Đang tải phiên bản mới… (' + d.done + '/' + d.total + ' tệp)'; render(); } }
  function webDownload(target) {
    return raceTo(getReg(), LIM.reg, function () { return null; }).then(function (reg) {
      if (!reg || !navigator.serviceWorker.controller) { var e0 = err('no-sw'); e0.fallbackHard = true; throw e0; }
      navigator.serviceWorker.addEventListener('message', onProgressMsg);
      return raceTo(reg.update().catch(noop), LIM.regUpdate, noop).then(function () {
        if (!reg.waiting && !reg.installing) { var e1 = err('no-new-sw'); e1.fallbackHard = true; throw e1; }
        return new Promise(function (resolve, reject) {
          var done = false, timer = setTimeout(function () { fin(Object.assign(err('timeout'), { fallbackHard: true })); }, LIM.swInstall);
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
    if (S.phase !== 'updating') { S.dl = null; S.stepState = []; S.stepIdx = -1; setPhase('updating'); }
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
    var t0 = Date.now(), n = 0, last = '';
    function stagedOk() { var s = (OTA.getState() || {}).staged; return !!s && (s.id === target || s.buildId === target); }
    function diag() { var st = OTA.getState() || {}, p = OTA.getProgress ? OTA.getProgress() : null; return [last && ('kết quả: ' + last), st.lastError && ('lỗi: ' + String(st.lastError).slice(0, 140)), p && p.message && String(p.message).slice(0, 100)].filter(Boolean).join('; '); }
    return (function loop() {
      n++;
      var left = LIM.nativeTotal - (Date.now() - t0);
      if (!S.dl) { S.note = 'Đang tải phiên bản mới… (lần thử ' + n + (last ? ', ' + last : '') + ')'; render(); }
      return raceTo(OTA.check().then(function (r) { last = String((r && (r.status || r.error)) || ''); }, function (e) { last = 'lỗi ' + String((e && e.message) || e).slice(0, 80); }), Math.min(LIM.nativeCheck, Math.max(1000, left)), function () { last = 'quá thời gian chờ máy chủ'; }).then(function () {
        var p = OTA.getProgress ? OTA.getProgress() : null;
        S.diag = diag();
        if (p && p.total) { S.dl = { done: p.done, total: p.total }; S.note = 'Đang tải phiên bản mới… (' + p.done + '/' + p.total + ' tệp)'; }
        else S.note = 'Đang tải phiên bản mới… (lần thử ' + n + (last ? ', ' + last : '') + ')';
        render();
        if (stagedOk()) return 'native';
        if (Date.now() - t0 > LIM.nativeTotal) { var e = err('Chưa tải được bản cập nhật từ máy chủ phát hành sau ' + n + ' lần thử' + (S.diag ? ' (' + S.diag + ')' : '') + '. Kiểm tra kết nối mạng rồi bấm Thử lại.'); e.user = true; throw e; }
        return sleep(TEST.nativeRetryMs || 4000).then(loop);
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
    clrT('auto'); S.countdown = sec || KIOSK_AUTO_S; render();
    (function tick() {
      if (S.phase !== 'locked' && !(afterError && S.phase === 'error')) { S.countdown = 0; return; }
      if (!S.kiosk) { S.countdown = 0; render(); return; }
      if (S.countdown <= 0) { startUpdate(); return; }
      render(); setT('auto', function () { S.countdown--; tick(); }, 1000);
    })();
  }

  /* ============================== Nhiều tab / thiết bị ============================== */
  function closeEs() { try { es && es.close(); } catch (e) { /* bỏ qua */ } es = null; }
  // Kênh REALTIME: tái sử dụng Firebase Realtime Database sẵn có (không thêm dịch vụ/thư viện). Chỉ TAB CHÍNH giữ một luồng.
  function startRealtime() {
    if (TEST.noRealtime || es || !isLeader || typeof EventSource !== 'function' || typeof AMG_RTDB_URL !== 'string') return;
    var url = AMG_RTDB_URL.replace(/\/+$/, '') + '/amg/ota_control.json';
    function hit(ev) {
      esRetry = 0; stats.signals++; S.lastSignal = Date.now();
      try {   // tín hiệu mang buildId + thời điểm phát; tín hiệu cũ quá 5 phút hoặc trùng bản đang chạy thì bỏ qua
        var d = JSON.parse(ev.data), p = (d && d.data) || {}, rel = p.release || p, id = rel && rel.buildId, ts = +(rel && rel.ts);
        if (id && id !== RUN_ID && (!ts || Math.abs(Date.now() - ts) < 300000)) { hintId = String(id); hintAt = Date.now(); }
      } catch (e) { /* bỏ qua */ }
      setT('hit', function () { evaluate('realtime'); }, 60 + Math.floor(Math.random() * 540));
    }  // nhiễu ngắn: không dồn cả đội máy cùng một mili giây
    function later() { esRetry = Math.min(esRetry + 1, 6); setT('esretry', open, Math.min(15000, 2000 * esRetry)); }   // luồng Firebase đóng theo chu kỳ là bình thường → nối lại nhanh; lỗi liên tiếp thì giãn dần
    function open() {
      if (es || !isLeader) return;
      try { es = new EventSource(url); } catch (e) { return later(); }
      var mine = es;
      es.addEventListener('open', function () { esRetry = 0; S.realtime = true; notify(); });
      es.addEventListener('put', hit); es.addEventListener('patch', hit);
      es.onerror = function () { S.realtime = false; if (es === mine) closeEs(); notify(); later(); };
    }
    open();
  }
  function reloadOnce() { var last = +ls('amg_force_peer_reload') || 0; if (Date.now() - last > 20000) { ls('amg_force_peer_reload', String(Date.now())); doReload(); return true; } return false; }  // chốt chống lặp: tối đa 1 lần/20 giây
  function startChannels() {
    try {
      if (typeof BroadcastChannel === 'function') {
        bc = new BroadcastChannel('amg-force-update');
        bc.onmessage = function (e) {
          var m = (e && e.data) || {}; if (m.from === TAB_ID) return; stats.peerMsgs++;
          // Tab khác VỪA cập nhật xong (đang chạy bản m.id): tab này đang khóa với mã cũ thì tự nạp lại (không phụ thuộc controllerchange — SW cũ có thể còn phục vụ tab này)
          if (m.type === 'updated' && S.phase !== 'idle' && !running && m.id && m.id !== RUN_ID) { if (reloadOnce()) return; }
          if (m.type === 'updating') { if (S.phase !== 'idle' && !running) { S.peerUpdating = true; render(); armPeerWatch(); } return; }
          if (m.type === 'updating-end') { S.peerUpdating = false; clearInterval(peerTimer); render(); return; }
          if (m.type === 'remote' && m.r && m.r.buildId) {                       // kết quả kiểm tra từ tab chính: tab phụ dùng luôn, không gọi máy chủ
            if (!isLeader && !running && enabled) { var r = Object.assign({}, m.r); r._html = ''; try { handle(r, 'peer'); notify(); } catch (x) { /* bỏ qua */ } }
            return;
          }
          if (m.type === 'lock' || m.type === 'unlock') evaluate('tab');
        };
      }
    } catch (e) { /* bỏ qua */ }
    listen(window, 'storage', function (e) { if (e.key === LOCK_KEY) evaluate('storage'); });
    // Tab khác vừa kích hoạt Service Worker mới: tab này (đang khóa) phải nạp lại để chạy đúng bản mới
    try {
      if ('serviceWorker' in navigator && platform === 'web') {
        var hadCtl = !!navigator.serviceWorker.controller;   // lần đầu SW tiếp quản (chưa có controller) KHÔNG phải thay bản → không nạp lại
        listen(navigator.serviceWorker, 'controllerchange', function () { if (!hadCtl) { hadCtl = true; return; } if (S.phase !== 'idle' && S.phase !== 'done' && !running) { doReload(); } });
      }
    } catch (e) { /* bỏ qua */ }
    // Kiểm tra NGAY khi: tab hiện lại, cửa sổ được focus, có mạng lại, trang trở về từ bộ nhớ đệm trình duyệt
    listen(document, 'visibilitychange', function () { if (document.visibilityState === 'visible') evaluate('visible'); });
    listen(window, 'focus', function () { evaluate('focus'); });
    listen(window, 'online', function () { evaluate('online'); });
    listen(window, 'pagehide', function (e) { closeEs(); clrT('poll'); clrT('rapid'); clrT('hit'); clrT('esretry'); S.realtime = false; });
    listen(window, 'pageshow', function (e) { if (e.persisted) { startRealtime(); schedule(); evaluate('pageshow'); } });
  }
  function destroy() {
    Object.keys(timers).forEach(clrT); clearInterval(enforceTimer); clearInterval(restoreTimer); clearInterval(peerTimer); closeEs(); unlistenAll();
    try { bc && bc.close(); } catch (e) { /* bỏ qua */ } bc = null; if (ovl) { S.phase = 'idle'; removeOverlay(); }
  }

  /* ============================== API công khai ============================== */
  var api = {
    enabled: enabled, build: BUILD, runningId: RUN_ID,
    isActive: function () { return S.phase !== 'idle'; },
    isMandatoryPending: function () { return S.phase !== 'idle' || S.pendingMandatory; },
    getState: function () { return { enabled: enabled, phase: S.phase, current: { id: RUN_ID, version: RUN_VERSION }, remote: S.remote ? slim(S.remote) : null, lastCheck: S.lastCheck, lastError: S.lastError, realtime: S.realtime, leader: isLeader, kiosk: S.kiosk, peerUpdating: S.peerUpdating, pct: S.dl && S.dl.total ? Math.round(S.dl.done / S.dl.total * 100) : null, errorText: S.errorText }; },
    // Số liệu hiệu năng/độ ổn định: số bộ hẹn giờ & listener đang hoạt động, số yêu cầu mạng, dung lượng, thời gian kiểm tra
    stats: function () { return { timers: Object.keys(timers).length + (enforceTimer ? 1 : 0) + (restoreTimer ? 1 : 0) + (peerTimer ? 1 : 0), timerNames: Object.keys(timers), eventSource: !!es, listeners: listeners.length, leader: isLeader, realtime: S.realtime, requests: stats.requests, bytes: stats.bytes, checks: stats.checks, lastCheckMs: stats.lastCheckMs, avgCheckMs: stats.checks ? Math.round(stats.totalMs / stats.checks) : 0, signals: stats.signals, peerMsgs: stats.peerMsgs, nextPollMs: nextDelay() }; },
    subscribe: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    check: function () { return evaluate('manual'); },
    // Gọi từ appinner.js khi người dùng chuyển tab trong ứng dụng: kiểm tra lại (đã gộp/chặn dồn dập)
    touch: function () { return enabled ? evaluate('tab-switch') : Promise.resolve('disabled'); },
    startUpdate: startUpdate, destroy: destroy,
    // Gọi từ appinner.js khi có/đổi người dùng đăng nhập: kiểm tra phiên bản NGAY khi đăng nhập + khôi phục ô nhập nháp
    onSession: function (user) { if (!enabled) return; if (user) { evaluate('login'); restoreDrafts(user); } },
    setKiosk: function (on) { S.kiosk = !!on; if (!on) { clrT('auto'); S.countdown = 0; render(); } else if (S.phase === 'locked') startCountdown(); }
  };
  window.AMG_FORCE = api;

  /* ============================== Khởi động ============================== */
  function start() {
    if (!enabled) return;
    var lk = jparse(ls(LOCK_KEY), null), justDone = false;
    if (lk && lk.remote && lk.remote.buildId) {
      if (lk.remote.buildId === RUN_ID) {               // vừa cập nhật xong: đang chạy ĐÚNG buildId máy chủ đã công bố → xác nhận tại chỗ, mở khóa
        ls(LOCK_KEY, null); ls(UPD_KEY, null); ls(TRY_KEY, null); S.remote = lk.remote; S.justUpdated = lk.remote.version || lk.remote.buildId; justDone = true;
      } else {                                            // F5/mở lại khi chưa cập nhật được: khóa NGAY, rồi xác minh lại với máy chủ
        S.remote = lk.remote; S.pendingMandatory = true; setPhase('locked');
      }
    }
    startChannels(); electLeader();
    if (justDone) {                                       // màn hình ngắn "Hoàn tất cập nhật" rồi mở khóa; báo các tab khác đang khóa
      S.stepState = ['ok', 'ok', 'ok', 'ok', 'ok']; S.stepIdx = 4; setPhase('done'); heartbeat();
      try { bc && bc.postMessage({ type: 'updated', id: RUN_ID, from: TAB_ID }); } catch (e) { /* bỏ qua */ }
      setT('done', function () { if (S.phase === 'done') unlock('done'); }, DONE_MS);
    }
    evaluate('boot').then(schedule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
