/* Kiểm thử LÕI CẬP NHẬT TỪ XA (OTA) từ đầu đến cuối, không cần mạng ngoài:
   dựng bản phát hành → ký → đăng lên "máy chủ" (cây thư mục + HTTP cục bộ) → mô phỏng thiết bị tải/kiểm tra/kích hoạt/quay lại.
   Phủ: tải phần khác biệt, sai chữ ký, tráo manifest, tệp bị sửa, chống phát lại, thoát đường dẫn, hạ cấp dữ liệu, minShell,
   mất mạng, tải dở dang, cách ly bản lỗi, quay lại toàn đội (con trỏ mới), tệp trên đĩa bị sửa, trạng thái bị hỏng. */
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const { spawnSync, spawn } = require('child_process');
const APP = path.resolve(process.env.APP_DIR || '../..');
const Core = require(path.join(APP, 'ota/ota-core.js'));
const { createNodePlatform } = require(path.join(APP, 'ota/node-platform.js'));
const { buildWeb } = require(path.join(APP, 'scripts/lib/build-web.js'));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (x ? ' :: ' + x : '')); } };

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'amg-ota-'));
const SRC = path.join(TMP, 'src'), SITE = path.join(TMP, 'site');
fs.mkdirSync(SRC); fs.mkdirSync(SITE);
for (const d of ['assets', 'core', 'data', 'domain', 'modules', 'ui', 'ota', 'native']) fs.cpSync(path.join(APP, d), path.join(SRC, d), { recursive: true });
for (const f of ['index.html', 'sw.js', 'manifest.json', 'package.json', 'CHANGELOG.md']) fs.copyFileSync(path.join(APP, f), path.join(SRC, f));
fs.symlinkSync(path.join(APP, 'node_modules'), path.join(SRC, 'node_modules'));
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const kp2 = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); // kẻ tấn công
const PRIV = path.join(TMP, 'priv.pem'), PUB = path.join(TMP, 'pub.pem');
fs.writeFileSync(PRIV, kp.privateKey.export({ type: 'pkcs8', format: 'pem' })); fs.writeFileSync(PUB, kp.publicKey.export({ type: 'spki', format: 'pem' }));
process.env.AMG_OTA_PUBLIC_KEY_FILE = PUB;
const pubPem = fs.readFileSync(PUB, 'utf8');
const sign = (priv, bytes) => crypto.sign('sha256', bytes, { key: priv, dsaEncoding: 'ieee-p1363' }).toString('base64') + '\n';

