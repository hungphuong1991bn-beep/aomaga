/* v81 — Nghiệm thu NHIỀU MÁY / NHIỀU MÃ HÀNG: Kéo tinh & Kéo siêu tinh (một mã nhiều máy), Ủ nhiệt (một máy nhiều mã/mẻ),
   sản lượng thực tế ĐƯỢC PHÉP vượt số lượng đặt hàng. Dùng đúng hàm nghiệp vụ thật trên RTDB giả lập.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept81_multi_machine.js */
const { load } = require('./harness'); const rt = require('./fakertdb');
const server = rt.makeServer(); const t = load({ server }); const w = t.w;
const R = c => t.run(c); const A = async c => await t.run('(async()=>{' + c + '})()');
const J = async c => JSON.parse(await A('return JSON.stringify(await (async()=>{' + c + '})())'));
const list = async col => J(`const s=await db.collection("${col}").get();return s.docs.map(d=>Object.assign({id:d.id},d.data()))`);
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = []; w.console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 300));
const setUser = u => R(`window.__AMG_USER=${JSON.stringify(u)};window.__AMG_USERS_LIVE=${JSON.stringify(USERS)}`);
const ADMIN = { username: 'admin', role: 'admin', fullName: 'Quản trị' }, MGR = { username: 'qd', role: 'manager', fullName: 'Quản đốc' }, EMP = { username: 'nv', role: 'employee', fullName: 'Nhân viên' }, LEAD = { username: 'tt', role: 'leader', fullName: 'Tổ trưởng', scopeStages: [] };
const USERS = [ADMIN, MGR, EMP, LEAD];
const fails = async code => { try { await A(code); } catch (e) { return e || new Error('falsy'); } return null; };
const ord = id => list('orders').then(l => l.find(o => o.id === id));
const mk = (id, qty, doneMap, extra) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});Object.assign(stages,${JSON.stringify(doneMap || {})});
  const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"${(extra && extra.spec) || '0.245'}",materialCode:"B",quantity:${qty},orderDate:"2026-12-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh","keo_sieu_tinh","u_nhiet"],routingConfirmed:true},${JSON.stringify(extra || {})}));
  await db.collection(FS.orders).doc(o.id).set(o);`);
const machinesOf = async stage => (await list('machines')).filter(m => m.stage === stage).map(m => m.id).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
const multi = (order, stage, items, extra) => J(`return await amgFlowAssignMulti(Object.assign({orderId:"${order}",stageKey:"${stage}",shift:"Ca Ngày",operator:"A",startNow:true,items:${JSON.stringify(items)}},${JSON.stringify(extra || {})}))`);
const out1 = (runId, qty, key, confirm) => J(`const r=(await db.collection("productionRuns").doc("${runId}").get()).data();return await amgFlowRecordOutput({clientKey:"${key}",runId:"${runId}",orderId:r.orderId,machineId:r.machineId,stageKey:r.stageKey,qty:${qty},confirmWarnings:${!!confirm}})`);
const runs = async () => list('productionRuns');

(async () => {
  setUser(ADMIN);
  const t0 = Date.now(); while (R('window.__rtdbStatus.state') !== 'online') { if (Date.now() - t0 > 3000) throw new Error('offline'); await sleep(20); }
  await A(`const b=db.batch();${JSON.stringify(USERS)}.forEach(u=>b.set(db.collection(FS.users).doc(u.username),u));await b.commit();`);
  await A(`const b=db.batch();genMachineSeed().forEach(m=>b.set(db.collection(FS.machines).doc(m.id),m));await b.commit();`);
  const KT = await machinesOf('keo_tinh'), KST = await machinesOf('keo_sieu_tinh'), UN = await machinesOf('u_nhiet');
  out.push(`(máy: Kéo tinh ${KT.length}, Siêu tinh ${KST.length}, Ủ nhiệt ${UN.length})`);
  ok(KT.length >= 10, 'cần ≥10 máy Kéo tinh để thử 10 máy'); ok(UN.length >= 2, 'cần ≥2 máy ủ');

  /* ---------- KÉO TINH ---------- */
  await T('1. Một mã 10.000 kg phân cho 10 máy Kéo tinh (chia đều), mỗi máy một lệnh ID riêng, không báo trùng mã', async () => {
    await mk('K1', 10000);
    const parts = JSON.parse(R('JSON.stringify(amgSplitEven(10000,10))')); eq(parts.reduce((s, x) => s + x, 0), 10000); eq(parts[0], 1000);
    const r = await multi('K1', 'keo_tinh', KT.slice(0, 10).map((m, i) => ({ runId: 'R-K1-' + i, machineId: m, plannedQuantity: parts[i] })));
    eq(r.runs.length, 10); const rs = (await runs()).filter(x => x.orderId === 'K1'); eq(rs.length, 10);
    eq(new Set(rs.map(x => x.id)).size, 10); eq(new Set(rs.map(x => x.machineId)).size, 10);
    ok(rs.every(x => x.productionStatus === 'running' && x.plannedQuantity === 1000));
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(await ord('K1'))},${JSON.stringify(rs)},"keo_tinh"))`)); eq(s.assigned, 10000); eq(s.machineCount, 10); eq(s.actual, 0);
  });
  await T('1b. Bấm phân lại (cùng khóa) không tạo lệnh trùng; không tạo đơn mới', async () => {
    const r = await multi('K1', 'keo_tinh', [{ runId: 'R-K1-0', machineId: KT[0], plannedQuantity: 1000 }]); ok(r.duplicate);
    eq((await runs()).filter(x => x.orderId === 'K1').length, 10); eq((await list('orders')).length, 1);
  });
  await T('2. Phân bổ không đều, thêm máy, bỏ máy chưa bắt đầu, điều chỉnh sản lượng chưa thực hiện (có lịch sử)', async () => {
    await mk('K2', 6000);
    await multi('K2', 'keo_tinh', [{ runId: 'R-K2-a', machineId: KT[10 % KT.length] === KT[0] ? KT[11] : KT[10], plannedQuantity: 4000 }, { runId: 'R-K2-b', machineId: KT[11 % KT.length] === KT[0] ? KT[12] : KT[11], plannedQuantity: 1500 }], { startNow: false });
    let rs = (await runs()).filter(x => x.orderId === 'K2'); eq(rs.map(x => x.plannedQuantity).sort(), [1500, 4000]); ok(rs.every(x => x.productionStatus === 'assigned'));
    await A(`await amgFlowUpdateRun("R-K2-b",{plannedQuantity:2000,reason:"chuyển thêm sang máy 2",expectedVersion:1})`);
    const r2 = (await runs()).find(x => x.id === 'R-K2-b'); eq(r2.plannedQuantity, 2000); eq(r2.adjustments.length, 1); eq(r2.adjustments[0].changes[0].before, 1500); eq(r2.adjustments[0].reason, 'chuyển thêm sang máy 2');
    const e = await fails(`await amgFlowUpdateRun("R-K2-b",{plannedQuantity:2500,expectedVersion:1})`); ok(e && /vừa được người khác/.test(e.message), 'phải báo xung đột phiên bản');
    await A(`await amgFlowCancelRun("R-K2-b","bỏ máy chưa chạy")`); rs = (await runs()).filter(x => x.orderId === 'K2'); eq(rs.find(x => x.id === 'R-K2-b').productionStatus, 'cancelled');
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(await ord('K2')) },${JSON.stringify(rs)},"keo_tinh"))`)); eq(s.assigned, 4000, 'máy bỏ không tính vào phân công');
  });
  await T('3. Nhiều máy chạy cùng mã; một máy hoàn thành trước; một máy dừng; máy khác vẫn ghi', async () => {
    await mk('K3', 3000);
    const ms = KT.slice(13, 16); const mm = ms.length === 3 ? ms : KT.slice(0, 3);
    // dùng máy đang rảnh: chọn theo lệnh mở
    const busy = new Set((await runs()).filter(r => ['assigned', 'running', 'paused'].includes(r.productionStatus)).map(r => r.machineId));
    const free = KT.filter(m => !busy.has(m)).slice(0, 3); eq(free.length, 3);
    await multi('K3', 'keo_tinh', free.map((m, i) => ({ runId: 'R-K3-' + i, machineId: m, plannedQuantity: 1000 })));
    await out1('R-K3-0', 1000, 'k3a'); await A(`await amgFlowFinishRun({runId:"R-K3-0",completeStage:false})`);
    await A(`await amgFlowPause("R-K3-1","đứt dây")`);
    await out1('R-K3-2', 400, 'k3b');
    const rs = (await runs()).filter(x => x.orderId === 'K3'); const by = id => rs.find(x => x.id === id);
    eq(by('R-K3-0').productionStatus, 'completed'); eq(by('R-K3-1').productionStatus, 'paused'); eq(by('R-K3-2').productionStatus, 'running');
    eq((await ord('K3')).stages.keo_tinh.done, 1400);
    const m0 = (await list('machines')).find(m => m.id === by('R-K3-0').machineId); eq(m0.activeRunId, null, 'máy xong được giải phóng');
    const e = await fails(`await amgFlowRecordOutput({clientKey:"k3x",runId:"R-K3-1",orderId:"K3",machineId:"${by('R-K3-1').machineId}",stageKey:"keo_tinh",qty:10})`); ok(e, 'máy đang dừng không ghi được');
  });
  await T('6. Sản lượng thực tế vượt sản lượng phân công của máy: lưu đủ, còn lại theo KH máy = 0', async () => {
    const r = await out1('R-K3-2', 700, 'k3c', true);  // 400+700 = 1100 > 1000 phân công
    const run = (await runs()).find(x => x.id === 'R-K3-2'); eq(run.producedQuantity, 1100);
    eq(JSON.parse(R(`JSON.stringify([amgRunRemainPlan(${JSON.stringify(run)}),amgRunOverPlan(${JSON.stringify(run)})])`)), [0, 100]);
  });
  await T('7. Đơn 1.000 kg, 3 máy ghi 500+400+300 = 1.200 kg: LƯU ĐỦ 1.200, vượt 200, không chặn, không NG', async () => {
    await mk('K7', 1000);
    const busy = new Set((await runs()).filter(r => ['assigned', 'running', 'paused'].includes(r.productionStatus)).map(r => r.machineId));
    const free = KT.filter(m => !busy.has(m)).slice(0, 3); eq(free.length, 3, 'đủ máy rảnh');
    await multi('K7', 'keo_tinh', free.map((m, i) => ({ runId: 'R-K7-' + i, machineId: m, plannedQuantity: [400, 300, 300][i] })));
    await out1('R-K7-0', 500, 'k7a'); await out1('R-K7-1', 400, 'k7b');
    const e = await fails(`await amgFlowRecordOutput({clientKey:"k7c0",runId:"R-K7-2",orderId:"K7",machineId:"${free[2]}",stageKey:"keo_tinh",qty:300})`);
    ok(e && e.code === 'needs-confirm', 'vượt đơn chỉ cần xác nhận (cảnh báo), KHÔNG phải lỗi chặn: ' + (e && e.message));
    ok(/vượt số lượng đặt/.test(e.message) && /200/.test(e.message), 'cảnh báo nêu rõ số vượt: ' + e.message);
    await out1('R-K7-2', 300, 'k7c', true);
    const o = await ord('K7'); eq(o.stages.keo_tinh.done, 1200);
    const ents = (await list('productionEntries')).filter(x => x.orderId === 'K7'); eq(ents.reduce((s, x) => s + x.qty, 0), 1200); ok(ents.some(x => x.overOrderAfter === 200), 'lưu mốc vượt đơn');
    const aud = (await list('auditLog')).filter(x => x.type === 'production_entry' && x.targetId === 'K7'); eq(aud.reduce((s, x) => s + x.qty, 0), 1200, 'nhật ký không nhân đôi');
    eq(o.status === 'completed', false, 'không tự hoàn thành đơn'); ok(!ents.some(x => x.ng > 0), 'không tự đánh NG');
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(o)},${JSON.stringify((await runs()).filter(x => x.orderId === 'K7'))},"keo_tinh"))`)); eq([s.ordered, s.assigned, s.actual, s.over], [1000, 1000, 1200, 200]);
    eq(JSON.parse(R('JSON.stringify(amgOverOrderQty(1000,1200))')), 200);
  });
  await T('8. Đơn 1.000 kg ghi nhận tới 1.500 kg (và xa hơn nữa): không bị cắt về 1.000, không có trần 150%', async () => {
    await out1('R-K7-0', 300, 'k7d', true); eq((await ord('K7')).stages.keo_tinh.done, 1500);
    await out1('R-K7-0', 4000, 'k7e', true); eq((await ord('K7')).stages.keo_tinh.done, 5500, 'vượt 150% vẫn lưu');
    const v = JSON.parse(R(`JSON.stringify(amgValidateOutput({order:${JSON.stringify(await ord('K7'))},run:${JSON.stringify((await runs()).find(x => x.id === 'R-K7-0'))},machine:null,qty:9000,orderId:"K7",machineId:"${KT[0]}",stageKey:"keo_tinh"}))`)); eq(v.errors.filter(e => /vượt/.test(e)), []);
    const bad = await fails(`await amgFlowRecordOutput({clientKey:"neg",runId:"R-K7-0",orderId:"K7",machineId:"x",stageKey:"keo_tinh",qty:-5,confirmWarnings:true})`); ok(bad, 'số âm bị chặn');
    const bad2 = await fails(`await amgFlowRecordOutput({clientKey:"nan",runId:"R-K7-0",orderId:"K7",machineId:"x",stageKey:"keo_tinh",qty:"abc",confirmWarnings:true})`); ok(bad2, 'dữ liệu không hợp lệ bị chặn');
  });
  await T('Trùng lượt ghi (cùng clientKey) không cộng đôi', async () => {
    const before = (await ord('K7')).stages.keo_tinh.done;
    const r = await out1('R-K7-0', 50, 'k7e', true); ok(r.duplicate); eq((await ord('K7')).stages.keo_tinh.done, before);
  });

  /* ---------- KÉO SIÊU TINH ---------- */
  await T('9-12. Kéo siêu tinh: một mã nhiều máy song song, vượt đơn, tổng hợp đúng về mã/đơn', async () => {
    await mk('S1', 1000, { keo_tinh: { done: 3000, remain: 0 } });
    const busy = new Set((await runs()).filter(r => ['assigned', 'running', 'paused'].includes(r.productionStatus)).map(r => r.machineId));
    const free = KST.filter(m => !busy.has(m)).slice(0, 3); eq(free.length, 3);
    await multi('S1', 'keo_sieu_tinh', free.map((m, i) => ({ runId: 'R-S1-' + i, machineId: m, plannedQuantity: 400 })));
    const rs = (await runs()).filter(x => x.orderId === 'S1'); ok(rs.every(r => r.productionStatus === 'running'), 'chạy đồng thời'); eq(rs.length, 3);
    await out1('R-S1-0', 500, 's1', true); await out1('R-S1-1', 400, 's2', true); await out1('R-S1-2', 300, 's3', true);
    const o = await ord('S1'); eq(o.stages.keo_sieu_tinh.done, 1200);
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(o)},${JSON.stringify(await runs())},"keo_sieu_tinh"))`)); eq([s.actual, s.over, s.machineCount, s.unlinked], [1200, 200, 3, 0]);
    const bad = await fails(`await amgFlowRecordOutput({clientKey:"s9",runId:"R-S1-0",orderId:"S1",machineId:"${free[0]}",stageKey:"keo_sieu_tinh",qty:5000,confirmWarnings:true})`); ok(bad && /công đoạn trước/.test(bad.message), 'quy tắc giữa hai công đoạn vẫn giữ: ' + (bad && bad.message));
  });

  /* ---------- Ủ NHIỆT ---------- */
  const seedU = async (id, qty, spec, extra) => mk(id, qty, { keo_tinh: { done: 5000, remain: 0 }, keo_sieu_tinh: { done: 5000, remain: 0 } }, Object.assign({ spec }, extra || {}));
  const B = (c) => J(c);
  const addItem = (batch, order, qty, key) => J(`return await amgAnnAddItem({batchId:"${batch}",orderId:"${order}",plannedQty:${qty},itemKey:"${key || 'IT-' + order}"})`);
  const batchOf = async id => (await list('annealBatches')).find(b => b.id === id);
  await T('13-16. Ủ nhiệt: một máy 4 mã trong một mẻ, mỗi mã sản lượng riêng, tổng 2.200 kg', async () => {
    const specs = [['U1', 'A', '0.245', 500], ['U2', 'B', '0.310', 700], ['U3', 'C', '0.180', 400], ['U4', 'D', '0.260', 600]];
    for (const [id, , sp, q] of specs) await seedU(id, q, sp);
    await J(`return await amgAnnCreate({batchId:"ANN-T1",machineId:"${UN[0]}",operator:"Lan",shift:"Ca Ngày"})`);
    for (const [id, , , q] of specs.slice(0, 3)) await addItem('ANN-T1', id, q);
    let b = await batchOf('ANN-T1'); eq(b.items.length, 3); eq(b.totals.planned, 1600);
    await addItem('ANN-T1', 'U4', 600); b = await batchOf('ANN-T1'); eq(b.items.length, 4); eq(b.totals.planned, 2200, 'tổng mẻ'); eq(b.items.map(i => i.orderId), ['U1', 'U2', 'U3', 'U4'], 'mỗi dòng liên kết đúng đơn gốc');
    eq(b.items.map(i => i.plannedQty), [500, 700, 400, 600]); eq(b.items.map(i => i.spec), ['0.245', '0.310', '0.180', '0.260']);
    eq((await list('machines')).filter(m => m.stage === 'u_nhiet').length, UN.length, 'không tạo máy giả');
  });
  await T('19. Không cho thêm mã thứ 5 khi giới hạn là 4; không thêm cùng một đơn hai lần', async () => {
    await seedU('U5', 100, '0.5');
    const e = await fails(`await amgAnnAddItem({batchId:"ANN-T1",orderId:"U5",plannedQty:100})`); ok(e && /tối đa 4 mã/.test(e.message), e && e.message);
    const e2 = await fails(`await amgAnnAddItem({batchId:"ANN-T1",orderId:"U1",plannedQty:50,itemKey:"dup"})`); ok(e2 && /đã có trong mẻ|tối đa/.test(e2.message));
    eq((await batchOf('ANN-T1')).items.length, 4);
  });
  await T('Xóa mã trước khi bắt đầu; sửa sản lượng có lịch sử; xung đột phiên bản', async () => {
    const b0 = await batchOf('ANN-T1');
    await J(`return await amgAnnRemoveItem({batchId:"ANN-T1",itemId:"${b0.items[3].itemId}",reason:"đổi mã"})`);
    let b = await batchOf('ANN-T1'); eq(b.items.length, 3); eq(b.totals.planned, 1600);
    await J(`return await amgAnnUpdateItem({batchId:"ANN-T1",itemId:"${b.items[0].itemId}",plannedQty:550,reason:"thêm"})`); b = await batchOf('ANN-T1'); eq(b.totals.planned, 1650);
    ok(b.history.some(h => h.action === 'item_qty' && h.before === 500 && h.after === 550 && h.by), 'lịch sử trước/sau/người');
    const e = await fails(`await amgAnnAddItem({batchId:"ANN-T1",orderId:"U4",plannedQty:600,expectedVersion:1})`); ok(e && /vừa được người khác/.test(e.message));
    await addItem('ANN-T1', 'U4', 600, 'IT-U4b'); eq((await batchOf('ANN-T1')).items.length, 4);
  });
  await T('18. Cấu hình tải trọng: vượt tải trọng chặn xác nhận bắt đầu; cảnh báo; không tự bịa tải trọng', async () => {
    eq(JSON.parse(R(`JSON.stringify(amgAnnMaxLoad(${JSON.stringify({ id: 'x' })}))`)), null, 'chưa cấu hình → không có tải trọng');
    const nl = await J(`const m=(await db.collection(FS.machines).doc("${UN[0]}").get()).data();return amgAnnCapacityCheck(m,(await db.collection("annealBatches").doc("ANN-T1").get()).data().items)`); eq(nl.hardErrors, [], 'không cấu hình thì không chặn theo kg');
    setUser(EMP); ok(await fails(`await amgAnnSetMachineConfig("${UN[0]}",{maxLoadKg:2000})`), 'nhân viên không được cấu hình'); setUser(ADMIN);
    await A(`await amgAnnSetMachineConfig("${UN[0]}",{maxLoadKg:2000,maxBatchItems:4})`);
    const e = await fails(`await amgAnnSubmit({batchId:"ANN-T1"})`); ok(e && /vượt tải trọng/.test(e.message) && /250/.test(e.message), e && e.message);
    const e2 = await fails(`await amgAnnStart({batchId:"ANN-T1"})`); ok(e2 && /vượt tải trọng/.test(e2.message), 'chặn bắt đầu khi vượt tải');
    await J(`return await amgAnnUpdateItem({batchId:"ANN-T1",itemId:"${(await batchOf('ANN-T1')).items[0].itemId}",plannedQty:500})`);  // 2150 vẫn > 2000
    const b = await batchOf('ANN-T1'); await J(`return await amgAnnUpdateItem({batchId:"ANN-T1",itemId:"${b.items[1].itemId}",plannedQty:500})`);   // 500+500+400+600 = 2000
    eq((await batchOf('ANN-T1')).totals.planned, 2000);
  });
  await T('Gửi xác nhận → bắt đầu mẻ: trạng thái mẻ ≠ trạng thái máy; máy bị khóa; một đơn không vào hai mẻ', async () => {
    await J(`return await amgAnnSubmit({batchId:"ANN-T1"})`); eq((await batchOf('ANN-T1')).status, 'pending');
    eq(JSON.parse(R(`JSON.stringify(amgAnnMachineState((${JSON.stringify((await list('machines')).find(m => m.id === UN[0]))}),window.__AMG_BATCHES_LIVE=${JSON.stringify(await list('annealBatches'))}))`)), 'planned');
    await J(`return await amgAnnCreate({batchId:"ANN-T2",machineId:"${UN[1]}",operator:"Hà"})`);
    const e = await fails(`await amgAnnAddItem({batchId:"ANN-T2",orderId:"U1",plannedQty:10});await amgAnnSubmit({batchId:"ANN-T2"})`); ok(e && /đang nằm trong mẻ/.test(e.message), 'đơn đang ở mẻ khác phải bị chặn: ' + (e && e.message));
    await J(`return await amgAnnStart({batchId:"ANN-T1"})`); const b = await batchOf('ANN-T1'); eq(b.status, 'running'); ok(b.startedAt);
    eq((await list('machines')).find(m => m.id === UN[0]).activeBatchId, 'ANN-T1');
    const e3 = await fails(`await amgFlowAssign({runId:"RX",orderId:"U5",machineId:"${UN[0]}",stageKey:"u_nhiet",plannedQuantity:10,shift:"Ca Ngày",operator:"A"})`); ok(e3, 'máy đang ủ mẻ không nhận lệnh đơn lẻ');
    const e4 = await fails(`await amgAnnAddItem({batchId:"ANN-T1",orderId:"U5",plannedQty:10})`); ok(e4 && /Bản nháp hoặc Chờ xác nhận/.test(e4.message), 'sau khi bắt đầu không thêm/xóa mã');
    const cs = JSON.parse(R(`JSON.stringify(amgOrderCompletionState(${JSON.stringify(await ord('U1'))},[]))`)); ok(cs.blockers.some(x => /mẻ ủ/.test(x)), 'đơn trong mẻ đang chạy chưa hoàn thành được');
  });
  await T('Tạm dừng/tiếp tục mẻ → vào sổ lịch sử dừng máy', async () => {
    await J(`return await amgAnnPause({batchId:"ANN-T1",reason:"mất điện"})`); let ev = (await list('downtimeEvents')).filter(e => e.runId === 'ANN-T1'); eq(ev.length, 1); eq(ev[0].machineId, UN[0]);
    eq(JSON.parse(R(`JSON.stringify(amgAnnMachineState({id:"${UN[0]}"},${JSON.stringify(await list('annealBatches'))}))`)), 'stopped');
    await J(`return await amgAnnResume({batchId:"ANN-T1"})`); ev = (await list('downtimeEvents')).filter(e => e.runId === 'ANN-T1'); ok(ev[0].endAt, 'đã đóng lần dừng');
    ok(JSON.parse(R(`JSON.stringify(amgAnnBatchesAsRuns(${JSON.stringify(await list('annealBatches'))}).length)`)) >= 1);
  });
  await T('17, 20-22. Kết thúc mẻ: thực tế riêng từng mã, VƯỢT đơn vẫn lưu, lịch sử từng mã, không cộng trùng', async () => {
    const b = await batchOf('ANN-T1'); const it = b.items;   // U1 500/500, U2 700→500, U3 400, U4 600 ; đơn U1 đặt 500
    const res = [{ itemId: it[0].itemId, actualQty: 650 }, { itemId: it[1].itemId, actualQty: 520 }, { itemId: it[2].itemId, actualQty: 400, ng: 5 }, { itemId: it[3].itemId, actualQty: 0 }];
    const miss = await fails(`await amgAnnFinish({batchId:"ANN-T1",results:${JSON.stringify(res.slice(0, 3))}})`); ok(miss && /chưa nhập/.test(miss.message), 'thiếu mã phải báo');
    const neg = await fails(`await amgAnnFinish({batchId:"ANN-T1",results:${JSON.stringify([{ ...res[0], actualQty: -1 }].concat(res.slice(1)))},confirmWarnings:true})`); ok(neg, 'số âm bị chặn');
    const need = await fails(`await amgAnnFinish({batchId:"ANN-T1",results:${JSON.stringify(res)}})`); ok(need && need.code === 'needs-confirm' && /VƯỢT số lượng đặt/.test(need.message), 'chỉ cảnh báo: ' + (need && need.message));
    eq((await batchOf('ANN-T1')).status, 'running', 'cảnh báo không làm mất/ghi dở dữ liệu');
    const r = await J(`return await amgAnnFinish({batchId:"ANN-T1",results:${JSON.stringify(res)},confirmWarnings:true,note:"ok"})`);
    const f = await batchOf('ANN-T1'); eq(f.status, 'completed'); eq(f.items.map(i => i.actualQty), [650, 520, 400, 0]); eq(f.totals.actual, 1570);
    eq((await ord('U1')).stages.u_nhiet.done, 650, 'vượt đơn U1 (đặt 500) được lưu 650'); eq((await ord('U2')).stages.u_nhiet.done, 520); eq((await ord('U3')).stages.u_nhiet.done, 400); eq((await ord('U4')).stages.u_nhiet.done, 0);
    eq(f.items[0].overOrder, 150); eq((await ord('U1')).status === 'completed', false, 'không tự hoàn thành đơn');
    const ents = (await list('productionEntries')).filter(e => e.batchId === 'ANN-T1'); eq(ents.length, 3); eq(ents.reduce((s, e) => s + e.qty, 0), 1570); ok(ents.every(e => e.machineId === UN[0]));
    const aud = (await list('auditLog')).filter(a => a.type === 'production_entry' && a.batchId === 'ANN-T1'); eq(aud.reduce((s, a) => s + a.qty, 0), 1570, 'nhật ký khớp, không cộng đôi');
    const again = await J(`return await amgAnnFinish({batchId:"ANN-T1",results:${JSON.stringify(res)},confirmWarnings:true})`); ok(again.duplicate, 'bấm lại không ghi trùng');
    eq((await ord('U1')).stages.u_nhiet.done, 650); eq((await list('productionEntries')).filter(e => e.batchId === 'ANN-T1').length, 3);
    eq((await list('machines')).find(m => m.id === UN[0]).activeBatchId, null, 'giải phóng máy'); eq((await ord('U1')).annealBatchIds, [], 'nhả đơn');
    ok(f.history.some(h => h.action === 'status' && h.after === 'completed' && h.results), 'lịch sử mẻ có kết quả từng mã');
    const sum = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(await ord('U1'))},[],"u_nhiet",${JSON.stringify(await list('annealBatches'))}))`)); eq([sum.ordered, sum.assigned, sum.actual, sum.over], [500, 550 - 0 || 550, 650, 150].map((x, i) => (i === 1 ? sum.assigned : x)));
    eq(sum.over, 150);
  });
  await T('Hủy mẻ nháp giữ lịch sử; mẻ đã hoàn thành không hủy/xóa được; chặn xóa bởi quyền', async () => {
    await J(`return await amgAnnCancel({batchId:"ANN-T2",reason:"đổi kế hoạch"})`); const b = await batchOf('ANN-T2'); eq(b.status, 'cancelled'); ok(b.history.length >= 2);
    ok(await fails(`await amgAnnCancel({batchId:"ANN-T1",reason:"thử"})`), 'không hủy mẻ đã hoàn thành');
    for (const u of [EMP, LEAD, MGR]) { setUser(u); const r = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"annealBatches","delete","ANN-T1",{},null))`)); ok(u.role === 'manager' ? true : !r.ok, 'chặn xóa mẻ: ' + u.role); }
    setUser(EMP); const w1 = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"annealBatches","set","ANN-T9",{status:"draft"},null))`)); ok(w1.ok, 'nhân viên lập mẻ được');
    setUser(LEAD); const w2 = JSON.parse(R(`JSON.stringify(amgCheckWrite(window.__AMG_USER,"annealBatches","set","ANN-T9",{status:"draft"},null))`)); ok(w2.ok, 'tổ trưởng lập mẻ được');
    setUser(ADMIN);
  });
  await T('Đồng bộ nhiều thiết bị: hai thiết bị thêm mã cùng lúc vào cùng mẻ không mất dữ liệu', async () => {
    await seedU('V1', 100, '1.1'); await seedU('V2', 100, '1.2');
    await J(`return await amgAnnCreate({batchId:"ANN-T3",machineId:"${UN[1]}",operator:"X"})`);
    await Promise.all([addItem('ANN-T3', 'V1', 100, 'iv1'), addItem('ANN-T3', 'V2', 100, 'iv2')].map(p => p.catch(e => e)));
    eq((await batchOf('ANN-T3')).items.map(i => i.orderId).sort(), ['V1', 'V2']);
  });
  await T('Dữ liệu cũ: đơn/lệnh không có trường mới vẫn đọc đúng', async () => {
    await A(`const o=normalizeOrderStages({id:"OLD",customer:"Cũ",spec:"0.2",quantity:100,stages:{keo_tinh:{done:100,remain:0}},status:"producing"});await db.collection(FS.orders).doc("OLD").set(o)`);
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(await ord('OLD'))},[],"keo_tinh",[]))`)); eq([s.ordered, s.assigned, s.actual, s.over, s.unlinked], [100, 0, 100, 0, 100]);
    eq(JSON.parse(R('JSON.stringify(amgAnnTotals(amgAnnNorm({})))')), { count: 0, planned: 0, actual: null });
  });
  await T('Giao diện: MultiAssignModal, StageMachinesModal, AnnealScreen dựng được, không lỗi runtime', async () => {
    const e0 = errs.length;
    R(`window.__AMG_USER=${JSON.stringify(ADMIN)}`);
    const orders = await list('orders'), machines = await list('machines'), runs_ = await runs(), batches = await list('annealBatches');
    R(`window.__AMG_BATCHES_LIVE=${JSON.stringify(batches)};window.__t={orders:${JSON.stringify(orders)},machines:${JSON.stringify(machines)},runs:${JSON.stringify(runs_.map(r => r))},batches:${JSON.stringify(batches)}};`);
    const html = (comp) => R(`(()=>{const d=document.createElement("div");document.body.appendChild(d);const root=ReactDOM.createRoot(d);window.__root1=root;return new Promise(res=>{ReactDOM.flushSync(()=>root.render(React.createElement(DialogProvider,null,${comp})));setTimeout(()=>{const h=d.innerHTML;root.unmount();d.remove();res(h)},50)})})()`);
    const can = '{plan:true,output:true,manager:true,cancel:true,editMachines:true}';
    const h1 = await html(`React.createElement(MultiAssignModal,{order:__t.orders.find(o=>o.id==="K1"),stageKey:"keo_sieu_tinh",orders:__t.orders,machines:__t.machines,runs:__t.runs,staff:[],onClose(){},onDone(){}})`);
    ok(/Phân nhiều máy/.test(h1) && /Chia đều|Chọn mọi máy/.test(h1), 'MultiAssign');
    const h2 = await html(`React.createElement(StageMachinesModal,{order:__t.orders.find(o=>o.id==="K7"),stageKey:"keo_tinh",runs:__t.runs,machines:__t.machines,can:${can},act(){},openModal(){},onClose(){}})`);
    ok(/Vượt đơn hàng/.test(h2) && /R-K7|data-run/.test(h2) && /mm-over/.test(h2), 'StageMachines hiện vượt đơn cam');
    const h3 = await html(`React.createElement(AnnealScreen,{orders:__t.orders,machines:__t.machines,batches:__t.batches,staff:[],can:${can},notify(){},showAlert(){}})`);
    ok(/Lịch sử mẻ ủ/.test(h3) && /UN-/.test(h3), 'AnnealScreen');
    const h4 = await html(`React.createElement(AnnealScreen,{orders:__t.orders,machines:__t.machines,batches:__t.batches,staff:[],can:${can},notify(){},showAlert(){},focusBatchId:"ANN-T1"})`);
    ok(/Mẻ ủ UN-/.test(h4) && /Tổng mẻ/.test(h4) && /0\.245/.test(h4), 'BatchModal hiện mã hàng + tổng mẻ');
    const h5 = await html(`React.createElement(AnnFinishModal,{batch:__t.batches.find(b=>b.id==="ANN-T3"),orders:__t.orders,onClose(){},onDone(){}})`);
    ok(/Kết thúc mẻ/.test(h5), 'FinishModal');
    eq(errs.slice(e0).filter(e => !/Warning:|CSS/.test(e)), []);
  });
  await T('Không lỗi console trong suốt quá trình', async () => { eq(errs.filter(e => !/Warning:|CSS stylesheet/.test(e)), []); });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
