'use strict';
/* Dựng MỘT bản web duy nhất cho mọi nền tảng (trình duyệt/PWA, Windows, Android) từ source.
   - Thư viện CDN được đóng gói sẵn trong vendor/ đúng phiên bản đã ghim → không phụ thuộc CDN, nội dung cố định theo SHA-256.
   - Thêm chính sách bảo mật nội dung (CSP) và cầu nối native + cấu hình OTA.
   - Sinh sw.js (danh sách tệp tiền nạp + tên cache theo mã bản phát hành) và release.json (danh sách tệp + SHA-256).
   KHÔNG sửa file gốc: mọi thay đổi chỉ nằm trong thư mục đầu ra. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const APP_DIRS = ['assets', 'core', 'data', 'domain', 'modules', 'ui'];
const VENDOR = [
  { cdn: 'https://cdn.jsdelivr.net/npm/react@18.2.0/umd/react.production.min.js', from: 'react/umd/react.production.min.js', to: 'react.production.min.js', dep: 'react', ver: '18.2.0' },
  { cdn: 'https://cdn.jsdelivr.net/npm/react-dom@18.2.0/umd/react-dom.production.min.js', from: 'react-dom/umd/react-dom.production.min.js', to: 'react-dom.production.min.js', dep: 'react-dom', ver: '18.2.0' },
  { cdn: 'https://cdn.jsdelivr.net/npm/prop-types@15.8.1/prop-types.min.js', from: 'prop-types/prop-types.min.js', to: 'prop-types.min.js', dep: 'prop-types', ver: '15.8.1' },
  { cdn: 'https://cdn.jsdelivr.net/npm/recharts@2.8.0/umd/Recharts.min.js', from: 'recharts/umd/Recharts.js', to: 'Recharts.js', dep: 'recharts', ver: '2.8.0' },
  { cdn: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', from: 'xlsx/dist/xlsx.full.min.js', to: 'xlsx.full.min.js', dep: 'xlsx', ver: '0.18.5' }
];

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out); else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
function fail(msg) { const e = new Error('LỖI build: ' + msg); e.fatal = true; throw e; }

function originOf(url) { try { return new URL(url).origin; } catch (e) { return ''; } }

function readPublicKeySpki(pemPath) {
  if (!fs.existsSync(pemPath)) return '';
  const key = crypto.createPublicKey(fs.readFileSync(pemPath));
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails.namedCurve !== 'prime256v1') fail('Khoá công khai OTA phải là ECDSA P-256 (prime256v1).');
  return key.export({ type: 'spki', format: 'der' }).toString('base64');
}

const SEMVER = /^\d+\.\d+\.\d+$/;
const cmpSemver = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
/* Chính sách phát hành (ota/release-policy.json + biến môi trường/tham số ghi đè) → các trường của version.json.
   Mặc định mọi bản phát hành chính thức là BẮT BUỘC. Giá trị sai → dừng build (không phát hành nhầm). */
