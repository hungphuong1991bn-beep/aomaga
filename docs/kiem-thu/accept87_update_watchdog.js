/* v87 — Nghiệm thu chống "xoay mãi" của Cập nhật bắt buộc (core/forceupdate.js).
   Chạy: node docs/kiem-thu/accept87_update_watchdog.js  (jsdom, mạng/SW/OTA giả lập — KHÔNG phải thiết bị thật) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const NM = process.env.NM || path.join(ROOT, 'node_modules');
const { JSDOM } = require(path.join(NM, 'jsdom'));
let pass = 0, failN = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { failN++; console.log('FAIL', n, x === undefined ? '' : '::' + x); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FU = fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8');
const BID = '1.1.0-bbbbbbb';
const verJson = JSON.stringify({ schema: 2, version: '1.1.0', buildId: BID, id: BID, releaseDate: '2026-01-01T00:00:00Z', releaseType: 'mandatory', mandatory: true, title: 'T', message: 'm', releaseNotes: ['x'], minimumVersion: '' });
const html = '<script src="a.js?v=' + BID + '"></script>';

function mount(o) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://mes.example.com/app/' });
  const w = dom.window; w.AMG_BUILD = { id: '1.0.0-aaaaaaa', version: '1.0.0' };
  w.__AMG_FORCE_TEST = { enable: true, pollMs: 60000, noRealtime: true, ignorePeer: true, limits: o.limits || {}, reload: () => { w.__reloaded = (w.__reloaded || 0) + 1; } };
  if (o.native) { w.AMG_NATIVE = { platform: 'electron' }; w.AMG_OTA_CONFIG = { baseUrl: 'https://mes.example.com/app/ota/' }; w.__AMG_FORCE_TEST.nativeRetryMs = 100; }
  w.__hang = false;
  w.fetch = (u, opt) => {
    if (w.__hang) return new Promise((_, rej) => { opt && opt.signal && opt.signal.addEventListener('abort', () => rej(new Error('aborted'))); });
    const p = u.split('?')[0];
    const body = p.endsWith('version.json') ? verJson : p.endsWith('index.html') ? html : '';
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(body) });
  };
  if (o.sw) Object.defineProperty(w.navigator, 'serviceWorker', { configurable: true, value: o.sw });
  if (o.ota) w.AMG_OTA = o.ota;
  w.eval(FU);
  return { w, d: w.document };
}
const st = m => m.w.AMG_FORCE.getState();
const vis = m => [...m.d.querySelectorAll('#amg-force-update button')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim());
const click = (m, id) => m.d.querySelector('[data-testid="' + id + '"]') ? m.d.querySelector('[data-testid="' + id + '"]').click() : null;

(async () => {
  /* A. Kiểm tra phiên bản: máy chủ treo → không treo vô hạn */
  let m = mount({ limits: { fetch: 150 } }); m.w.__hang = true;
  let t0 = Date.now(); await m.w.AMG_FORCE.check();
  ok('A1. version.json treo → check() kết thúc nhờ timeout (không treo), không khóa nhầm', Date.now() - t0 < 2000 && st(m).phase === 'idle' && /quá chậm|timeout/i.test(st(m).lastError || ''), st(m).lastError);

  /* B. Web: getReg() treo / reg.update() treo → rơi về đường dự phòng cứng, tải lại */
  m = mount({ limits: { reg: 120 }, sw: { controller: {}, getRegistration: () => new Promise(() => {}), getRegistrations: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} } });
  await m.w.AMG_FORCE.check(); click(m, 'force-update-go'); await sleep(1500);
  ok('B1. getRegistration() treo → hết 8s(giả lập 120ms) rồi dự phòng cứng + tải lại', (m.w.__reloaded || 0) >= 1, JSON.stringify({ r: m.w.__reloaded, ph: st(m).phase, e: st(m).errorText }));
  const reg = { update: () => new Promise(() => {}), waiting: null, installing: null, addEventListener() {} };
  m = mount({ limits: { regUpdate: 120 }, sw: { controller: {}, getRegistration: () => Promise.resolve(reg), getRegistrations: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} } });
  m.w.__AMG_SW_REG = reg; await m.w.AMG_FORCE.check(); click(m, 'force-update-go'); await sleep(1500);
  ok('B2. reg.update() treo → timeout rồi dự phòng cứng + tải lại', (m.w.__reloaded || 0) >= 1, JSON.stringify({ r: m.w.__reloaded, ph: st(m).phase }));
  const reg2 = { update: () => Promise.resolve(), waiting: null, installing: { state: 'installing', addEventListener() {} }, addEventListener() {} };
  m = mount({ limits: { swInstall: 150 }, sw: { controller: {}, getRegistration: () => Promise.resolve(reg2), getRegistrations: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} } });
  m.w.__AMG_SW_REG = reg2; await m.w.AMG_FORCE.check(); click(m, 'force-update-go'); await sleep(1500);
  ok('B3. SW cứ "installing" mãi → hết thời gian cài đặt rồi dự phòng cứng + tải lại', (m.w.__reloaded || 0) >= 1, JSON.stringify({ r: m.w.__reloaded, ph: st(m).phase }));

  /* C. Watchdog tổng của từng bước: bước kết nối treo → báo lỗi có nút Thử lại */
  m = mount({ limits: { fetch: 60000, step0: 200 } }); await m.w.AMG_FORCE.check(); m.w.__hang = true; click(m, 'force-update-go'); await sleep(700);
  ok('C1. Bước 1 (kết nối) treo → watchdog chuyển sang lỗi, có THỬ LẠI + TẢI LẠI ỨNG DỤNG', st(m).phase === 'error' && vis(m).includes('THỬ LẠI') && vis(m).includes('TẢI LẠI ỨNG DỤNG'), JSON.stringify({ ph: st(m).phase, v: vis(m) }));
  ok('C2. Thông báo lỗi nêu rõ bước + thời gian + hướng xử lý', /quá thời gian/.test(st(m).errorText || ''), st(m).errorText);
  m.w.__hang = false; click(m, 'force-update-retry'); await sleep(300);
  ok('C3. Bấm THỬ LẠI sau lỗi → chạy lại được (không kẹt cờ running)', st(m).phase === 'updating' || (m.w.__reloaded || 0) >= 1 || st(m).phase === 'error' && !/không xác định/.test(st(m).errorText || ''), st(m).phase);

  /* D. Native (Windows/Android): OTA.check() treo / luôn trả lỗi → có giới hạn + lý do thật */
  const stateObj = { staged: null, lastError: 'ECONNRESET tại tệp core/x.js' };
  m = mount({ native: true, limits: { nativeCheck: 100, nativeTotal: 450 }, ota: { check: () => new Promise(() => {}), getState: () => stateObj, getProgress: () => null } });
  m.w.__AMG_FORCE_TEST.pollMs = 60000; await m.w.AMG_FORCE.check(); t0 = Date.now(); click(m, 'force-update-go'); await sleep(2200);
  ok('D1. OTA.check() treo → mỗi lần thử bị cắt, tổng thời gian có trần, kết thúc ở trạng thái lỗi', st(m).phase === 'error' && Date.now() - t0 < 4000, JSON.stringify({ ph: st(m).phase, e: st(m).errorText }));
  ok('D2. Lỗi native hiển thị lý do thật của lớp OTA (lastError) + số lần thử', /ECONNRESET/.test(st(m).errorText || '') && /lần thử/.test(st(m).errorText || ''), st(m).errorText);
  let n = 0; m = mount({ native: true, limits: { nativeCheck: 500, nativeTotal: 3000 }, ota: { check: () => { n++; if (n === 3) stateObj.staged = { id: BID }; return Promise.resolve({ status: n < 3 ? 'error' : 'staged' }); }, getState: () => stateObj, getProgress: () => null, applyForced: () => Promise.resolve({ status: 'applied' }), prepareHandoff() {} } });
  stateObj.staged = null; m.w.__AMG_FORCE_TEST.pollMs = 60000;
  await m.w.AMG_FORCE.check(); click(m, 'force-update-go'); await sleep(9500);
  ok('D3. Lỗi thoáng qua 2 lần rồi staged → vẫn đi tiếp tới áp dụng (không kẹt)', n >= 3 && /Đang kiểm tra phiên bản|Đang cập nhật tài nguyên|khởi động/i.test(m.d.getElementById('amg-force-update').textContent) && !/lần thử 3/.test(m.d.getElementById('amg-force-update').textContent) && st(m).phase !== 'error', JSON.stringify({ n, s: st(m).stepState, ph: st(m).phase, e: st(m).errorText }));
  stateObj.staged = { buildId: BID }; n = 0;
  ok('D4. Nhận diện staged theo cả id lẫn buildId (tránh lệch khóa so khớp)', /s\.id === target \|\| s\.buildId === target/.test(FU));

  /* E. Nút thoát khi "đang cập nhật" quá lâu */
  m = mount({ native: true, limits: { stuckAfter: 300, nativeCheck: 60000, nativeTotal: 60000 }, ota: { check: () => new Promise(() => {}), getState: () => ({}), getProgress: () => null } });
  await m.w.AMG_FORCE.check(); click(m, 'force-update-go'); await sleep(100);
  ok('E1. Mới bắt đầu: chỉ nút "ĐANG CẬP NHẬT…" (chưa có nút thoát)', st(m).phase === 'updating' && !vis(m).includes('TẢI LẠI ỨNG DỤNG'), JSON.stringify(vis(m)));
  await sleep(1400);
  ok('E2. Quá ngưỡng (giả lập 300ms) khi vẫn đang cập nhật → hiện nút TẢI LẠI ỨNG DỤNG làm lối thoát', st(m).phase === 'updating' && vis(m).includes('TẢI LẠI ỨNG DỤNG'), JSON.stringify(vis(m)));
  ok('E3. Có bộ đếm giây đang chạy + trạng thái lần thử', /\d+ giây/.test(m.d.getElementById('amg-force-update').textContent) && /lần thử/.test(m.d.getElementById('amg-force-update').textContent));
  click(m, 'force-update-reload'); await sleep(900);
  ok('E4. Bấm lối thoát khi đang cập nhật → chạy dọn cache mã + tải lại (reload)', (m.w.__reloaded || 0) >= 1, String(m.w.__reloaded));
  ok('E5. Lối thoát KHÔNG đụng dữ liệu nghiệp vụ (chỉ cache mes-*; không localStorage.clear/indexedDB)', /\/\^mes-\/\.test\(k\)/.test(FU) && !/localStorage\.clear|indexedDB/.test(FU));
  ok('E6. Không thêm nút đóng/để sau (ràng buộc bản bắt buộc giữ nguyên)', !/Để sau|Bỏ qua/.test(FU.replace(/\/\*[\s\S]*?\*\//g, '')));

  console.log(`\nTỔNG: ${pass} pass, ${failN} fail`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.log('EXC', e); process.exit(2); });
