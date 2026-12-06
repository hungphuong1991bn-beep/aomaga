#!/usr/bin/env node
/* Quản lý cây máy chủ OTA (nhánh ota-hosting, được GitHub Pages phục vụ qua HTTPS).
     <site>/ota/releases/<id>/...      mỗi bản phát hành bất biến (đã ký)
     <site>/ota/channels/<kênh>.json   con trỏ phiên bản (đã ký, seq tăng dần)  — stable | staging
     <site>/ota/history.json           lịch sử hiển thị trong Trung tâm cập nhật (chỉ để xem, thiết bị không dựa vào)
     <site>/index.html, sw.js, ...     bản PWA = bản stable mới nhất (cho người dùng trình duyệt)
   Lệnh:
     add-release --release-dir D --site S --channel stable|staging [--reason deploy]
     set-pointer --site S --channel stable|staging --release ID [--reason rollback] [--release-type mandatory|normal|silent] [--min-version X.Y.Z]   (quay lại / thăng cấp một bản đã có)
     list --site S
   Khoá ký: biến môi trường OTA_SIGNING_KEY (PEM) hoặc OTA_SIGNING_KEY_FILE. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { loadPrivateKey, signBytes } = require('./sign');
const Core = require('../../ota/ota-core');
const { walk, ROOT } = require('../lib/build-web');

const argv = process.argv.slice(2), cmd = argv[0];
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const KEEP_RELEASES = parseInt(process.env.OTA_KEEP_RELEASES || '20', 10);
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const die = m => { console.error('LỖI publish: ' + m); process.exit(1); };
const site = path.resolve(arg('--site', '') || die('thiếu --site')), otaDir = path.join(site, 'ota');
const channel = arg('--channel', 'stable'); if (!Core.CHANNELS[channel] && cmd !== 'list') die('kênh phải là stable hoặc staging');
const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return d; } };

function copyTree(src, dst) { fs.mkdirSync(dst, { recursive: true }); for (const f of walk(src)) { const to = path.join(dst, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(src, f), to); } }
function verifyOwn(relDir) { // kiểm tra lại bằng khoá CÔNG KHAI trong repo: chữ ký + SHA-256 từng tệp (không đăng bản lỗi)
  const pub = crypto.createPublicKey(fs.readFileSync(process.env.AMG_OTA_PUBLIC_KEY_FILE || path.join(ROOT, 'ota', 'ota-public-key.pem')));
  const mfBytes = fs.readFileSync(path.join(relDir, 'release.json'));
  const sig = Buffer.from(fs.readFileSync(path.join(relDir, 'release.sig'), 'utf8').trim(), 'base64');
  if (!crypto.verify('sha256', mfBytes, { key: pub, dsaEncoding: 'ieee-p1363' }, sig)) die('Chữ ký release.json KHÔNG khớp khoá công khai ota/ota-public-key.pem (sai khoá ký?)');
  const m = Core.validateManifest(JSON.parse(mfBytes));
  for (const f of m.files) { const p = path.join(relDir, f.p); if (!fs.existsSync(p) || sha(fs.readFileSync(p)) !== f.h) die('Tệp không khớp manifest: ' + f.p); }
  return { manifest: m, manifestSha256: sha(mfBytes) };
}
function writePointer(manifest, manifestSha256, reason) {
  const key = loadPrivateKey(), ptrFile = path.join(otaDir, 'channels', channel + '.json');
  const prev = readJson(ptrFile, null);
  const seq = Math.max((prev && prev.seq || 0) + 1, Math.floor(Date.now() / 1000));
  const ptr = { schema: 1, app: 'aomaga-mes', channel, seq, version: manifest.version, id: manifest.id, build: manifest.build, release: 'releases/' + manifest.id,
    manifestSha256, issuedAt: new Date().toISOString(), reason, minShell: manifest.minShell, dataSchema: manifest.dataSchema, notes: (manifest.notes || []).slice(0, 12) };
  const bytes = Buffer.from(JSON.stringify(ptr, null, 2) + '\n');
  fs.mkdirSync(path.dirname(ptrFile), { recursive: true });
  fs.writeFileSync(ptrFile, bytes); fs.writeFileSync(path.join(otaDir, 'channels', channel + '.sig'), signBytes(key, bytes) + '\n');
  return ptr;
}
function addHistory(ptr, manifest) {
  const hf = path.join(otaDir, 'history.json'), h = readJson(hf, { schema: 1, items: [] });
  h.items.unshift({ ts: ptr.issuedAt, channel, reason: ptr.reason, version: ptr.version, id: ptr.id, build: ptr.build, commit: manifest.commit, builtAt: manifest.builtAt, notes: ptr.notes, seq: ptr.seq });
  h.items = h.items.slice(0, 200); h.updatedAt = ptr.issuedAt;
  fs.writeFileSync(hf, JSON.stringify(h, null, 2) + '\n');
}
function refreshRootApp(relDir) { // bản PWA ở thư mục gốc của trang = bản stable mới nhất
  const keep = new Set(['ota', '.git', '.nojekyll', 'CNAME', '.github']);
  for (const e of fs.readdirSync(site)) if (!keep.has(e)) fs.rmSync(path.join(site, e), { recursive: true, force: true });
  copyTree(relDir, site); fs.writeFileSync(path.join(site, '.nojekyll'), '');
}
/* version.json ở THƯ MỤC GỐC trang = tệp mà Global Update Manager của mọi thiết bị đọc. Chỉ được ghi trong CÙNG commit với toàn bộ tệp ứng dụng của bản đó
   (refreshRootApp + tệp này đi chung một lần đẩy → GitHub Pages phát hành nguyên tử), nên không bao giờ có version.json mới mà thiếu tệp ứng dụng.
   - seq/publishedAt/reason: lấy từ con trỏ đã ký.
   - Quay lại (rollback): LUÔN bắt buộc, để thiết bị đang chạy bản bị thu hồi phải chuyển về bản ổn định.
   - --release-type / --min-version: ghi đè khi thăng cấp/quay lại thủ công (không cần dựng lại). */
