#!/usr/bin/env node
/* Dựng bản phát hành OTA vào thư mục --out (mặc định dist-release/). Chưa ký — việc ký làm ở bước publish.
   Dùng: node scripts/ota/build-release.js [--out dir] [--notes-file f.txt] [--build N] [--version X.Y.Z]
                [--release-type mandatory|normal|silent] [--min-version X.Y.Z] [--title ...] [--message ...]
   (loại bản/tiêu đề/thông báo mặc định lấy từ ota/release-policy.json; ghi đè bằng tham số hoặc biến AMG_RELEASE_TYPE, AMG_MIN_VERSION, AMG_RELEASE_TITLE, AMG_RELEASE_MESSAGE) */
'use strict';
const fs = require('fs'), path = require('path');
const { buildWeb, ROOT } = require('../lib/build-web');
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
function changelogNotes(version) { // lấy các dòng gạch đầu dòng của mục [version] trong CHANGELOG.md (tối đa 12)
  try {
    const cl = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
    const m = cl.match(new RegExp('^## \\[' + version.replace(/\./g, '\\.') + '\\][^\\n]*\\n([\\s\\S]*?)(?=^## \\[|$(?![\\s\\S]))', 'm'));
    return m ? m[1].split('\n').filter(l => /^\s*[-*] /.test(l)).map(l => l.replace(/^\s*[-*] /, '').trim()).slice(0, 12) : [];
  } catch (e) { return []; }
}
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  let notes = [];
  if (arg('--notes-file')) notes = fs.readFileSync(arg('--notes-file'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  const version = arg('--version') || pkg.version;
  if (!notes.length) notes = changelogNotes(version);
  const build = arg('--build') ? parseInt(arg('--build'), 10) : (process.env.GITHUB_RUN_NUMBER ? parseInt(process.env.GITHUB_RUN_NUMBER, 10) : undefined);
  const r = buildWeb({ version, outDir: path.resolve(arg('--out', 'dist-release')), notes, build, requireOta: true,
    releaseType: arg('--release-type'), minimumVersion: arg('--min-version'), title: arg('--title'), message: arg('--message'),
    minShell: process.env.AMG_MIN_SHELL ? JSON.parse(process.env.AMG_MIN_SHELL) : undefined, dataSchema: process.env.AMG_DATA_SCHEMA ? parseInt(process.env.AMG_DATA_SCHEMA, 10) : undefined });
  console.log(`Bản phát hành ${r.id}: ${r.files} tệp → ${r.outDir} (loại: ${r.releaseType})`);
} catch (e) { console.error(e.fatal ? e.message : e.stack); process.exit(1); }
