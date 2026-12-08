#!/usr/bin/env node
/* Phát TÍN HIỆU REALTIME tới mọi thiết bị đang mở ứng dụng (Firebase Realtime Database: amg/ota_control/release).
   Thiết bị đang nghe luồng này (core/forceupdate.js) sẽ kiểm tra version.json NGAY thay vì chờ chu kỳ 45 giây.
   Tín hiệu chỉ là "hãy kiểm tra" — thiết bị luôn tự đọc version.json từ máy chủ và xác nhận bản đã sẵn sàng, nên tín hiệu giả không khóa được ai.
   Chỉ chạy SAU verify-root.js (bản đã phục vụ nhất quán). Nếu máy chủ dữ liệu từ chối ghi: chỉ cảnh báo — thiết bị vẫn tự phát hiện bằng polling ≤ ~1 phút.
   Dùng: node scripts/ota/signal-realtime.js --id <buildId> --version <X.Y.Z> [--type mandatory] [--stage early|ready] [--strict]
   --stage early: báo SỚM ngay sau khi đẩy lên nhánh phát hành (thiết bị dò dày 3 giây/lần và chỉ khóa khi máy chủ đã phục vụ đủ); --stage ready: báo sau khi verify-root đạt  (URL: biến AMG_RTDB_URL hoặc đọc từ core/runtime.js) */
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
let url = process.env.AMG_RTDB_URL || '';
if (!url) { try { const m = /AMG_RTDB_URL\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'core', 'runtime.js'), 'utf8')); url = m ? m[1] : ''; } catch (e) { /* bỏ qua */ } }
const id = arg('--id', ''), strict = argv.includes('--strict');
const bye = (code, msg) => { (code ? console.error : console.log)(msg); process.exit(strict ? code : 0); };
if (!url || !/^https:\/\/[\w.-]+\.(firebasedatabase\.app|firebaseio\.com)\/?$/.test(url)) bye(1, '::warning::Không xác định được URL Firebase Realtime Database — bỏ qua tín hiệu realtime (thiết bị vẫn cập nhật bằng polling).');
if (!id) bye(1, 'Thiếu --id');
fetch(url.replace(/\/+$/, '') + '/amg/ota_control/release.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ buildId: id, version: arg('--version', ''), type: arg('--type', 'mandatory'), ts: Date.now(), by: 'ci', stage: arg('--stage', 'ready') }) })
  .then(r => r.ok ? bye(0, `Đã phát tín hiệu realtime cho ${id}.`) : bye(1, `::warning::Máy chủ dữ liệu từ chối ghi tín hiệu (HTTP ${r.status}) — thiết bị sẽ tự phát hiện bằng polling.`))
  .catch(e => bye(1, '::warning::Không gửi được tín hiệu realtime: ' + e.message));