function finalizeRootVersion(ptr) {
  const f = path.join(site, 'version.json'), v = readJson(f, null); if (!v) die('Không có version.json trong bản phát hành — không thể báo phiên bản cho thiết bị.');
  v.schema = 2; v.buildId = v.buildId || v.id; v.seq = ptr.seq; v.publishedAt = ptr.issuedAt; v.reason = ptr.reason;
  const t = arg('--release-type', ''), m = arg('--min-version', '');
  if (t) { if (!/^(mandatory|normal|silent)$/.test(t)) die('--release-type phải là mandatory | normal | silent'); v.releaseType = t; v.mandatory = t === 'mandatory'; }
  if (m) { if (!/^\d+\.\d+\.\d+$/.test(m)) die('--min-version phải dạng X.Y.Z'); v.minimumVersion = m; }
  if (ptr.reason === 'rollback') {
    v.releaseType = 'mandatory'; v.mandatory = true; v.title = 'Cần chuyển về phiên bản ổn định';
    v.message = 'Phiên bản bạn đang dùng đã bị thu hồi. Hãy cập nhật để chuyển về phiên bản ổn định.';
    v.releaseNotes = ['Quay lại phiên bản ổn định v' + v.version + (ptr.notes && ptr.notes[0] ? ' — ' + ptr.notes[0] : '')];
  }
  fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
  return v;
}
function prune() {
  const referenced = new Set(); for (const c of Object.keys(Core.CHANNELS)) { const p = readJson(path.join(otaDir, 'channels', c + '.json'), null); if (p) referenced.add(Core.relIdOf(p.release)); }
  const dir = path.join(otaDir, 'releases'); if (!fs.existsSync(dir)) return;
  const all = fs.readdirSync(dir).map(n => ({ n, t: readJson(path.join(dir, n, 'release.json'), {}).build || 0 })).sort((a, b) => b.t - a.t);
  all.slice(KEEP_RELEASES).forEach(x => { if (!referenced.has(x.n)) fs.rmSync(path.join(dir, x.n), { recursive: true, force: true }); });
}

