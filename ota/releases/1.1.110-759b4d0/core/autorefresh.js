/* AOMAGA MES — TỰ LÀM MỚI KHI KHÔNG CÓ THAO TÁC (v64).
   Mục đích: màn hình để yên (TV xưởng, máy tính văn phòng, tablet) luôn quay về dữ liệu + mã mới nhất mà không ai phải bấm F5.
   - Không có thao tác (chuột, phím, chạm, cuộn, gõ) trong N phút (mặc định 5) → hiện thanh đếm ngược 8 giây rồi tải lại trang.
     Bất kỳ thao tác nào trong lúc đếm ngược là HỦY; có nút "Để sau".
   - CHỈ tải lại khi AN TOÀN, dùng đúng điều kiện của trình cập nhật (core/ota.js → isSafe): không còn thay đổi chưa gửi lên máy chủ,
     không mở hộp thoại nhập liệu, không có ô đang gõ dở. Không an toàn → chờ, kiểm tra lại, KHÔNG BAO GIỜ tải lại giữa lúc đang làm việc.
   - Chỉ khi đang có mạng và tab đang hiển thị. Tab bị ẩn lâu rồi quay lại cũng được làm mới (dữ liệu có thể đã cũ).
   - Giữ phiên đăng nhập qua lần tải lại (phiếu trao tay của ota.js) và LUÔN quay về tab Tổng quan. Có bản mới đã tải sẵn → áp dụng luôn bản đó.
   - Chặn vòng lặp: hai lần tự tải lại cách nhau tối thiểu 60 giây.
   Cấu hình (không bắt buộc): localStorage 'amg_idle_reload_min' = số phút (1–240), 0 = tắt. Hoặc đặt window.AMG_IDLE_RELOAD_MIN trước khi nạp.
   Không đụng vào dữ liệu nghiệp vụ. */
