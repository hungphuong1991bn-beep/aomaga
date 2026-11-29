'use strict';
/* Bộ chuyển đổi Node cho lõi OTA (ota/ota-core.js): dùng trong tiến trình chính của Electron, bước kiểm tra sau triển khai trên CI và bộ kiểm thử.
   - Kho bản phát hành trên đĩa: <dir>/releases/<id>/ (chỉ coi là hoàn chỉnh khi có tệp .complete, được tạo trước khi đổi tên nguyên tử từ <dir>/staging/).
   - Trạng thái: <dir>/state.json (ghi qua tệp tạm + đổi tên; giữ state.bak.json để khôi phục nếu tệp chính hỏng). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Core = require('./ota-core');

function createNodePlatform(o) {
  const dir = o.dir, REL = path.join(dir, 'releases'), STG = path.join(dir, 'staging'), SF = path.join(dir, 'state.json'), SB = path.join(dir, 'state.bak.json');
  fs.mkdirSync(REL, { recursive: true }); fs.mkdirSync(STG, { recursive: true });
  const pub = crypto.createPublicKey(o.publicKeyPem);
  const baseUrl = o.baseUrl;
  const sha256Bytes = b => crypto.createHash('sha256').update(b).digest('hex');
  const within = (base, rel) => { // chống thoát khỏi thư mục (đã có Core.safeRel, kiểm lại ở đây)
    if (!Core.safeRel(rel)) throw new Error('Đường dẫn không an toàn: ' + rel);
    const p = path.resolve(base, rel);
    if (!p.startsWith(path.resolve(base) + path.sep)) throw new Error('Đường dẫn thoát thư mục: ' + rel);
    return p;
  };
  const okId = id => { if (Core.relIdOf('releases/' + id) !== id) throw new Error('Mã bản phát hành không hợp lệ'); return id; };

  async function defaultFetch(url) {
    const r = await fetch(url, { cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(o.timeoutMs || 60000) });
    if (!r.ok) { const e = new Error('HTTP ' + r.status + ' ' + url); e.status = r.status; throw e; }
    return new Uint8Array(await r.arrayBuffer());
  }
  const rawFetch = o.fetchBytes || defaultFetch;
  async function fetchBytes(url) {
    if (!url.startsWith(baseUrl)) throw new Error('Từ chối URL ngoài nguồn phát hành: ' + url);
    if (!/^https:/i.test(url) && !o.allowInsecure) throw new Error('Chỉ cho phép HTTPS');
    return rawFetch(url);
  }
  function verifySig(bytes, sigBytes) {
    try {
      const sig = Buffer.from(Core.utf8(sigBytes).trim(), 'base64');
      if (sig.length !== 64) return Promise.resolve(false);
      return Promise.resolve(crypto.verify('sha256', Buffer.from(bytes), { key: pub, dsaEncoding: 'ieee-p1363' }, sig));
    } catch (e) { return Promise.resolve(false); }
  }
  const state = {
    load() {
      for (const f of [SF, SB]) { try { return Promise.resolve(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { /* thử tệp kế */ } }
      return Promise.resolve(null);
    },
    save(obj) {
      const tmp = SF + '.tmp';
      const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, JSON.stringify(obj)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      try { if (fs.existsSync(SF)) fs.copyFileSync(SF, SB); } catch (e) { /* bỏ qua */ }
      fs.renameSync(tmp, SF);
      return Promise.resolve();
    }
  };
  const store = {
    async begin(sid) { const p = path.join(STG, sid); fs.rmSync(p, { recursive: true, force: true }); fs.mkdirSync(p, { recursive: true }); },
    async writeFile(sid, rel, bytes) { const p = within(path.join(STG, sid), rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(bytes)); },
    async copyFile(fromId, sid, rel) {
      try { const src = within(path.join(REL, okId(fromId)), rel); if (!fs.existsSync(src)) return false; const dst = within(path.join(STG, sid), rel); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); return true; } catch (e) { return false; }
    },
    async commit(sid, relId) {
      okId(relId);
      const from = path.join(STG, sid), to = path.join(REL, relId);
      fs.writeFileSync(path.join(from, '.complete'), String(Date.now()));
      fs.rmSync(to, { recursive: true, force: true });
      fs.renameSync(from, to);
    },
    async abort(sid) { fs.rmSync(path.join(STG, sid), { recursive: true, force: true }); },
    async has(relId) { try { return fs.existsSync(path.join(REL, okId(relId), '.complete')); } catch (e) { return false; } },
    async remove(relId) { fs.rmSync(path.join(REL, okId(relId)), { recursive: true, force: true }); },
    async list() { try { return fs.readdirSync(REL).filter(n => Core.relIdOf('releases/' + n) === n); } catch (e) { return []; } }
  };
  function verifyInstalled(relId, filesMap) {
    const base = path.join(REL, okId(relId)); const names = Object.keys(filesMap || {});
    if (!names.length) return { ok: false, bad: 'không có danh sách tệp' };
    for (const rel of names) {
      try { if (sha256Bytes(fs.readFileSync(within(base, rel))) !== filesMap[rel]) return { ok: false, bad: rel }; } catch (e) { return { ok: false, bad: rel }; }
    }
    return { ok: true };
  }
  // dọn thư mục tạm bỏ dở (do tắt máy giữa chừng khi đang tải)
  try { for (const n of fs.readdirSync(STG)) fs.rmSync(path.join(STG, n), { recursive: true, force: true }); } catch (e) { /* bỏ qua */ }

  const baseline = o.bundledDir ? (() => {
    let manifest = null; try { manifest = JSON.parse(fs.readFileSync(path.join(o.bundledDir, 'release.json'), 'utf8')); } catch (e) { /* không có */ }
    return manifest ? { manifest, read: async rel => { try { return new Uint8Array(fs.readFileSync(within(o.bundledDir, rel))); } catch (e) { return null; } } } : null;
  })() : null;

  return {
    kind: 'electron', shellVersion: o.shellVersion, baseUrl, now: () => Date.now(),
    bundled: o.bundled || null, baseline: baseline || undefined,
    fetchBytes, sha256Hex: async b => sha256Bytes(b), verifySig, state, store, verifyInstalled,
    releaseDir: id => path.join(REL, okId(id)), dir
  };
}
module.exports = { createNodePlatform };
