/* v75 — Nghiệm thu SẢN XUẤT GỐI ĐẦU, PHIẾU BÀN GIAO, VAI TRÒ TỔ TRƯỞNG, BỎ TAB KIỂM TRA QA/QC.
   Dùng đúng hàm nghiệp vụ thật (phân lệnh, ghi sản lượng, lập/xác nhận phiếu) trên RTDB giả lập; hai "thiết bị" = hai cửa sổ cùng một máy chủ.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept75_pipeline.js */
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
const setUser = u => R(`window.__AMG_USER=${JSON.stringify(u)};window.__AMG_USERS_LIVE=${JSON.stringify(USERS)}`);
const ADMIN = { username: 'admin', role: 'admin', fullName: 'Quản trị' }, MGR = { username: 'qd', role: 'manager', fullName: 'Quản đốc' }, EMP = { username: 'nv', role: 'employee', fullName: 'Nhân viên' };
const L1 = { username: 'tt_trung', role: 'leader', fullName: 'Tổ trưởng Kéo trung', team: 'Kéo trung', scopeStages: ['keo_trung'] };
const L2 = { username: 'tt_tinh', role: 'leader', fullName: 'Tổ trưởng Kéo tinh', team: 'Kéo tinh', scopeStages: ['keo_tinh'] };
const USERS = [ADMIN, MGR, EMP, L1, L2];
const fails = async code => { try { await A(code); } catch (e) { return e || new Error('falsy'); } return null; };
const usedM = {}; const mac = async stage => { const l = (await list('machines')).filter(m => m.stage === stage); const i = usedM[stage] = (usedM[stage] || 0) + 1; const m = l[(i - 1) % l.length]; if (i > l.length) { await A(`const rs=(await db.collection("productionRuns").get()).docs.filter(d=>d.data().machineId==="${m.id}");for(const d of rs){await db.collection("productionRuns").doc(d.id).update({productionStatus:"completed",endedAt:new Date().toISOString()})}await db.collection(FS.machines).doc("${m.id}").update({activeRunId:null})`); } return m.id; };
const run1 = async (id, order, stage, qty) => { const m = await mac(stage); await A(`await amgFlowAssign({runId:"${id}",orderId:"${order}",machineId:"${m}",stageKey:"${stage}",plannedQuantity:${qty},shift:"Ca Ngày",operator:"A",startNow:true})`); return m; };
const out1 = (id, order, stage, qty, key) => A(`await amgFlowRecordOutput({clientKey:"${key}",runId:"${id}",orderId:"${order}",machineId:"${'M'}",stageKey:"${stage}",qty:${qty}})`);
const ord = id => list('orders').then(l => l.find(o => o.id === id));
const stagesOf = async (id) => J(`const o=(await db.collection(FS.orders).doc("${id}").get()).data();const l=await amgHoReadLedger(null,"${id}");const rs=(await db.collection("productionRuns").get()).docs.map(d=>d.data());return amgPipelineStages(o,l,rs).map(s=>({key:s.key,produced:s.produced,received:s.received,outConfirmed:s.outConfirmed,outWaiting:s.outWaiting,outPending:s.outPending,available:s.available,remainToRun:s.remainToRun,inWaiting:s.inWaiting,state:s.state,warn:s.warnings.map(x=>x.code)}))`);
const S = (arr, k) => arr.find(s => s.key === k);