if (cmd === 'add-release') {
  const src = path.resolve(arg('--release-dir', '') || die('thiếu --release-dir'));
  const manifest = JSON.parse(fs.readFileSync(path.join(src, 'release.json'), 'utf8'));
  const dst = path.join(otaDir, 'releases', manifest.id);
  fs.rmSync(dst, { recursive: true, force: true }); copyTree(src, dst);
  fs.writeFileSync(path.join(dst, 'release.sig'), signBytes(loadPrivateKey(), fs.readFileSync(path.join(dst, 'release.json'))) + '\n');
  const v = verifyOwn(dst);
  const ptr = writePointer(v.manifest, v.manifestSha256, arg('--reason', 'deploy'));
  addHistory(ptr, v.manifest);
  if (channel === 'stable') { refreshRootApp(dst); const rv = finalizeRootVersion(ptr); console.log(`version.json gốc: ${rv.buildId} · ${rv.releaseType}${rv.minimumVersion ? ' · tối thiểu ' + rv.minimumVersion : ''}`); }
  prune();
  console.log(`Đã đăng ${v.manifest.id} lên kênh ${channel} (seq ${ptr.seq}).`);
} else if (cmd === 'set-pointer') {
  let id = arg('--release', '') || die('thiếu --release');
  if (id === 'previous') { // bản liền trước bản đang trỏ, theo lịch sử của kênh này
    const cur = readJson(path.join(otaDir, 'channels', channel + '.json'), null), h = readJson(path.join(otaDir, 'history.json'), { items: [] }).items.filter(x => x.channel === channel);
    const prev = h.find(x => cur && x.id !== cur.id && fs.existsSync(path.join(otaDir, 'releases', x.id)));
    if (!prev) die('Không tìm thấy bản trước đó còn trên máy chủ.'); id = prev.id;
  } else if (id === 'staging' || id === 'stable') { // thăng cấp: kênh này trỏ tới bản mà kênh kia đang dùng
    const o = readJson(path.join(otaDir, 'channels', id + '.json'), null); if (!o) die('Kênh ' + id + ' chưa có bản nào.'); id = o.id;
  }
  if (Core.relIdOf('releases/' + id) !== id) die('mã bản phát hành không hợp lệ');
  const dst = path.join(otaDir, 'releases', id); if (!fs.existsSync(dst)) die('Không có bản ' + id + ' trên máy chủ (đã bị dọn?). Các bản hiện có: ' + (fs.existsSync(path.join(otaDir, 'releases')) ? fs.readdirSync(path.join(otaDir, 'releases')).join(', ') : '(không)'));
  const v = verifyOwn(dst);
  const ptr = writePointer(v.manifest, v.manifestSha256, arg('--reason', 'rollback'));
  addHistory(ptr, v.manifest);
  if (channel === 'stable') { refreshRootApp(dst); const rv = finalizeRootVersion(ptr); console.log(`version.json gốc: ${rv.buildId} · ${rv.releaseType}${rv.minimumVersion ? ' · tối thiểu ' + rv.minimumVersion : ''}`); }
  console.log(`Kênh ${channel} → ${id} (seq ${ptr.seq}, lý do ${ptr.reason}).`);
} else if (cmd === 'list') {
  const dir = path.join(otaDir, 'releases');
  const rel = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  for (const c of Object.keys(Core.CHANNELS)) { const p = readJson(path.join(otaDir, 'channels', c + '.json'), null); console.log(`kênh ${c}: ${p ? p.id + ' (seq ' + p.seq + ', ' + p.reason + ')' : '(chưa có)'}`); }
  console.log('các bản có sẵn: ' + (rel.join(', ') || '(không)'));
} else die('Lệnh: add-release | set-pointer | list');