function readReleasePolicy(SRC, version, opts) {
  let pol = {};
  try { pol = JSON.parse(fs.readFileSync(path.join(SRC, 'ota', 'release-policy.json'), 'utf8')); } catch (e) { /* không có tệp: dùng mặc định */ }
  const env = process.env, pick = (o, e, p, d) => String(o !== undefined && o !== '' ? o : (e !== undefined && e !== '' ? e : (p !== undefined && p !== '' ? p : d))).trim();
  const type = pick(opts.releaseType, env.AMG_RELEASE_TYPE, pol.releaseType, 'mandatory');
  if (!/^(mandatory|normal|silent)$/.test(type)) fail('releaseType phải là mandatory | normal | silent (nhận được: ' + type + ')');
  const min = pick(opts.minimumVersion, env.AMG_MIN_VERSION, pol.minimumVersion, '');
  if (min && !SEMVER.test(min)) fail('minimumVersion phải dạng X.Y.Z (nhận được: ' + min + ')');
  if (min && SEMVER.test(version) && cmpSemver(min, version) > 0) fail(`minimumVersion (${min}) không được lớn hơn phiên bản đang phát hành (${version}) — mọi thiết bị sẽ bị chặn mà không có bản nào để cập nhật.`);
  const clip = (v, n) => String(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  return { releaseType: type, mandatory: type === 'mandatory', minimumVersion: min,
    title: clip(pick(opts.title, env.AMG_RELEASE_TITLE, pol.title, 'Đã có phiên bản mới!'), 120),
    message: clip(pick(opts.message, env.AMG_RELEASE_MESSAGE, pol.message, 'Hệ thống vừa phát hành phiên bản mới. Vui lòng cập nhật để tiếp tục sử dụng AOMAGA MES.'), 400) };
}

/* opts: { outDir, version, commit, build, builtAt, notes[], otaBaseUrl, channelHint, minShell:{electron,android}, dataSchema, requireOta, releaseType, minimumVersion, title, message } */
function buildWeb(opts) {
  const SRC = path.resolve(opts.root || ROOT); // thư mục source (mặc định: repo; bộ kiểm thử truyền bản sao)
  const pkg = JSON.parse(fs.readFileSync(path.join(SRC, 'package.json'), 'utf8'));
  const OUT = path.resolve(opts.outDir);
  const version = opts.version || pkg.version;
  const commit = (opts.commit || process.env.GITHUB_SHA || 'local').slice(0, 7);
  const id = `${version}-${commit}`;
  const builtAt = opts.builtAt || new Date().toISOString();
  const build = opts.build || Math.floor(Date.parse(builtAt) / 1000);
  const otaCfg = JSON.parse(fs.readFileSync(path.join(SRC, 'ota', 'ota-config.json'), 'utf8'));
  const baseUrl = (opts.otaBaseUrl !== undefined ? opts.otaBaseUrl : (process.env.AMG_OTA_BASE_URL || otaCfg.baseUrl || '')).trim();
  if (baseUrl && !/^https:\/\/.+\/$/.test(baseUrl) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/.*\/$/.test(baseUrl)) fail('otaBaseUrl phải là https://.../ và kết thúc bằng "/": ' + baseUrl);
  const pubSpki = readPublicKeySpki(process.env.AMG_OTA_PUBLIC_KEY_FILE || path.join(SRC, 'ota', 'ota-public-key.pem'));
  if (opts.requireOta && !pubSpki) fail('Thiếu ota/ota-public-key.pem — chạy "npm run ota:keygen" một lần rồi commit khoá công khai.');

  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://*.firebasedatabase.app https://*.firebaseio.com" + (baseUrl ? ' ' + originOf(baseUrl) : ''),
    "worker-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-src 'none'"
  ].join('; ');

  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });
  APP_DIRS.forEach(d => copyDir(path.join(SRC, d), path.join(OUT, d)));
  fs.copyFileSync(path.join(SRC, 'manifest.json'), path.join(OUT, 'manifest.json'));

  // vendor
  fs.mkdirSync(path.join(OUT, 'vendor'), { recursive: true });
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  for (const v of VENDOR) {
    const src = path.join(SRC, 'node_modules', v.from);
    if (!fs.existsSync(src)) fail('thiếu ' + v.from + ' — chạy "npm ci" trước.');
    const real = JSON.parse(fs.readFileSync(path.join(SRC, 'node_modules', v.dep, 'package.json'), 'utf8')).version;
    if (real !== v.ver) fail(`${v.dep} đang là ${real}, index.html dùng ${v.ver}: phải trùng phiên bản.`);
    fs.copyFileSync(src, path.join(OUT, 'vendor', v.to));
    // v64: bản Web đã host thư viện trong vendor/ (cùng tên tệp). Vẫn chấp nhận index.html kiểu cũ dùng CDN (tự đổi sang vendor/).
    if (html.indexOf(v.cdn) >= 0) html = html.split(v.cdn).join('vendor/' + v.to);
    else if (html.indexOf('vendor/' + v.to) < 0) fail('index.html không tham chiếu vendor/' + v.to + ' hoặc ' + v.cdn + ' — cập nhật danh sách VENDOR.');
  }
  if (html.indexOf('<!-- Service Worker -->') < 0) fail('không tìm thấy khối Service Worker trong index.html');

  // Chuỗi truy vấn ?v=69.0 (do người viết đặt tay) → mã bản phát hành: tệp đổi nội dung thì URL đổi, không bị bộ nhớ đệm HTTP giữ bản cũ
  html = html.replace(/(src="(?!https?:)[^"?]+)\?v=[^"]*"/g, `$1?v=${id}"`);

  const headAt = html.indexOf('<head>');
  if (headAt < 0) fail('không tìm thấy <head>');
  // v78: các script native cũng gắn ?v=<mã bản> — nếu không, bộ đệm HTTP (GitHub Pages max-age=600) có thể giữ ota-config.js CŨ sau khi đã cập nhật → nhãn phiên bản sai so với mã đang chạy
  const inject = `\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <script src="native/ota-config.js?v=${id}"></script>\n  <script src="native/native-bridge.js?v=${id}"></script>\n  <script src="native/ota-core.js?v=${id}"></script>\n  <script src="native/ota-android.js?v=${id}"></script>`;
  html = html.slice(0, headAt + 6) + inject + html.slice(headAt + 6);
  if (/<script[^>]+src="https?:/i.test(html)) fail('còn script tải từ internet trong index.html');
  fs.writeFileSync(path.join(OUT, 'index.html'), html);

  // Cầu nối native + OTA
  fs.mkdirSync(path.join(OUT, 'native'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'native', 'native-bridge.js'), fs.readFileSync(path.join(SRC, 'native', 'native-bridge.js'), 'utf8').replace('__AMG_VERSION__', version));
  fs.copyFileSync(path.join(SRC, 'ota', 'ota-core.js'), path.join(OUT, 'native', 'ota-core.js'));
  fs.copyFileSync(path.join(SRC, 'native', 'ota-android.js'), path.join(OUT, 'native', 'ota-android.js'));
  const cfg = { app: { id, version, build, commit, builtAt }, baseUrl, channel: otaCfg.channel || 'stable', publicKeySpki: pubSpki, dataSchema: opts.dataSchema || 1 };
  fs.writeFileSync(path.join(OUT, 'native', 'ota-config.js'), '/* Sinh tự động bởi scripts/lib/build-web.js — không sửa tay. */\nwindow.AMG_OTA_CONFIG = ' + JSON.stringify(cfg) + ';\nwindow.AMG_BUILD = window.AMG_OTA_CONFIG.app;\n');

  // sw.js: tên cache theo mã bản phát hành + danh sách tệp tiền nạp = đúng các tệp của bản này
  let sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
  const NATIVE_TAGGED = /^native\/(ota-config|native-bridge|ota-core|ota-android)\.js$/;
  const precache = ['./', ...walk(OUT).filter(f => !/^(release\.(json|sig)|version\.json|sw\.js)$/.test(f)).sort().map(f => './' + f + (NATIVE_TAGGED.test(f) ? '?v=' + id : ''))];
  sw = sw.replace(/const V = '[^']*';[^\n]*/, `const V = 'mes-${id}';`);
  sw = sw.replace(/const CDN = \[[\s\S]*?\n\];/, 'const CDN = []; // bản phát hành đã đóng gói sẵn thư viện trong vendor/');
  sw = sw.replace(/const APP = \[[\s\S]*?\n\];/, 'const APP = [\n' + precache.map(f => `  '${f}',`).join('\n') + '\n];');
  if (!sw.includes(`'mes-${id}'`) || !sw.includes("'./vendor/react.production.min.js'")) fail('không sinh được sw.js');
  fs.writeFileSync(path.join(OUT, 'sw.js'), sw);

  // version.json = TỆP QUẢN LÝ PHIÊN BẢN TẬP TRUNG mà Global Update Manager (core/forceupdate.js) đọc từ máy chủ.
  // Giữ nguyên các khoá cũ (id, build, commit, builtAt) cho core/ota.js; thêm các khoá của cập nhật bắt buộc.
  const policy = readReleasePolicy(SRC, version, opts);
  const releaseNotes = (opts.notes || []).map(s => String(s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300)).filter(Boolean).slice(0, 12);
  fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ schema: 2, name: 'AOMAGA MES', version, buildId: id, id, build, commit, builtAt, releaseDate: builtAt,
    releaseType: policy.releaseType, mandatory: policy.mandatory, title: policy.title, message: policy.message, releaseNotes, minimumVersion: policy.minimumVersion }, null, 2) + '\n');

  // kiểm tra: mọi script/link cục bộ trong index.html phải tồn tại
  const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"#]+)"/g)].map(m => m[1]).filter(u => !/^(https?:|data:)/.test(u));
  const missing = refs.map(u => u.split('?')[0]).filter(u => !fs.existsSync(path.join(OUT, u)));
  if (missing.length) fail('index.html tham chiếu tệp không tồn tại: ' + missing.join(', '));

  // release.json (chưa ký). Tệp ký riêng bởi scripts/ota/sign.js
  const files = walk(OUT).filter(f => f !== 'release.json' && f !== 'release.sig').sort()
    .map(f => { const b = fs.readFileSync(path.join(OUT, f)); return { p: f, h: sha256(b), s: b.length }; });
  const manifest = {
    schema: 1, app: 'aomaga-mes', id, version, build, commit, builtAt,
    notes: (opts.notes || []).slice(0, 30).map(s => String(s).slice(0, 300)),
    minShell: opts.minShell || { electron: '1.1.0', android: '1.1.0' }, // bộ cài đầu tiên có cập nhật từ xa là 1.1.0
    dataSchema: opts.dataSchema || 1, entry: 'index.html', files
  };
  fs.writeFileSync(path.join(OUT, 'release.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { outDir: OUT, id, version, build, commit, files: files.length, refs: refs.length, vendor: VENDOR.length, baseUrl, hasKey: !!pubSpki, releaseType: policy.releaseType };
}

module.exports = { buildWeb, walk, sha256, ROOT, VENDOR };
