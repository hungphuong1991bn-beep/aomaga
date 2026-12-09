/* AOMAGA MES (Android/Capacitor) — cập nhật giao diện từ xa. Chỉ chạy trong APK; ở Windows/trình duyệt file này không làm gì.
   Cách hoạt động:
   - Bản phát hành được tải vào bộ nhớ riêng của ứng dụng (Filesystem DATA/ota/releases/<id>), kiểm chữ ký ECDSA P-256 + SHA-256 từng tệp (lõi dùng chung ota/ota-core.js).
   - Đổi phiên bản = Capacitor WebView.setServerBasePath(thư mục bản phát hành). Origin vẫn là https://localhost ⇒ localStorage (bộ nhớ đệm, hàng đợi ghi) KHÔNG đổi.
   - KHÔNG ghi nhớ lâu dài đường dẫn: mỗi lần mở app lạnh luôn nạp bản đóng gói sẵn trong APK trước, rồi (nếu có bản OTA đã kiểm) chuyển sang bản OTA.
     Nhờ vậy bản OTA hỏng không thể "kẹt" qua lần khởi động: sau 2 lần không báo khoẻ bị cách ly và quay về bản tốt/bản trong APK.
   - Khoá công khai + địa chỉ máy chủ được GHIM ở lần chạy đầu của bản trong APK (localStorage amg_ota_pin_v1); bản tải về không thay đổi được.
   - Cài APK mới ⇒ Capacitor tự bỏ cấu hình đường dẫn cũ; bản OTA cũ chỉ được dùng nếu còn hợp lệ (kiểm minShell khi nhận bản mới). */
