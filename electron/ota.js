'use strict';
/* AOMAGA MES (Windows) — quản lý cập nhật giao diện từ xa trong tiến trình chính.
   - Giao diện vẫn được nạp qua app://aomaga/ (origin KHÔNG đổi ⇒ localStorage: bộ nhớ đệm + hàng đợi ghi + thiết lập người dùng được giữ nguyên).
     Thư mục phục vụ = bản OTA đang chạy (userData/ota/releases/<id>) hoặc, nếu chưa có/đang lỗi, bản đóng gói sẵn www/.
   - Chỉ phục vụ đúng các tệp nằm trong manifest đã ký; mỗi lần khởi động kiểm lại SHA-256 toàn bộ bản đang chạy.
   - Tải ngầm → kiểm tra chữ ký/SHA-256 → "đặt chờ". Chỉ ĐỔI bản khi an toàn (không còn thay đổi chưa gửi, không mở hộp thoại nhập liệu) hoặc ở lần mở ứng dụng kế tiếp.
   - Bản mới không xác nhận "khoẻ" (giao diện không dựng được) → tự cách ly và quay về bản tốt trước đó.
   - Khoá công khai + địa chỉ máy chủ lấy từ www/ đóng gói trong bộ cài (gốc tin cậy), KHÔNG lấy từ bản tải về. */
const path = require('path');
const fs = require('fs');
const Core = require('../ota/ota-core');
const { createNodePlatform } = require('../ota/node-platform');

const CHECK_EVERY_MS = 10 * 60 * 1000;   // kiểm tra định kỳ khi ứng dụng đang chạy
const HEALTH_TIMEOUT_MS = (!require('electron').app.isPackaged && parseInt(process.env.AMG_OTA_HEALTH_MS || '', 10)) || 60 * 1000; // bản mới phải báo "khoẻ" trong 60 giây (chỉ bản dev mới chỉnh được)

function readBundledConfig(www) {
  try {
    const t = fs.readFileSync(path.join(www, 'native', 'ota-config.js'), 'utf8');
    const m = /window\.AMG_OTA_CONFIG\s*=\s*(\{.*\});/.exec(t);
    return m ? JSON.parse(m[1]) : null;
  } catch (e) { return null; }
}
const spkiToPem = b64 => '-----BEGIN PUBLIC KEY-----\n' + (b64.match(/.{1,64}/g) || []).join('\n') + '\n-----END PUBLIC KEY-----\n';