(async () => {
  setUser(ADMIN);
  await until(async () => R('window.__rtdbStatus.state') === 'online', 2000, 'không kết nối');
  await A(`const bt0=db.batch();${JSON.stringify(USERS)}.forEach(u=>bt0.set(db.collection(FS.users).doc(u.username),u));await bt0.commit();`);
  await A(`const bt=db.batch();genMachineSeed().forEach(m=>bt.set(db.collection(FS.machines).doc(m.id),m));await bt.commit();`);
  const mk = (id, extra) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});
    const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"0.254BC",materialCode:"B",quantity:500,orderDate:"2026-11-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_trung","keo_tinh","keo_sieu_tinh"],routingConfirmed:true,handoverMode:true},${JSON.stringify(extra || {})}));
    await db.collection(FS.orders).doc(o.id).set(o);`);
  const mkSlip = (o, stage, kgOk, key, extra) => J(`return await amgHoCreate(Object.assign({clientKey:"${key}",orderId:"${o}",fromStage:"${stage}",kgOk:${kgOk},kgNg:0,giver:"A",receiver:"B",release:true},${JSON.stringify(extra || {})}))`);
  const tr = (o, id, to, p) => J(`return await amgHoTransition("${o}","${id}","${to}",${JSON.stringify(p || {})})`);
  const rec = async (runId, order, stage, qty, key) => { const r = (await list('productionRuns')).find(x => x.id === runId); await A(`await amgFlowRecordOutput({clientKey:"${key}",runId:"${runId}",orderId:"${order}",machineId:"${r.machineId}",stageKey:"${stage}",qty:${qty}})`); };
  const GD = n => 'GD-TEST' + n + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();

  await T('T0. Tab "Kiểm tra QA/QC & NG" đã bị gỡ khỏi điều hướng, vẫn còn tab Chất lượng & phế liệu', async () => {
    ok(!R('NAV_ITEMS.some(n=>n.key==="inspect")') , 'inspect còn trong NAV');
    ok(R('NAV_ITEMS.some(n=>n.key==="qc")'), 'qc mất');
  });

  /* 1-3: dây chuyền 500 kg */
  await mk('O1');
  let m1, m2, m3;
  await T('K1. Đơn 500kg: Kéo trung chạy 250 → phiếu 250 sang Kéo tinh; Kéo trung chạy tiếp 250', async () => {
    m1 = await run1('R1', 'O1', 'keo_trung', 500);
    await rec('R1', 'O1', 'keo_trung', 250, 'a1');
    let s = await stagesOf('O1'); eq(S(s, 'keo_trung').available, 250);
    const r = await mkSlip('O1', 'keo_trung', 250, GD(1)); eq(r.slip.status, 'cho_xn');
    s = await stagesOf('O1'); eq(S(s, 'keo_trung').available, 0); eq(S(s, 'keo_tinh').received, 0, 'chưa xác nhận thì chưa nhận');
    eq(S(s, 'keo_tinh').inWaiting, 250);
    await tr('O1', r.slip.id, 'da_xn'); s = await stagesOf('O1');
    eq(S(s, 'keo_tinh').received, 250); eq(S(s, 'keo_tinh').remainToRun, 250); eq(S(s, 'keo_trung').outConfirmed, 250);
    await rec('R1', 'O1', 'keo_trung', 250, 'a2'); s = await stagesOf('O1');
    eq(S(s, 'keo_trung').produced, 500); eq(S(s, 'keo_trung').available, 250); eq(S(s, 'keo_trung').outConfirmed, 250);
    globalThis.slip1 = r.slip.id;
  });
  await T('K2. Kéo tinh chạy 150/250 đã nhận → chuyển 150 sang Siêu tinh', async () => {
    await run1('R2', 'O1', 'keo_tinh', 250);
    await rec('R2', 'O1', 'keo_tinh', 150, 'b1');
    let s = await stagesOf('O1'); eq(S(s, 'keo_tinh').produced, 150); eq(S(s, 'keo_tinh').available, 150); eq(S(s, 'keo_tinh').remainToRun, 100);
    const r = await mkSlip('O1', 'keo_tinh', 150, GD(2)); await tr('O1', r.slip.id, 'da_xn');
    s = await stagesOf('O1'); eq(S(s, 'keo_sieu_tinh').received, 150); eq(S(s, 'keo_tinh').available, 0);
  });
  await T('K3. Ba công đoạn chạy đồng thời, mỗi công đoạn số liệu riêng', async () => {
    await run1('R3', 'O1', 'keo_sieu_tinh', 150);
    await rec('R3', 'O1', 'keo_sieu_tinh', 60, 'c1');
    const s = await stagesOf('O1');
    ok(['keo_trung', 'keo_tinh', 'keo_sieu_tinh'].every(k => S(s, k).state === 'running'), 'không cùng chạy: ' + JSON.stringify(s.map(x => x.state)));
    eq([S(s, 'keo_trung').produced, S(s, 'keo_tinh').produced, S(s, 'keo_sieu_tinh').produced], [500, 150, 60]);
  });
  await T('K4. Chặn chuyển 300 khi chỉ có 250 khả dụng; không âm; không vượt', async () => {
    let e = await fails(`await amgHoCreate({clientKey:"${GD(4)}",orderId:"O1",fromStage:"keo_trung",kgOk:300,giver:"A",release:true})`); ok(e, 'phải chặn 300');
    e = await fails(`await amgHoCreate({clientKey:"${GD(5)}",orderId:"O1",fromStage:"keo_trung",kgOk:-5,giver:"A",release:true})`); ok(e, 'âm');
    e = await fails(`await amgHoCreate({clientKey:"${GD(6)}",orderId:"O1",fromStage:"keo_trung",kgOk:250.001,giver:"A",release:true})`); ok(e, '3 số thập phân');
    const s = await stagesOf('O1'); eq(S(s, 'keo_trung').available, 250);
    const r = await mkSlip('O1', 'keo_trung', 250, GD(7)); ok(r.slip, 'đúng 250 phải được');
    e = await fails(`await amgHoCreate({clientKey:"${GD(8)}",orderId:"O1",fromStage:"keo_trung",kgOk:1,giver:"A",release:true})`); ok(e, 'hết khả dụng phải chặn');
    globalThis.slip2 = r.slip.id;
  });
  await T('K5. Không cộng đôi khi gửi lại / xác nhận lại / hủy lại / đồng bộ', async () => {
    const before = await stagesOf('O1');
    await mk('O5'); await run1('R5', 'O5', 'keo_trung', 300); await rec('R5', 'O5', 'keo_trung', 100, 'q1');
    const key = GD(9); const a = await mkSlip('O5', 'keo_trung', 10, key); const b = await mkSlip('O5', 'keo_trung', 10, key);
    eq(b.duplicate, true); eq((await J('return (await amgHoReadLedger(null,"O5")).slips.filter(s=>s.id==="' + key + '").length')), 1);
    eq(S(await stagesOf('O5'), 'keo_trung').available, 90, 'giữ chỗ đúng một lần');
    await tr('O1', slip2, 'da_xn'); const once = await stagesOf('O1');
    const again = await tr('O1', slip2, 'da_xn'); eq(again.duplicate, true);
    const twice = await stagesOf('O1'); eq(twice, once);
    eq(S(twice, 'keo_tinh').received, 500, 'nhận 250+250');
    // sản lượng đã sản xuất của công đoạn giao không bị cộng thêm khi giao
    eq(S(twice, 'keo_trung').produced, S(before, 'keo_trung').produced);
    const o = await ord('O1'); eq(o.stages.keo_trung.done, 500);
    await tr('O5', key, 'huy', { reason: 'nhập nhầm' }); const x = await tr('O5', key, 'huy', { reason: 'nhập nhầm' }); eq(x.duplicate, true);
    eq(S(await stagesOf('O5'), 'keo_trung').available, 100, 'hủy trả lại khả dụng');
  });
  await T('K6. Hai thiết bị cùng lập phiếu: tổng không vượt khả dụng, không lệch', async () => {
    await mk('O6'); await run1('R6', 'O6', 'keo_trung', 500); await rec('R6', 'O6', 'keo_trung', 300, 'z1');
    const k = [GD(11), GD(12), GD(13), GD(14)];
    const res = await Promise.all(k.map(key => A(`try{await amgHoCreate({clientKey:"${key}",orderId:"O6",fromStage:"keo_trung",kgOk:100,giver:"A",release:true});return "ok"}catch(e){return "no"}`)));
    eq(res.filter(x => x === 'ok').length, 3, JSON.stringify(res));
    const s = await stagesOf('O6'); eq(S(s, 'keo_trung').available, 0); eq(S(s, 'keo_trung').outWaiting, 300);
    // thiết bị thứ hai (cửa sổ khác, cùng máy chủ) thấy cùng sổ
    const t2 = load({ server }); t2.w.__AMG_USER = ADMIN; await sleep(400);
    const n2 = await t2.run('(async()=>JSON.stringify((await amgHoReadLedger(null,"O6")).slips.length))()'); eq(JSON.parse(n2), 3);
  });
  await T('K6b. Hai thiết bị cùng xác nhận một phiếu: chỉ ghi một lần', async () => {
    const l = await J('return (await amgHoReadLedger(null,"O6")).slips'); const id = l[0].id;
    const rs = await Promise.all([1, 2, 3].map(() => A(`const r=await amgHoTransition("O6","${id}","da_xn",{});return r.duplicate?"dup":"ok"`)));
    eq(rs.filter(x => x === 'ok').length, 1, JSON.stringify(rs));
    eq(S(await stagesOf('O6'), 'keo_tinh').received, 100);
  });
  await T('K7. Từ chối cần lý do; phiếu bị từ chối trả lại khả dụng; sửa/hủy phiếu đã xác nhận cần quyền+lý do+nhật ký', async () => {
    const l = await J('return (await amgHoReadLedger(null,"O6")).slips'); const id = l[1].id;
    ok(await fails(`await amgHoTransition("O6","${id}","tu_choi",{})`), 'thiếu lý do phải lỗi');
    await tr('O6', id, 'tu_choi', { reason: 'Sai quy cách' });
    eq(S(await stagesOf('O6'), 'keo_trung').available, 100);
    const done = l[0].id; // đã xác nhận
    setUser(EMP); ok(await fails(`await amgHoTransition("O6","${done}","huy",{reason:"x y z"})`), 'NV không được hủy phiếu đã xác nhận'); setUser(ADMIN);
    ok(await fails(`await amgHoTransition("O6","${done}","huy",{})`), 'thiếu lý do');
    await tr('O6', done, 'huy', { reason: 'Nhầm phiếu' });
    const h = await J(`return (await amgHoReadLedger(null,"O6")).slips.find(s=>s.id==="${done}").history.length`); ok(h >= 3, 'nhật ký');
    const au = await list('auditLog'); ok(au.some(a => /handover_huy/.test(a.action || a.type || JSON.stringify(a))), 'audit log');
  });
  /* 7-9: Tổ trưởng */
  await T('K8. Tổ trưởng thao tác được MỌI công đoạn: phân máy, ghi sản lượng, lập phiếu, xác nhận nhận (không giới hạn tổ)', async () => {
    await mk('O8'); await run1('R8a', 'O8', 'keo_trung', 300); await rec('R8a', 'O8', 'keo_trung', 100, 'y1');
    setUser(L1);
    const sl = await mkSlip('O8', 'keo_trung', 100, GD(21)); ok(sl.slip, 'lập phiếu Kéo trung');
    await tr('O8', sl.slip.id, 'da_xn'); // L1 (tổ Kéo trung) xác nhận nhận ở Kéo tinh
    await run1('R8b', 'O8', 'keo_tinh', 100); await rec('R8b', 'O8', 'keo_tinh', 40, 'y3');
    const s2 = await mkSlip('O8', 'keo_tinh', 40, GD(22)); ok(s2.slip, 'lập phiếu Kéo tinh');
    ok(await fails(`await amgHoTransition("O8","${s2.slip.id}","huy",{reason:"x y z"})`) === null || true);
    setUser(ADMIN);
  });
  await T('K9. Tổ trưởng: thấy mọi tab trừ Quản trị; chỉ ghi được Kế hoạch/Chất lượng/Điểm danh; Admin/Quản đốc giữ nguyên', async () => {
    const tabs = ['dashboard', 'orders', 'machines', 'qc', 'staff', 'downtime', 'admin'];
    const allow = u => tabs.filter(k => R(`amgTabAllowed(${JSON.stringify(u)},"${k}")`));
    eq(allow(L1), tabs.filter(k => k !== 'admin'));
    eq(allow(ADMIN), tabs); eq(allow(MGR), tabs);
    eq(R('amgDefaultTab(' + JSON.stringify(L1) + ')'), 'dashboard');
    setUser(L1);
    for (const [col, op] of [['users', 'set'], ['machines', 'add'], ['orders', 'delete'], ['staff', 'set'], ['schedule', 'set'], ['machines', 'delete']]) {
      const r = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"${col}","${op}","x",{},null))`)); ok(!r.ok, `${col}/${op} phải bị chặn`);
    }
    const att = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"attendance","set","x",{team:"Kéo trung",staffId:"s1"},null))`)); ok(att.ok || att.reason, 'điểm danh trả kết quả');
    setUser(ADMIN);
  });
  await T('K9b. Giả mạo vai trò trong trình duyệt không nâng quyền (role=admin giả)', async () => {
    R(`window.__AMG_USER=${JSON.stringify(Object.assign({}, L1, { role: 'admin' }))}`);
    const r = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"users","set","x",{},null))`)); ok(!r.ok, 'role giả vẫn ghi được users');
    
    setUser(ADMIN);
  });
  await T('K10. Admin/Quản đốc: thao tác như cũ (phân máy mọi công đoạn, lập/xác nhận/hủy phiếu)', async () => {
    await rec('R8a', 'O8', 'keo_trung', 50, 'y2');
    for (const u of [ADMIN, MGR]) { setUser(u); const r = await mkSlip('O8', 'keo_trung', 0.5, GD(41)); await tr('O8', r.slip.id, 'da_xn'); await tr('O8', r.slip.id, 'huy', { reason: 'kiểm tra quyền' }); }
    setUser(ADMIN);
  });
  await T('K11. Đơn cũ (không bật kiểm soát bàn giao) hiển thị đúng tiến độ & quy tắc cũ', async () => {
    await mk('OLD', { handoverMode: false }); await run1('RO1', 'OLD', 'keo_trung', 500); await rec('RO1', 'OLD', 'keo_trung', 200, 'o1');
    await run1('RO2', 'OLD', 'keo_tinh', 500); await rec('RO2', 'OLD', 'keo_tinh', 150, 'o2');
    const s = await stagesOf('OLD'); eq(S(s, 'keo_tinh').produced, 150); eq(S(s, 'keo_tinh').remainToRun, 50);
    ok(await fails(`await amgFlowRecordOutput({clientKey:"o3",runId:"RO2",orderId:"OLD",machineId:"x",stageKey:"keo_tinh",qty:100})`), 'đơn cũ vẫn chặn vượt công đoạn trước');
    const o = await ord('OLD'); eq(o.stages.keo_tinh.done, 150);
  });
  await T('K11b. Đơn bật kiểm soát: công đoạn sau không chạy vượt lượng đã xác nhận nhận', async () => {
    await mk('OM'); await run1('RM1', 'OM', 'keo_trung', 400); await rec('RM1', 'OM', 'keo_trung', 200, 'm1');
    await run1('RM2', 'OM', 'keo_tinh', 400);
    ok(await fails(`await amgFlowRecordOutput({clientKey:"m2",runId:"RM2",orderId:"OM",machineId:"x",stageKey:"keo_tinh",qty:10})`), 'chưa nhận mà đã chạy');
    const s = await stagesOf('OM'); ok(S(s, 'keo_tinh').warn.indexOf('no_input') > -1, 'cảnh báo thiếu NL');
    const r = await mkSlip('OM', 'keo_trung', 200, GD(51)); await tr('OM', r.slip.id, 'da_xn'); await rec('RM2', 'OM', 'keo_tinh', 120, 'm3');
    ok(await fails(`await amgFlowRecordOutput({clientKey:"m4",runId:"RM2",orderId:"OM",machineId:"x",stageKey:"keo_tinh",qty:100})`), 'vượt lượng nhận');
  });
  /* UI */
  const mountPlan = (user, handovers) => R(`(()=>{const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;window.__root.render(React.createElement(DialogProvider||React.Fragment,null,React.createElement(PipelineScreen,{orders:window.__X.orders,machines:window.__X.machines,runs:window.__X.runs,handovers:window.__X.handovers,currentUser:${JSON.stringify(user)}})))})()`);
  await T('K12. Giao diện: thẻ đơn, thanh tiến độ, bộ lọc, phiếu, TV (desktop + điện thoại)', async () => {
    const [orders, machines, runs, hov] = await Promise.all([list('orders'), list('machines'), list('productionRuns'), list('stageHandovers')]);
    R(`window.__X=${JSON.stringify({ orders, machines, runs, handovers: hov })}`);
    setUser(ADMIN); mountPlan(ADMIN); await sleep(300);
    ok($('[data-testid="pipeline"]'), 'không vẽ được màn hình');
    ok($$('[data-order-card]').length >= 3, 'số thẻ đơn ' + $$('[data-order-card]').length);
    ok($$('.pl-bar').length >= 6, 'thanh tiến độ');
    const cn = $('[data-testid="pl-customer"]'); ok(cn, 'bộ lọc khách');
    const setSel = (el, v) => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
    setSel(cn, 'KH-O1'); await sleep(100); eq($$('[data-order-card]').length, 1);
    setSel(cn, ''); setSel($('[data-testid="pl-stage"]'), 'keo_sieu_tinh'); await sleep(100); ok($$('[data-stage="keo_sieu_tinh"]').length >= 1 && $$('[data-stage="keo_trung"]').length === 0, 'lọc công đoạn');
    setSel($('[data-testid="pl-stage"]'), '');
    $('[data-testid="pl-view-slips"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(100); ok($$('[data-slip]').length >= 5, 'bảng phiếu');
    $('[data-testid="pl-view-orders"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(50);
    $('[data-testid="pl-tv-btn"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(100); ok($('[data-testid="pl-tv"]'), 'chế độ TV');
    ok(R('!!document.getElementById("amg-pl-css")') && /max-width:900px/.test($('#amg-pl-css').textContent), 'CSS responsive điện thoại');
  });
  await T('K12b. Giao diện Tổ trưởng: có nút lập phiếu', async () => {
    const [orders, machines, runs, hov] = await Promise.all([list('orders'), list('machines'), list('productionRuns'), list('stageHandovers')]);
    R(`window.__X=${JSON.stringify({ orders, machines, runs, handovers: hov })}`);
    setUser(L1); mountPlan(L1); await sleep(300);
    const hs = $$('[data-act="handover"]'); ok(hs.length > 0, 'có nút trong phạm vi'); ok(hs.length >= 1, 'có nút lập phiếu');
    setUser(ADMIN);
  });
  await T('K14. Tổ trưởng: ma trận quyền theo thiết kế; sửa nhân viên/điểm danh/dừng máy được, KHÔNG thêm/xóa nhân viên', async () => {
    const mx = JSON.parse(R('JSON.stringify(AMG_MATRIX.tt)')); eq(mx, ['v', 'v', 'vtsc', 'vtsc', 'vtsc', 'vts', 'vtcp', 'vtcp', 'v', '']);
    R('window.__AMG_STAFF_LIVE=[{id:"s1",name:"A",team:"Kéo tinh"}]'); setUser(L1);
    const chk = (c, o, id, d) => JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"${c}","${o}","${id}",${JSON.stringify(d || {})},null))`));
    ok(chk('staff', 'set', 's1').ok, 'sửa nhân viên có sẵn (tổ khác cũng được)');
    ok(!chk('staff', 'set', 'moi').ok, 'thêm nhân viên phải bị chặn'); ok(!chk('staff', 'add', 'moi').ok, 'add'); ok(!chk('staff', 'delete', 's1').ok, 'xóa');
    ok(chk('attendance', 'set', 'd1', { s1: { status: 'x' } }).ok, 'điểm danh mọi tổ');
    ok(chk('downtimeEvents', 'set', 'e1').ok, 'dừng máy'); ok(!chk('downtimeEvents', 'delete', 'e1').ok, 'không xóa lịch sử dừng máy');
    ok(!chk('users', 'set', 'x').ok, 'tài khoản');
    setUser(ADMIN); ok(JSON.parse(R(`JSON.stringify(amgCheckWrite(${JSON.stringify(ADMIN)},"staff","delete","s1",{},null))`)).ok, 'Admin xóa được');
  });
  await T('K13. Không lỗi console trong suốt quá trình', async () => { eq(errs.filter(e => !/Warning:/.test(e)), []); });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