(function () {
  'use strict';
  var N = window.AMG_NATIVE, Core = window.AmgOtaCore, CFG = window.AMG_OTA_CONFIG, BUILD = window.AMG_BUILD;
  if (!N || N.platform !== 'android' || !Core) return;
  var STATE_KEY = 'amg_ota_state_v1', PIN_KEY = 'amg_ota_pin_v1';
  var cap = window.Capacitor || {};
  function plugin(n) { return cap.Plugins ? cap.Plugins[n] : null; }
  var FS = plugin('Filesystem'), WV = plugin('WebView'), AppP = plugin('App');
  var listeners = [];

  function readJson(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  // ---- Ghim gốc tin cậy ----
  var pin = readJson(PIN_KEY);
  if (!pin && CFG && CFG.publicKeySpki && CFG.baseUrl && !(readJson(STATE_KEY) || {}).active) { pin = { baseUrl: CFG.baseUrl, key: CFG.publicKeySpki, channel: CFG.channel || 'stable' }; try { localStorage.setItem(PIN_KEY, JSON.stringify(pin)); } catch (e) { /* bỏ qua */ } }
  var enabled = !!(pin && pin.baseUrl && pin.key && FS && WV && window.crypto && crypto.subtle && /^https:\/\//.test(pin.baseUrl));
  var BASE = 'ota/';

  var native = { enabled: enabled };
  window.AMG_OTA_NATIVE = native;
  if (!enabled) {
    native.getState = function () { return Promise.resolve({ enabled: false, kind: 'android' }); };
    native.check = function () { return Promise.resolve({ status: 'disabled' }); };
    native.apply = native.check; native.rollback = native.check;
    native.healthy = function () { return Promise.resolve({ status: 'ok' }); };
    native.setChannel = function () { return Promise.resolve(); };
    return;
  }

  // ---- Bộ chuyển đổi nền tảng cho lõi ----
  function fsErrOk(p) { return p.catch(function () { return null; }); }
  var keyP = null;
  function importKey() {
    if (!keyP) keyP = crypto.subtle.importKey('spki', Core.b64ToBytes(pin.key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return keyP;
  }
  function dirOf(p) { var i = p.lastIndexOf('/'); return i > 0 ? p.slice(0, i) : ''; }
  var made = {};
  function mkdirp(p) { if (!p || made[p]) return Promise.resolve(); return FS.mkdir({ path: p, directory: 'DATA', recursive: true }).catch(function () { /* đã tồn tại */ }).then(function () { made[p] = 1; }); }
  var P = {
    kind: 'android', baseUrl: pin.baseUrl, now: function () { return Date.now(); },
    shellVersion: '0.0.0', bundled: { id: (BUILD && BUILD.id) || 'bundled', version: (BUILD && BUILD.version) || '0.0.0' },
    fetchBytes: function (url) {
      if (url.indexOf(pin.baseUrl) !== 0) return Promise.reject(new Error('Từ chối URL ngoài nguồn phát hành'));
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, 60000);
      return fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }).then(function (x) { clearTimeout(t); return x; }, function (e) { clearTimeout(t); throw e; });
    },
    sha256Hex: function (bytes) { return crypto.subtle.digest('SHA-256', bytes).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }); },
    verifySig: function (bytes, sigBytes) {
      return importKey().then(function (k) {
        var sig = Core.b64ToBytes(Core.utf8(sigBytes).trim()); if (sig.length !== 64) return false;
        return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, sig, bytes);
      }).catch(function () { return false; });
    },
    state: {
      load: function () { return Promise.resolve(readJson(STATE_KEY)); },
      save: function (s) { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) { return Promise.reject(e); } return Promise.resolve(); }
    },
    store: {
      begin: function (sid) { return fsErrOk(FS.rmdir({ path: BASE + 'staging/' + sid, directory: 'DATA', recursive: true })).then(function () { return mkdirp(BASE + 'staging/' + sid); }); },
      writeFile: function (sid, rel, bytes) { var p = BASE + 'staging/' + sid + '/' + rel; return mkdirp(dirOf(p)).then(function () { return FS.writeFile({ path: p, data: Core.bytesToB64(bytes), directory: 'DATA', recursive: true }); }); },
      copyFile: function (fromId, sid, rel) {
        var to = BASE + 'staging/' + sid + '/' + rel;
        return mkdirp(dirOf(to)).then(function () { return FS.copy({ from: BASE + 'releases/' + fromId + '/' + rel, to: to, directory: 'DATA', toDirectory: 'DATA' }); }).then(function () { return true; }, function () { return false; });
      },
      commit: function (sid, relId) {
        var to = BASE + 'releases/' + relId;
        return FS.writeFile({ path: BASE + 'staging/' + sid + '/.complete', data: Core.bytesToB64(new TextEncoder().encode(String(Date.now()))), directory: 'DATA', recursive: true })
          .then(function () { return fsErrOk(FS.rmdir({ path: to, directory: 'DATA', recursive: true })); })
          .then(function () { return mkdirp(BASE + 'releases'); })
          .then(function () { return FS.rename({ from: BASE + 'staging/' + sid, to: to, directory: 'DATA', toDirectory: 'DATA' }); });
      },
      abort: function (sid) { return fsErrOk(FS.rmdir({ path: BASE + 'staging/' + sid, directory: 'DATA', recursive: true })); },
      has: function (id) { return FS.stat({ path: BASE + 'releases/' + id + '/.complete', directory: 'DATA' }).then(function () { return true; }, function () { return false; }); },
      remove: function (id) { return FS.rmdir({ path: BASE + 'releases/' + id, directory: 'DATA', recursive: true }); },
      list: function () { return FS.readdir({ path: BASE + 'releases', directory: 'DATA' }).then(function (r) { return (r.files || []).map(function (f) { return typeof f === 'string' ? f : f.name; }); }, function () { return []; }); }
    },
    // kiểm nhẹ lúc khởi động (kiểm đầy đủ SHA-256 đã làm lúc tải): còn index.html
    verifyInstalled: function (id) {
      return FS.stat({ path: BASE + 'releases/' + id + '/index.html', directory: 'DATA' }).then(function () { return { ok: true }; }, function () { return { ok: false, bad: 'index.html' }; });
    }
  };
  var engine = Core.createEngine(P);
  var booting = false, healthTimer = null, switching = false;

  function publicState() { return Object.assign({ enabled: true, baseUrl: pin.baseUrl, booting: booting }, engine.publicState()); }
  function emit(ev) { var s = publicState(); if (ev && ev.type) s.event = { type: ev.type, version: ev.version, done: ev.done, total: ev.total, message: ev.message }; listeners.forEach(function (f) { try { f(s); } catch (e) { /* bỏ qua */ } }); }
  engine.on(function (ev) { emit(ev); });

  function releasePath(id) { return FS.getUri({ path: BASE + 'releases/' + id, directory: 'DATA' }).then(function (r) { return String(r.uri).replace(/^file:\/\//, ''); }); }
  function switchTo(active) { // active = null → bản trong APK
    switching = true;
    if (!active) return WV.setServerAssetPath({ path: 'public' });
    return releasePath(active.id).then(function (p) { return WV.setServerBasePath({ path: p }); });
  }
  function splashNote(t) { try { var e = document.getElementById('sp-status'); if (e) e.textContent = t; } catch (x) { /* bỏ qua */ } }

  function armHealth() {
    clearTimeout(healthTimer);
    healthTimer = setTimeout(function () { if (booting) failBoot('Không báo khoẻ trong 60 giây'); }, 60000);
  }
  function failBoot(reason) {
    booting = false; clearTimeout(healthTimer);
    return engine.rollbackLocal(reason).then(function () { return switchTo(engine.getState().active); });
  }

  native.getState = function () { return Promise.resolve(publicState()); };
  native.onEvent = function (f) { listeners.push(f); };
  native.check = function () { return engine.checkAndStage().then(function (r) { return { status: r.status, state: publicState() }; }); };
  native.apply = function () {
    var st = window.__rtdbStatus || {};
    if (st.pending > 0) return Promise.resolve({ status: 'unsafe', state: publicState() }); // kiểm lần cuối: còn thay đổi chưa gửi
    return engine.activateStaged().then(function (r) {
      if (r.status !== 'activated') return { status: r.status, state: publicState() };
      booting = true; armHealth();
      return switchTo(engine.getState().active).then(function () { return { status: 'applied', state: publicState() }; });
    });
  };
  native.applyForced = function () { return native.apply(); }; // v78: Android không có kiểm tra hộp thoại; vẫn từ chối khi còn thay đổi chưa gửi
  native.rollback = function () {
    return engine.rollbackLocal('Quản trị viên chọn quay lại phiên bản trước').then(function (r) { booting = false; return switchTo(engine.getState().active).then(function () { return { status: r.status, state: publicState() }; }); });
  };
  native.healthy = function () { if (!booting) return Promise.resolve({ status: 'ok' }); clearTimeout(healthTimer); booting = false; return engine.confirmHealthy().then(function () { return { status: 'ok' }; }); };
  native.setChannel = function (ch) { return engine.setChannel(ch); };

  function loopChecks() {
    var tick = function () { if (navigator.onLine !== false && !switching) native.check().catch(function () { }); };
    setTimeout(tick, window.__AMG_OTA_FIRST_CHECK_MS || 15000); setInterval(tick, 10 * 60 * 1000);
  }

  // ---- Khởi động ----
  var runningId = BUILD && BUILD.id;
  var sync = readJson(STATE_KEY), want = sync && sync.active && sync.active.id;
  var inRelease = !!(want && runningId === want);
  var needSwitchAtBoot = !inRelease && !!(sync && (sync.active || sync.staged));

  function init() {
    return (AppP && AppP.getInfo ? AppP.getInfo().then(function (i) { P.shellVersion = i.version || '0.0.0'; }, function () { }) : Promise.resolve()).then(function () { return engine.load(); }).then(function () {
      if (inRelease) { booting = !engine.getState().active.healthy; if (booting) armHealth(); return; }
      // Trang trong APK (khởi động lạnh): điểm an toàn — áp dụng bản đã đặt chờ, kiểm tra, rồi chuyển sang bản OTA
      var chain = engine.getState().staged ? engine.activateStaged() : Promise.resolve();
      return chain.then(function () { return engine.resolveBoot(); }).then(function (b) {
        if (b.serve) { booting = true; return switchTo(b.active); }
        window.__AMG_OTA_REDIRECT = false;
        if (needSwitchAtBoot) location.reload(); // đã quay về bản trong APK: tải lại để chạy ứng dụng đầy đủ (trang hiện tại đã bị dừng)
      });
    });
  }
  if (needSwitchAtBoot) { window.__AMG_OTA_REDIRECT = true; try { window.stop(); } catch (e) { /* bỏ qua */ } splashNote('Đang mở phiên bản mới nhất…'); }
  init().then(function () { loopChecks(); }).catch(function (e) {
    // Mọi lỗi lúc khởi động OTA → xoá bản OTA khỏi trạng thái và dùng bản trong APK (luôn chạy được)
    try { console.error('OTA khởi động lỗi:', e); } catch (x) { /* bỏ qua */ }
    if (needSwitchAtBoot) { var s = readJson(STATE_KEY); if (s) { s.active = null; s.staged = null; try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (x) { /* bỏ qua */ } } location.reload(); }
  });
})();