function build(tag, version, commit, mutate, extra) {
  if (mutate) mutate();
  const out = path.join(TMP, 'rel_' + tag);
  const r = buildWeb(Object.assign({ root: SRC, outDir: out, version, commit, build: Date.now() % 1e9 + Math.floor(Math.random() * 1000), notes: ['Thay đổi ' + tag], otaBaseUrl: 'http://127.0.0.1:1/ota/', requireOta: true }, extra || {}));
  return Object.assign(r, { dir: out });
}
function publish(args) {
  const r = spawnSync(process.execPath, [path.join(APP, 'scripts/ota/publish.js'), ...args, '--site', SITE], { env: Object.assign({}, process.env, { OTA_SIGNING_KEY_FILE: PRIV, AMG_OTA_PUBLIC_KEY_FILE: PUB }), encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const readJ = p => JSON.parse(fs.readFileSync(p, 'utf8'));

/* Máy chủ HTTP cục bộ phục vụ SITE, có thể gây lỗi có chủ đích */
const hooks = { down: false, failEvery: 0, tamper: {}, count: 0, hits: [] };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); hooks.count++; hooks.hits.push(u.pathname);
  if (hooks.down) { req.socket.destroy(); return; }
  if (hooks.failEvery && hooks.count % hooks.failEvery === 0) { req.socket.destroy(); return; }
  let p = path.join(SITE, decodeURIComponent(u.pathname));
  if (!p.startsWith(SITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  let data = fs.readFileSync(p);
  const t = hooks.tamper[u.pathname]; if (t) data = t(data);
  res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); res.end(data);
});

function newDevice(base, o) {
  o = o || {};
  const dir = o.dir || fs.mkdtempSync(path.join(TMP, 'dev-'));
  const plat = createNodePlatform({ dir, baseUrl: base, publicKeyPem: o.pubPem || pubPem, allowInsecure: true, shellVersion: o.shellVersion || '1.1.0', bundled: { id: '1.0.0-base000', version: '1.0.0' }, timeoutMs: 5000 });
  const eng = Core.createEngine(plat);
  return { dir, plat, eng };
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/ota/';

  /* ---------- 1) Dựng + ký + đăng bản A ---------- */
  const A = build('A', '1.2.0', 'aaaaaaa1');
  ok('B1. Dựng bản A: có release.json, sw.js riêng theo mã bản, vendor, cầu nối OTA', fs.existsSync(path.join(A.dir, 'release.json')) && fs.readFileSync(path.join(A.dir, 'sw.js'), 'utf8').includes("'mes-1.2.0-aaaaaaa'") && fs.existsSync(path.join(A.dir, 'vendor/react.production.min.js')) && fs.existsSync(path.join(A.dir, 'native/ota-core.js')));
  const mfA = readJ(path.join(A.dir, 'release.json'));
  ok('B2. Mọi tệp trong manifest khớp SHA-256 trên đĩa', mfA.files.every(f => crypto.createHash('sha256').update(fs.readFileSync(path.join(A.dir, f.p))).digest('hex') === f.h));
  ok('B3. index.html của bản phát hành không còn script từ internet, có CSP', !/<script[^>]+src="https?:/i.test(fs.readFileSync(path.join(A.dir, 'index.html'), 'utf8')) && /Content-Security-Policy/.test(fs.readFileSync(path.join(A.dir, 'index.html'), 'utf8')));
  let r = publish(['add-release', '--release-dir', A.dir, '--channel', 'staging']);
  ok('B4. Đăng bản A lên kênh staging', r.code === 0, r.out);
  r = publish(['add-release', '--release-dir', A.dir, '--channel', 'stable']);
  ok('B5. Đăng bản A lên kênh stable + cập nhật bản PWA ở gốc trang', r.code === 0 && fs.existsSync(path.join(SITE, 'index.html')) && fs.existsSync(path.join(SITE, 'ota/channels/stable.sig')), r.out);

  /* ---------- 2) Thiết bị mới: tải → đặt chờ → kích hoạt → khởi động → khoẻ ---------- */
  const d1 = newDevice(BASE); await d1.eng.load();
  let c = await d1.eng.check();
  ok('D1. Thiết bị chỉ có bản đóng gói sẵn thấy có bản mới', c.status === 'available' && c.pointer.version === '1.2.0', JSON.stringify(c));
  let s = await d1.eng.checkAndStage();
  ok('D2. Tải đủ + kiểm tra → trạng thái "đã đặt chờ", chưa đổi bản đang chạy', s.status === 'staged' && d1.eng.getState().active === null && d1.eng.getState().staged.id === mfA.id, JSON.stringify(s).slice(0, 200));
  ok('D3. Tải đủ số tệp, đúng nội dung, có .complete', s.stats.downloaded + s.stats.reused === mfA.files.length && fs.existsSync(path.join(d1.plat.releaseDir(mfA.id), '.complete')) && fs.readFileSync(path.join(d1.plat.releaseDir(mfA.id), 'modules/admin/admin.js'), 'utf8') === fs.readFileSync(path.join(A.dir, 'modules/admin/admin.js'), 'utf8'));
  const act = await d1.eng.activateStaged();
  ok('D4. Kích hoạt: bản mới thành bản đang chạy (chưa khoẻ), bản chờ được xoá', act.status === 'activated' && d1.eng.getState().active.id === mfA.id && !d1.eng.getState().staged && !d1.eng.getState().active.healthy);
  let rb = await d1.eng.resolveBoot();
  ok('D5. Khởi động: phục vụ bản OTA, đếm lần thử', rb.serve === mfA.id && d1.eng.getState().active.attempts === 1);
  await d1.eng.confirmHealthy();
  ok('D6. Xác nhận khoẻ → healthy, attempts về 0', d1.eng.getState().active.healthy && d1.eng.getState().active.attempts === 0);
  c = await d1.eng.check();
  ok('D7. Đã ở bản mới nhất → "up-to-date"', c.status === 'up-to-date');

  /* ---------- 3) Bản B: chỉ đổi một module → chỉ tải phần khác biệt ---------- */
  const B = build('B', '1.2.1', 'bbbbbbb2', () => fs.appendFileSync(path.join(SRC, 'modules/admin/admin.js'), '\n/* thay đổi giao diện thử nghiệm B */\n'));
  const mfB = readJ(path.join(B.dir, 'release.json'));
  ok('P1. Publish B (stable)', publish(['add-release', '--release-dir', B.dir, '--channel', 'stable']).code === 0);
  hooks.hits.length = 0;
  s = await d1.eng.checkAndStage();
  const fileHits = hooks.hits.filter(p => /\/releases\//.test(p) && !/release\.(json|sig)$/.test(p)).length;
  ok('P2. Chỉ tải phần khác biệt (không tải lại toàn bộ)', s.status === 'staged' && s.stats.downloaded < 12 && s.stats.reused > 60 && fileHits === s.stats.downloaded, `downloaded=${s.stats.downloaded} reused=${s.stats.reused} hits=${fileHits}`);
  ok('P3. Module đã đổi có nội dung mới', fs.readFileSync(path.join(d1.plat.releaseDir(mfB.id), 'modules/admin/admin.js'), 'utf8').includes('thay đổi giao diện thử nghiệm B'));
  await d1.eng.activateStaged(); await d1.eng.resolveBoot(); await d1.eng.confirmHealthy();
  ok('P4. Chuyển sang B; bản A giữ làm bản dự phòng', d1.eng.getState().active.id === mfB.id && d1.eng.getState().prev[0].id === mfA.id && fs.existsSync(d1.plat.releaseDir(mfA.id)));

  /* ---------- 4) Tấn công / lỗi: tất cả phải bị từ chối, bản đang chạy không đổi ---------- */
  const C = build('C', '1.3.0', 'ccccccc3', () => fs.appendFileSync(path.join(SRC, 'modules/hr/hr.js'), '\n/* C */\n'));
  const mfC = readJ(path.join(C.dir, 'release.json'));
  ok('T0. Publish C', publish(['add-release', '--release-dir', C.dir, '--channel', 'staging']).code === 0);
  const dSt = newDevice(BASE); await dSt.eng.load(); await dSt.eng.setChannel('staging');
  const cm = Object.keys(hooks.tamper);
  // (a) tệp bị sửa trên máy chủ/đường truyền
  const victim = '/ota/releases/' + mfC.id + '/modules/hr/hr.js';
  hooks.tamper[victim] = b => { const x = Buffer.from(b); x[10] ^= 0xff; return x; };
  s = await dSt.eng.checkAndStage();
  ok('T1. Tệp bị sửa (khác SHA-256) → từ chối, không đặt chờ, không để lại thư mục tạm', s.status === 'error' && /SHA-256|kích thước/.test(s.error) && !dSt.eng.getState().staged && fs.readdirSync(path.join(dSt.dir, 'staging')).length === 0 && !fs.existsSync(path.join(dSt.dir, 'releases', mfC.id)), JSON.stringify(s));
  delete hooks.tamper[victim];
  // (b) con trỏ ký bởi khoá lạ
  const ptrPath = '/ota/channels/staging.json';
  hooks.tamper[ptrPath] = b => b; hooks.tamper['/ota/channels/staging.sig'] = b => Buffer.from(sign(kp2.privateKey, fs.readFileSync(path.join(SITE, 'ota/channels/staging.json'))));
  s = await dSt.eng.checkAndStage();
  ok('T2. Con trỏ ký bằng khoá KHÁC → từ chối (BAD_SIGNATURE)', s.status === 'error' && s.code === 'BAD_SIGNATURE', JSON.stringify(s));
  delete hooks.tamper[ptrPath]; delete hooks.tamper['/ota/channels/staging.sig'];
  // (c) tráo manifest (khác SHA-256 đã ràng buộc trong con trỏ) nhưng vẫn ký đúng bằng khoá thật (kẻ xấu có bản manifest cũ hợp lệ)
  const oldMf = fs.readFileSync(path.join(SITE, 'ota/releases/' + mfB.id + '/release.json')), oldSig = fs.readFileSync(path.join(SITE, 'ota/releases/' + mfB.id + '/release.sig'));
  hooks.tamper['/ota/releases/' + mfC.id + '/release.json'] = () => oldMf; hooks.tamper['/ota/releases/' + mfC.id + '/release.sig'] = () => oldSig;
  s = await dSt.eng.checkAndStage();
  ok('T3. Tráo release.json bằng bản cũ hợp lệ → từ chối (không khớp SHA-256 trong con trỏ)', s.status === 'error' && s.code === 'BIND_MISMATCH', JSON.stringify(s));
  delete hooks.tamper['/ota/releases/' + mfC.id + '/release.json']; delete hooks.tamper['/ota/releases/' + mfC.id + '/release.sig'];
  // (d) phát lại con trỏ cũ
  const dRe = newDevice(BASE); await dRe.eng.load();
  await dRe.eng.checkAndStage(); await dRe.eng.activateStaged(); // lên B (seq hiện tại)
  const seqNow = dRe.eng.getState().lastSeq.stable;
    // kẻ tấn công không ký lại được → dùng chữ ký của con trỏ hiện tại: phải thất bại; còn con trỏ cũ NGUYÊN BẢN (chữ ký hợp lệ nhưng seq thấp) được lưu từ trước:
  const staleDir = path.join(TMP, 'stale'); fs.mkdirSync(staleDir);
  const stalePtr = { schema: 1, app: 'aomaga-mes', channel: 'stable', seq: seqNow - 100, version: '1.2.0', id: mfA.id, release: 'releases/' + mfA.id, manifestSha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(SITE, 'ota/releases/' + mfA.id + '/release.json'))).digest('hex'), issuedAt: 'x', reason: 'deploy' };
  const staleBytes = Buffer.from(JSON.stringify(stalePtr));
  hooks.tamper['/ota/channels/stable.json'] = () => staleBytes; hooks.tamper['/ota/channels/stable.sig'] = () => Buffer.from(sign(kp.privateKey, staleBytes)); // chữ ký HỢP LỆ của con trỏ cũ
  c = await dRe.eng.check();
  ok('T4. Phát lại con trỏ cũ (chữ ký hợp lệ, seq thấp hơn) → "rejected-replay"', c.status === 'rejected-replay', JSON.stringify(c));
  delete hooks.tamper['/ota/channels/stable.json']; delete hooks.tamper['/ota/channels/stable.sig'];
  // (e) manifest có đường dẫn thoát thư mục (ký hợp lệ bằng khoá thật: mô phỏng lỗi/độc hại từ nguồn phát hành)
  const evil = JSON.parse(JSON.stringify(mfC)); evil.files.push({ p: '../../evil.js', h: 'a'.repeat(64), s: 1 }); evil.id = '1.3.0-evil000';
  const evilDir = path.join(SITE, 'ota/releases/' + evil.id); fs.mkdirSync(evilDir, { recursive: true });
  const evilBytes = Buffer.from(JSON.stringify(evil)); fs.writeFileSync(path.join(evilDir, 'release.json'), evilBytes); fs.writeFileSync(path.join(evilDir, 'release.sig'), sign(kp.privateKey, evilBytes));
  const evilPtr = Object.assign({}, readJ(path.join(SITE, 'ota/channels/staging.json')), { id: evil.id, release: 'releases/' + evil.id, manifestSha256: crypto.createHash('sha256').update(evilBytes).digest('hex'), seq: 9e9 });
  const evilPtrBytes = Buffer.from(JSON.stringify(evilPtr));
  hooks.tamper['/ota/channels/staging.json'] = () => evilPtrBytes; hooks.tamper['/ota/channels/staging.sig'] = () => Buffer.from(sign(kp.privateKey, evilPtrBytes));
  s = await dSt.eng.checkAndStage();
  ok('T5. Manifest có đường dẫn "../" → từ chối (BAD_MANIFEST)', s.status === 'error' && s.code === 'BAD_MANIFEST' && !fs.existsSync(path.join(dSt.dir, 'evil.js')) && !fs.existsSync(path.join(TMP, 'evil.js')), JSON.stringify(s));
  // (f) hạ cấp cấu trúc dữ liệu: thiết bị đã từng chạy dataSchema 2 không được nhận bản dataSchema 1
  dSt.eng.getState().maxDataSchema = 2;
  delete hooks.tamper['/ota/channels/staging.json']; delete hooks.tamper['/ota/channels/staging.sig'];
  s = await dSt.eng.checkAndStage();
  ok('T6. Bản có dataSchema thấp hơn bản đã từng chạy → từ chối để bảo vệ dữ liệu', s.status === 'error' && s.code === 'SCHEMA_DOWNGRADE', JSON.stringify(s));
  dSt.eng.getState().maxDataSchema = 1;
  // (g) bộ vỏ quá cũ
  const dOld = newDevice(BASE, { shellVersion: '0.9.0' }); await dOld.eng.load();
  const Dm = build('D', '1.3.1', 'ddddddd4', () => fs.appendFileSync(path.join(SRC, 'modules/hr/hr.js'), '\n/* D */\n'), { minShell: { electron: '2.0.0', android: '2.0.0' } });
  publish(['add-release', '--release-dir', Dm.dir, '--channel', 'staging']);
  await dOld.eng.setChannel('staging'); c = await dOld.eng.check();
  ok('T7. Bản yêu cầu EXE/APK mới hơn → báo "shell-too-old", không tải', c.status === 'shell-too-old' && c.need === '2.0.0', JSON.stringify(c));
  // (h) mã bản phát hành độc hại trong con trỏ
  ok('T8. relIdOf/safeRel chặn đường dẫn nguy hiểm', Core.relIdOf('releases/../x') === null && Core.relIdOf('releases/a/b') === null && !Core.safeRel('../a') && !Core.safeRel('/a') && !Core.safeRel('a\\b') && !Core.safeRel('C:/a') && Core.safeRel('modules/a.js'));

  /* ---------- 5) Mất mạng / tải dở dang ---------- */
  const dOff = newDevice(BASE); await dOff.eng.load(); await dOff.eng.checkAndStage(); await dOff.eng.activateStaged(); await dOff.eng.resolveBoot(); await dOff.eng.confirmHealthy();
  const before = JSON.stringify(dOff.eng.getState().active);
  hooks.down = true; s = await dOff.eng.checkAndStage(); hooks.down = false;
  ok('O1. Mất mạng khi kiểm tra: báo lỗi nhẹ, bản đang chạy giữ nguyên, ứng dụng vẫn chạy được bản đã lưu', s.status === 'error' && JSON.stringify(dOff.eng.getState().active) === before && (await dOff.eng.resolveBoot()).serve === dOff.eng.getState().active.id);
  const dMid = newDevice(BASE); await dMid.eng.load();
  hooks.count = 0; hooks.failEvery = 17; s = await dMid.eng.checkAndStage(); hooks.failEvery = 0;
  ok('O2. Đứt mạng giữa lúc tải: huỷ sạch (không đặt chờ, không để lại thư mục tạm), thử lại thành công', s.status === 'error' && !dMid.eng.getState().staged && fs.readdirSync(path.join(dMid.dir, 'staging')).length === 0);
  s = await dMid.eng.checkAndStage();
  ok('O3. Thử lại sau khi có mạng → đặt chờ thành công', s.status === 'staged', JSON.stringify(s).slice(0, 160));

  /* ---------- 6) Bản mới lỗi → tự quay lại ---------- */
  const dBad = newDevice(BASE); await dBad.eng.load();
  await dBad.eng.checkAndStage(); await dBad.eng.activateStaged(); await dBad.eng.resolveBoot(); await dBad.eng.confirmHealthy(); // đang ở B (stable) khoẻ
  const goodId = dBad.eng.getState().active.id;
  publish(['add-release', '--release-dir', C.dir, '--channel', 'stable']); // C lên stable
  await dBad.eng.checkAndStage(); await dBad.eng.activateStaged();
  let b1 = await dBad.eng.resolveBoot(), b2 = await dBad.eng.resolveBoot(); // lần 1, 2: chưa khoẻ
  ok('R1. Bản mới chưa khoẻ: được thử tối đa 2 lần', b1.serve === mfC.id && b2.serve === mfC.id && dBad.eng.getState().active.attempts === 2);
  let b3 = await dBad.eng.resolveBoot();
  ok('R2. Lần khởi động thứ 3 vẫn chưa khoẻ → cách ly bản C, tự quay về bản tốt trước đó', b3.serve === goodId && !!dBad.eng.getState().quarantined[mfC.id] && dBad.eng.getState().active.healthy);
  c = await dBad.eng.check();
  ok('R3. Bản đã bị cách ly không bị tải lại liên tục', c.status === 'quarantined', JSON.stringify(c));
  // quay lại thủ công (nút trên thiết bị)
  const dMan = newDevice(BASE); await dMan.eng.load(); await dMan.eng.checkAndStage(); await dMan.eng.activateStaged(); await dMan.eng.resolveBoot(); await dMan.eng.confirmHealthy();
  const m1 = await dMan.eng.rollbackLocal('Người dùng chọn quay lại');
  ok('R4. Quay lại thủ công khi chưa có bản dự phòng → về bản đóng gói sẵn, bản vừa bỏ bị cách ly', m1.status === 'rolled-back' && dMan.eng.getState().active === null && (await dMan.eng.resolveBoot()).serve === null && !!dMan.eng.getState().quarantined[dMan.eng.getState().history.filter(h => h.type === 'rollback').length ? Object.keys(dMan.eng.getState().quarantined)[0] : 'x']);
  const m2 = await dMan.eng.rollbackLocal('lần nữa');
  ok('R5. Đã ở bản đóng gói sẵn → "already-bundled", không lỗi', m2.status === 'already-bundled');
  // có bản dự phòng: B (khoẻ) rồi C → quay lại về B
  const dTwo = newDevice(BASE); await dTwo.eng.load();
  publish(['set-pointer', '--channel', 'stable', '--release', mfB.id, '--reason', 'rollback']); // stable tạm về B
  await dTwo.eng.checkAndStage(); await dTwo.eng.activateStaged(); await dTwo.eng.resolveBoot(); await dTwo.eng.confirmHealthy();
  publish(['set-pointer', '--channel', 'stable', '--release', mfC.id, '--reason', 'deploy']); // rồi lên C
  await dTwo.eng.checkAndStage(); await dTwo.eng.activateStaged(); await dTwo.eng.resolveBoot();
  const m3 = await dTwo.eng.rollbackLocal('C có lỗi giao diện');
  ok('R6. Quay lại thủ công khi có bản dự phòng → về đúng bản B (đã khoẻ), C bị cách ly', m3.status === 'rolled-back' && dTwo.eng.getState().active.id === mfB.id && dTwo.eng.getState().active.healthy && !!dTwo.eng.getState().quarantined[mfC.id]);

  /* ---------- 7) Quay lại TOÀN ĐỘI bằng con trỏ mới ---------- */
  const dFleet = newDevice(BASE); await dFleet.eng.load();
  await dFleet.eng.checkAndStage(); await dFleet.eng.activateStaged(); await dFleet.eng.resolveBoot(); await dFleet.eng.confirmHealthy(); // đang ở C
  const seqBefore = readJ(path.join(SITE, 'ota/channels/stable.json')).seq;
  r = publish(['set-pointer', '--channel', 'stable', '--release', mfB.id, '--reason', 'rollback']);
  const ptrAfter = readJ(path.join(SITE, 'ota/channels/stable.json'));
  ok('F1. Lệnh quay lại tạo con trỏ MỚI (seq lớn hơn) trỏ về bản ổn định cũ', r.code === 0 && ptrAfter.seq > seqBefore && ptrAfter.id === mfB.id && ptrAfter.reason === 'rollback', r.out);
  ok('F2. Bản PWA ở gốc trang cũng quay về bản B', readJ(path.join(SITE, 'version.json')).id === mfB.id);
  s = await dFleet.eng.checkAndStage();
  ok('F3. Thiết bị đang ở C nhận lệnh quay lại → tải/đặt chờ bản B (dùng lại tệp, không tải lại)', s.status === 'staged' && s.staged.id === mfB.id && s.staged.reason === 'rollback', JSON.stringify(s).slice(0, 200));
  await dFleet.eng.activateStaged(); await dFleet.eng.resolveBoot(); await dFleet.eng.confirmHealthy();
  ok('F4. Thiết bị đã chạy bản B khoẻ', dFleet.eng.getState().active.id === mfB.id && dFleet.eng.getState().active.healthy);
  r = publish(['set-pointer', '--channel', 'stable', '--release', 'khong-ton-tai-1.0.0']);
  ok('F5. Quay về bản không tồn tại → báo lỗi, con trỏ không đổi', r.code !== 0 && readJ(path.join(SITE, 'ota/channels/stable.json')).id === mfB.id);

  /* ---------- 8) Toàn vẹn trên đĩa + trạng thái hỏng ---------- */
  const dTamp = newDevice(BASE); await dTamp.eng.load(); await dTamp.eng.checkAndStage(); await dTamp.eng.activateStaged(); await dTamp.eng.resolveBoot(); await dTamp.eng.confirmHealthy();
  const tid = dTamp.eng.getState().active.id; fs.appendFileSync(path.join(dTamp.plat.releaseDir(tid), 'modules/hr/hr.js'), '\n// bị sửa trên đĩa\n');
  const bt = await dTamp.eng.resolveBoot();
  ok('I1. Tệp trên đĩa bị sửa sau khi cài → phát hiện lúc khởi động, cách ly, không phục vụ bản hỏng', bt.serve !== tid && !!dTamp.eng.getState().quarantined[tid]);
  const dSt2 = newDevice(BASE); await dSt2.eng.load(); await dSt2.eng.checkAndStage(); await dSt2.eng.activateStaged(); await dSt2.eng.save();
  fs.writeFileSync(path.join(dSt2.dir, 'state.json'), '{hỏng');
  const re = newDevice(BASE, { dir: dSt2.dir }); const loaded = await re.eng.load();
  ok('I2. state.json bị hỏng → khôi phục từ state.bak.json, không mất bản đang dùng', loaded.v === 1);
  fs.writeFileSync(path.join(dSt2.dir, 'state.bak.json'), 'cũng hỏng');
  const re2 = newDevice(BASE, { dir: dSt2.dir }); const l2 = await re2.eng.load();
  ok('I3. Cả hai tệp trạng thái hỏng → về trạng thái sạch (chạy bản đóng gói sẵn), không văng lỗi', l2.active === null && (await re2.eng.resolveBoot()).serve === null);

  /* ---------- 9) Dọn dẹp bản cũ + kiểm tra như thiết bị thật trên URL đã đăng ---------- */
  const dGc = newDevice(BASE); await dGc.eng.load();
  for (let i = 0; i < 2; i++) { await dGc.eng.checkAndStage(); await dGc.eng.activateStaged(); await dGc.eng.resolveBoot(); await dGc.eng.confirmHealthy(); }
  ok('G1. Chỉ giữ bản đang chạy + 1 bản dự phòng (không đầy đĩa)', fs.readdirSync(path.join(dGc.dir, 'releases')).length <= 2);
  const lv = await new Promise(res => { const ch = spawn(process.execPath, [path.join(APP, 'scripts/ota/verify-live.js'), BASE, 'stable'], { env: Object.assign({}, process.env, { AMG_OTA_PUBLIC_KEY_FILE: PUB, AMG_OTA_ALLOW_INSECURE: '1' }) }); let o = ''; ch.stdout.on('data', d => o += d); ch.stderr.on('data', d => o += d); ch.on('close', code => res({ status: code, stdout: o, stderr: '' })); });
  ok('G2. verify-live (kiểm tra sau triển khai như thiết bị thật) đạt trên kênh stable', lv.status === 0 && /ĐẠT/.test(lv.stdout), lv.stdout + lv.stderr);
  const lv2 = await new Promise(res => { const ch = spawn(process.execPath, [path.join(APP, 'scripts/ota/verify-live.js'), BASE, 'stable', '--expect-id', 'khong-phai-ban-nay'], { env: Object.assign({}, process.env, { AMG_OTA_PUBLIC_KEY_FILE: PUB, AMG_OTA_ALLOW_INSECURE: '1' }) }); let o = ''; ch.stdout.on('data', d => o += d); ch.stderr.on('data', d => o += d); ch.on('close', code => res({ status: code, out: o })); });
  ok('G3. verify-live báo KHÔNG ĐẠT khi kênh không trỏ đúng bản mong đợi (chặn thăng cấp)', lv2.status === 1 && /KHÔNG ĐẠT/.test(lv2.out), lv2.out);

  server.close(); fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (ngoại lệ) :: ' + (e && e.stack || e)); server.close(); process.exit(1); });
