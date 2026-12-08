#!/usr/bin/env node
/* Cổng kiểm tra trước khi build/phát hành: cấu hình bộ cài, Android, workflow, bí mật bị lộ, và bản Web (GitHub Pages) không bị ảnh hưởng.
   Chạy: npm run verify  (CI chạy tự động; thất bại → không build/phát hành). */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));
let YAML; try { YAML = require('yaml'); } catch (e) { console.error('Thiếu thư viện "yaml" — chạy npm ci'); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); } };

const pkg = JSON.parse(rd('package.json'));
const eb = YAML.parse(rd('electron-builder.yml'));
const cap = JSON.parse(rd('capacitor.config.json'));

/* --- Phiên bản & định danh --- */
ok('V1. package.json có phiên bản semver', /^\d+\.\d+\.\d+$/.test(pkg.version), pkg.version);
{ let vOk = false, vMsg = ''; try { const out = JSON.parse(cp.execFileSync(process.execPath, [path.join(ROOT, 'scripts/compute-version.js'), '--json'], { env: Object.assign({}, process.env, { GITHUB_REF: '', AMG_ALLOW_SHALLOW: '1' }), stdio: 'pipe' }).toString()); vOk = /^\d+\.\d+\.\d+$/.test(out.version) && Number.isInteger(out.code) && out.code > 0; vMsg = out.version + ' / ' + out.code; } catch (e) { vMsg = e.message; }
  const missingWf = ['ota-deploy.yml', 'release.yml'].filter(f => !/compute-version\.js/.test(rd('.github/workflows/' + f)));
  ok('V9. Số phiên bản tự động (scripts/compute-version.js) hợp lệ, dùng ở cả OTA và build EXE/APK', vOk && !missingWf.length, vMsg + (missingWf.length ? ' :: workflow chưa gọi compute-version.js: ' + missingWf.join(', ') + ' (cần chép đè bản mới vào .github/workflows/)' : '')); }
ok('V2. Tên ứng dụng AOMAGA MES (Windows + Android)', pkg.productName === 'AOMAGA MES' && eb.productName === 'AOMAGA MES' && cap.appName === 'AOMAGA MES');
ok('V3. Mã gói Android ổn định vn.aomaga.mes (Capacitor + Gradle + electron-builder)', cap.appId === 'vn.aomaga.mes' && eb.appId === 'vn.aomaga.mes' && /applicationId "vn\.aomaga\.mes"/.test(rd('android/app/build.gradle')));

/* --- Windows --- */
ok('W1. NSIS x64, tên bộ cài đúng AOMAGA-MES-Setup-x64.exe', eb.win.target[0].target === 'nsis' && eb.win.target[0].arch[0] === 'x64' && eb.nsis.artifactName === 'AOMAGA-MES-Setup-x64.exe');
ok('W2. Cho chọn thư mục cài, tạo shortcut Desktop + Start Menu', eb.nsis.oneClick === false && eb.nsis.allowToChangeInstallationDirectory === true && eb.nsis.createStartMenuShortcut === true && /always|true/.test(String(eb.nsis.createDesktopShortcut)));
ok('W3. Gỡ cài đặt KHÔNG xoá dữ liệu người dùng', eb.nsis.deleteAppDataOnUninstall === false);
const icoSizes = (() => { try { const b = fs.readFileSync(path.join(ROOT, 'build/icon.ico')); const n = b.readUInt16LE(4); const out = []; for (let i = 0; i < n; i++) out.push(b[6 + i * 16] || 256); return out; } catch (e) { return []; } })();
ok('W4. Có icon .ico chứa ảnh 256px (+ các cỡ nhỏ)', icoSizes.includes(256) && icoSizes.includes(16) && icoSizes.includes(32), icoSizes.join(','));
ok('W5. Cập nhật tự động từ GitHub Releases', eb.publish && eb.publish.provider === 'github' && pkg.dependencies['electron-updater']);
const main = rd('electron/main.js');
ok('W6. Electron bảo mật: contextIsolation + sandbox + không nodeIntegration', /contextIsolation: true/.test(main) && /sandbox: true/.test(main) && /nodeIntegration: false/.test(main) && !/nodeIntegration: true/.test(main));
ok('W7. Không ép cài cập nhật khi đang làm việc (chỉ cài khi đóng app hoặc người dùng chọn + có cảnh báo)', /autoInstallOnAppQuit = true/.test(main) && /confirmRisk\(win, 'Vẫn khởi động lại và cài'\)/.test(main));
ok('W8. Đóng cửa sổ có cảnh báo khi còn dữ liệu chưa gửi', /pendingInfo/.test(main) && /__rtdbStatus/.test(main));
ok('W9. Dữ liệu cục bộ nằm ở userData, không ở thư mục cài', !/app\.getAppPath\(\).*writeFile|process\.resourcesPath.*writeFile/.test(main));

