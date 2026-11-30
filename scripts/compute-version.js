#!/usr/bin/env node
/* Tính SỐ PHIÊN BẢN TỰ ĐỘNG cho mọi lần build (OTA, EXE, APK) — dùng chung cho các workflow.
   Quy tắc:
     • Tag vX.Y.Z (GITHUB_REF=refs/tags/v...)  → đúng số trong tag (đường phát hành thủ công cũ).
     • Còn lại (đẩy code lên main / chạy tay)   → MAJOR.MINOR lấy từ package.json, PATCH = số commit của nhánh
       (git rev-list --count HEAD). Mỗi lần đẩy code mới → số commit tăng → phiên bản mới (vd 1.1.412 → 1.1.413).
       Muốn đổi 1.1.x thành 1.2.x: sửa "version" trong package.json thành 1.2.0 (PATCH vẫn tự tăng tiếp).
   versionCode Android = MAJOR·10.000.000 + MINOR·100.000 + PATCH (luôn tăng, PATCH tới 99.999, MINOR tới 99).
   Dùng:  node scripts/compute-version.js            → in "version=… code=…" và ghi vào $GITHUB_OUTPUT nếu có
          node scripts/compute-version.js --json     → in JSON */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function git(args) { return cp.execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
function commitCount() {
  let n, shallow = false;
  try { n = parseInt(git(['rev-list', '--count', 'HEAD']), 10); shallow = git(['rev-parse', '--is-shallow-repository']) === 'true'; }
  catch (e) { return parseInt(process.env.GITHUB_RUN_NUMBER || '0', 10) || 0; } // không có git (bản tải zip) → dùng số lần chạy workflow
  if (shallow && process.env.GITHUB_ACTIONS && !process.env.AMG_ALLOW_SHALLOW)
    throw new Error('Kho đang tải nông (shallow) nên đếm commit sai → trong workflow phải checkout với fetch-depth: 0');
  return n;
}
function compute(env) {
  env = env || process.env;
  const ref = env.GITHUB_REF || '';
  let v;
  if (/^refs\/tags\/v/.test(ref)) {
    v = (env.GITHUB_REF_NAME || ref.replace('refs/tags/', '')).replace(/^v/, '');
    if (!SEMVER.test(v)) throw new Error('Tag phải dạng vX.Y.Z (nhận được: ' + ref + ')');
  } else {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const m = SEMVER.exec(pkg.version);
    if (!m) throw new Error('package.json phải có version dạng X.Y.Z (nhận được: ' + pkg.version + ')');
    v = m[1] + '.' + m[2] + '.' + commitCount();
  }
  const [a, b, c] = SEMVER.exec(v).slice(1).map(Number);
  if (b > 99 || c > 99999) throw new Error('MINOR tối đa 99, PATCH tối đa 99999 (nhận được: ' + v + ')');
  return { version: v, code: a * 10000000 + b * 100000 + c };
}
module.exports = { compute };
if (require.main === module) {
  try {
    const r = compute();
    if (process.argv.includes('--json')) console.log(JSON.stringify(r));
    else {
      console.log('version=' + r.version + ' code=' + r.code);
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'version=' + r.version + '\ncode=' + r.code + '\n');
    }
  } catch (e) { console.error('::error::' + e.message); process.exit(1); }
}
