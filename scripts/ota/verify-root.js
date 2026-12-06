#!/usr/bin/env node
/* Kiểm tra bản web ĐANG PHỤC VỤ ở thư mục gốc trang như một thiết bị thật — chạy SAU khi đăng stable, TRƯỚC khi phát tín hiệu cập nhật bắt buộc.
   Bảo đảm: version.json trên máy chủ trỏ đúng bản vừa phát hành VÀ mọi tệp của bản đó (index.html, sw.js, từng tệp tiền nạp) đã phục vụ được.
   Dùng: node scripts/ota/verify-root.js <https://.../ota/ hoặc https://.../> --expect-id <mã bản> [--wait-seconds 900]
   Thoát mã khác 0 nếu quá hạn mà vẫn chưa nhất quán (workflow dừng, KHÔNG phát tín hiệu). */
'use strict';
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const input = argv.find(a => /^https?:\/\//.test(a));
const expect = arg('--expect-id', ''), waitS = parseInt(arg('--wait-seconds', '600'), 10);
if (!input) { console.error('Dùng: verify-root.js <url> --expect-id <id> [--wait-seconds N]'); process.exit(2); }
const site = new URL(/\/ota\/?$/.test(input) ? '../' : './', input.endsWith('/') ? input : input + '/').href;
const get = async (rel, text = true) => { const r = await fetch(site + rel + (rel.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(rel + ' → HTTP ' + r.status); return text ? r.text() : r.arrayBuffer(); };
async function once() {
  const out = [], fail = m => { out.push(m); };
  let v; try { v = JSON.parse(await get('version.json')); } catch (e) { return ['version.json: ' + e.message]; }
  const id = v.buildId || v.id;
  if (expect && id !== expect) fail(`version.json đang là ${id}, cần ${expect} (Pages chưa cập nhật?)`);
  for (const k of ['releaseType', 'mandatory', 'title', 'message', 'releaseNotes', 'minimumVersion']) if (!(k in v)) fail('version.json thiếu trường ' + k);
  if (!/^(mandatory|normal|silent)$/.test(v.releaseType)) fail('releaseType không hợp lệ: ' + v.releaseType);
  if (out.length) return out;
  const html = await get('index.html').catch(e => { fail(e.message); return ''; });
  if (html && !html.includes('?v=' + id)) fail('index.html chưa tham chiếu ?v=' + id);
  const sw = await get('sw.js').catch(e => { fail(e.message); return ''; });
  if (sw && !sw.includes("'mes-" + id + "'")) fail("sw.js chưa dùng bộ nhớ đệm mes-" + id);
  const cfg = await get('native/ota-config.js').catch(e => { fail(e.message); return ''; });
  if (cfg && !cfg.includes(id)) fail('native/ota-config.js không khớp ' + id);
  const m = /const APP = \[([\s\S]*?)\n\];/.exec(sw); const list = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
  if (sw && !list.length) fail('không đọc được danh sách tệp tiền nạp trong sw.js');
  let bad = [], i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < list.length) { const f = list[i++]; try { await get(f.replace(/^\.\//, ''), false); } catch (e) { bad.push(f); } } }));
  if (bad.length) fail(bad.length + ' tệp chưa phục vụ được: ' + bad.slice(0, 5).join(', '));
  if (!out.length) console.log(`OK: ${site} đang phục vụ ${id} (${v.releaseType}${v.minimumVersion ? ', tối thiểu ' + v.minimumVersion : ''}), ${list.length} tệp tiền nạp đều tải được.`);
  return out;
}
(async () => {
  const end = Date.now() + waitS * 1000; let last = [];
  for (let n = 1; ; n++) {
    try { last = await once(); } catch (e) { last = [e.message]; }
    if (!last.length) return;
    console.log(`Lần ${n}: chưa sẵn sàng — ${last.join('; ')}`);
    if (Date.now() > end) break;
    await new Promise(r => setTimeout(r, 15000));
  }
  console.error('::error::Máy chủ chưa phục vụ nhất quán bản ' + (expect || '?') + ': ' + last.join('; '));
  process.exit(1);
})();
