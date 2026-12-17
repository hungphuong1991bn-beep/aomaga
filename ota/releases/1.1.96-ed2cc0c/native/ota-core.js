/* AOMAGA MES — LÕI CẬP NHẬT TỪ XA (OTA), dùng chung cho Windows (Electron), Android (Capacitor) và kiểm thử.
   Không phụ thuộc nền tảng: mọi thao tác hệ thống (mạng, ghi tệp, băm, kiểm tra chữ ký, lưu trạng thái) do "bộ chuyển đổi" (platform) truyền vào.

   MÔ HÌNH TIN CẬY
   - Gốc tin cậy là KHOÁ CÔNG KHAI ECDSA P-256 nhúng trong bộ cài EXE/APK (ota/ota-public-key.pem). Khoá riêng chỉ nằm trong GitHub Secret OTA_SIGNING_KEY.
   - channels/<kênh>.json  (con trỏ phiên bản, có số thứ tự seq tăng dần) + channels/<kênh>.sig
   - releases/<id>/release.json (danh sách tệp + SHA-256) + release.sig
   - Con trỏ ràng buộc SHA-256 của release.json → không thể tráo nội dung. Mỗi tệp được kiểm SHA-256 trước khi dùng.
   - Chống phát lại bản cũ: từ chối con trỏ có seq nhỏ hơn seq đã chấp nhận. Quay lại phiên bản = con trỏ MỚI (seq lớn hơn) trỏ về bản cũ.
   - Không bao giờ chuyển sang bản chưa tải đủ + kiểm xong. Bản lỗi khi khởi động bị cách ly và tự quay về bản tốt trước đó (hoặc bản đóng gói sẵn trong bộ cài).

   Bộ chuyển đổi (platform) cần có:
     kind:'electron'|'android', shellVersion:'x.y.z', baseUrl:'https://.../ota/' (kết thúc bằng /), now():ms
     fetchBytes(url) -> Promise<Uint8Array>   (ném lỗi nếu không phải 2xx; không dùng cache)
     sha256Hex(bytes) -> Promise<string>
     verifySig(bytes, sigBytes) -> Promise<boolean>
     state.load() -> Promise<object|null>, state.save(obj) -> Promise
     store: { begin(stageId), writeFile(stageId, rel, bytes), copyFile(fromRelId, stageId, rel) -> Promise<bool>,
              commit(stageId, relId) -> Promise, abort(stageId), has(relId) -> Promise<bool>, remove(relId), list() -> Promise<string[]> }
     baseline (tuỳ chọn): { manifest, read(rel) -> Promise<Uint8Array|null> }  — bản đóng gói sẵn, dùng để chỉ tải phần khác biệt lần đầu. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AmgOtaCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA = 1;
  var APP_ID = 'aomaga-mes';
  var MAX_ATTEMPTS = 2;         // số lần được thử khởi động một bản chưa xác nhận khoẻ
  var KEEP_RELEASES = 2;        // giữ bản đang chạy + 1 bản tốt trước đó
  var MAX_FILE = 40 * 1024 * 1024, MAX_TOTAL = 150 * 1024 * 1024, MAX_FILES = 1500;
  var CHANNELS = { stable: 1, staging: 1 };

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function utf8(bytes) { return new TextDecoder('utf-8').decode(bytes); }
  function b64ToBytes(s) {
    s = String(s).replace(/\s+/g, '');
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(s, 'base64'));
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function isHex64(h) { return typeof h === 'string' && /^[0-9a-f]{64}$/.test(h); }
  function isSemver(v) { return typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v); }
  function cmpVer(a, b) {
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; }
    return 0;
  }
  // Đường dẫn tương đối an toàn: không "..", không bắt đầu bằng "/", không "\", không ký tự điều khiển, không ổ đĩa
  function safeRel(p) {
    if (typeof p !== 'string' || !p || p.length > 200) return false;
    if (p[0] === '/' || p.indexOf('\\') >= 0 || p.indexOf(':') >= 0 || /[\u0000-\u001f]/.test(p)) return false;
    var parts = p.split('/');
    for (var i = 0; i < parts.length; i++) if (!parts[i] || parts[i] === '.' || parts[i] === '..') return false;
    return true;
  }
  function relIdOf(releasePath) { // "releases/1.2.0-abc1234" -> "1.2.0-abc1234"
    var m = /^releases\/([A-Za-z0-9._+-]{1,80})$/.exec(releasePath || '');
    return m && m[1] !== '.' && m[1] !== '..' ? m[1] : null;
  }

  /* ---------- Kiểm tra tài liệu đã ký ---------- */
  function validatePointer(p, channel) {
    if (!p || typeof p !== 'object') throw err('BAD_POINTER', 'Con trỏ phiên bản không hợp lệ');
    if (p.schema !== SCHEMA || p.app !== APP_ID) throw err('BAD_POINTER', 'Sai định dạng/ứng dụng');
    if (p.channel !== channel) throw err('BAD_POINTER', 'Sai kênh phát hành');
    if (!(Number.isInteger(p.seq) && p.seq > 0)) throw err('BAD_POINTER', 'Thiếu seq');
    if (!isSemver(p.version)) throw err('BAD_POINTER', 'Sai số phiên bản');
    if (!relIdOf(p.release)) throw err('BAD_POINTER', 'Sai đường dẫn bản phát hành');
    if (!isHex64(p.manifestSha256)) throw err('BAD_POINTER', 'Thiếu SHA-256 của manifest');
    return p;
  }
  function validateManifest(m, pointer) {
    if (!m || typeof m !== 'object') throw err('BAD_MANIFEST', 'Manifest không hợp lệ');
    if (m.schema !== SCHEMA || m.app !== APP_ID) throw err('BAD_MANIFEST', 'Sai định dạng/ứng dụng');
    if (!isSemver(m.version) || (pointer && m.version !== pointer.version)) throw err('BAD_MANIFEST', 'Số phiên bản không khớp con trỏ');
    if (typeof m.id !== 'string' || relIdOf('releases/' + m.id) !== m.id) throw err('BAD_MANIFEST', 'Sai mã bản phát hành');
    if (pointer && 'releases/' + m.id !== pointer.release) throw err('BAD_MANIFEST', 'Mã bản phát hành không khớp con trỏ');
    if (!Array.isArray(m.files) || !m.files.length || m.files.length > MAX_FILES) throw err('BAD_MANIFEST', 'Danh sách tệp không hợp lệ');
    var seen = {}, total = 0;
    m.files.forEach(function (f) {
      if (!f || !safeRel(f.p) || !isHex64(f.h) || !(Number.isInteger(f.s) && f.s >= 0 && f.s <= MAX_FILE)) throw err('BAD_MANIFEST', 'Tệp không hợp lệ: ' + (f && f.p));
      if (seen[f.p]) throw err('BAD_MANIFEST', 'Tệp trùng: ' + f.p);
      seen[f.p] = 1; total += f.s;
    });
    if (total > MAX_TOTAL) throw err('BAD_MANIFEST', 'Tổng dung lượng vượt giới hạn');
    if (!seen['index.html']) throw err('BAD_MANIFEST', 'Thiếu index.html');
    if (!Number.isInteger(m.dataSchema) || m.dataSchema < 1) throw err('BAD_MANIFEST', 'Thiếu dataSchema');
    return m;
  }

  function freshState() {
    return { v: 1, channel: 'stable', lastSeq: {}, maxDataSchema: 1, active: null, staged: null, prev: [], quarantined: {}, history: [], lastCheck: 0, lastError: '', notice: '' };
  }
  function normalizeState(s) {
    var d = freshState();
    if (!s || typeof s !== 'object' || s.v !== 1) return d;
    Object.keys(d).forEach(function (k) { if (s[k] !== undefined && s[k] !== null) d[k] = s[k]; });
    if (!CHANNELS[d.channel]) d.channel = 'stable';
    if (!Array.isArray(d.prev)) d.prev = [];
    if (!Array.isArray(d.history)) d.history = [];
    return d;
  }

  function createEngine(P) {
    var st = freshState();
    var busy = false;
    var listeners = [];

    function emit(type, extra) { listeners.slice().forEach(function (f) { try { f(Object.assign({ type: type }, extra || {})); } catch (e) { /* bỏ qua */ } }); }
    function hist(type, version, note) {
      st.history.unshift({ ts: P.now(), type: type, version: version || '', note: note || '' });
      if (st.history.length > 40) st.history.length = 40;
    }
    async function save() { await P.state.save(st); }
    async function load() { st = normalizeState(await P.state.load()); return st; }

    async function fetchSigned(relPath, sigPath) {
      var url = P.baseUrl + relPath, sigUrl = P.baseUrl + sigPath;
      var res = await Promise.all([P.fetchBytes(url), P.fetchBytes(sigUrl)]);
      var ok = await P.verifySig(res[0], res[1]);
      if (!ok) throw err('BAD_SIGNATURE', 'Chữ ký không hợp lệ: ' + relPath);
      var json;
      try { json = JSON.parse(utf8(res[0])); } catch (e) { throw err('BAD_JSON', 'Tệp không phải JSON: ' + relPath); }
      return { bytes: res[0], json: json };
    }

    function identity() { // phiên bản đang chạy
      if (st.active) return { id: st.active.id, version: st.active.version, source: 'ota' };
      var b = P.bundled || {};
      return { id: b.id || 'bundled', version: b.version || '0.0.0', source: 'bundled' };
    }

    /* ---- 1) Kiểm tra con trỏ phiên bản ---- */
    async function check() {
      var channel = st.channel;
      var r = await fetchSigned('channels/' + channel + '.json', 'channels/' + channel + '.sig');
      var ptr = validatePointer(r.json, channel);
      var lastSeq = st.lastSeq[channel] || 0;
      if (ptr.seq < lastSeq) { hist('reject', ptr.version, 'Con trỏ cũ hơn đã chấp nhận (seq ' + ptr.seq + ' < ' + lastSeq + ')'); await save(); return { status: 'rejected-replay', pointer: ptr }; }
      st.lastCheck = P.now(); st.lastError = '';
      var cur = identity(), relId = relIdOf(ptr.release);
      var already = relId === cur.id || (st.staged && st.staged.id === relId);
      if (ptr.minShell && ptr.minShell[P.kind] && cmpVer(P.shellVersion, ptr.minShell[P.kind]) < 0) {
        st.notice = 'shell-too-old'; await save();
        return { status: 'shell-too-old', pointer: ptr, need: ptr.minShell[P.kind] };
      }
      if (st.notice === 'shell-too-old') st.notice = '';
      if (st.quarantined[relId]) { await save(); return { status: 'quarantined', pointer: ptr }; }
      await save();
      return { status: already ? 'up-to-date' : 'available', pointer: ptr, latest: { id: relId, version: ptr.version, seq: ptr.seq } };
    }

    /* ---- 2) Tải + kiểm tra + đặt vào kho (chưa kích hoạt) ---- */
    async function download(ptr) {
      var relId = relIdOf(ptr.release), stageId = 'stg_' + relId + '_' + P.now().toString(36);
      var r = await fetchSigned(ptr.release + '/release.json', ptr.release + '/release.sig');
      var sha = await P.sha256Hex(r.bytes);
      if (sha !== ptr.manifestSha256) throw err('BIND_MISMATCH', 'Manifest không khớp con trỏ (bị tráo?)');
      var m = validateManifest(r.json, ptr);
      if (m.minShell && m.minShell[P.kind] && cmpVer(P.shellVersion, m.minShell[P.kind]) < 0) throw err('SHELL_TOO_OLD', 'Cần cài bản ' + (P.kind === 'android' ? 'APK' : 'EXE') + ' mới (>= ' + m.minShell[P.kind] + ')');
      if (m.dataSchema < st.maxDataSchema) throw err('SCHEMA_DOWNGRADE', 'Bản này dùng cấu trúc dữ liệu cũ hơn (' + m.dataSchema + ' < ' + st.maxDataSchema + ') — từ chối để bảo vệ dữ liệu');
      if (await P.store.has(relId)) return { id: relId, manifest: m, downloaded: 0, reused: m.files.length, bytes: 0, already: true };

      // Nguồn dùng lại: bản đang chạy (OTA) và bản đóng gói sẵn
      var baseMaps = [];
      if (st.active) baseMaps.push({ kind: 'rel', id: st.active.id, map: st.active.files || {} });
      var downloaded = 0, reused = 0, bytes = 0;
      await P.store.begin(stageId);
      try {
        for (var i = 0; i < m.files.length; i++) {
          var f = m.files[i], done = false;
          for (var j = 0; j < baseMaps.length && !done; j++) {
            if (baseMaps[j].map[f.p] === f.h && await P.store.copyFile(baseMaps[j].id, stageId, f.p)) { done = true; reused++; }
          }
          if (!done && P.baseline && P.baseline.manifest && P.baseline.read) {
            var bf = (P.baseline.manifest.files || []).filter(function (x) { return x.p === f.p && x.h === f.h; })[0];
            if (bf) { var bb = await P.baseline.read(f.p); if (bb && (await P.sha256Hex(bb)) === f.h) { await P.store.writeFile(stageId, f.p, bb); done = true; reused++; } }
          }
          if (!done) {
            var data = await P.fetchBytes(P.baseUrl + ptr.release + '/' + f.p.split('/').map(encodeURIComponent).join('/'));
            if (data.length !== f.s) throw err('SIZE_MISMATCH', 'Sai kích thước: ' + f.p);
            if ((await P.sha256Hex(data)) !== f.h) throw err('HASH_MISMATCH', 'Sai SHA-256: ' + f.p);
            await P.store.writeFile(stageId, f.p, data);
            downloaded++; bytes += data.length;
            emit('progress', { done: i + 1, total: m.files.length });
          }
        }
        await P.store.writeFile(stageId, 'release.json', r.bytes);
        var sigBytes = await P.fetchBytes(P.baseUrl + ptr.release + '/release.sig');
        await P.store.writeFile(stageId, 'release.sig', sigBytes);
        await P.store.commit(stageId, relId);
      } catch (e) { try { await P.store.abort(stageId); } catch (e2) { /* bỏ qua */ } throw e; }
      return { id: relId, manifest: m, downloaded: downloaded, reused: reused, bytes: bytes };
    }

    function filesMap(m) { var o = {}; m.files.forEach(function (f) { o[f.p] = f.h; }); return o; }

    /* ---- 3) Kiểm tra rồi tải rồi "đặt chờ" (staged) — chưa đổi phiên bản đang chạy ---- */
    async function checkAndStage() {
      if (busy) return { status: 'busy' };
      busy = true;
      try {
        var c = await check();
        if (c.status !== 'available') { emit('state'); return c; }
        emit('downloading', { version: c.pointer.version });
        var d = await download(c.pointer);
        st.staged = { id: d.id, version: c.pointer.version, seq: c.pointer.seq, build: d.manifest.build || 0, notes: d.manifest.notes || [], dataSchema: d.manifest.dataSchema, files: filesMap(d.manifest), releasedAt: d.manifest.builtAt || '', stagedAt: P.now(), reason: c.pointer.reason || 'deploy' };
        st.lastSeq[st.channel] = Math.max(st.lastSeq[st.channel] || 0, c.pointer.seq);
        hist('staged', c.pointer.version, 'Đã tải ' + d.downloaded + ' tệp, dùng lại ' + d.reused + ' (' + d.bytes + ' byte)');
        await save();
        emit('staged', { version: c.pointer.version });
        return { status: 'staged', staged: st.staged, stats: d };
      } catch (e) {
        st.lastError = (e && e.message) || String(e);
        hist('error', '', st.lastError);
        try { await save(); } catch (e2) { /* bỏ qua */ }
        emit('error', { message: st.lastError, code: e && e.code });
        return { status: 'error', error: st.lastError, code: e && e.code };
      } finally { busy = false; }
    }

    /* ---- 4) Kích hoạt bản đã đặt chờ (chỉ gọi khi an toàn: không còn dữ liệu chưa gửi/hộp thoại nhập liệu) ---- */
    async function activateStaged() {
      if (!st.staged) return { status: 'none' };
      var s = st.staged;
      if (!(await P.store.has(s.id))) { st.staged = null; hist('error', s.version, 'Bản chờ đã mất khỏi kho'); await save(); return { status: 'missing' }; }
      if (st.active) { st.prev.unshift({ id: st.active.id, version: st.active.version, seq: st.active.seq, build: st.active.build, dataSchema: st.active.dataSchema, files: st.active.files }); }
      st.prev = st.prev.filter(function (p) { return p.id !== s.id; }).slice(0, KEEP_RELEASES - 1);
      st.active = { id: s.id, version: s.version, seq: s.seq, build: s.build, dataSchema: s.dataSchema, files: s.files, notes: s.notes, releasedAt: s.releasedAt, activatedAt: P.now(), healthy: false, attempts: 0, reason: s.reason };
      st.maxDataSchema = Math.max(st.maxDataSchema, s.dataSchema || 1);
      st.staged = null;
      hist('activate', s.version, s.reason === 'rollback' ? 'Quay lại theo lệnh phát hành' : 'Chuyển sang phiên bản mới');
      await save();
      emit('state');
      return { status: 'activated', active: st.active };
    }

    /* ---- 5) Khởi động: chọn bản sẽ chạy; tự cách ly bản lỗi ---- */
    async function resolveBoot() {
      var changed = false;
      if (st.active && !st.active.healthy) {
        if ((st.active.attempts || 0) >= MAX_ATTEMPTS) { await quarantineActive('Không khởi động thành công sau ' + MAX_ATTEMPTS + ' lần'); changed = true; }
        else { st.active.attempts = (st.active.attempts || 0) + 1; changed = true; }
      }
      if (st.active && !(await P.store.has(st.active.id))) { await quarantineActive('Thiếu tệp bản phát hành trong kho'); changed = true; }
      if (st.active && P.verifyInstalled) {
        var v = await P.verifyInstalled(st.active.id, st.active.files);
        if (!v.ok) { await quarantineActive('Tệp bị hỏng/bị sửa: ' + v.bad); changed = true; }
      }
      if (changed) await save();
      return { serve: st.active ? st.active.id : null, active: st.active };
    }

    async function quarantineActive(reason) {
      var bad = st.active; if (!bad) return;
      st.quarantined[bad.id] = { reason: reason, ts: P.now(), version: bad.version };
      hist('rollback', bad.version, 'Tự quay lại: ' + reason);
      var back = null;
      while (st.prev.length && !back) { var c = st.prev.shift(); if (!st.quarantined[c.id] && await P.store.has(c.id)) back = c; }
      st.active = back ? Object.assign({}, back, { activatedAt: P.now(), healthy: true, attempts: 0 }) : null; // bản tốt trước đó đã từng chạy khoẻ
      // Tránh đuổi theo con trỏ cũ: chấp nhận seq hiện tại là đã xử lý; bản bị cách ly sẽ không được tải lại
    }

    async function confirmHealthy() {
      if (!st.active || st.active.healthy) return { status: 'ok' };
      st.active.healthy = true; st.active.attempts = 0;
      hist('healthy', st.active.version, 'Đã chạy ổn định');
      await save();
      await gc();
      emit('state');
      return { status: 'ok' };
    }

    /* Quay lại cục bộ (nút trên thiết bị hoặc tự động khi phiên bản mới lỗi lúc chạy) */
    async function rollbackLocal(reason) {
      if (!st.active) return { status: 'already-bundled' };
      await quarantineActive(reason || 'Quay lại thủ công');
      await save(); emit('state');
      return { status: 'rolled-back', active: st.active };
    }

    async function gc() {
      var keep = {};
      if (st.active) keep[st.active.id] = 1;
      st.prev.forEach(function (p) { keep[p.id] = 1; });
      if (st.staged) keep[st.staged.id] = 1;
      var all = await P.store.list();
      for (var i = 0; i < all.length; i++) if (!keep[all[i]]) { try { await P.store.remove(all[i]); } catch (e) { /* bỏ qua */ } }
    }

    async function setChannel(ch) {
      if (!CHANNELS[ch]) throw err('BAD_CHANNEL', 'Kênh không hợp lệ');
      if (st.channel === ch) return;
      st.channel = ch; st.staged = null; hist('channel', '', 'Đổi kênh sang ' + ch);
      await save(); emit('state');
    }

    function publicState() {
      var cur = identity();
      return {
        kind: P.kind, shellVersion: P.shellVersion, channel: st.channel, current: cur,
        active: st.active ? { id: st.active.id, version: st.active.version, build: st.active.build, seq: st.active.seq, notes: st.active.notes || [], releasedAt: st.active.releasedAt || '', activatedAt: st.active.activatedAt, healthy: !!st.active.healthy } : null,
        bundled: P.bundled || null,
        staged: st.staged ? { id: st.staged.id, version: st.staged.version, build: st.staged.build, notes: st.staged.notes || [], releasedAt: st.staged.releasedAt || '', reason: st.staged.reason } : null,
        prev: st.prev.map(function (p) { return { id: p.id, version: p.version }; }),
        quarantined: Object.keys(st.quarantined).map(function (k) { return { id: k, version: st.quarantined[k].version, reason: st.quarantined[k].reason, ts: st.quarantined[k].ts }; }),
        history: st.history.slice(0, 30), lastCheck: st.lastCheck, lastError: st.lastError, notice: st.notice, lastSeq: st.lastSeq[st.channel] || 0
      };
    }

    return {
      load: load, save: save, check: check, download: download, checkAndStage: checkAndStage, activateStaged: activateStaged,
      resolveBoot: resolveBoot, confirmHealthy: confirmHealthy, rollbackLocal: rollbackLocal, setChannel: setChannel, gc: gc,
      publicState: publicState, getState: function () { return st; }, on: function (f) { listeners.push(f); }, identity: identity
    };
  }

  return {
    SCHEMA: SCHEMA, APP_ID: APP_ID, MAX_ATTEMPTS: MAX_ATTEMPTS, CHANNELS: CHANNELS,
    cmpVer: cmpVer, safeRel: safeRel, relIdOf: relIdOf, isHex64: isHex64, isSemver: isSemver,
    b64ToBytes: b64ToBytes, bytesToB64: bytesToB64, utf8: utf8,
    validatePointer: validatePointer, validateManifest: validateManifest, normalizeState: normalizeState,
    createEngine: createEngine
  };
});