/* --- Android --- */
const man = rd('android/app/src/main/AndroidManifest.xml'), gradle = rd('android/app/build.gradle');
const perms = [...man.matchAll(/uses-permission android:name="([^"]+)"/g)].map(m => m[1]);
ok('A1. Quyền Android tối thiểu (chỉ INTERNET)', perms.length === 1 && perms[0] === 'android.permission.INTERNET', perms.join(','));
ok('A2. allowBackup=false, chặn cleartext, không debuggable trong manifest', /allowBackup="false"/.test(man) && /usesCleartextTraffic="false"/.test(man) && !/debuggable/.test(man));
ok('A3. Khoá ký chỉ lấy từ biến môi trường, không có mật khẩu trong gradle', /System\.getenv\("AMG_KEYSTORE_FILE"\)/.test(gradle) && !/(storePassword|keyPassword)\s+["'][^"']+["']/.test(gradle));
ok('A4. Có icon + splash Android', exists('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png') && exists('android/app/src/main/res/drawable/splash.png'));
ok('A5. Plugin Android: app/filesystem/share/splash', ['app', 'filesystem', 'share', 'splash-screen'].every(n => pkg.devDependencies['@capacitor/' + n]));
ok('A6. webDir là www/ (sinh bởi prepare-www)', cap.webDir === 'www');

/* --- Bí mật không được nằm trong repo --- */
const skip = /(^|\/)(node_modules|dist|www|\.git|\.gradle|build)(\/|$)|package-lock\.json$|\.png$|\.ico$|\.zip$|images\.js$/;
const files = []; (function walk(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const rel = path.posix.join(d, e.name); if (skip.test(rel)) continue; e.isDirectory() ? walk(rel) : files.push(rel); } })('.');
const bad = [];
for (const f of files) {
  if ((/\.(jks|keystore|p12|pfx|pem)$/i.test(f) && f !== 'ota/ota-public-key.pem') || /(service-?account|google-services)\.json$/i.test(f)) { bad.push('tệp nhạy cảm: ' + f); continue; }
  let t; try { t = rd(f); } catch (e) { continue; } if (t.length > 3e6) continue;
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(t)) bad.push('khoá riêng trong ' + f);
  if (/"private_key"\s*:/.test(t)) bad.push('private_key trong ' + f);
  if (/AIza[0-9A-Za-z_-]{35}/.test(t)) bad.push('khoá API dạng AIza trong ' + f);
  if (/ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/.test(t)) bad.push('token GitHub trong ' + f);
}
ok('S1. Không có keystore/khoá riêng/service account/token trong source', bad.length === 0, bad.join('; '));
ok('S2. .gitignore chặn keystore, apk, dist, www', ['*.jks', '*.keystore', '*.apk', 'dist/', 'www/'].every(x => rd('.gitignore').split('\n').includes(x)));

/* --- Bản Web / GitHub Pages không bị ảnh hưởng --- */
const idx = rd('index.html');
ok('P1. index.html gốc dùng thư viện host cùng site (vendor/) + Service Worker, KHÔNG chứa mã native', /vendor\/react\.production\.min\.js/.test(idx) && /serviceWorker\.register\('sw\.js'\)/.test(idx) && !/native-bridge|Content-Security-Policy/.test(idx));
ok('P2. manifest.json + sw.js còn nguyên; có .nojekyll', exists('manifest.json') && exists('sw.js') && exists('.nojekyll'));
ok('P3. Mọi thư viện trong vendor/ có mặt, đúng phiên bản đã ghim và khai báo trong scripts/lib/build-web.js', [['react.production.min.js','react@18.2.0'],['react-dom.production.min.js','react-dom@18.2.0'],['prop-types.min.js','prop-types@15.8.1'],['Recharts.js','recharts@2.8.0'],['xlsx.full.min.js','xlsx@0.18.5']].every(([f,v]) => idx.includes('vendor/' + f) && exists('vendor/' + f) && idx.includes(v) && rd('scripts/lib/build-web.js').includes(v)));
ok('P4. vendor/ trùng từng byte với gói npm đã ghim (không bị sửa tay)', [['react/umd/react.production.min.js','react.production.min.js'],['react-dom/umd/react-dom.production.min.js','react-dom.production.min.js'],['prop-types/prop-types.min.js','prop-types.min.js'],['recharts/umd/Recharts.js','Recharts.js'],['xlsx/dist/xlsx.full.min.js','xlsx.full.min.js']].every(([from,to]) => !exists('node_modules/' + from) || require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'node_modules',from))).digest('hex') === require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'vendor',to))).digest('hex')));

