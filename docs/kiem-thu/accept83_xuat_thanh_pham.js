/* v83 — Nghiệm thu XUẤT THÀNH PHẨM SANG KHO (nghiệp vụ + giao diện). Dữ liệu dựng bằng hàm nghiệp vụ thật trên RTDB giả lập; không dùng dữ liệu mẫu.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept83_xuat_thanh_pham.js */
const { load } = require('./harness'); const rt = require('./fakertdb');
const server = rt.makeServer();
const t = load({ server }); const w = t.w;
const R = c => t.run(c); const A = async c => await t.run('(async()=>{' + c + '})()');
const J = async c => JSON.parse(await A('return JSON.stringify(await (async()=>{' + c + '})())'));
const list = async col => J(`const s=await db.collection("${col}").get();return s.docs.map(d=>Object.assign({id:d.id},d.data()))`);
let pass = 0, fail = 0; const out = [];
const cleanup = () => { try { R('if(window.__root){try{window.__root.unmount()}catch(e){} window.__rootEl.remove();window.__root=null}'); } catch (e) { } };
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } cleanup(); }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 3000, msg = 'timeout') { const t0 = Date.now(); for (;;) { try { if (await fn()) return; } catch (e) { } if (Date.now() - t0 > ms) throw new Error(msg); await sleep(20); } }
const errs = []; w.console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 300));
const $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)];
const click = el => { if (!el) throw new Error('không tìm thấy phần tử để bấm'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
const btn = text => $$('button').find(b => b.textContent.trim() === text);
const setVal = (el, v) => { const proto = el.tagName === 'SELECT' ? w.HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new w.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
const ctl = label => { const l = $$('label').find(x => { const d = x.querySelector('div'); return d && d.textContent.trim().replace(/\s*\*$/, '') === label; }); if (!l) throw new Error('không thấy trường ' + label); return l.querySelector('input,select,textarea'); };
const setUser = u => R(`window.__AMG_USER=${JSON.stringify(u)}`);
const ADMIN = { username: 'admin', role: 'admin', fullName: 'Quản trị' }, MGR = { username: 'qd', role: 'manager', fullName: 'Quản đốc' }, EMP = { username: 'nv', role: 'employee', fullName: 'Nhân viên' };
const TODAY = R('amgTodayKey()');
function mount(expr) { R(`(()=>{const X=window.__X;const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;window.__root.render(React.createElement(DialogProvider,null,${expr}));})()`); }
function mount(expr) { R(`(()=>{const X=window.__X;const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;window.__root.render(React.createElement(DialogProvider,null,${expr}));})()`); }
async function refresh() { const [orders, machines, runs, entries, rc, fx, audit] = await Promise.all([list('orders'), list('machines'), list('productionRuns'), list('productionEntries'), list('productionMaterialReceipts'), list('productionFinishedExports'), list('auditLog')]); w.__X = { orders, machines, runs, entries, extra: { productionMaterialReceipts: rc, productionFinishedExports: fx }, audit }; }
const page = () => mount('React.createElement(TransferPage,{extra:X.extra,orders:X.orders,machines:X.machines,staff:[{name:"Nguyễn Văn A"}],runs:[],entries:X.entries,auditLog:X.audit,currentUser:window.__AMG_USER})');
const fails = async code => { try { await A(code); } catch (e) { return e; } return null; };
const FX = (rec, known) => J(`return await amgFxCreate(${JSON.stringify(rec)},${JSON.stringify(known || [])})`);
(async () => {
  setUser(ADMIN);
  await until(async () => R('window.__rtdbStatus.state') === 'online', 2000, 'không kết nối');
  const mk = (id, o) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});Object.assign(stages,${JSON.stringify(o.stages || {})});
    const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"0.254BC",materialCode:"B",quantity:1000,orderDate:"2026-11-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:${JSON.stringify(o.routing || ['keo_tinh'])}},${JSON.stringify(o.extra || {})}));
    await db.collection(FS.orders).doc(o.id).set(o);`);
  await mk('A1', { stages: { keo_tinh: { done: 1000, remain: 0 } } });
  await mk('A2', { routing: ['keo_tinh', 'u_nhiet'], stages: { keo_tinh: { done: 900, remain: 100 }, u_nhiet: { done: 300, remain: 700 } } });
  await mk('A3', { stages: { keo_tinh: { done: 0, remain: 1000 } } });
  await mk('A4', { stages: { keo_tinh: { done: 500, remain: 500 } } });
  await mk('A5', { stages: { keo_tinh: { done: 1000, remain: 0 } } });
  const snap = async id => JSON.stringify((await list('orders')).find(o => o.id === id));
  const before = { A1: await snap('A1'), A2: await snap('A2') };
  const V = o => Object.assign({ date: TODAY, shift: 'ngay', orderId: 'A1', kg: 300, giver: 'Tổ hoàn thiện', receiver: 'Thủ kho TP', note: '' }, o || {});
  const vouchers = () => list('productionFinishedExports');
  const rows = async () => { await refresh(); return JSON.parse(R(`JSON.stringify(amgFxOrderRows(__X.orders,__X.extra.productionFinishedExports,[]).map(r=>({id:r.id,e:r.eligibleKg,x:r.exportedKg,r:r.remainingKg,s:r.status})))`)); };

  await T('D1. Thành phẩm đủ điều kiện = sản lượng công đoạn CUỐI (không lấy nguyên liệu/bán thành phẩm); đơn chưa có thành phẩm không được liệt kê', async () => {
    const r = await rows(); const g = id => r.find(x => x.id === id);
    eq(g('A1').e, 1000); eq(g('A2').e, 300, 'A2 phải lấy Ủ nhiệt (300) chứ không phải Kéo tinh (900)'); ok(!g('A3'), 'đơn chưa có thành phẩm không được liệt kê');
    eq(g('A1').s, 'cho_xuat'); eq(g('A1').r, 1000);
  });
  await T('D2. Một đơn xuất 3 lần 300/400/300: tổng hợp đúng, trạng thái Chờ xuất → Một phần → Đã xuất đủ', async () => {
    const a = await FX(V({ kg: 300 })); eq(a.code, `XTP-${TODAY.replace(/-/g, '')}-001`); eq(a.status, 'cho_nhan');
    let g = (await rows()).find(x => x.id === 'A1'); eq([g.x, g.r, g.s], [300, 700, 'mot_phan']);
    await FX(V({ kg: 400 }), await vouchers()); await FX(V({ kg: 300 }), await vouchers());
    g = (await rows()).find(x => x.id === 'A1'); eq([g.e, g.x, g.r, g.s], [1000, 1000, 0, 'du']);
    eq((await vouchers()).length, 3); eq(new Set((await vouchers()).map(v => v.code)).size, 3);
  });
  await T('D3. Không cho xuất vượt số còn lại; đơn chưa có thành phẩm không xuất được', async () => {
    ok(await fails(`await amgFxCreate(${JSON.stringify(V({ kg: 1 }))},[])`), 'A1 đã xuất đủ, phải từ chối');
    ok(await fails(`await amgFxCreate(${JSON.stringify(V({ orderId: 'A3', kg: 5 }))},[])`), 'A3 chưa có thành phẩm');
    ok(await fails(`await amgFxCreate(${JSON.stringify(V({ orderId: 'A4', kg: 501 }))},[])`), 'vượt 500');
    ok(await fails(`await amgFxCreate(${JSON.stringify(V({ orderId: 'A4', kg: -3 }))},[])`)); ok(await fails(`await amgFxCreate(${JSON.stringify(V({ orderId: 'KHONG_CO', kg: 3 }))},[])`));
  });
  await T('D4. 5 thiết bị cùng xuất 300 kg trên đơn còn 1000 kg: chỉ đúng 3 phiếu thành công, không vượt', async () => {
    const res = await Promise.all([1, 2, 3, 4, 5].map(i => A(`return await amgFxCreate(${JSON.stringify(V({ orderId: 'A5', kg: 300, giver: 'G' + i }))},[])`).then(() => 'ok', () => 'no')));
    eq(res.filter(x => x === 'ok').length, 3); const g = (await rows()).find(x => x.id === 'A5'); eq(g.x, 900); eq(g.r, 100);
    eq(new Set((await vouchers()).filter(v => v.orderId === 'A5').map(v => v.code)).size, 3);
  });
  await T('D5. Chống trùng phiếu: cùng clientKey (bấm đúp / thử lại) chỉ ghi nhận một phiếu', async () => {
    const rec = V({ orderId: 'A4', kg: 100, clientKey: 'KEY-TEST-1' });
    const r1 = await Promise.all([FX(rec), FX(rec)]); const r2 = await FX(rec);
    eq((await vouchers()).filter(v => v.orderId === 'A4').length, 1); ok(r1.some(x => x.duplicate) || r2.duplicate, 'lần trùng phải được báo duplicate');
    eq((await rows()).find(x => x.id === 'A4').x, 100);
  });
  await T('D6. Hủy phiếu: bắt buộc lý do, số lượng trả về còn chờ xuất, phiếu được giữ, không sửa/hủy lại phiếu hủy', async () => {
    const v = (await vouchers()).find(x => x.orderId === 'A4');
    ok(await fails(`await amgFxCancel(${JSON.stringify(v.id)},"  ",${v.version},[])`), 'thiếu lý do');
    await J(`return await amgFxCancel(${JSON.stringify(v.id)},"Nhập nhầm",${v.version},[])`);
    const c = (await vouchers()).find(x => x.id === v.id); eq(c.status, 'huy'); eq(c.cancelReason, 'Nhập nhầm');
    const g = (await rows()).find(x => x.id === 'A4'); eq([g.x, g.r, g.s], [0, 500, 'cho_xuat']);
    ok(await fails(`await amgFxAdjust(${JSON.stringify(v.id)},{kg:10},"thử",${c.version},[])`), 'phiếu hủy không điều chỉnh được');
    const again = await J(`return await amgFxCancel(${JSON.stringify(v.id)},"lại",${c.version},[])`); eq(again.duplicate, true);
    const n = await FX(V({ orderId: 'A4', kg: 500 }), await vouchers()); ok(!(await vouchers()).filter(x => x.id !== n.id).some(x => x.code === n.code), 'không tái dùng mã');
    ok((await list('auditLog')).some(a => a.targetId === v.id && a.type === 'record_cancel'));
  });
  await T('D7. Điều chỉnh phiếu: bắt buộc lý do, không vượt số còn lại, lưu lịch sử điều chỉnh, khóa phiên bản', async () => {
    const v = (await vouchers()).find(x => x.orderId === 'A5' && x.status === 'cho_nhan');
    ok(await fails(`await amgFxAdjust(${JSON.stringify(v.id)},{kg:200},"",${v.version},[])`), 'thiếu lý do');
    ok(await fails(`await amgFxAdjust(${JSON.stringify(v.id)},{kg:500},"quá",${v.version},[])`), 'vượt (còn 100 + 300 = 400)');
    await J(`return await amgFxAdjust(${JSON.stringify(v.id)},{kg:350},"Cân lại",${v.version},[])`);
    const a = (await vouchers()).find(x => x.id === v.id); eq(a.kg, 350); eq(a.adjustments.length, 1); eq(a.adjustments[0].fromKg, v.kg); eq(a.adjustments[0].toKg, 350);
    const e = await fails(`await amgFxAdjust(${JSON.stringify(v.id)},{kg:200},"Bản cũ",${v.version},[])`); ok(e && (e.code === 'version-conflict' || /vừa được người khác/.test(e.message)), 'conflict: ' + (e && e.message));
    eq((await rows()).find(x => x.id === 'A5').x, 950);
  });
  await T('D8. Kho xác nhận nhận bàn giao: bấm hai lần không làm lại; phiếu đã bàn giao chỉ Admin/Quản đốc điều chỉnh/hủy', async () => {
    const v = (await vouchers()).find(x => x.orderId === 'A5' && x.status === 'cho_nhan');
    await J(`return await amgFxConfirmReceive(${JSON.stringify(v.id)},${v.version})`); const c = (await vouchers()).find(x => x.id === v.id); eq(c.status, 'da_nhan');
    eq((await J(`return await amgFxConfirmReceive(${JSON.stringify(v.id)},${v.version})`)).duplicate, true);
    setUser(EMP); ok(!R('amgFxEditable(window.__AMG_USER,' + JSON.stringify(c) + ')')); setUser(MGR); ok(R('amgFxEditable(window.__AMG_USER,' + JSON.stringify(c) + ')')); setUser(ADMIN);
  });
  await T('D9. Phân quyền: Nhân viên không lập / xác nhận / hủy phiếu xuất', async () => {
    setUser(EMP);
    ok(await fails(`await amgFxCreate(${JSON.stringify(V({ orderId: 'A2', kg: 10 }))},[])`), 'không được lập');
    const v = (await vouchers()).find(x => x.status === 'cho_nhan');
    ok(await fails(`await amgFxConfirmReceive(${JSON.stringify(v.id)},${v.version})`)); ok(await fails(`await amgFxCancel(${JSON.stringify(v.id)},"thử",${v.version},[])`));
    setUser(MGR); const m = await FX(V({ orderId: 'A2', kg: 100 })); ok(m.code); setUser(ADMIN);
  });
  await T('D10. Xuất/hủy kho KHÔNG làm đổi sản lượng đơn hàng và công đoạn; không có xóa cứng phiếu', async () => {
    eq(await snap('A1'), before.A1); eq(R('typeof amgFxDelete'), 'undefined');
    const a2 = JSON.parse(await snap('A2')); eq(a2.stages.u_nhiet.done, 300); eq(a2.stages.keo_tinh.done, 900);
  });
  await T('D11. Collection đã đăng ký; collection cũ productionFinishedTransfers không bị dùng lại; quy tắc Firestore + sao lưu có collection mới', async () => {
    eq(R('AMG_COLLECTIONS.productionFinishedExports.mod'), 'kho'); eq(R('AMG_COLLECTIONS.productionFinishedLedger.mod'), 'kho'); eq(R('typeof AMG_COLLECTIONS.productionFinishedTransfers'), 'undefined');
    const fs = require('fs'), path = require('path'), root = process.env.APP_DIR || '../..';
    ok(fs.readFileSync(path.resolve(root, 'docs/firestore.rules'), 'utf8').includes('productionFinishedExports'));
    ok(R('AMG_BACKUP_COLLECTIONS').includes('productionFinishedExports') && R('AMG_BACKUP_COLLECTIONS').includes('productionFinishedLedger'));
  });
  await T('U1. Khu vực 3: bảng theo dõi đủ cột, số liệu từ dữ liệu thật, đơn chưa có thành phẩm không hiện', async () => {
    await refresh(); page(); await sleep(150); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm sang kho'))); await sleep(150);
    const th = $$('thead th').map(x => x.textContent.replace(/[ ▲▼]/g, '')); ['STT', 'Mãđơn', 'Kháchhàng', 'Sảnphẩm', 'Quycách', 'SLhoànthành', 'Đãxuấtkho', 'Cònchờxuất', 'Trạngthái', 'Thaotác'].forEach(c => ok(th.includes(c), 'thiếu cột ' + c + ' / có: ' + th.join('|')));
    const txt = w.document.body.textContent; ok(txt.includes('KH-A1'), 'thiếu A1'); ok(txt.includes('Đã xuất đủ'), 'thiếu Đã xuất đủ'); ok(txt.includes('Chờ xuất'), 'thiếu Chờ xuất'); ok(!$$("tbody").some(b => b.textContent.includes("KH-A3")), "A3 không được hiện trong bảng");
    ok($('.mes-scroll-x'), 'bảng phải nằm trong vùng cuộn');
  });
  await T('U2. Tạo phiếu xuất bằng giao diện: chọn đơn → tự điền; chặn vượt; xác nhận; lưu thật', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm sang kho'))); await sleep(100);
    const row = $$('tbody tr').find(x => x.textContent.includes('KH-A2')); click([...row.querySelectorAll('button')].find(b => b.textContent.trim() === 'Xuất kho')); await sleep(120);
    ok(w.document.body.textContent.includes('KH-A2')); setVal(ctl('Người giao'), 'Tổ Ủ'); setVal(ctl('Người nhận kho'), 'Kho TP');
    setVal(ctl('Số lượng xuất kho (kg)'), '9999'); click(btn('Lập phiếu xuất')); await sleep(100); ok(w.document.body.textContent.includes('Vượt số còn chờ xuất'), 'phải chặn vượt');
    const before = (await vouchers()).length; setVal(ctl('Số lượng xuất kho (kg)'), '50'); click(btn('Lập phiếu xuất')); await sleep(120);
    click($$('button').filter(b => b.textContent.trim() === 'Lập phiếu').pop()); await until(async () => (await vouchers()).length === before + 1, 3000, 'phiếu chưa được lưu');
    const n = (await vouchers()).find(x => x.giver === 'Tổ Ủ'); eq(n.kg, 50); eq(n.orderId, 'A2'); eq(n.customer, 'KH-A2');
  });
  await T('U3. KPI + lịch sử giao dịch gộp phiếu nhập và phiếu xuất; nhân viên không thấy nút tạo phiếu', async () => {
    await A(`await amgTxCreate("productionMaterialReceipts",${JSON.stringify({ date: TODAY, shift: 'ngay', giver: 'Kho', receiver: 'SX', materialType: 'day_fi_2_6', wireSpec: 'fi 2.6', diameter: '2.6', kg: 800, orderId: 'A1' })},[])`);
    await refresh(); page(); await sleep(150);
    const txt = w.document.body.textContent; ['Nguyên liệu đã nhập trong kỳ', 'Thành phẩm đã xuất sang kho', 'Đơn hàng đã nhập nguyên liệu', 'Đơn hàng đã xuất thành phẩm', 'Số phiếu nhập', 'Số phiếu xuất'].forEach(k => ok(txt.includes(k), k));
    const fx = (await vouchers()).filter(v => v.status !== 'huy'); const kg = fx.reduce((s, v) => s + v.kg, 0); ok(txt.includes(R(`fmtNum(${kg})`) + ' kg'), 'KPI thành phẩm phải khớp phiếu thật');
    click($$('[role=tab]').find(x => x.textContent.includes('Lịch sử giao dịch'))); await sleep(120);
    const t2 = w.document.body.textContent; ok(t2.includes('Nhập NL') && t2.includes('Xuất TP') && t2.includes('XTP-') && t2.includes('NL-'));
    cleanup(); setUser(EMP); await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm sang kho'))); await sleep(100);
    ok(!btn('+ Tạo phiếu xuất') && !$$('button').some(b => b.textContent.trim() === 'Xuất kho'), 'nhân viên không được thấy nút tạo phiếu'); setUser(ADMIN);
  });
  await T('U4. Chi tiết đơn: xem các lần xuất + hủy phiếu qua giao diện (có xác nhận lý do)', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm sang kho'))); await sleep(100);
    click($$('tbody tr').find(x => x.textContent.includes('KH-A2'))); await sleep(120);
    ok(w.document.body.textContent.includes('Các lần xuất') && btn('Hủy phiếu'), 'thiếu chi tiết');
    click(btn('Hủy phiếu')); await sleep(80); setVal($$('textarea').pop(), 'Hủy thử'); click($$('button').filter(b => b.textContent.trim() === 'Hủy phiếu').pop());
    await until(async () => (await vouchers()).some(x => x.orderId === 'A2' && x.status === 'huy'), 3000, 'chưa hủy');
  });
  await T('U5. Trên điện thoại: bảng có chế độ thẻ (CSS) và không có lỗi React/console', async () => {
    ok(w.document.getElementById('amg-tx-style').textContent.includes('max-width:720px') && w.document.getElementById('amg-fx-style').textContent.includes('max-width:720px'));
    const bad = errs.filter(e => !/act\(|Warning: An update|not wrapped in act/.test(e)); eq(bad, []);
  });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
