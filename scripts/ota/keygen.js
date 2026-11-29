#!/usr/bin/env node
/* Tạo cặp khoá ký bản phát hành OTA (ECDSA P-256). CHẠY MỘT LẦN trên máy của chủ sở hữu.
   - Khoá CÔNG KHAI  → ota/ota-public-key.pem  (commit vào repo; được nhúng vào EXE/APK làm gốc tin cậy).
   - Khoá RIÊNG      → tệp bạn chỉ định (mặc định ./aomaga-ota-private-key.pem, NGOÀI git). Dán nội dung vào GitHub Secret OTA_SIGNING_KEY rồi cất bản sao ở nơi an toàn.
   Mất khoá riêng = không phát hành OTA được nữa (phải cài lại EXE/APK với khoá mới). Lộ khoá riêng = kẻ xấu có thể đẩy mã lên mọi thiết bị: hãy xoá khỏi máy sau khi đã lưu. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const pubOut = path.resolve(__dirname, '..', '..', 'ota', 'ota-public-key.pem');
const privOut = path.resolve(arg('--out', 'aomaga-ota-private-key.pem'));
if (fs.existsSync(pubOut) && !args.includes('--force')) { console.error('Đã có ota/ota-public-key.pem. Đổi khoá sẽ làm mọi EXE/APK đã cài ngừng nhận cập nhật. Thêm --force nếu thật sự muốn đổi.'); process.exit(1); }
if (fs.existsSync(privOut)) { console.error('Tệp khoá riêng đã tồn tại: ' + privOut); process.exit(1); }
const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
fs.writeFileSync(pubOut, publicKey.export({ type: 'spki', format: 'pem' }));
fs.writeFileSync(privOut, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
console.log('Đã tạo khoá.\n  Công khai: ' + pubOut + '  (commit file này)\n  Riêng tư : ' + privOut + '  (KHÔNG commit; dán vào GitHub → Settings → Secrets → OTA_SIGNING_KEY)');
