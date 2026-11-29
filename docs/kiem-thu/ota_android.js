/* Kiểm thử cập nhật Android (Capacitor) KHÔNG cần thiết bị: chạy đúng mã native/ota-android.js + ota/ota-core.js trong môi trường giả lập
   (Filesystem thật trên đĩa tạm, WebCrypto thật, WebView.setServerBasePath được ghi lại và "tải trang" mới từ thư mục đó).
   Lưu ý: KHÔNG thay thế việc thử trên điện thoại thật (xem docs/deployment/07-bao-cao-kiem-thu.md, mục "việc còn phải làm trên thiết bị"). */
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto'), vm = require('vm');
const { spawnSync } = require('child_process');
const APP = path.resolve(process.env.APP_DIR || '../..');
const { buildWeb } = require(path.join(APP, 'scripts/lib/build-web.js'));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (x ? ' :: ' + x : '')); } };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amg-and-')), SRC = path.join(TMP, 'src'), SITE = path.join(TMP, 'site'), DATA = path.join(TMP, 'data');
fs.mkdirSync(SRC); fs.mkdirSync(SITE); fs.mkdirSync(DATA);
for (const d of ['assets', 'core', 'data', 'domain', 'modules', 'ui', 'ota', 'native']) fs.cpSync(path.join(APP, d), path.join(SRC, d), { recursive: true });
for (const f of ['index.html', 'sw.js', 'manifest.json', 'package.json', 'CHANGELOG.md']) fs.copyFileSync(path.join(APP, f), path.join(SRC, f));
fs.symlinkSync(path.join(APP, 'node_modules'), path.join(SRC, 'node_modules'));
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), PRIV = path.join(TMP, 'priv.pem'), PUB = path.join(TMP, 'pub.pem');
fs.writeFileSync(PRIV, kp.privateKey.export({ type: 'pkcs8', format: 'pem' })); fs.writeFileSync(PUB, kp.publicKey.export({ type: 'spki', format: 'pem' }));
process.env.AMG_OTA_PUBLIC_KEY_FILE = PUB;
const publish = a => spawnSync(process.execPath, [path.join(APP, 'scripts/ota/publish.js'), ...a, '--site', SITE], { env: Object.assign({}, process.env, { OTA_SIGNING_KEY_FILE: PRIV }), encoding: 'utf8' }).status === 0;
const hooks = { down: false, tamper: {} };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); if (hooks.down) return req.socket.destroy();
  const p = path.join(SITE, decodeURIComponent(u.pathname));
  if (!p.startsWith(SITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let d = fs.readFileSync(p); if (hooks.tamper[u.pathname]) d = hooks.tamper[u.pathname](d); res.writeHead(200); res.end(d);
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---- Giả lập Capacitor ---- */
const store = {}; // localStorage dùng chung giữa các "lần tải trang" (cùng origin https://localhost)
const dataPath = p => { const x = path.resolve(DATA, p); if (!x.startsWith(DATA)) throw new Error('thoát thư mục'); return x; };
const Filesystem = {
  async mkdir({ path: p, recursive }) { fs.mkdirSync(dataPath(p), { recursive: !!recursive }); },
  async writeFile({ path: p, data, recursive }) { const f = dataPath(p); if (recursive) fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(data, 'base64')); return { uri: 'file://' + f }; },
  async rmdir({ path: p, recursive }) { fs.rmSync(dataPath(p), { recursive: !!recursive, force: false }); },
  async stat({ path: p }) { const s = fs.statSync(dataPath(p)); return { size: s.size }; },
  async copy({ from, to }) { fs.copyFileSync(dataPath(from), dataPath(to)); },
  async rename({ from, to }) { fs.renameSync(dataPath(from), dataPath(to)); },
  async readdir({ path: p }) { return { files: fs.readdirSync(dataPath(p)).map(name => ({ name })) }; },
  async getUri({ path: p }) { return { uri: 'file://' + dataPath(p) }; }
};
const web = { calls: [], current: null };
const WebView = { async setServerBasePath({ path: p }) { web.calls.push(['base', p]); web.current = p; }, async setServerAssetPath({ path: p }) { web.calls.push(['asset', p]); web.current = null; } };

/* "Tải một trang": nạp native/ota-config.js + ota-core.js + ota-android.js từ thư mục gốc đang được phục vụ */
function loadPage(rootDir, opts) {
  opts = opts || {};
  const win = { stopped: false, reloaded: 0 }; win.window = win; win.self = win;
  Object.assign(win, { console, TextDecoder, TextEncoder, Uint8Array, Promise, setTimeout, clearTimeout, setInterval: (f, ms) => setInterval(f, ms).unref(), clearInterval, fetch, AbortController, URL, atob, btoa, crypto: crypto.webcrypto,
    navigator: { onLine: true }, document: { getElementById: () => null, addEventListener() { } }, __rtdbStatus: { pending: opts.pending || 0 }, __AMG_OTA_FIRST_CHECK_MS: 3600000 });
  win.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  win.stop = () => { win.stopped = true; }; win.location = { reload: () => { win.reloaded++; } };
  win.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Filesystem: opts.noFs ? undefined : Filesystem, WebView, App: { getInfo: async () => ({ version: opts.shell || '1.1.0' }) } } };
  win.AMG_NATIVE = { platform: 'android', version: 'x' };
  vm.createContext(win);
  for (const f of ['native/ota-config.js', 'native/ota-core.js', 'native/ota-android.js']) vm.runInContext(fs.readFileSync(path.join(rootDir, f), 'utf8'), win, { filename: f });
  return win;
}
const applied = () => web.current;

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'https://localhost/ota/'; // Android bắt buộc HTTPS; thử qua máy chủ HTTP cục bộ bằng cách ánh xạ URL ở fetch
  const REAL = 'http://127.0.0.1:' + server.address().port + '/ota/';
  const realFetch = fetch; global.fetch = (u, o) => realFetch(String(u).replace(BASE, REAL), o); // chỉ trong kiểm thử: https://localhost/ota/ → máy chủ cục bộ
  const mk = (tag, version, commit, mut) => { if (mut) mut(); return buildWeb({ root: SRC, outDir: path.join(TMP, 'rel_' + tag), version, commit, build: Math.floor(Date.now() / 1000) + Math.floor(Math.random() * 90), notes: ['A ' + tag], otaBaseUrl: BASE, requireOta: true }); };
  const bundled = mk('base', '1.2.0', 'base0001'); publish(['add-release', '--release-dir', bundled.outDir, '--channel', 'stable']);
  const BUNDLED = bundled.outDir;

  /* 1) Lần mở đầu: bản trong APK, ghim khoá */
  let p0 = loadPage(BUNDLED); await sleep(300);
  ok('N1. Lần chạy đầu của bản trong APK ghim khoá công khai + địa chỉ máy chủ (localStorage)', !!JSON.parse(store.amg_ota_pin_v1 || 'null') && JSON.parse(store.amg_ota_pin_v1).baseUrl === BASE && p0.AMG_OTA_NATIVE.enabled && !p0.stopped);
  /* 2) Đẩy X → kiểm tra → đặt chờ → áp dụng */
  const X = mk('X', '1.2.1', 'xxxxxxx1', () => fs.appendFileSync(path.join(SRC, 'modules/admin/admin.js'), '\n/* X */\n')); publish(['add-release', '--release-dir', X.outDir, '--channel', 'stable']);
  let r = await p0.AMG_OTA_NATIVE.check();
  ok('N2. Tải + kiểm chữ ký (WebCrypto ECDSA P-256) + SHA-256 từng tệp → "staged"', r.status === 'staged' && r.state.staged.version === '1.2.1', JSON.stringify(r).slice(0, 300));
  ok('N3. Chưa đổi gì khi mới tải xong (WebView chưa bị chuyển)', applied() === null && web.calls.length === 0);
  p0.__rtdbStatus.pending = 3; r = await p0.AMG_OTA_NATIVE.apply();
  ok('N4. Còn 3 thay đổi chưa gửi → từ chối đổi phiên bản ("unsafe")', r.status === 'unsafe' && web.calls.length === 0);
  p0.__rtdbStatus.pending = 0; r = await p0.AMG_OTA_NATIVE.apply();
  ok('N5. An toàn → setServerBasePath trỏ vào thư mục bản X trong bộ nhớ riêng của app', r.status === 'applied' && web.calls.length === 1 && web.calls[0][0] === 'base' && web.calls[0][1].startsWith(DATA) && fs.existsSync(path.join(web.calls[0][1], 'index.html')) && fs.existsSync(path.join(web.calls[0][1], '.complete')));
  /* 3) Trang bản X được nạp (như WebView sau setServerBasePath) */
  let p1 = loadPage(web.calls[0][1]); await sleep(300);
  ok('N6. Trang bản X chạy: AMG_BUILD = 1.2.1, không tự chuyển trang nữa (không vòng lặp)', p1.AMG_BUILD.version === '1.2.1' && !p1.stopped && web.calls.length === 1);
  ok('N7. Khoá đã ghim KHÔNG bị bản tải về thay đổi', JSON.parse(store.amg_ota_pin_v1).key === p0.AMG_OTA_CONFIG.publicKeySpki);
  await p1.AMG_OTA_NATIVE.healthy();
  ok('N8. Báo khoẻ → healthy=true', JSON.parse(store.amg_ota_state_v1).active.healthy === true);
  /* 4) Khởi động lạnh sau đó (hết WebView cũ): luôn nạp bản trong APK trước rồi chuyển sang bản X; mất mạng cũng được */
  hooks.down = true; web.calls.length = 0; web.current = null;
  let p2 = loadPage(BUNDLED); const stoppedImmediately = p2.stopped; await sleep(400);
  ok('N9. Mở app lạnh khi MẤT MẠNG: dừng tải bản trong APK ngay, chuyển sang bản X đã lưu', stoppedImmediately && web.calls.length === 1 && web.calls[0][1].includes('1.2.1-xxxxxxx'), JSON.stringify(web.calls));
  hooks.down = false;
  /* 5) Tấn công */
  const Z = mk('Z', '1.3.0', 'zzzzzzz3', () => fs.appendFileSync(path.join(SRC, 'modules/hr/hr.js'), '\n/* Z */\n')); publish(['add-release', '--release-dir', Z.outDir, '--channel', 'stable']);
  const zid = JSON.parse(fs.readFileSync(path.join(Z.outDir, 'release.json'))).id;
  hooks.tamper['/ota/releases/' + zid + '/modules/hr/hr.js'] = b => { const x = Buffer.from(b); x[5] ^= 1; return x; };
  r = await p1.AMG_OTA_NATIVE.check();
  ok('N10. Tệp bị sửa trên đường truyền → từ chối, không đặt chờ', r.status === 'error' && !JSON.parse(store.amg_ota_state_v1).staged && !fs.existsSync(path.join(DATA, 'ota/releases', zid)));
  delete hooks.tamper['/ota/releases/' + zid + '/modules/hr/hr.js'];
  hooks.tamper['/ota/channels/stable.sig'] = () => Buffer.from(crypto.sign('sha256', fs.readFileSync(path.join(SITE, 'ota/channels/stable.json')), { key: crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64'));
  r = await p1.AMG_OTA_NATIVE.check();
  ok('N11. Con trỏ ký bằng khoá lạ → từ chối', r.status === 'error' && /Chữ ký/.test(r.state.lastError || ''), JSON.stringify(r.state.lastError));
  delete hooks.tamper['/ota/channels/stable.sig'];
  /* 6) Bản mới không khoẻ qua 3 lần mở app → cách ly + về bản tốt */
  r = await p1.AMG_OTA_NATIVE.check(); await p1.AMG_OTA_NATIVE.apply(); // lên Z (chưa khoẻ)
  web.calls.length = 0;
  loadPage(BUNDLED); await sleep(300); loadPage(BUNDLED); await sleep(300);          // lần mở lạnh 1, 2 (thử Z)
  const lastBefore = web.calls.length; const p5 = loadPage(BUNDLED); await sleep(400); // lần 3: Z bị cách ly, quay về X
  const sNow = JSON.parse(store.amg_ota_state_v1);
  ok('N12. Z không báo khoẻ qua các lần mở app → bị cách ly; quay về bản tốt X (đã khoẻ)', !!sNow.quarantined[zid] && sNow.active.id.includes('1.2.1-xxxxxxx') && sNow.active.healthy && web.calls[web.calls.length - 1][1].includes('xxxxxxx'), JSON.stringify(web.calls.slice(-2)) + Object.keys(sNow.quarantined));
  /* 7) Không có Filesystem → tắt OTA nhưng không lỗi */
  const pOff = loadPage(BUNDLED, { noFs: true });
  ok('N13. Thiếu plugin Filesystem → OTA tắt, ứng dụng vẫn chạy bản trong APK', pOff.AMG_OTA_NATIVE.enabled === false && !pOff.stopped);
  /* 8) APK quá cũ so với yêu cầu của bản mới (shell lấy từ App.getInfo()) */
  fs.appendFileSync(path.join(SRC, 'modules/hr/hr.js'), '\n/* D */\n');
  const D = buildWeb({ root: SRC, outDir: path.join(TMP, 'rel_D'), version: '1.4.0', commit: 'ddddddd4', build: Math.floor(Date.now() / 1000) + 99, notes: ['D'], otaBaseUrl: BASE, requireOta: true, minShell: { electron: '1.0.0', android: '2.0.0' } });
  publish(['add-release', '--release-dir', D.outDir, '--channel', 'stable']);
  const pOld = loadPage(BUNDLED, { shell: '1.0.0' }); await sleep(500);
  r = await pOld.AMG_OTA_NATIVE.check();
  ok('N14. APK 1.0.0 gặp bản yêu cầu APK >= 2.0.0 → báo "shell-too-old", không tải, không đổi giao diện', r.status === 'shell-too-old' && r.state.notice === 'shell-too-old', JSON.stringify(r).slice(0, 200));

  server.close(); fs.rmSync(TMP, { recursive: true, force: true }); global.fetch = realFetch;
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (ngoại lệ) :: ' + (e && e.stack || e)); process.exit(1); });