/* --- Workflow --- */
const wf = {}; for (const f of fs.readdirSync(path.join(ROOT, '.github/workflows'))) wf[f] = YAML.parse(rd('.github/workflows/' + f));
const rel = wf['release.yml'], ci = wf['ci.yml'];
ok('G1. release.yml chạy khi tag v* và có nút chạy tay', rel && rel.on.push.tags.includes('v*') && 'workflow_dispatch' in rel.on);
const jobs = rel ? Object.values(rel.jobs) : [];
ok('G2. Build EXE trên windows-latest, APK trên ubuntu-latest', jobs.some(j => j['runs-on'] === 'windows-latest') && jobs.some(j => j['runs-on'] === 'ubuntu-latest'));
ok('G3. Release chỉ chạy sau khi kiểm thử + build xong', rel && rel.jobs.release && [].concat(rel.jobs.release.needs).length >= 2);
ok('G4. ci.yml chạy kiểm thử trên push/pull_request', ci && 'push' in ci.on && 'pull_request' in ci.on);
const wfAll = Object.keys(wf).map(f => rd(".github/workflows/" + f)).join("\n");
ok('G5. Workflow không in bí mật ra log (không echo secrets)', !/echo\s+.*\$\{\{\s*secrets\./.test(wfAll));
ok('G6. Quyền mặc định chỉ đọc; contents: write chỉ ở job release', rel && rel.permissions.contents === 'read' && rel.jobs.release.permissions.contents === 'write' && Object.entries(rel.jobs).every(([k, j]) => k === 'release' || !j.permissions));
const npmRuns = [...wfAll.matchAll(/npm run ([\w:-]+)/g)].map(m => m[1]);
ok('G7. Mọi "npm run" trong workflow tồn tại trong package.json', npmRuns.every(s => pkg.scripts[s]), npmRuns.filter(s => !pkg.scripts[s]).join(','));

/* --- Cú pháp --- */
const jsFiles = ['electron/main.js', 'electron/preload.js', 'native/native-bridge.js', ...fs.readdirSync(path.join(ROOT, 'scripts')).filter(f => f.endsWith('.js')).map(f => 'scripts/' + f)];
let synErr = ''; jsFiles.forEach(f => { try { cp.execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }); } catch (e) { synErr += f + ' '; } });
ok('X1. Cú pháp JS của electron/native/scripts', !synErr, synErr);


