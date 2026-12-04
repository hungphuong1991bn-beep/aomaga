/* v74 — Nghiệm thu phân hệ NHẬP LIỆU & XUẤT THÀNH PHẨM.
   Dữ liệu dựng bằng chính các hàm nghiệp vụ thật (phân lệnh, ghi sản lượng) trên RTDB giả lập; phiếu tạo/xác nhận/hủy bằng
   amgTx*; giao diện vẽ bằng React + jsdom và thao tác như người dùng. Không dùng dữ liệu mẫu của ứng dụng.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept74_transfers.js */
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
async function refresh() { const [orders, machines, runs, entries, rc, tr, audit] = await Promise.all([list('orders'), list('machines'), list('productionRuns'), list('productionEntries'), list('productionMaterialReceipts'), list('productionFinishedTransfers'), list('auditLog')]); w.__X = { orders, machines, runs, entries, extra: { productionMaterialReceipts: rc, productionFinishedTransfers: tr }, audit }; R('window.__X.runs=window.__X.runs.map(amgNormalizeRun)'); }
const page = () => mount('React.createElement(TransferPage,{extra:X.extra,orders:X.orders,machines:X.machines,staff:[{name:"Nguyễn Văn A"}],runs:X.runs,entries:X.entries,auditLog:X.audit,currentUser:window.__AMG_USER})');

