/* KIỂM THỬ THẬT TRÊN ELECTRON (màn hình ảo xvfb): "cài một lần, cập nhật nhiều lần".
   Dùng đúng mã nguồn Electron + OTA của sản phẩm, máy chủ HTTP cục bộ đóng vai GitHub Pages.
   Kịch bản: (1) chạy bản đóng gói sẵn → (2) đẩy bản X → thiết bị tự nhận, tự đổi, dữ liệu cục bộ còn nguyên, KHÔNG cài lại
             (3) mất mạng vẫn chạy bản X → (4) đẩy bản Y bị lỗi → tự quay lại X, không lặp lại → (5) tệp trên đĩa bị sửa → không chạy bản hỏng. */
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const APP = path.resolve(process.env.APP_DIR || '../..');
const { buildWeb } = require(path.join(APP, 'scripts/lib/build-web.js'));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (x ? ' :: ' + x : '')); } };
if (spawnSync('which', ['xvfb-run']).status !== 0) { console.log('BỎ QUA: không có xvfb-run (kiểm thử Electron thật cần màn hình ảo).\n\n0 pass, 0 fail'); process.exit(0); }

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amg-e2e-')), SRC = path.join(TMP, 'src'), SITE = path.join(TMP, 'site'), UD = path.join(TMP, 'userdata');
fs.mkdirSync(SRC); fs.mkdirSync(SITE);
for (const d of ['assets', 'core', 'data', 'domain', 'modules', 'ui', 'ota', 'native']) fs.cpSync(path.join(APP, d), path.join(SRC, d), { recursive: true });
for (const f of ['index.html', 'sw.js', 'manifest.json', 'package.json', 'CHANGELOG.md']) fs.copyFileSync(path.join(APP, f), path.join(SRC, f));
fs.symlinkSync(path.join(APP, 'node_modules'), path.join(SRC, 'node_modules'));
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const PRIV = path.join(TMP, 'priv.pem'), PUB = path.join(TMP, 'pub.pem');
fs.writeFileSync(PRIV, kp.privateKey.export({ type: 'pkcs8', format: 'pem' })); fs.writeFileSync(PUB, kp.publicKey.export({ type: 'spki', format: 'pem' }));
process.env.AMG_OTA_PUBLIC_KEY_FILE = PUB;
const publish = args => { const r = spawnSync(process.execPath, [path.join(APP, 'scripts/ota/publish.js'), ...args, '--site', SITE], { env: Object.assign({}, process.env, { OTA_SIGNING_KEY_FILE: PRIV }), encoding: 'utf8' }); if (r.status) console.log(r.stdout + r.stderr); return r.status === 0; };
let down = false;
const server = http.createServer((req, res) => {
  if (down) return req.socket.destroy();
  const p = path.join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(SITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200); res.end(fs.readFileSync(p));
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

function launch(extraEnv) {
  const ch = spawn('xvfb-run', ['-a', path.join(APP, 'node_modules/.bin/electron'), '--no-sandbox', '--disable-gpu', '.'], { cwd: APP, detached: true,
    env: Object.assign({}, process.env, { AMG_E2E: '1', AMG_OTA_ALLOW_INSECURE: '1', AMG_SMOKE_USERDATA: UD, AMG_OTA_FIRST_CHECK_MS: '1500', AMG_OTA_INTERVAL_MS: '4000', AMG_OTA_HEALTH_MS: '9000' }, extraEnv || {}) });
  const run = { lines: [], probes: [], events: [], stop() { try { process.kill(-ch.pid, 'SIGKILL'); } catch (e) { /* đã dừng */ } } };
  let buf = '';
  const onData = d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); run.lines.push(l);
    if (l.startsWith('E2E_PROBE ')) { try { run.probes.push(JSON.parse(l.slice(10))); } catch (e) { /* bỏ qua */ } } else if (l.startsWith('E2E_EVENT ')) run.events.push(l.slice(10)); } };
  ch.stdout.on('data', onData); ch.stderr.on('data', onData);
  run.waitFor = async (pred, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (pred(run)) return true; await sleep(300); } return false; };
  return run;
}
const readLog = () => { try { return fs.readFileSync(path.join(UD, 'logs', 'main.log'), 'utf8'); } catch (e) { return ''; } };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/ota/';
  const mk = (tag, version, commit, mut) => { if (mut) mut(); return buildWeb({ root: SRC, outDir: path.join(TMP, 'rel_' + tag), version, commit, build: Math.floor(Date.now() / 1000) + Math.floor(Math.random() * 100), notes: ['E2E ' + tag], otaBaseUrl: BASE, requireOta: true }); };

  // Bộ cài giả lập: www/ đóng gói sẵn (bản 1.2.0) — giống bước "npm run prepare:www" khi build EXE
  const base = buildWeb({ root: SRC, outDir: path.join(APP, 'www'), version: '1.2.0', commit: 'base0001', otaBaseUrl: BASE, requireOta: true });
  ok('E0. Bản đóng gói sẵn có cấu hình OTA (khoá công khai + địa chỉ HTTPS) trong www/', base.hasKey && base.baseUrl === BASE);
  // Máy chủ ban đầu: chưa có bản mới (kênh stable trỏ đúng bản đóng gói sẵn)
  const baseRel = buildWeb({ root: SRC, outDir: path.join(TMP, 'rel_base'), version: '1.2.0', commit: 'base0001', build: 1, otaBaseUrl: BASE, requireOta: true });
  publish(['add-release', '--release-dir', baseRel.outDir, '--channel', 'stable']);

  /* ---- Lần chạy 1: giống người dùng vừa cài EXE; sau đó quản trị đẩy bản X ---- */
  let r1 = launch();
  ok('E1. Mở EXE lần đầu: chạy bản đóng gói sẵn 1.2.0', await r1.waitFor(r => r.probes.length >= 1, 60000) && r1.probes[0].build === '1.2.0-base000' && r1.probes[0].platform === 'electron' && r1.probes[0].hasOta, JSON.stringify(r1.probes[0]) + r1.lines.slice(-5).join('|'));
  const X = mk('X', '1.2.1', 'xxxxxxx1', () => fs.appendFileSync(path.join(SRC, 'modules/admin/admin.js'), '\n/* giao diện mới X */\n'));
  ok('E2. Quản trị push bản X → CI đăng lên kênh stable', publish(['add-release', '--release-dir', X.outDir, '--channel', 'stable']));
  ok('E3. Thiết bị ĐANG MỞ tự nhận bản X (không cài lại EXE), tự đổi khi an toàn', await r1.waitFor(r => r.events.includes('applied'), 60000), r1.events.join(',') + '\n' + readLog().split('\n').slice(-8).join('\n'));
  ok('E4. Sau khi đổi: giao diện chạy bản 1.2.1, dữ liệu localStorage và sessionStorage còn nguyên (cùng origin app://aomaga)', await r1.waitFor(r => r.probes.some(p => p.build === '1.2.1-xxxxxxx'), 40000) && (() => { const p = r1.probes.filter(p => p.build === '1.2.1-xxxxxxx')[0]; return p.marker === 'keep-app://aomaga' && p.sess === 's1' && p.origin === 'app://aomaga' && p.root >= 1; })(), JSON.stringify(r1.probes));
  ok('E5. Bản X được xác nhận "khoẻ" (healthy)', await r1.waitFor(r => r.events.includes('healthy'), 30000));
  r1.stop(); await sleep(1500);

  /* ---- Lần chạy 2: mất mạng hoàn toàn ---- */
  down = true; const r2 = launch();
  ok('E6. Mất mạng khi mở ứng dụng: vẫn chạy bản X đã lưu, dữ liệu còn', await r2.waitFor(r => r.probes.length >= 1, 60000) && r2.probes[0].build === '1.2.1-xxxxxxx' && r2.probes[0].marker === 'keep-app://aomaga', JSON.stringify(r2.probes[0]));
  r2.stop(); await sleep(1500); down = false;

  /* ---- Lần chạy 3: bản Y bị lỗi (không dựng được giao diện) → tự quay lại ---- */
  const Y = mk('Y', '1.2.2', 'yyyyyyy2', () => fs.writeFileSync(path.join(SRC, 'core/boot.js'), 'throw new Error("bản Y cố tình lỗi");\n'));
  ok('E7. Đẩy bản Y (lỗi cố ý)', publish(['add-release', '--release-dir', Y.outDir, '--channel', 'stable']));
  const r3 = launch();
  ok('E8. Thiết bị nhận và đổi sang Y', await r3.waitFor(r => r.events.includes('applied'), 60000), r3.events.join(','));
  ok('E9. Y không dựng được giao diện → tự cách ly Y và quay lại bản X (không cần người dùng làm gì)', await r3.waitFor(r => r.events.includes('rolled-back'), 60000) && await r3.waitFor(r => r.probes.length && r3.probes[r3.probes.length - 1].build === '1.2.1-xxxxxxx', 30000), JSON.stringify(r3.probes) + r3.events.join(','));
  const nApplied = r3.events.filter(e => e === 'applied').length; await sleep(12000);
  ok('E10. Y không bị áp dụng lại liên tục sau khi bị cách ly', r3.events.filter(e => e === 'applied').length === nApplied && r3.events.includes('rolled-back'));
  ok('E11. Dữ liệu cục bộ vẫn còn sau lần quay lại', r3.probes[r3.probes.length - 1].marker === 'keep-app://aomaga');
  r3.stop(); await sleep(1500);

  /* ---- Lần chạy 4: tệp trên đĩa bị sửa → không chạy bản hỏng ---- */
  down = true;
  const relDir = path.join(UD, 'ota', 'releases'); const ids = fs.readdirSync(relDir).filter(n => !n.includes('yyyy'));
  fs.appendFileSync(path.join(relDir, ids[0], 'modules/hr/hr.js'), '\n// bị sửa\n');
  const r4 = launch();
  ok('E12. Tệp bản OTA bị sửa trên đĩa → phát hiện, không chạy bản hỏng, về bản đóng gói sẵn', await r4.waitFor(r => r.probes.length >= 1, 60000) && r4.probes[0].build === '1.2.0-base000' && r4.probes[0].marker === 'keep-app://aomaga', JSON.stringify(r4.probes[0]));
  r4.stop();

  server.close(); fs.rmSync(TMP, { recursive: true, force: true });
  spawnSync(process.execPath, [path.join(APP, 'scripts/prepare-www.js')], { cwd: APP, env: Object.assign({}, process.env, { AMG_OTA_PUBLIC_KEY_FILE: '' }) });
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (ngoại lệ) :: ' + (e && e.stack || e)); process.exit(1); });