/* --- Cập nhật từ xa (OTA) --- */
const crypto = require('crypto');
ok('O1. Có lõi OTA, bộ chuyển đổi Node/Android, dựng/ký/đăng/kiểm tra sau đăng', ['ota/ota-core.js', 'ota/node-platform.js', 'native/ota-android.js', 'electron/ota.js', 'core/ota.js', 'modules/admin/updatecenter.js', 'scripts/lib/build-web.js', 'scripts/ota/build-release.js', 'scripts/ota/publish.js', 'scripts/ota/sign.js', 'scripts/ota/verify-live.js', 'scripts/ota/keygen.js'].every(exists));
let pubOk = true, pubMsg = '';
if (exists('ota/ota-public-key.pem')) { try { const k = crypto.createPublicKey(rd('ota/ota-public-key.pem')); pubOk = k.asymmetricKeyType === 'ec' && k.asymmetricKeyDetails.namedCurve === 'prime256v1'; } catch (e) { pubOk = false; pubMsg = e.message; } }
ok('O2. Khoá công khai OTA (nếu đã tạo) hợp lệ, ECDSA P-256', pubOk, pubMsg);
const leaked = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(node_modules|\.git|www|dist|dist-release)$/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(pem|key|p8|pfx|jks)$/i.test(e.name) && !/public/i.test(e.name)) leaked.push(path.relative(ROOT, p)); else if (/\.(js|json|yml|yaml|md|html)$/.test(e.name) && !/package-lock|images\.js/.test(e.name) && /-----BEGIN (EC |RSA )?PRIVATE KEY-----/.test(fs.readFileSync(p, 'utf8')) && !/verify-repo|keygen|sign\.js|kiem-thu/.test(p)) leaked.push(path.relative(ROOT, p)); } })(ROOT);
ok('O3. Không có khoá riêng OTA trong source', leaked.length === 0, leaked.join(','));
ok('O4. .gitignore chặn khoá riêng OTA', rd('.gitignore').includes('*private*.pem'));
const od = wf['ota-deploy.yml'], orb = wf['ota-rollback.yml'];
ok('O5. ota-deploy.yml chạy khi push main; đăng staging rồi mới thăng cấp stable (production); chỉ sau khi kiểm thử đạt', od && od.on.push.branches.includes('main') && od.jobs.publish.needs === 'verify' && od.jobs.promote.needs === 'publish' && od.jobs.promote.environment === 'production');
ok('O6. Có kiểm tra như thiết bị thật (verify-live) sau khi đăng staging VÀ stable', /verify-live\.js[^\n]*staging/.test(rd('.github/workflows/ota-deploy.yml')) && /verify-live\.js[^\n]*stable/.test(rd('.github/workflows/ota-deploy.yml')));
ok('O7. ota-rollback.yml có nút chạy tay (quay lại / thăng cấp)', orb && 'workflow_dispatch' in orb.on && orb.on.workflow_dispatch.inputs.release_id);
const otaWfText = Object.keys(wf).map(f => rd(".github/workflows/" + f)).join("\n");
ok('O8. Khoá ký chỉ lấy từ secrets.OTA_SIGNING_KEY, không in ra log', /secrets\.OTA_SIGNING_KEY/.test(otaWfText) && !/echo[^\n]*OTA_SIGNING_KEY/.test(otaWfText.replace(/\[ -n "\$OTA_SIGNING_KEY" \][^\n]*/g, '')));
ok('O9. Quyền workflow OTA: mặc định chỉ đọc; contents: write chỉ ở job đăng/thăng cấp/quay lại', od.permissions.contents === 'read' && od.jobs.verify.permissions === undefined && od.jobs.publish.permissions.contents === 'write');
const pre = rd('electron/preload.js');
ok('O10. Preload Electron chỉ lộ các lệnh OTA cố định (không lộ ipcRenderer/Node)', /amg:ota:state/.test(pre) && !/expose[^;]*ipcRenderer\s*[,}]/.test(pre) && !/require\('fs'\)|child_process/.test(pre));
ok('O11. Tiến trình chính chỉ nhận lệnh OTA từ giao diện app://aomaga/', /senderFrame\.url\.startsWith\('app:\/\/aomaga\//.test(main));
const bw = rd('scripts/lib/build-web.js');
ok('O12. CSP của bản phát hành: không unsafe-eval, không cho tải script ngoài', !/unsafe-eval/.test(bw) && /script-src 'self' 'unsafe-inline'/.test(bw));
ok('O13. electron-builder đóng gói lõi OTA; electron-updater chỉ dùng cho bộ cài (không cập nhật giao diện)', eb.files.includes('ota/ota-core.js') && eb.files.includes('ota/node-platform.js') && /Cập nhật: electron-updater|bộ cài/.test(main));
/* --- Cập nhật BẮT BUỘC (Global Update Manager, v78) --- */
ok('FU1. Có Global Update Manager, chính sách phát hành, kiểm tra bản đang phục vụ và tín hiệu realtime', ['core/forceupdate.js', 'ota/release-policy.json', 'scripts/ota/verify-root.js', 'scripts/ota/signal-realtime.js'].every(exists));
{ let pol = {}; try { pol = JSON.parse(rd('ota/release-policy.json')); } catch (e) { /* báo lỗi bên dưới */ }
  ok('FU2. release-policy.json hợp lệ; mặc định mọi bản chính thức là BẮT BUỘC', /^(mandatory|normal|silent)$/.test(pol.releaseType) && pol.releaseType === 'mandatory' && (pol.minimumVersion === '' || /^\d+\.\d+\.\d+$/.test(pol.minimumVersion)) && !!pol.title && !!pol.message, JSON.stringify(pol).slice(0, 120)); }
{ const html = rd('index.html'), swt = rd('sw.js');
  ok('FU3. index.html + sw.js tích hợp core/forceupdate.js (nạp sau ota.js, tiền nạp, version.json không bị SW giữ)', html.indexOf('core/ota.js') < html.indexOf('core/forceupdate.js') && html.indexOf('core/forceupdate.js') < html.indexOf('core/boot.js') && swt.includes("'./core/forceupdate.js'") && /version\.json'\) \|\| u\.searchParams\.has\('_fu'\)/.test(swt)); }
{ const t = rd('.github/workflows/ota-deploy.yml');
  ok('FU4. ota-deploy.yml: xác minh bản đang phục vụ rồi MỚI phát tín hiệu realtime (chỉ sau verify-live stable)', t.indexOf("verify-live.js \"$AMG_OTA_BASE_URL\" stable") > -1 && t.indexOf('verify-live.js "$AMG_OTA_BASE_URL" stable') < t.indexOf('verify-root.js') && t.indexOf('verify-root.js') < t.lastIndexOf('signal-realtime.js')); }
ok('FU5. Mã nguồn forceupdate.js không xóa dữ liệu nghiệp vụ (chỉ cache mes-*)', (() => { const t = rd('core/forceupdate.js'); return /\^mes-/.test(t) && !/localStorage\.clear|indexedDB\.deleteDatabase/.test(t); })());

console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
