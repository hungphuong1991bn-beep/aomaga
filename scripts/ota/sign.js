'use strict';
/* Ký một tệp bằng khoá riêng OTA (ECDSA P-256 / SHA-256, định dạng r||s 64 byte, ghi base64). */
const fs = require('fs'), crypto = require('crypto');
function loadPrivateKey() {
  const pem = process.env.OTA_SIGNING_KEY || (process.env.OTA_SIGNING_KEY_FILE && fs.readFileSync(process.env.OTA_SIGNING_KEY_FILE, 'utf8'));
  if (!pem) throw new Error('Thiếu khoá ký: đặt biến môi trường OTA_SIGNING_KEY (nội dung PEM) hoặc OTA_SIGNING_KEY_FILE.');
  const key = crypto.createPrivateKey(pem);
  if (key.asymmetricKeyType !== 'ec') throw new Error('Khoá ký phải là ECDSA P-256.');
  return key;
}
function signBytes(key, bytes) { return crypto.sign('sha256', bytes, { key, dsaEncoding: 'ieee-p1363' }).toString('base64'); }
function signFile(key, file, sigFile) { fs.writeFileSync(sigFile, signBytes(key, fs.readFileSync(file)) + '\n'); }
module.exports = { loadPrivateKey, signBytes, signFile };
if (require.main === module) { const [f, s] = process.argv.slice(2); if (!f || !s) { console.error('Dùng: node sign.js <tệp> <tệp.sig>'); process.exit(1); } signFile(loadPrivateKey(), f, s); console.log('Đã ký ' + f); }
