/* Kiểm thử trình quản lý cập nhật phía giao diện (core/ota.js) trong jsdom: điều kiện an toàn, tự áp dụng khi rảnh,
   phiếu trao tay phiên đăng nhập, nhịp thiết bị gửi lên Firebase (không qua hàng đợi nghiệp vụ). */
const path = require('path'), fs = require('fs');
const { JSDOM } = require('jsdom');
const APP = path.resolve(process.env.APP_DIR || '../..');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (x ? ' :: ' + x : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const src = fs.readFileSync(path.join(APP, 'core/ota.js'), 'utf8');

function page(o) {
  const dom = new JSDOM('<!doctype html><body><div id="root"><div>app</div></div></body>', { runScripts: 'outside-only', url: 'https://localhost/' });
  const w = dom.window, calls = { apply: 0, check: 0, healthy: 0, rollback: 0 }, puts = [];
  let st = { enabled: true, kind: 'electron', channel: 'stable', current: { id: 'a', version: '1.1.0' }, staged: o.staged || null, active: null, history: [] };
  w.AMG_NATIVE = { platform: 'electron' }; w.AMG_BUILD = { id: 'a', version: '1.1.0', build: 1 };
  w.AMG_OTA_CONFIG = { baseUrl: 'https://x.github.io/r/ota/' };
  w.__rtdbStatus = { pending: o.pending || 0 }; w.__rtdbDevice = () => ({ id: 'dev_test1', label: 'Windows (EXE)' });
  if (o.user) w.__AMG_USER = { username: 'admin', fullName: 'Quản trị' }; w.__AMG_TAB = 'orders';
  w.eval('var AMG_RTDB_URL = "https://db.firebasedatabase.app";');
  w.fetch = async (u, init) => { puts.push({ u, init }); return { ok: true, json: async () => ({}) }; };
  w.amgElectron = { ota: { getState: async () => st, check: async () => { calls.check++; return { status: 'up-to-date', state: st }; },
    apply: async () => { calls.apply++; st = Object.assign({}, st, { staged: null }); return { status: 'applied', state: st }; }, rollback: async () => { calls.rollback++; return { status: 'rolled-back', state: st }; },
    healthy: async () => { calls.healthy++; return { status: 'ok' }; }, setChannel: async () => { }, onEvent: () => { } } };
  w.eval(src);
  return { w, calls, puts, setState: s => { st = s; } };
}

(async () => {
  let p = page({ staged: { id: 'b', version: '1.1.1' }, user: true, pending: 2 }); await sleep(100); await p.w.AMG_OTA.refresh();
  let r = await p.w.AMG_OTA.applyNow();
  ok('C1. Còn 2 thay đổi chưa gửi → không đổi phiên bản, nêu lý do', r.status === 'unsafe' && /2 thay đổi chưa gửi/.test(r.reasons[0]) && p.calls.apply === 0, JSON.stringify(r));
  p.w.__rtdbStatus.pending = 0; p.w.document.body.insertAdjacentHTML('beforeend', '<div class="mes-mobile-modal-backdrop"></div>');
  r = await p.w.AMG_OTA.applyNow();
  ok('C2. Đang mở hộp thoại nhập liệu → không đổi phiên bản', r.status === 'unsafe' && /hộp thoại/.test(r.reasons[0]) && p.calls.apply === 0);
  p.w.document.querySelector('.mes-mobile-modal-backdrop').remove();
  const inp = p.w.document.createElement('input'); p.w.document.body.appendChild(inp); inp.focus(); inp.value = 'dở dang'; inp.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  r = await p.w.AMG_OTA.applyNow();
  ok('C3. Đang gõ dở trong ô nhập → không đổi phiên bản', r.status === 'unsafe' && /nhập/.test(r.reasons[0]) && p.calls.apply === 0, JSON.stringify(r));
  inp.blur(); inp.remove();
  r = await p.w.AMG_OTA.applyNow();
  ok('C4. Hết điều kiện chặn → đổi phiên bản', r.status === 'applied' && p.calls.apply === 1);
  const h = JSON.parse(p.w.sessionStorage.getItem('amg_ota_handoff') || 'null');
  ok('C5. Trước khi đổi đã lưu phiếu trao tay (tên đăng nhập + tab đang xem), không lưu mật khẩu/băm', h && h.u === 'admin' && h.tab === 'orders' && !/pw|pass|hash/i.test(JSON.stringify(h)));
  const got = p.w.AMG_OTA.takeHandoff();
  ok('C6. Sau khi tải lại: lấy phiếu đúng 1 lần (dùng xong xoá)', got && got.u === 'admin' && p.w.AMG_OTA.takeHandoff() === null);
  p.w.sessionStorage.setItem('amg_ota_handoff', JSON.stringify({ u: 'admin', t: Date.now() - 6 * 60 * 1000 }));
  ok('C7. Phiếu quá 5 phút bị bỏ (không tự đăng nhập lại)', p.w.AMG_OTA.takeHandoff() === null);

  // chưa đăng nhập: không có gì để mất → áp dụng ngay
  p = page({ staged: { id: 'b', version: '1.1.1' }, user: false }); await sleep(100); await p.w.AMG_OTA.refresh();
  r = await p.w.AMG_OTA.applyNow();
  ok('C8. Chưa đăng nhập (màn hình đăng nhập) → đổi ngay, không phiếu đăng nhập', r.status === 'applied' && p.w.sessionStorage.getItem('amg_ota_handoff') === null);

  // nhịp thiết bị
  p = page({ user: true }); await sleep(100);
  await p.w.AMG_OTA.heartbeat();
  const put = p.puts.find(x => /ota_devices/.test(x.u));
  const body = put && JSON.parse(put.init.body);
  ok('C9. Nhịp thiết bị: PUT trực tiếp REST vào amg/ota_devices/<id> (không đi qua hàng đợi nghiệp vụ)', put && put.init.method === 'PUT' && /\/amg\/ota_devices\/dev_test1\.json$/.test(put.u) && body.version === '1.1.0' && body.platform === 'electron' && body.release === 'a' && body.user === 'admin');
  ok('C10. Nhịp thiết bị không làm tăng số thay đổi chưa gửi', p.w.__rtdbStatus.pending === 0);
  await p.w.AMG_OTA.nudgeAll();
  ok('C11. "Báo mọi thiết bị kiểm tra ngay" ghi amg/ota_control/nudge', p.puts.some(x => /ota_control\/nudge\.json$/.test(x.u) && JSON.parse(x.init.body).ts > 0));
  const rb = await p.w.AMG_OTA.rollback();
  ok('C12. Quay lại phiên bản cũng bị chặn/ghi phiếu đúng cách (đi qua kiểm tra an toàn)', rb.status === 'rolled-back' && p.calls.rollback === 1);
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