(async () => {
  setUser(ADMIN);
  await until(async () => R('window.__rtdbStatus.state') === 'online', 2000, 'không kết nối');
  await A(`const bt=db.batch();genMachineSeed().forEach(m=>bt.set(db.collection(FS.machines).doc(m.id),m));await bt.commit();`);
  const mk = (id, extra) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});
    const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"0.254BC",materialCode:"B",quantity:1000,orderDate:"2026-11-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh","keo_sieu_tinh","u_nhiet"],routingConfirmed:true},${JSON.stringify(extra || {})}));
    await db.collection(FS.orders).doc(o.id).set(o);`);
  await mk('O1', { customer: 'Công ty Điện Cáp Á Châu', spec: '0.254BC', quantity: 1000 });
  await mk('O2', { customer: 'Hoàng Gia', spec: '7/0.2TC', quantity: 500, routing: ['keo_tinh', 'ma_thiec', 'ben'] });
  // sản lượng thật qua nghiệp vụ hiện có
  await A(`await amgFlowAssign({runId:"R1",orderId:"O1",machineId:"KTI-01",stageKey:"keo_tinh",plannedQuantity:600,shift:"Ca Ngày",operator:"Nguyễn A",startNow:true});
           await amgFlowRecordOutput({clientKey:"k1",runId:"R1",orderId:"O1",machineId:"KTI-01",stageKey:"keo_tinh",qty:300});`);
  await sleep(600);
  await refresh();
  const O1before = JSON.stringify((await list('orders')).find(o => o.id === 'O1'));
  const lotsBefore = JSON.stringify(await list('lots')) + JSON.stringify(await list('stockMoves'));
  const mkR = (o) => Object.assign({ date: TODAY, shift: 'ngay', giver: 'Thủ kho Bình', receiver: 'Tổ kéo', materialType: 'loai_a', wireSpec: 'fi 2.6', diameter: '2.6', kg: 1250.5, orderId: 'O1' }, o || {});
  const mkT = (o) => Object.assign({ date: TODAY, shift: 'ngay', orderId: 'O1', stageKey: 'keo_tinh', machineId: 'KTI-01', productKind: 'cong_doan', kgDone: 100, kgOk: 95, kgNg: 5, giver: 'Tổ kéo', receiver: 'Thủ kho TP', area: 'kho_tp' }, o || {});
  const C = (col, rec, known) => J(`return await amgTxCreate(${JSON.stringify(col)},${JSON.stringify(rec)},${JSON.stringify(known || [])})`);
  const TR = (col, id, to, ver, p) => J(`return await amgTxTransition(${JSON.stringify(col)},${JSON.stringify(id)},${JSON.stringify(to)},${ver},${JSON.stringify(p || {})})`);
  const fails = async (code) => { try { await A(code); } catch (e) { return e; } return null; };

  /* ===== 1. NGHIỆP VỤ THUẦN ===== */
  await T('D1. Mã phiếu NL-YYYYMMDD-001, số thứ tự kế tiếp tính cả phiếu hủy, không tái dùng', async () => {
    eq(R('amgTxCode("NL","2026-12-03",1)'), 'NL-20261203-001');
    eq(R('amgTxNextSeq([],"NL","2026-12-03")'), 1);
    eq(R('amgTxNextSeq([{code:"NL-20261203-001"},{code:"NL-20261203-007",status:"huy"},{code:"NL-20261202-099"}],"NL","2026-12-03")'), 8);
  });
  await T('D2. Kiểm tra phiếu nhập: kg > 0, ca, người giao/nhận; cấp chung bắt buộc ghi mục đích', async () => {
    const v = o => JSON.parse(R(`JSON.stringify(amgTxValidateReceipt(${JSON.stringify(Object.assign(mkR(), o))}))`));
    eq(v({}), {}); ok(v({ kg: 0 }).kg); ok(v({ kg: -5 }).kg); ok(v({ kg: 'abc' }).kg); ok(v({ shift: '' }).shift); ok(v({ giver: ' ' }).giver);
    ok(v({ orderId: '', purpose: '' }).purpose); eq(v({ orderId: '', purpose: 'Cấp chung kéo trung' }), {});
    eq(v({ kg: '1250,5' }), {}); // dấu phẩy thập phân
  });
  await T('D3. Kiểm tra phiếu xuất: đạt + NG không vượt hoàn thành; bắt buộc đơn, công đoạn trong STAGES, khu vực nhận', async () => {
    const v = o => JSON.parse(R(`JSON.stringify(amgTxValidateTransfer(${JSON.stringify(Object.assign(mkT(), o))}))`));
    eq(v({}), {}); ok(v({ kgOk: 98, kgNg: 5 }).kgOk); ok(v({ orderId: '' }).orderId); ok(v({ stageKey: 'khong_co' }).stageKey); ok(v({ area: '' }).area); ok(v({ kgDone: 0 }).kgDone); ok(v({ kgOk: -1 }).kgOk);
  });
  await T('D4. Tổng hợp bàn giao: chỉ phiếu ĐÃ XÁC NHẬN, mỗi phiếu một lần; phiếu chờ/hủy không tính', async () => {
    const H = JSON.parse(R(`JSON.stringify(amgTxHandoverByOrder([{id:"a",orderId:"X",stageKey:"keo_tinh",kgOk:10,kgNg:1,status:"da_xn",area:"kho_tp"},{id:"b",orderId:"X",stageKey:"keo_tinh",kgOk:5,status:"cho_xn"},{id:"c",orderId:"X",stageKey:"keo_tinh",kgOk:7,status:"huy"},{id:"d",orderId:"X",stageKey:"u_nhiet",kgOk:3,kgNg:0,status:"da_xn",area:"cong_doan_tiep"}]))`));
    eq(H.X.okKg, 13); eq(H.X.ngKg, 1); eq(H.X.count, 2); eq(H.X.byStage.keo_tinh.toWarehouse, 10); eq(H.X.byStage.u_nhiet.toWarehouse, 0);
  });

  /* ===== 2. GHI DỮ LIỆU ===== */
  await T('D5. Tạo phiếu nhập liệu: mã tự sinh, chờ xác nhận, version 1, snapshot khách hàng, có nhật ký', async () => {
    const r = await C('productionMaterialReceipts', mkR());
    eq(r.code, `NL-${TODAY.replace(/-/g, '')}-001`); eq(r.id, r.code); eq(r.status, 'cho_xn'); eq(r.version, 1); eq(r.customer, 'Công ty Điện Cáp Á Châu'); eq(r.kg, 1250.5); eq(r.materialType, 'loai_a');
    const al = (await list('auditLog')).filter(a => a.targetId === r.id);
    eq(al.length, 1); eq(al[0].type, 'record_create'); eq(al[0].col, 'productionMaterialReceipts'); ok(al[0].user === 'Quản trị');
  });
  await T('D6. 6 phiếu lập ĐỒNG THỜI (cùng danh sách cũ) vẫn sinh 6 mã khác nhau, không ghi đè nhau', async () => {
    const rs = await Promise.all([1, 2, 3, 4, 5, 6].map(i => C('productionMaterialReceipts', mkR({ kg: 100 + i, materialType: i % 2 ? 'osan' : 'loai_a', wireSpec: 'fi 3.1', diameter: '3.1' }), [])));
    eq(new Set(rs.map(r => r.code)).size, 6); const all = await list('productionMaterialReceipts'); eq(all.length, 7);
    eq(all.filter(r => r.materialType === 'osan').length, 3);
  });
  await T('D7. Phiếu xuất: lấy khách hàng/quy cách từ đơn; KHÔNG đổi đơn hàng, KHÔNG đụng lots/stockMoves', async () => {
    const r = await C('productionFinishedTransfers', mkT());
    eq(r.code, `TP-${TODAY.replace(/-/g, '')}-001`); eq(r.customer, 'Công ty Điện Cáp Á Châu'); eq(r.orderSpec, '0.254BC'); eq(r.spec, '0.254BC'); eq(r.status, 'cho_xn'); ok(r.handoverAt);
    eq(JSON.stringify((await list('orders')).find(o => o.id === 'O1')), O1before, 'đơn bị thay đổi');
    eq(JSON.stringify(await list('lots')) + JSON.stringify(await list('stockMoves')), lotsBefore, 'kho cũ bị thay đổi');
  });
  await T('D8. Từ chối dữ liệu sai: đơn không tồn tại, NG quá số hoàn thành, kg âm', async () => {
    ok(await fails(`await amgTxCreate("productionFinishedTransfers",${JSON.stringify(mkT({ orderId: 'KHONG_CO' }))},[])`), 'phải từ chối đơn không tồn tại');
    ok(await fails(`await amgTxCreate("productionFinishedTransfers",${JSON.stringify(mkT({ kgOk: 90, kgNg: 20 }))},[])`));
    ok(await fails(`await amgTxCreate("productionMaterialReceipts",${JSON.stringify(mkR({ kg: -3 }))},[])`));
  });
  await T('D9. Xác nhận phiếu xuất HAI LẦN (song song) chỉ tính MỘT lần; sản lượng đơn không đổi; có đúng 1 nhật ký xác nhận', async () => {
    const [tp] = (await list('productionFinishedTransfers'));
    const [a, b] = await Promise.all([TR('productionFinishedTransfers', tp.id, 'da_xn', tp.version), TR('productionFinishedTransfers', tp.id, 'da_xn', tp.version).catch(e => ({ error: e.message }))]);
    const after = (await list('productionFinishedTransfers')).find(x => x.id === tp.id);
    eq(after.status, 'da_xn'); eq(after.version, tp.version + 1, 'chỉ tăng version một lần'); ok(after.confirmedBy === 'Quản trị');
    const al = (await list('auditLog')).filter(x => x.targetId === tp.id && x.type === 'record_confirm'); eq(al.length, 1, 'số nhật ký xác nhận');
    const H = JSON.parse(R(`JSON.stringify(amgTxHandoverByOrder(${JSON.stringify([after])}))`)); eq(H.O1.okKg, 95); eq(H.O1.ngKg, 5);
    const o = (await list('orders')).find(o => o.id === 'O1'); eq(o.stages.keo_tinh.done, 300, 'stages.done bị cộng thêm'); eq(JSON.stringify(o), O1before, 'đơn bị đổi');
    const again = await TR('productionFinishedTransfers', tp.id, 'da_xn', after.version); ok(again.duplicate, 'bấm lại phải báo đã xác nhận');
  });
  await T('D10. Khóa phiên bản: sửa bằng bản cũ bị từ chối, không ghi đè', async () => {
    const [r] = (await list('productionMaterialReceipts')); const cur = r.version;
    await J(`return await amgTxUpdate("productionMaterialReceipts",${JSON.stringify(r.id)},{kg:555},${cur})`);
    const e = await fails(`await amgTxUpdate("productionMaterialReceipts",${JSON.stringify(r.id)},{kg:777},${cur})`);
    ok(e && e.code === 'version-conflict', 'phải báo xung đột phiên bản'); const now = (await list('productionMaterialReceipts')).find(x => x.id === r.id); eq(now.kg, 555); eq(now.version, cur + 1);
  });
  await T('D11. Phân quyền: Nhân viên không lập/xác nhận/sửa/hủy (theo ma trận hiện có); Quản đốc làm được', async () => {
    setUser(EMP);
    ok(await fails(`await amgTxCreate("productionMaterialReceipts",${JSON.stringify(mkR())},[])`), 'nhân viên không được lập');
    const [r] = (await list('productionMaterialReceipts')).filter(x => x.status === 'cho_xn');
    ok(await fails(`await amgTxTransition("productionMaterialReceipts",${JSON.stringify(r.id)},"da_xn",${r.version},{})`), 'nhân viên không được xác nhận');
    ok(await fails(`await amgTxTransition("productionMaterialReceipts",${JSON.stringify(r.id)},"huy",${r.version},{reason:"thử"})`), 'nhân viên không được hủy');
    eq(R('amgTxCanAdd(window.__AMG_USER)'), false);
    setUser(MGR); eq(R('amgTxCanConfirm(window.__AMG_USER)'), true);
    const x = await C('productionMaterialReceipts', mkR({ kg: 42 })); ok(x.code);
    setUser(ADMIN);
  });
  await T('D12. Hủy phiếu: bắt buộc lý do, không tính vào tổng hợp, không sửa được phiếu hủy, không tái dùng mã', async () => {
    const r = await C('productionMaterialReceipts', mkR({ kg: 10 }));
    ok(await fails(`await amgTxTransition("productionMaterialReceipts",${JSON.stringify(r.id)},"huy",${r.version},{reason:" "})`), 'thiếu lý do');
    await TR('productionMaterialReceipts', r.id, 'huy', r.version, { reason: 'Nhập nhầm' });
    const c = (await list('productionMaterialReceipts')).find(x => x.id === r.id); eq(c.status, 'huy'); eq(c.cancelReason, 'Nhập nhầm');
    ok(await fails(`await amgTxUpdate("productionMaterialReceipts",${JSON.stringify(r.id)},{kg:11},${c.version})`), 'phiếu hủy không sửa được');
    const all = await list('productionMaterialReceipts'); const T1 = JSON.parse(R(`JSON.stringify(amgTxReceiptTotals(${JSON.stringify(all)}))`));
    eq(T1.total, Math.round(all.filter(x => x.status !== 'huy').reduce((s, x) => s + x.kg, 0) * 100) / 100, 'tổng phải loại phiếu hủy');
    const next = await C('productionMaterialReceipts', mkR({ kg: 1 }), all); ok(!all.some(x => x.code === next.code), 'mã không được trùng mã đã hủy');
  });
  await T('D13. Phiếu đã xác nhận bị khóa: Quản đốc sửa được (ghi nhật ký), không được xóa; phiếu chờ xóa được', async () => {
    const tp = (await list('productionFinishedTransfers')).find(x => x.status === 'da_xn');
    setUser(MGR); await J(`return await amgTxUpdate("productionFinishedTransfers",${JSON.stringify(tp.id)},{kgOk:96,kgNg:4},${tp.version})`); setUser(ADMIN);
    const e = (await list('productionFinishedTransfers')).find(x => x.id === tp.id); eq(e.kgOk, 96); eq(e.status, 'da_xn');
    const H = JSON.parse(R(`JSON.stringify(amgTxHandoverByOrder(${JSON.stringify([e])}))`)); eq(H.O1.okKg, 96, 'sửa phiếu không được cộng lặp');
    ok(await fails(`await amgTxDelete("productionFinishedTransfers",${JSON.stringify(tp.id)})`), 'phiếu đã xác nhận không xóa');
    const p = await C('productionFinishedTransfers', mkT({ kgDone: 10, kgOk: 10, kgNg: 0 })); await J(`return await amgTxDelete("productionFinishedTransfers",${JSON.stringify(p.id)})`);
    ok(!(await list('productionFinishedTransfers')).some(x => x.id === p.id));
    ok((await list('auditLog')).some(a => a.targetId === p.id && a.type === 'record_delete'));
  });
  await T('D14. Cảnh báo bàn giao vượt sản lượng ghi nhận: phải xác nhận lại mới được, và vẫn chỉ tính một lần', async () => {
    const p = await C('productionFinishedTransfers', mkT({ kgDone: 400, kgOk: 400, kgNg: 0 }));
    const e = await fails(`await amgTxTransition("productionFinishedTransfers",${JSON.stringify(p.id)},"da_xn",${p.version},{knownOkKg:100})`);
    ok(e && e.code === 'needs-confirm', 'phải cảnh báo vượt sản lượng');
    eq((await list('productionFinishedTransfers')).find(x => x.id === p.id).status, 'cho_xn');
    await TR('productionFinishedTransfers', p.id, 'da_xn', p.version, { knownOkKg: 100, confirmWarnings: true });
    eq((await list('productionFinishedTransfers')).find(x => x.id === p.id).status, 'da_xn');
  });
  await T('D15. Đối chiếu công đoạn: thực tế (từ lượt ghi sản lượng) ↔ đã bàn giao ↔ còn chờ; không suy từ kế hoạch', async () => {
    await refresh();
    const rc = JSON.parse(R(`JSON.stringify(amgTxReconcile(window.__X.orders.find(o=>o.id==="O1"),window.__X.entries,window.__X.extra.productionFinishedTransfers))`)).find(x => x.stageKey === 'keo_tinh');
    eq(rc.produced, 300); eq(rc.handedOk, 496); ok(rc.over, 'bàn giao 496 > 300 phải bị đánh dấu'); eq(rc.pending, 0);
    const rc2 = JSON.parse(R(`JSON.stringify(amgTxReconcile(window.__X.orders.find(o=>o.id==="O2"),window.__X.entries,window.__X.extra.productionFinishedTransfers))`)); ok(rc2.every(x => x.produced === 0 && x.pending === 0), 'đơn O2 chưa có sản lượng thì không được suy ra');
  });
  await T('D16. Mọi collection mới đã đăng ký đồng bộ + phân quyền + luật Firestore; kho cũ không bị đổi', async () => {
    eq(R('AMG_COLLECTIONS.productionMaterialReceipts.mod'), 'kho'); eq(R('AMG_COLLECTIONS.productionFinishedTransfers.prefix'), 'TP');
    const rules = require('fs').readFileSync(require('path').resolve(process.env.APP_DIR || '../..', 'docs/firestore.rules'), 'utf8');
    ok(rules.includes('productionMaterialReceipts') && rules.includes('productionFinishedTransfers'));
    eq(JSON.stringify(await list('lots')) + JSON.stringify(await list('stockMoves')), lotsBefore);
  });

  /* ===== 3. GIAO DIỆN ===== */
  await T('U1. Tab "Nhập liệu & Xuất TP": 5 mục, KPI nhập liệu tính từ dữ liệu thật', async () => {
    await refresh(); page(); await sleep(150);
    const txt = w.document.body.textContent; ok(txt.includes('Nhập liệu & Xuất TP'));
    ['Nhập liệu', 'Xuất thành phẩm', 'Tổng hợp & đối chiếu', 'Kho cũ (lô)'].forEach(s => ok(btn(s) || $$('[role=tab]').some(x => x.textContent.includes(s)), 'thiếu mục ' + s));
    ['Tổng số phiếu nhập liệu', 'Kg nhập hôm nay', 'Kg nhập trong tháng', 'Đơn hàng được cấp nguyên liệu', 'Phiếu chờ xác nhận', 'Kg đã cấp cho sản xuất'].forEach(k => ok(txt.includes(k), 'thiếu KPI ' + k));
    ok(txt.includes('NL-' + TODAY.replace(/-/g, '') + '-001'), 'bảng phải có mã phiếu thật');
    ok(!txt.includes('Chưa có phiếu nhập liệu'));
  });
  await T('U2. Lập phiếu nhập liệu bằng form: chọn đơn → tự điền khách hàng; lưu thật vào DB với mã mới', async () => {
    await refresh(); page(); await sleep(100); click(btn('+ Nhập liệu')); await sleep(100);
    ['A. Thông tin phiếu', 'B. Thông tin nguyên liệu', 'C. Liên kết sản xuất'].forEach(g => ok(w.document.body.textContent.toUpperCase().includes(g.toUpperCase()), 'thiếu nhóm ' + g));
    setVal(ctl('Đơn hàng (không bắt buộc)'), 'O2'); await sleep(60); ok(w.document.body.textContent.includes('Hoàng Gia'), 'khách hàng không tự điền');
    setVal(ctl('Người giao (kho)'), 'Thủ kho Bình'); setVal(ctl('Loại nguyên liệu'), 'osan'); setVal(ctl('Quy cách dây'), 'fi 3.1'); await sleep(40);
    eq(ctl('Đường kính (mm)').value, '3.1'); setVal(ctl('Số kg thực nhập'), '0'); await sleep(40);
    click(btn('Lưu phiếu')); await sleep(80); ok(w.document.body.textContent.includes('Số kg phải là số lớn hơn 0'), 'phải báo lỗi kg = 0');
    const before = (await list('productionMaterialReceipts')).length;
    setVal(ctl('Số kg thực nhập'), '820.5'); click(btn('Lưu phiếu'));
    await until(async () => (await list('productionMaterialReceipts')).length === before + 1, 3000, 'phiếu chưa được lưu');
    const n = (await list('productionMaterialReceipts')).find(r => r.orderId === 'O2'); eq(n.kg, 820.5); eq(n.materialType, 'osan'); eq(n.wireSpec, 'fi 3.1'); eq(n.customer, 'Hoàng Gia'); eq(n.status, 'cho_xn');
  });
  await T('U3. Lập phiếu xuất: đơn + công đoạn từ STAGES/quy trình đơn, hiện tiến độ; lưu thật', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm')) || btn('Xuất thành phẩm')); await sleep(100);
    ['Kg sản xuất hôm nay', 'Kg bàn giao hôm nay', 'Kg thành phẩm trong tháng', 'Số phiếu xuất thành phẩm', 'Đơn hàng đang sản xuất', 'Đơn hàng đã hoàn thành'].forEach(k => ok(w.document.body.textContent.includes(k), 'thiếu KPI ' + k));
    click(btn('+ Xuất thành phẩm')); await sleep(100);
    setVal(ctl('Đơn hàng'), 'O2'); await sleep(60);
    const stOpts = [...ctl('Công đoạn sản xuất').options].map(o => o.value).filter(Boolean); eq(stOpts, ['keo_tinh', 'ma_thiec', 'ben'], 'công đoạn phải theo quy trình của đơn / STAGES');
    setVal(ctl('Công đoạn sản xuất'), 'ma_thiec'); await sleep(40); ok([...ctl('Máy sản xuất').options].some(o => /^MT/i.test(o.value)), 'máy phải lọc theo công đoạn');
    setVal(ctl('Người nhận'), 'Thủ kho TP'); setVal(ctl('Số kg hoàn thành'), '50'); setVal(ctl('Số kg đạt'), '48'); setVal(ctl('Số kg NG / phế liệu'), '5'); click(btn('Lưu phiếu')); await sleep(80);
    ok(w.document.body.textContent.includes('Kg đạt + kg NG vượt quá'), 'phải báo đạt + NG vượt hoàn thành');
    setVal(ctl('Số kg NG / phế liệu'), '2'); const before = (await list('productionFinishedTransfers')).length; click(btn('Lưu phiếu'));
    await until(async () => (await list('productionFinishedTransfers')).length === before + 1, 3000, 'chưa lưu'); const n = (await list('productionFinishedTransfers')).find(r => r.orderId === 'O2'); eq(n.stageKey, 'ma_thiec'); eq(n.kgOk, 48); eq(n.kgNg, 2); eq(n.customer, 'Hoàng Gia');
  });
  await T('U4. Chi tiết phiếu: nút Xác nhận chỉ hiện với người có quyền; xác nhận qua giao diện cập nhật trạng thái', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm'))); await sleep(100);
    const row = $$('tbody tr').find(r => r.textContent.includes('Hoàng Gia')); click(row); await sleep(100);
    ok(btn('Xác nhận') && btn('Hủy phiếu') && btn('Sửa'), 'quản trị phải thấy đủ nút');
    click(btn('Xác nhận')); await sleep(100); click($$('button').filter(b => b.textContent.trim() === 'Xác nhận').pop()); await sleep(250);
    ok(w.document.body.textContent.includes('vượt sản lượng'), 'O2 chưa có sản lượng → phải cảnh báo bàn giao vượt'); eq((await list('productionFinishedTransfers')).find(r => r.orderId === 'O2').status, 'cho_xn', 'chưa được xác nhận khi chưa đồng ý cảnh báo');
    click(btn('Vẫn xác nhận')); await sleep(250);
    await until(async () => (await list('productionFinishedTransfers')).find(r => r.orderId === 'O2').status === 'da_xn', 3000, 'chưa xác nhận');
    cleanup(); setUser(EMP); await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Xuất thành phẩm'))); await sleep(100);
    ok(!btn('+ Xuất thành phẩm'), 'nhân viên không được thấy nút lập phiếu'); click($$('tbody tr')[0]); await sleep(100); ok(!btn('Xác nhận') && !btn('Hủy phiếu') && !btn('Sửa'), 'nhân viên không được thấy nút thao tác'); setUser(ADMIN);
  });
  await T('U5. Bộ lọc + Xuất Excel theo bộ lọc; phân trang hiển thị', async () => {
    await refresh(); page(); await sleep(100);
    const cap = []; w.XLSX.writeFile = (wb, name) => cap.push({ wb, name });
    setVal($$('input[aria-label="Tìm kiếm"]')[0], 'osan-khong-co'); await sleep(60); ok(w.document.body.textContent.includes('Không có phiếu phù hợp bộ lọc'));
    setVal($$('input[aria-label="Tìm kiếm"]')[0], ''); setVal($$('select[aria-label="Loại nguyên liệu: tất cả"]')[0], 'osan'); await sleep(60);
    const visible = $$('tbody tr').length; eq(visible, (await list('productionMaterialReceipts')).filter(r => r.materialType === 'osan').length);
    click(btn('Xuất Excel')); eq(cap.length, 1); eq(cap[0].name, 'nhap-lieu-nguyen-lieu.xlsx');
    const rows = w.XLSX.utils.sheet_to_json(cap[0].wb.Sheets[cap[0].wb.SheetNames[0]]); eq(rows.length, visible, 'Excel phải theo bộ lọc'); ok(rows.every(r => r['Loại nguyên liệu'] === 'Osan'));
    ['Mã phiếu', 'Ngày nhập', 'Ca', 'Quy cách dây', 'Đường kính (mm)', 'Số kg', 'Đơn hàng', 'Khách hàng', 'Người giao', 'Người nhận', 'Trạng thái'].forEach(c => ok(c in rows[0], 'thiếu cột Excel ' + c));
    ok($('.mes-scroll-x') && $('.amg-tx-pager'), 'bảng phải nằm trong vùng cuộn + có phân trang');
  });
  await T('U6. Tổng hợp: biểu đồ theo loại/đường kính/ngày/ca/đơn + đối chiếu; Lịch sử luân chuyển gộp 2 luồng', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Tổng hợp'))); await sleep(120);
    ['Kg theo loại nguyên liệu', 'Kg theo đường kính', 'Kg theo ngày', 'Kg theo ca', 'Kg theo đơn hàng', 'Đối chiếu'].forEach(k => ok(w.document.body.textContent.includes(k), 'thiếu ' + k));
    ok($$('.amg-tx-bar').length > 0); click($$('[role=tab]').find(x => x.textContent.includes('Lịch sử luân chuyển'))); await sleep(120);
    const txt = w.document.body.textContent; ok(txt.includes('Nhập liệu') && txt.includes('Xuất TP') && txt.includes('Nhật ký thao tác gần đây'));
  });
  await T('U7. Kho cũ (lô, nhập/xuất) vẫn mở được trong tab "Kho cũ (lô)"', async () => {
    await refresh(); page(); await sleep(100); click($$('[role=tab]').find(x => x.textContent.includes('Kho cũ'))); await sleep(120);
    ok(w.document.body.textContent.includes('Lô nguyên liệu'), 'phải hiển thị phân hệ kho cũ');
  });
  await T('I1. Đơn hàng: truy ngược về mọi phiếu bàn giao + nguyên liệu; tiến độ bàn giao suy ra, đơn không bị sửa', async () => {
    await refresh();
    const A1 = JSON.parse(R(`JSON.stringify((()=>{const X=window.__X;const a=amgBuildOrderArchive(X.orders.find(o=>o.id==="O1"),X.runs,X.entries,X.extra,X.audit,Date.now());return {h:a.handovers.map(t=>t.id),r:a.receipts.map(t=>t.id),ho:a.handover}})())`));
    ok(A1.h.length >= 2 && A1.r.length >= 1, 'archive phải có phiếu'); eq(A1.ho.finalStage, 'u_nhiet'); eq(A1.ho.handedFinal, 0, 'chưa bàn giao công đoạn cuối');
    eq(A1.ho.short, 1000); ok(A1.ho.totalOk > 0);
    eq(JSON.stringify((await list('orders')).find(o => o.id === 'O1')), O1before);
    mount('React.createElement(TxOrderTrace,{order:X.orders[0],transfers:X.extra.productionFinishedTransfers,receipts:X.extra.productionMaterialReceipts,entries:X.entries})'); await sleep(100);
    ok(w.document.body.textContent.includes('Phiếu xuất thành phẩm / bàn giao') && w.document.body.textContent.includes('TP-' + TODAY.replace(/-/g, '')));
  });
  await T('I2. Báo cáo: mục "Nhập liệu & Xuất TP" tính theo kỳ, chỉ tính phiếu xuất đã xác nhận; xuất Excel', async () => {
    await refresh(); mount('React.createElement(TxReportSection,{extra:X.extra,from:"2000-01-01",to:"2999-12-31"})'); await sleep(120);
    const txt = w.document.body.textContent; ['Kg nguyên liệu nhập', 'Kg thành phẩm đạt đã bàn giao', 'Nhập liệu nguyên liệu theo ngày', 'Xuất thành phẩm (đã xác nhận) theo công đoạn'].forEach(k => ok(txt.includes(k), 'thiếu ' + k));
    cleanup(); mount('React.createElement(TxReportSection,{extra:X.extra,from:"2000-01-01",to:"2000-01-02"})'); await sleep(100); ok(w.document.body.textContent.includes('Không có phiếu nhập liệu trong kỳ'));
  });
  await T('I3. Điều hành: thẻ bàn giao hôm nay hiện sản lượng thực tế so với đã bàn giao', async () => {
    await refresh(); const src = require('fs').readFileSync(require('path').resolve(process.env.APP_DIR || '../..', 'modules/records/pages_ops_maint.js'), 'utf8');
    ok(src.includes('Bàn giao thành phẩm hôm nay') && src.includes('productionFinishedTransfers'));
  });
  await T('U8. Không có lỗi React/console trong các thao tác trên', async () => { const bad = errs.filter(e => !/act\(|Warning: An update|not wrapped in act/.test(e)); eq(bad, []); });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