function createOta(o) {
  const { app, net, www, log } = o;
  const cfg = readBundledConfig(www);
  const env = process.env, dev = !app.isPackaged;
  const baseUrl = (dev && env.AMG_OTA_BASE_URL) || (cfg && cfg.baseUrl) || '';
  const enabled = !!(cfg && cfg.publicKeySpki && baseUrl && (/^https:\/\//.test(baseUrl) || (dev && env.AMG_OTA_ALLOW_INSECURE === '1')));
  const self = { enabled, baseUrl, cfg, engine: null, platform: null };
  if (!enabled) {
    log('info', 'OTA tắt: ' + (!cfg ? 'không đọc được cấu hình trong www/' : !cfg.publicKeySpki ? 'thiếu khoá công khai' : !baseUrl ? 'thiếu baseUrl' : 'baseUrl không phải HTTPS'));
    self.rootDir = () => www; self.allowed = () => null; self.state = () => ({ enabled: false });
    self.init = async () => { }; self.start = () => { }; self.check = async () => ({ status: 'disabled' }); self.apply = async () => ({ status: 'disabled' });
    self.rollback = async () => ({ status: 'disabled' }); self.healthy = async () => ({ status: 'ok' }); self.setChannel = async () => { }; self.onEvent = () => { };
    return self;
  }

  const netFetch = async url => {
    const r = await net.fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(60000) });
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return new Uint8Array(await r.arrayBuffer());
  };
  const platform = createNodePlatform({
    dir: path.join(app.getPath('userData'), 'ota'), baseUrl, publicKeyPem: spkiToPem(cfg.publicKeySpki), allowInsecure: dev && env.AMG_OTA_ALLOW_INSECURE === '1',
    shellVersion: app.getVersion(), bundled: { id: cfg.app.id, version: cfg.app.version }, bundledDir: www, fetchBytes: netFetch
  });
  const engine = Core.createEngine(platform);
  self.engine = engine; self.platform = platform;
  const listeners = [];
  let healthTimer = null, checkTimer = null, activeFiles = null, activeDir = null, booting = false;

  function emit(type, extra) { const s = self.state(); listeners.forEach(f => { try { f(Object.assign({ type }, extra || {}), s); } catch (e) { /* bỏ qua */ } }); }
  self.onEvent = f => listeners.push(f);
  engine.on(ev => { if (ev.type === 'error') log('upd-warn', 'OTA: ' + ev.message); emit(ev.type, ev); });

  function refreshServing() {
    const st = engine.getState();
    if (st.active) { activeDir = platform.releaseDir(st.active.id); activeFiles = st.active.files || {}; }
    else { activeDir = null; activeFiles = null; }
  }
  self.rootDir = () => activeDir || www;
  self.allowed = rel => (activeFiles ? Object.prototype.hasOwnProperty.call(activeFiles, rel) : null); // null = bản đóng gói sẵn (không lọc)

  self.state = () => Object.assign({ enabled: true, baseUrl }, engine.publicState(), { booting });

  self.init = async () => {
    await engine.load();
    const st0 = engine.getState();
    if (st0.staged) { // mở ứng dụng = điểm an toàn (chưa có giao diện nào đang nhập liệu) → áp dụng bản đã tải xong
      try { log('info', 'Áp dụng bản đã đặt chờ ' + st0.staged.version); await engine.activateStaged(); } catch (e) { log('error', 'activateStaged: ' + e.message); }
    }
    const b = await engine.resolveBoot();
    refreshServing();
    booting = !!(b.active && !b.active.healthy);
    log('info', b.serve ? `Chạy bản OTA ${b.serve}` : 'Chạy bản đóng gói sẵn');
    if (booting) armHealthWatch();
  };

  function armHealthWatch() {
    clearTimeout(healthTimer);
    healthTimer = setTimeout(async () => { if (booting) { log('error', 'Bản mới không báo khoẻ sau ' + HEALTH_TIMEOUT_MS / 1000 + ' giây → quay lại'); await failBoot('Không báo khoẻ trong ' + HEALTH_TIMEOUT_MS / 1000 + ' giây'); } }, HEALTH_TIMEOUT_MS);
    if (healthTimer.unref) healthTimer.unref();
  }
  async function failBoot(reason) {
    if (!booting) return;
    clearTimeout(healthTimer); booting = false;
    await engine.rollbackLocal(reason); refreshServing();
    const w = o.getWin(); if (w && !w.isDestroyed()) w.webContents.reloadIgnoringCache();
    emit('rolled-back', { reason });
  }
  self.failBoot = failBoot;

  self.healthy = async () => { if (!booting) return { status: 'ok' }; clearTimeout(healthTimer); booting = false; await engine.confirmHealthy(); emit('healthy'); return { status: 'ok' }; };

  self.check = async () => {
    const r = await engine.checkAndStage();
    emit('checked', { result: r.status });
    return Object.assign({ status: r.status }, { state: self.state() });
  };

  self.apply = async (opts) => {
    opts = opts || {};
    const st = engine.getState();
    if (!st.staged) return { status: 'none', state: self.state() };
    if (!opts.force) {
      const info = await o.pendingInfo();
      if (info.pending || info.modal) return { status: 'unsafe', pending: info.pending, modal: info.modal, state: self.state() };
    }
    const r = await engine.activateStaged();
    if (r.status !== 'activated') return { status: r.status, state: self.state() };
    refreshServing(); booting = true; armHealthWatch();
    const w = o.getWin(); if (w && !w.isDestroyed()) w.webContents.reloadIgnoringCache();
    emit('applied', { version: r.active.version });
    return { status: 'applied', state: self.state() };
  };

  self.rollback = async (reason) => {
    const r = await engine.rollbackLocal(reason || 'Quản trị viên quay lại phiên bản trước');
    refreshServing(); booting = false; clearTimeout(healthTimer);
    const w = o.getWin(); if (w && !w.isDestroyed()) w.webContents.reloadIgnoringCache();
    emit('rolled-back', { reason });
    return Object.assign({ status: r.status }, { state: self.state() });
  };

  self.setChannel = async ch => { await engine.setChannel(ch); emit('state'); };

  self.start = () => {
    const delay = parseInt(env.AMG_OTA_FIRST_CHECK_MS || '', 10) || 15000;
    const tick = () => self.check().catch(e => log('warn', 'OTA check: ' + e.message));
    setTimeout(tick, dev ? delay : 15000);
    checkTimer = setInterval(tick, dev && env.AMG_OTA_INTERVAL_MS ? parseInt(env.AMG_OTA_INTERVAL_MS, 10) : CHECK_EVERY_MS);
    if (checkTimer.unref) checkTimer.unref();
  };
  return self;
}
module.exports = { createOta, readBundledConfig };
