#!/usr/bin/env node
/* Kiểm tra SAU KHI ĐĂNG, đúng như một thiết bị thật: tải con trỏ + manifest từ URL công khai, kiểm tra chữ ký (khoá công khai trong repo),
   tải TOÀN BỘ tệp và so SHA-256. Thất bại → workflow dừng, KHÔNG thăng cấp lên stable.
   Dùng: node scripts/ota/verify-live.js <baseUrl> <kênh> [--expect-id ID] [--wait-seconds 600] */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const Core = require('../../ota/ota-core');
const { createNodePlatform } = require('../../ota/node-platform');
const args = process.argv.slice(2), base = args[0], channel = args[1] || 'stable';
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
if (!base || !/\/$/.test(base)) { console.error('Dùng: verify-live.js <baseUrl kết thúc bằng /> <kênh> [--expect-id ID] [--wait-seconds N]'); process.exit(2); }
const expect = arg('--expect-id', ''), waitMs = parseInt(arg('--wait-seconds', '0'), 10) * 1000;
const pubPath = process.env.AMG_OTA_PUBLIC_KEY_FILE || path.join(__dirname, '..', '..', 'ota', 'ota-public-key.pem');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const t0 = Date.now(); let last = '';
  for (;;) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amg-live-'));
    try {
      const plat = createNodePlatform({ dir, baseUrl: base, publicKeyPem: fs.readFileSync(pubPath), allowInsecure: process.env.AMG_OTA_ALLOW_INSECURE === '1', shellVersion: '999.0.0', bundled: { id: 'none', version: '0.0.0' }, timeoutMs: 60000 });
      const eng = Core.createEngine(plat); await eng.load(); await eng.setChannel(channel);
      const c = await eng.check();
      if (c.status !== 'available') throw new Error('trạng thái ' + c.status);
      const id = Core.relIdOf(c.pointer.release);
      if (expect && id !== expect) throw new Error(`kênh ${channel} đang trỏ ${id}, chờ ${expect}`);
      const d = await eng.download(c.pointer);
      const v = plat.verifyInstalled(id, Object.fromEntries(d.manifest.files.map(f => [f.p, f.h])));
      if (!v.ok) throw new Error('tệp không khớp: ' + v.bad);
      console.log(`ĐẠT: kênh ${channel} → ${id} (seq ${c.pointer.seq}): chữ ký hợp lệ, ${d.manifest.files.length} tệp khớp SHA-256.`);
      fs.rmSync(dir, { recursive: true, force: true }); process.exit(0);
    } catch (e) {
      last = e.message; fs.rmSync(dir, { recursive: true, force: true });
      if (Date.now() - t0 >= waitMs) { console.error(`KHÔNG ĐẠT: ${last}`); process.exit(1); }
      console.log(`Chưa sẵn sàng (${last}); thử lại sau 15 giây...`); await sleep(15000);
    }
  }
})();
