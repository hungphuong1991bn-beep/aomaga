/* v78 — Nghiệm thu CẬP NHẬT BẮT BUỘC (Global Update Manager core/forceupdate.js + version.json + quy trình phát hành).
   Chạy: node docs/kiem-thu/accept78_force_update.js   (không cần trình duyệt/mạng; kiểm thử trình duyệt thật: docs/kiem-thu/trinh-duyet/force_update_e2e.py) */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..', '..');
const { JSDOM } = require(path.join(ROOT, 'node_modules', 'jsdom'));
let pass = 0, failN = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { failN++; console.log('FAIL', n, x === undefined ? '' : '::' + x); } };
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 1. Tích hợp mã nguồn ---------- */
const html = src('index.html'), sw = src('sw.js'), fu = src('core/forceupdate.js'), ota = src('core/ota.js');
ok('F1. index.html nạp core/forceupdate.js SAU core/ota.js và TRƯỚC core/boot.js', html.indexOf('core/ota.js') < html.indexOf('core/forceupdate.js') && html.indexOf('core/forceupdate.js') < html.indexOf('core/boot.js'));
ok('F2. sw.js tiền nạp core/forceupdate.js và để version.json / ?_fu= đi thẳng ra mạng', sw.includes("'./core/forceupdate.js'") && /version\.json'\) \|\| u\.searchParams\.has\('_fu'\)/.test(sw));
ok('F3. appinner.js gọi Global Update Manager khi đăng nhập + báo chế độ TV', /AMG_FORCE\.onSession\(currentUser\)/.test(src('modules/app/appinner.js')) && /AMG_FORCE\.setKiosk\(kioskMode\)/.test(src('modules/app/appinner.js')));
ok('F4. Thanh cập nhật cũ (có "Để sau") bị tắt khi có bản bắt buộc; ota.js bỏ qua snooze + không tự áp dụng ngầm', /AMG_FORCE\.isMandatoryPending/.test(src('ui/layout.js')) && /function snooze\(st\) \{ if \(mandatoryLive\(\)\) return;/.test(ota) && /if \(mandatoryLive\(\)\) return;/.test(ota));
ok('F5. Không có kiểm tra phiên bản riêng lẻ trong từng module (chỉ core/forceupdate.js đọc version.json)', fs.readdirSync(path.join(ROOT, 'modules'), { recursive: true }).filter(f => /\.js$/.test(f)).every(f => !/version\.json/.test(src('modules/' + f)) ));
ok('F6. Giao diện KHÔNG có nút đóng/để sau; ESC bị chặn; dùng inert + focus trap', !/Để sau|Bỏ qua|Đóng/.test(fu.replace(/\/\*[\s\S]*?\*\//g, '')) && /k === 'Escape'/.test(fu) && /setAttribute\('inert'/.test(fu));
ok('F7. Không dùng location.reload() trơn làm bằng chứng thành công: mở khóa chỉ qua so khớp buildId', /function unlock/.test(fu) && /r\.buildId === RUN_ID/.test(fu) && /lk\.remote\.buildId === RUN_ID/.test(fu));
ok('F8. Phiên bản đang chạy gắn với mã đã nạp (?v= của script), không chỉ AMG_BUILD', /RUN_ID = \/\^\\d\+\\\.\\d\+\\\.\\d\+-\/\.test\(scriptId\)/.test(fu));
ok('F9. Chỉ xóa cache MÃ (mes-*), không đụng localStorage/IndexedDB', /\/\^mes-\/\.test\(k\)/.test(fu) && !/indexedDB|localStorage\.clear|\.clear\(\)/.test(fu));

/* ---------- 2. Build: version.json + chính sách ---------- */
const { buildWeb } = require(path.join(ROOT, 'scripts', 'lib', 'build-web.js'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'amg-fu-'));
process.env.AMG_OTA_PUBLIC_KEY_FILE = path.join(ROOT, 'ota', 'ota-public-key.pem');
process.env.AMG_OTA_BASE_URL = 'https://example.github.io/aomaga/ota/';
function build(name, o) { try { const r = buildWeb(Object.assign({ outDir: path.join(tmp, name), version: '2.0.0', notes: ['Thêm A', 'Sửa B'], requireOta: true }, o || {})); return { r, v: JSON.parse(fs.readFileSync(path.join(tmp, name, 'version.json'), 'utf8')), dir: path.join(tmp, name) }; } catch (e) { return { err: e.message }; } }
const b1 = build('b1');
ok('B1. version.json có đủ trường theo yêu cầu', b1.v && ['version', 'buildId', 'releaseDate', 'mandatory', 'title', 'message', 'releaseNotes', 'minimumVersion'].every(k => k in b1.v), JSON.stringify(b1.v));
ok('B2. Mặc định bản chính thức là BẮT BUỘC; ghi chú phát hành được đưa vào', b1.v.mandatory === true && b1.v.releaseType === 'mandatory' && b1.v.releaseNotes.join('|') === 'Thêm A|Sửa B' && b1.v.buildId === b1.v.id);
const b2 = build('b2', { releaseType: 'normal' }), b3 = build('b3', { releaseType: 'silent' });
ok('B3. Phân biệt rõ 3 loại: mandatory / normal / silent', b2.v.mandatory === false && b2.v.releaseType === 'normal' && b3.v.mandatory === false && b3.v.releaseType === 'silent');
ok('B4. releaseType sai → dừng build (không phát hành nhầm)', /releaseType/.test(build('b4', { releaseType: 'abc' }).err || ''));
ok('B5. minimumVersion lớn hơn version đang phát hành → dừng build', /minimumVersion/.test(build('b5', { minimumVersion: '9.0.0' }).err || ''));
ok('B6. minimumVersion hợp lệ được ghi', build('b6', { minimumVersion: '1.5.0' }).v.minimumVersion === '1.5.0');
const bi = fs.readFileSync(path.join(b1.dir, 'index.html'), 'utf8'), bsw = fs.readFileSync(path.join(b1.dir, 'sw.js'), 'utf8');
ok('B7. index.html dựng sẵn gắn ?v=<buildId> cho mọi script, kể cả native/ota-config.js', [...bi.matchAll(/<script[^>]*\ssrc="(?!https?:)([^"]+)"/g)].every(m => m[1].endsWith('?v=' + b1.v.buildId)) && bi.includes('native/ota-config.js?v=' + b1.v.buildId));
ok('B8. sw.js dựng sẵn dùng cache mes-<buildId> và tiền nạp forceupdate.js', bsw.includes("'mes-" + b1.v.buildId + "'") && bsw.includes("'./core/forceupdate.js'"));
const prec = [...(/const APP = \[([\s\S]*?)\n\];/.exec(bsw) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
ok('B9. Mọi tệp tiền nạp có thật trong bản dựng (không 404 khi cập nhật)', prec.length > 50 && prec.every(f => f === './' || fs.existsSync(path.join(b1.dir, f.replace(/^\.\//, '').split('?')[0]))), prec.filter(f => f !== './' && !fs.existsSync(path.join(b1.dir, f.replace(/^\.\//, '').split('?')[0]))).join(','));

/* ---------- 3. Workflow ---------- */
const wf = src('.github/workflows/ota-deploy.yml'), rb = src('.github/workflows/ota-rollback.yml');
ok('W1. Chỉ phát tín hiệu realtime SAU verify-live + verify-root (cùng job promote, đúng thứ tự)', wf.indexOf('verify-live.js') < wf.indexOf('verify-root.js') && wf.indexOf('verify-root.js') < wf.lastIndexOf('signal-realtime.js') && wf.lastIndexOf('promote:') < wf.indexOf('signal-realtime.js') && /--stage early/.test(wf) && wf.indexOf('--stage early') < wf.indexOf('verify-live.js "$AMG_OTA_BASE_URL" stable'));
ok('W2. version.json gốc chỉ đổi trong job promote (staging chỉ đẩy ota/releases/<id>)', /needs: \[publish\]|needs: publish/.test(wf) && !/channel stable[^\n]*\n[^\n]*publish\.js add-release[^\n]*--channel stable/.test(wf.slice(0, wf.indexOf('promote:'))));
ok('W3. Có đầu vào release_type/min_version/title/message qua biến môi trường (không nhúng thẳng vào shell)', /AMG_RELEASE_TYPE: \$\{\{ inputs\.release_type/.test(wf) && !/--title "\$\{\{ inputs/.test(wf));
ok('W4. Rollback luôn bắt buộc (publish.js) và có xác minh + tín hiệu', /reason === 'rollback'/.test(src('scripts/ota/publish.js')) && /signal-realtime\.js/.test(rb));

/* ---------- 4. Hành vi Global Update Manager (jsdom) ---------- */
function mount(opts) {
  opts = opts || {};
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"><button id="app-btn">app</button></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://mes.example.com/app/' });
  const w = dom.window; let server = opts.server;
  w.AMG_BUILD = { id: opts.run || '1.0.0-aaaaaaa', version: opts.ver || '1.0.0' };
  w.__AMG_FORCE_TEST = { enable: true, pollMs: 60000, noRealtime: true, reload: () => { w.__reloaded = (w.__reloaded || 0) + 1; } };
  w.__AMG_REQ = [];
  w.fetch = (u) => { w.__AMG_REQ.push(u); const p = u.split('?')[0]; if (!server) return Promise.reject(new Error('Failed to fetch')); if (p.endsWith('version.json')) return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(server.json)) }); if (p.endsWith('index.html')) return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(server.html) }); return Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('') }); };
  w.eval(fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8'));
  return { w, d: w.document, set: s => { server = s; } };
}
const mk = (id, o) => ({ json: Object.assign({ schema: 2, version: id.split('-')[0], buildId: id, id, releaseDate: '2026-01-01T00:00:00Z', releaseType: 'mandatory', mandatory: true, title: 'Đã có phiên bản mới!', message: 'm', releaseNotes: ['x'], minimumVersion: '' }, o || {}), html: '<script src="a.js?v=' + id + '"></script>' });
const state = m => m.w.AMG_FORCE.getState();

(async () => {
  let m = mount({ server: mk('1.1.0-bbbbbbb') });
  await m.w.AMG_FORCE.check();
  ok('M1. Bản bắt buộc + đã sẵn sàng → khóa, có lớp phủ', state(m).phase === 'locked' && !!m.d.getElementById('amg-force-update'));
  const ov = m.d.getElementById('amg-force-update');
  ok('M2. #root bị inert + aria-hidden; lớp phủ là alertdialog aria-modal', m.d.getElementById('root').hasAttribute('inert') && ov.getAttribute('role') === 'alertdialog' && ov.getAttribute('aria-modal') === 'true');
  ok('M3. Chỉ có 1 nút hành động hiển thị (CẬP NHẬT NGAY); không nút X', [...ov.querySelectorAll('button')].filter(b => b.style.display !== 'none').map(b => b.textContent).join('|') === 'CẬP NHẬT NGAY');
  const esc = new m.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }); m.d.body.dispatchEvent(esc);
  ok('M4. ESC bị chặn', esc.defaultPrevented === true && !!m.d.getElementById('amg-force-update'));
  let reached = 0; m.w.addEventListener('keydown', () => reached++); const ev2 = new m.w.KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }); m.d.getElementById('app-btn').dispatchEvent(ev2);
  ok('M5. Phím tắt ngoài cửa sổ bị chặn (không tới trình xử lý của ứng dụng)', ev2.defaultPrevented && reached === 0);
  ov.dispatchEvent(new m.w.MouseEvent('mousedown', { bubbles: true, cancelable: true })); ov.dispatchEvent(new m.w.MouseEvent('click', { bubbles: true, cancelable: true }));
  ok('M6. Bấm ra ngoài không đóng', !!m.d.getElementById('amg-force-update'));
  ok('M7. Lock được ghi để F5 khóa lại NGAY (chỉ tăng tốc; vẫn kiểm tra lại máy chủ)', !!JSON.parse(m.w.localStorage.getItem('amg_force_lock_v1') || 'null'));
  m.d.getElementById('amg-force-update').remove(); await sleep(1300);
  ok('M8. Gỡ lớp phủ bằng DevTools → tự dựng lại', !!m.d.getElementById('amg-force-update'));
  m.set(mk('1.0.0-aaaaaaa')); await m.w.AMG_FORCE.check();
  ok('M9. Máy chủ về đúng bản đang chạy → xác nhận & mở khóa', state(m).phase === 'idle' && !m.d.getElementById('amg-force-update') && !m.d.getElementById('root').hasAttribute('inert'));

  m = mount({ server: mk('1.1.0-bbbbbbb') }); m.set({ json: mk('1.1.0-bbbbbbb').json, html: '<script src="a.js?v=1.0.0-aaaaaaa"></script>' });
  await m.w.AMG_FORCE.check();
  ok('M10. version.json mới nhưng tệp ứng dụng chưa sẵn sàng → KHÔNG khóa', state(m).phase === 'idle' && !m.d.getElementById('amg-force-update'));
  m = mount({ server: mk('1.1.0-bbbbbbb', { releaseType: 'normal', mandatory: false }) }); await m.w.AMG_FORCE.check();
  ok('M11. Bản thường (normal) → không khóa', state(m).phase === 'idle');
  m = mount({ server: mk('1.1.0-bbbbbbb', { releaseType: 'silent', mandatory: false }) }); await m.w.AMG_FORCE.check();
  ok('M12. Bản im lặng (silent) → không khóa', state(m).phase === 'idle');
  m = mount({ server: mk('1.1.0-bbbbbbb', { releaseType: 'normal', mandatory: false, minimumVersion: '1.1.0' }) }); await m.w.AMG_FORCE.check();
  ok('M13. Dưới minimumVersion → bị chặn dù là bản thường', state(m).phase === 'locked');
  const legacy = { json: { version: '1.1.0', id: '1.1.0-bbbbbbb', build: 1 }, html: '<script src="a.js?v=1.1.0-bbbbbbb"></script>' };
  m = mount({ server: legacy }); await m.w.AMG_FORCE.check();
  ok('M14. version.json kiểu cũ (không có mandatory) → KHÔNG tự ép buộc', state(m).phase === 'idle');
  m = mount({ server: null }); await m.w.AMG_FORCE.check();
  ok('M15. Máy chủ không truy cập được → không khóa lung tung', state(m).phase === 'idle' && !!state(m).lastError);
  m = mount({ server: mk('1.1.0-bbbbbbb') }); await m.w.AMG_FORCE.check(); m.set(null); await m.w.AMG_FORCE.check();
  ok('M16. Đang khóa mà mất mạng → vẫn khóa (không tự mở)', state(m).phase === 'locked');
  m = mount({ server: mk('1.1.0-bbbbbbb', { title: '<img src=x onerror=alert(1)>', releaseNotes: ['<b>x</b>'] }) }); await m.w.AMG_FORCE.check();
  ok('M17. Nội dung từ version.json được chèn bằng textContent (không XSS)', !m.d.querySelector('#amg-force-update img[src="x"]') && m.d.querySelector('#amg-force-update').textContent.includes('<img src=x'));
  const req = m.w.__AMG_REQ.map(u => String(u)); ok('M18. Kiểm tra gọi version.json + index.html với ?_fu= (SW bỏ qua) từ cùng thư mục triển khai', req.some(u => /\/app\/version\.json\?_fu=/.test(u)) && req.some(u => /\/app\/index\.html\?_fu=/.test(u)), req.join(','));
  const pre = new JSDOM('<!doctype html><body><div id="root"></div></body>', { runScripts: 'outside-only', url: 'https://mes.example.com/app/' }); const pw = pre.window;
  pw.localStorage.setItem('amg_force_lock_v1', JSON.stringify({ t: Date.now(), remote: { buildId: '1.1.0-bbbbbbb', version: '1.1.0', releaseNotes: [] } }));
  pw.AMG_BUILD = { id: '1.0.0-aaaaaaa', version: '1.0.0' }; pw.__AMG_FORCE_TEST = { enable: true, noRealtime: true, pollMs: 60000 }; pw.fetch = () => Promise.reject(new Error('x')); pw.eval(fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8'));
  await sleep(80);
  ok('M19. F5/mở lại khi chưa cập nhật (cả khi chưa có mạng) → khóa ngay trước khi gọi máy chủ', pw.AMG_FORCE.getState().phase === 'locked' && !!pw.document.getElementById('amg-force-update'));
  const pw2 = new JSDOM('<!doctype html><body><div id="root"></div></body>', { runScripts: 'outside-only', url: 'https://mes.example.com/app/' }).window;
  pw2.localStorage.setItem('amg_force_lock_v1', JSON.stringify({ t: Date.now(), remote: { buildId: '1.1.0-bbbbbbb', version: '1.1.0', releaseNotes: [] } }));
  pw2.AMG_BUILD = { id: '1.1.0-bbbbbbb', version: '1.1.0' }; pw2.__AMG_FORCE_TEST = { enable: true, noRealtime: true, pollMs: 60000, doneMs: 0 }; pw2.fetch = () => Promise.reject(new Error('x')); pw2.eval(fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8'));
  await sleep(150);
  ok('M20. Khởi động lại đang chạy ĐÚNG buildId đã khóa → xác nhận tại chỗ, mở khóa, xóa dấu khóa', pw2.AMG_FORCE.getState().phase === 'idle' && !pw2.localStorage.getItem('amg_force_lock_v1'));
  const dev = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://mes.example.com/' }).window; dev.eval(fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8'));
  ok('M21. Bản chạy thử/dev (không có AMG_BUILD) → tắt, không bao giờ khóa', dev.AMG_FORCE.enabled === false);

  /* ---------- 4b. Smart Force Update: tốc độ, chi phí mạng, màn hình hoàn tất, ràng buộc giao diện ---------- */
  ok('N1. Polling dự phòng nhanh 12 giây (10–15s); có realtime thì kiểm tra an toàn thưa hơn', /FAST_MS = TEST\.pollMs \|\| 12000/.test(fu) && /SAFE_MS = TEST\.pollSafeMs \|\| TEST\.pollMs \|\| 20000/.test(fu));
  m = mount({ server: mk('1.0.0-aaaaaaa') }); await m.w.AMG_FORCE.check(); await sleep(1300); await m.w.AMG_FORCE.check();
  const rq = m.w.__AMG_REQ.map(String);
  ok('N2. Khi chưa có bản mới: mỗi lần kiểm tra CHỈ tải version.json, không tải index.html', rq.length >= 2 && rq.every(u => /version\.json\?_fu=/.test(u)), rq.join(','));
  ok('N3. Mỗi yêu cầu có URL mới (_fu khác nhau) → CDN/Service Worker không giữ metadata cũ', new Set(rq.map(u => u.split('_fu=')[1])).size === rq.length);
  m = mount({ server: mk('1.1.0-bbbbbbb') }); await m.w.AMG_FORCE.check();
  const r1 = m.w.__AMG_REQ.length; await m.w.AMG_FORCE.check(); await sleep(50);
  ok('N4. Bản mới đã xác nhận sẵn sàng: các lần kiểm tra sau không tải lại index.html (nội dung version.json giống hệt)', m.w.__AMG_REQ.length - r1 === 1 && m.w.AMG_FORCE.getState().phase === 'locked', m.w.__AMG_REQ.slice(r1).join(','));
  m = mount({ server: mk('1.0.0-aaaaaaa') }); await m.w.AMG_FORCE.check(); for (let i = 0; i < 6; i++) m.w.AMG_FORCE.touch(); await sleep(2600);
  ok('N5. Sự kiện dồn dập (chuyển tab liên tục) được gộp: 7 lệnh kiểm tra chỉ tải version.json ≤ 3 lần', m.w.__AMG_REQ.length <= 3, m.w.__AMG_REQ.length);
  const st0 = m.w.AMG_FORCE.stats(); ok('N6. stats(): timers/listeners/EventSource/yêu cầu/byte có số liệu', typeof st0.timers === 'number' && st0.listeners > 0 && st0.requests >= 1 && st0.bytes > 0 && st0.eventSource === false);
  const pd = new JSDOM('<!doctype html><body><div id="root"></div></body>', { runScripts: 'outside-only', url: 'https://mes.example.com/app/' }).window;
  pd.localStorage.setItem('amg_force_lock_v1', JSON.stringify({ t: Date.now(), remote: { buildId: '1.1.0-bbbbbbb', version: '1.1.0', releaseNotes: [] } }));
  pd.AMG_BUILD = { id: '1.1.0-bbbbbbb', version: '1.1.0' }; pd.__AMG_FORCE_TEST = { enable: true, noRealtime: true, pollMs: 60000, doneMs: 150 }; pd.fetch = () => Promise.reject(new Error('x')); pd.eval(fs.readFileSync(path.join(ROOT, 'core', 'forceupdate.js'), 'utf8'));
  await sleep(60);
  ok('N7. Vừa cập nhật xong: hiện màn hình "Hoàn tất cập nhật" (đủ 5 bước) rồi tự mở khóa', pd.AMG_FORCE.getState().phase === 'done' && /Hoàn tất cập nhật/i.test(pd.document.getElementById('amg-force-update').textContent) && pd.document.querySelectorAll('.amgf-seg i.is-ok').length === 5);
  await sleep(300);
  ok('N8. Sau màn hình hoàn tất: phase=idle, hết khóa', pd.AMG_FORCE.getState().phase === 'idle' && !pd.document.getElementById('amg-force-update'));
  const css = (/var CSS = \[([\s\S]*?)\]\.join\(''\);/.exec(fu) || ['', ''])[1];
  ok('N9. CSS popup: không position:absolute cho chữ, không transform:scale, không word-break:break-all, không chiều cao cố định', css.length > 2000 && !/position:absolute/.test(css) && !/transform:[^;}]*scale/.test(css) && !/break-all/.test(css) && !/[^-]height:\d+px/.test(css.replace(/(max|min)-height/g, '')), (css.match(/[^-]height:\d+px/g) || []).join(','));
  ok('N10. CSS popup: safe-area 4 phía, 100dvh, min-width:0, overflow-wrap, flex/grid, max-height theo khung', /safe-area-inset-top/.test(css) && /safe-area-inset-bottom/.test(css) && /safe-area-inset-left/.test(css) && /safe-area-inset-right/.test(css) && /100dvh/.test(css) && /min-width:0/.test(css) && /overflow-wrap/.test(css) && /display:grid/.test(css) && /max-height:100%/.test(css) && /box-sizing:border-box/.test(css));
  ok('N11. Mỗi mục releaseNotes có biểu tượng riêng; không giả lập phần trăm (chỉ hiện % khi có số tệp tải thật)', /function noteKind/.test(fu) && /KHÔNG giả lập phần trăm/.test(fu) && !/S\.pct/.test(fu));
  ok('N12. Realtime: chỉ tab chính (Web Locks) giữ kênh; có dọn timer/listener (destroy) và đóng kênh khi rời trang', /amg-force-leader/.test(fu) && /function destroy/.test(fu) && /'pagehide'/.test(fu) && /function unlistenAll/.test(fu));

  /* ---------- 5. Trung tâm cập nhật (Admin) render thật cùng bộ quản lý ---------- */
  try {
    const { load } = require('./harness'); const rt = require('./fakertdb');
    const t = load({ server: rt.makeServer() }); const w = t.w; const errs = [];
    w.console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 200));
    ok('U0. Trong ứng dụng thật, AMG_FORCE được nạp và tắt ở bản dev', t.run('typeof window.AMG_FORCE === "object" && window.AMG_FORCE.enabled === false'));
    t.run('window.__AMG_USER={username:"admin",role:"admin",fullName:"Quản trị"}');
    t.run('(()=>{const el=document.createElement("div");el.id="uc-t";document.body.appendChild(el);window.__ucRoot=ReactDOM.createRoot(el);window.__ucRoot.render(React.createElement(DialogProvider,null,React.createElement(UpdateCenterCard)))})()');
    await sleep(600);
    const txt = w.document.getElementById('uc-t').textContent;
    ok('U1. Trung tâm cập nhật hiện khối "Cập nhật bắt buộc" (Kiểm tra ngay, realtime, lần kiểm tra cuối)', /Cập nhật bắt buộc/.test(txt) && /Kiểm tra ngay/.test(txt) && /Báo tức thời/.test(txt) && /Lần kiểm tra cuối/.test(txt), txt.slice(0, 200));
    ok('U2. Render không phát sinh lỗi React', !errs.some(e => /Error|Warning: .*(key|undefined)|is not defined/.test(e)), errs.join(' | '));
  } catch (e) { ok('U3. Render Trung tâm cập nhật', false, e && e.message); }

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${pass} pass, ${failN} fail`); process.exit(failN ? 1 : 0);
})();