(function () {
  'use strict';
  if (window.AMG_AUTOREFRESH) return;

  var KEY_MIN = 'amg_idle_reload_min';        // localStorage: số phút không thao tác (0 = tắt)
  var KEY_LAST = 'amg_idle_reload_at';        // sessionStorage: mốc lần tự tải lại gần nhất
  var DEFAULT_MIN = 5, MIN_MIN = 1, MAX_MIN = 240;
  var COUNTDOWN_S = 8, RETURN_COUNTDOWN_S = 3;
  var CHECK_MS = 5000, MIN_GAP_MS = 60 * 1000;

  var lastActivity = Date.now(), hiddenAt = 0, counting = false, deadline = 0, deferredUntil = 0;
  var bar = null, barText = null, countTimer = null, loopTimer = null, reloads = 0;

  function minutes() {
    var v = null;
    try { v = localStorage.getItem(KEY_MIN); } catch (e) { /* bỏ qua */ }
    if (v === null || v === '') v = window.AMG_IDLE_RELOAD_MIN;
    if (v === null || v === undefined || v === '') return DEFAULT_MIN;
    var n = Number(v);
    if (!isFinite(n)) return DEFAULT_MIN;
    return n <= 0 ? 0 : Math.min(MAX_MIN, Math.max(MIN_MIN, n));
  }
  function idleMs() {
    if (typeof window.__AMG_E2E_IDLE_RELOAD_MS === 'number') return window.__AMG_E2E_IDLE_RELOAD_MS; // chỉ dùng trong kiểm thử
    var m = minutes();
    return m > 0 ? m * 60 * 1000 : 0;
  }
  function gapMs() { return typeof window.__AMG_E2E_IDLE_RELOAD_MS === 'number' ? 0 : MIN_GAP_MS; }

  function appReady() { return !document.getElementById('splash') && !!document.getElementById('root'); }
  function online() { return navigator.onLine !== false; }
  function safety() {
    try {
      if (window.AMG_OTA && typeof window.AMG_OTA.isSafe === 'function') return window.AMG_OTA.isSafe();
    } catch (e) { /* coi như không chắc chắn → không an toàn */ return { safe: false, reasons: ['không kiểm tra được'] }; }
    return { safe: true, reasons: [] };
  }
  function lastReloadAt() { try { return Number(sessionStorage.getItem(KEY_LAST)) || 0; } catch (e) { return 0; } }

  /* ---------- Thanh thông báo (không chặn thao tác) ---------- */
  function showBar(text, withLater) {
    if (!document.body) return;
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'amg-idle-bar';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99997;max-width:94vw;background:#0B2A4A;color:#fff;padding:10px 14px;border-radius:8px;font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.28);display:flex;gap:10px;align-items:center';
      barText = document.createElement('span');
      bar.appendChild(barText);
      if (withLater) {
        var b = document.createElement('button');
        b.textContent = 'Để sau';
        b.style.cssText = 'background:transparent;color:#fff;border:1px solid #ffffff66;border-radius:6px;padding:6px 10px;font:600 13px system-ui,sans-serif;cursor:pointer';
        b.onclick = function () { cancel(true); };
        bar.appendChild(b);
      }
      document.body.appendChild(bar);
    }
    barText.textContent = text;
  }
  function hideBar() { if (bar) { bar.remove(); bar = null; barText = null; } }

  /* ---------- Đếm ngược + tải lại ---------- */
  function cancel(markActive) {
    if (countTimer) { clearInterval(countTimer); countTimer = null; }
    counting = false; hideBar();
    if (markActive) lastActivity = Date.now();
  }
  function startCountdown(seconds) {
    if (counting) return;
    if (typeof window.__AMG_E2E_IDLE_RELOAD_MS === 'number') seconds = 1; // chỉ trong kiểm thử
    counting = true; deadline = Date.now() + seconds * 1000;
    var paint = function () {
      var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      showBar('Không có thao tác — đang làm mới để tải dữ liệu mới nhất sau ' + left + ' giây…', true);
      if (Date.now() >= deadline) { cancel(false); finish(); }
    };
    paint();
    countTimer = setInterval(paint, 250);
  }
  function finish() {
    // kiểm tra lại lần cuối ngay trước khi tải lại
    var sf = safety();
    if (!sf.safe || !online() || document.hidden || !appReady()) { deferredUntil = Date.now() + CHECK_MS; return; }
    if (Date.now() - lastReloadAt() < gapMs()) { lastActivity = Date.now(); return; }
    reloads++;
    try { sessionStorage.setItem(KEY_LAST, String(Date.now())); } catch (e) { /* bỏ qua */ }
    api._reload();
  }
  function doReload() {
    try {
      var o = window.AMG_OTA, st = o && o.getState && o.getState();
      if (o && st && st.staged && o.applyNow) { // đã có bản mới tải sẵn → áp dụng luôn (ota.js giữ phiên + tab)
        o.applyNow().then(function (r) { if (!r || r.status === 'unsafe' || r.status === 'none') plainReload(); }, plainReload);
        return;
      }
      if (o && o.prepareHandoff) o.prepareHandoff();
    } catch (e) { /* bỏ qua */ }
    plainReload();
  }
  function plainReload() { try { window.location.reload(); } catch (e) { /* bỏ qua */ } }

  /* ---------- Vòng kiểm tra ---------- */
  function tick() {
    var limit = idleMs();
    if (!limit || counting || document.hidden || !appReady() || !online()) return;
    if (Date.now() < deferredUntil) return;
    if (Date.now() - lastActivity < limit) return;
    if (!safety().safe) { deferredUntil = Date.now() + CHECK_MS; return; } // đang dở việc → chờ
    startCountdown(COUNTDOWN_S);
  }
  function onActivity() {
    lastActivity = Date.now();
    if (counting) cancel(false);
  }
  ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'input'].forEach(function (ev) {
    window.addEventListener(ev, onActivity, { capture: true, passive: true });
  });
  window.addEventListener('scroll', onActivity, { capture: true, passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); if (counting) cancel(false); return; }
    var limit = idleMs(), away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    // quay lại sau khi tab bị ẩn lâu: dữ liệu có thể đã cũ → làm mới (đếm ngược ngắn, hủy được)
    if (limit && away >= limit && appReady() && online() && safety().safe) { lastActivity = Date.now() - limit; startCountdown(RETURN_COUNTDOWN_S); }
  });

  var api = window.AMG_AUTOREFRESH = {
    version: 64,
    minutes: minutes,
    setMinutes: function (n) { try { localStorage.setItem(KEY_MIN, String(n)); } catch (e) { /* bỏ qua */ } return minutes(); },
    status: function () {
      var limit = idleMs();
      return { enabled: limit > 0, minutes: minutes(), idleMs: Date.now() - lastActivity, counting: counting, safe: safety(), reloads: reloads };
    },
    _tick: tick,                     // dùng cho kiểm thử
    _reload: doReload                // kiểm thử có thể thay thế
  };
  loopTimer = setInterval(tick, CHECK_MS);
})();
