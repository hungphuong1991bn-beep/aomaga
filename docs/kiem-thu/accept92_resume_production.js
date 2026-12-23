/* v92 — Nghiệm thu: KẾT THÚC LƯỢT CHẠY ≠ HOÀN THÀNH ĐƠN. Đơn còn sản lượng luôn phân máy lại được.
   Dùng đúng hàm nghiệp vụ thật (amgFlowAssignMulti / amgFlowRebalanceGroup / amgFlowFinishRun / amgFlowRecordOutput / amgFlowReopenStage ...)
   trên RTDB GIẢ LẬP (fakertdb.js), hai thiết bị A/B cùng một máy chủ giả lập — KHÔNG phải Firebase thật.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept92_resume_production.js */
const { load } = require('./harness'); const rt = require('./fakertdb');
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ADMIN = { username: 'admin', role: 'admin', fullName: 'Quản trị' }, MGR = { username: 'qd', role: 'manager', fullName: 'Quản đốc' }, EMP = { username: 'nv', role: 'employee', fullName: 'Nhân viên' };
const USERS = [ADMIN, MGR, EMP];
const server = rt.makeServer();
function dev(name, user) {
  const t = load({ server }); const R = c => t.run(c); const A = async c => await t.run('(async()=>{' + c + '})()');
  const J = async c => JSON.parse(await A('return JSON.stringify(await (async()=>{' + c + '})())'));
  const list = col => J(`const s=await db.collection("${col}").get();return s.docs.map(d=>Object.assign({id:d.id},d.data()))`);
  const get = (col, id) => J(`const s=await db.collection("${col}").doc("${id}").get();return (typeof s.exists==="function"?s.exists():s.exists)?Object.assign({id:"${id}"},s.data()):null`);
  const setUser = u => R(`window.__AMG_USER=${JSON.stringify(u)};window.__AMG_USERS_LIVE=${JSON.stringify(USERS)}`);
  const errs = []; t.w.console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 300));
  setUser(user || ADMIN);
  const fails = async code => { try { await A(code); } catch (e) { return e || new Error('falsy'); } return null; };
  return { name, t, w: t.w, R, A, J, list, get, setUser, fails, errs };
}
const D = dev('A'); const B = dev('B');
const { R, A, J, list, get, fails } = D;
const ord = id => get('orders', id);
const runsOf = async oid => (await list('productionRuns')).filter(r => r.orderId === oid);
const isLive = r => ['assigned', 'running', 'paused'].includes(r.productionStatus);
const natural = (a, b) => a.localeCompare(b, 'vi', { numeric: true });
const mk = (id, qty, doneMap, extra) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});Object.assign(stages,${JSON.stringify(doneMap || {})});
  const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"0.254",materialCode:"B",quantity:${qty},orderDate:"2026-12-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh","u_nhiet"],routingConfirmed:true},${JSON.stringify(extra || {})}));
  await db.collection(FS.orders).doc(o.id).set(o);`);
// Phân một máy bằng đường "phân nhiều máy" (tạo nhóm) — đúng đường giao diện dùng cho Kéo tinh
const create = (dv, order, stage, machines, total) => dv.J(`return await amgFlowAssignMulti({orderId:"${order}",stageKey:"${stage}",shift:"Ca Ngày",operator:"Tran A",startNow:true,autoSplit:true,total:${JSON.stringify(total)},splitGroup:"SG-${order}",items:${JSON.stringify(machines.map(m => ({ runId: 'R-' + order + '-' + m, machineId: m })))}})`);
const outp = (dv, runId, qty, key) => dv.J(`const r=(await db.collection("productionRuns").doc("${runId}").get()).data();return await amgFlowRecordOutput({clientKey:"${key}",runId:"${runId}",orderId:r.orderId,machineId:r.machineId,stageKey:r.stageKey,qty:${qty},confirmWarnings:false})`);
const finish = (dv, runId, p) => dv.J(`return await amgFlowFinishRun(Object.assign({runId:"${runId}",completeStage:false},${JSON.stringify(p || {})}))`);
const knownIds = async (oid, stage) => (await runsOf(oid)).filter(r => r.stageKey === stage).map(r => r.id);
const sigOf = async (oid, stage) => R(`amgGroupSignature(${JSON.stringify((await runsOf(oid)).filter(r => r.stageKey === stage && r.productionStatus !== 'cancelled'))})`);
// "Phân máy tiếp" đúng như hộp thoại: cộng máy mới vào nhóm với tổng = đã chạy (cố định) + còn lại
const resume = async (dv, oid, stage, machines, total, extra) => dv.J(`return await amgFlowRebalanceGroup(Object.assign(${JSON.stringify({ startNow: true, orderId: oid, stageKey: stage, total, shift: 'Ca Đêm', operator: 'Le B', knownRunIds: await knownIds(oid, stage), expectedSig: await sigOf(oid, stage), addItems: machines.map(m => ({ runId: 'R2-' + oid + '-' + m + '-' + Math.random().toString(36).slice(2, 7), machineId: m })) })},${JSON.stringify(extra || {})}))`);
// Hàm miền (thuần) chạy trên dữ liệu thật đã đọc ra
const dom = async (oid, expr) => { const o = await ord(oid), rs = await runsOf(oid), ms = await list('machines'); return JSON.parse(R(`JSON.stringify((()=>{const order=${JSON.stringify(o)},runs=${JSON.stringify(rs)},machines=${JSON.stringify(ms)};return ${expr}})())`)); };
const C = x => Math.round(x * 100); // kg → xu (so sánh chính xác)

(async () => {
  const t0 = Date.now(); while (R('window.__rtdbStatus.state') !== 'online' || B.R('window.__rtdbStatus.state') !== 'online') { if (Date.now() - t0 > 4000) throw new Error('offline'); await sleep(20); }
  await A(`const b=db.batch();${JSON.stringify(USERS)}.forEach(u=>b.set(db.collection(FS.users).doc(u.username),u));await b.commit();`);
  await A(`const b=db.batch();genMachineSeed().forEach(m=>b.set(db.collection(FS.machines).doc(m.id),m));await b.commit();`);
  const ms = async st => (await list('machines')).filter(m => m.stage === st).map(m => m.id).sort(natural);
  const KT = await ms('keo_tinh'), UN = await ms('u_nhiet');
  ok(KT.length >= 4 && UN.length >= 2, 'thiếu máy');
  const K3 = KT[2];                         // đóng vai KTI-03 của đề bài
  out.push(`(máy Kéo tinh dùng làm KTI-03: ${K3}; Ủ nhiệt: ${UN.slice(0, 2).join(', ')})`);

  /* ===== TÌNH HUỐNG 1 ===== */
  await mk('FOU', 16500, {}, { customer: 'FOUSINE', spec: '46/0.240BC', routing: ['keo_tinh', 'u_nhiet', 'ben'] });
  let run1;
  await T('1a. Đơn FOUSINE 16.500 kg chạy trên máy, ghi 9.499,3 kg', async () => {
    const r = await create(D, 'FOU', 'keo_tinh', [K3], 16500); eq(r.runs.length, 1); run1 = r.runs[0];
    eq(run1.plannedQuantity, 16500);
    await outp(D, run1.id, 9499.3, 'OUT-FOU-1');
    const o = await ord('FOU'); eq(C(o.stages.keo_tinh.done), C(9499.3)); eq((await get('productionRuns', run1.id)).producedQuantity, 9499.3);
  });
  await T('1b. Bấm KẾT THÚC lượt chạy (KHÔNG tích hoàn thành công đoạn): giữ 9.499,3, máy trống, đơn chưa hoàn thành', async () => {
    const r = await finish(D, run1.id, { note: 'nhường máy cho đơn khác' });
    eq(r.stageCompleted, false); eq(r.orderCompleted, false); eq(r.resumable, true); eq(r.stageRemain, 7000.7, 'còn 7.000,7 (tính chính xác)');
    const run = await get('productionRuns', run1.id), o = await ord('FOU'), m = await get('machines', K3);
    eq(run.productionStatus, 'completed'); eq(run.producedQuantity, 9499.3, 'sản lượng lượt chạy giữ nguyên'); eq(run.plannedQuantity, 16500, 'kế hoạch gốc KHÔNG bị sửa (giữ lịch sử)');
    ok(run.startedAt && run.endedAt && run.endedBy === 'Quản trị', 'lưu giờ bắt đầu/kết thúc + người thao tác'); eq(run.operator, 'Tran A'); eq(run.shift, 'Ca Ngày', 'giữ người vận hành + ca');
    eq(run.endedEarly, true); eq(run.stageCompletedAtClose, false); eq(run.plannedAtClose, 16500); eq(run.producedAtClose, 9499.3);
    eq(m.activeRunId || null, null, 'máy đã được giải phóng');
    ok(o.status !== 'completed', 'đơn KHÔNG hoàn thành'); ok(!(o.stageComplete || {}).keo_tinh, 'công đoạn KHÔNG hoàn thành'); eq(C(o.stages.keo_tinh.done), C(9499.3));
    eq((o.openRunIds || []).includes(run1.id), false, 'lệnh đã gỡ khỏi danh sách lệnh mở');
    const au = (await list('auditLog')).filter(a => a.type === 'run_finish' && a.targetId === 'FOU'); eq(au.length, 1); ok(/CHƯA hoàn thành/.test(au[0].detail) && /có thể phân máy tiếp/.test(au[0].detail), au[0].detail);
  });
  await T('1c. Đơn hiện "Đã kết thúc lượt chạy – Còn 7.000,7 kg – Có thể phân máy tiếp"; được phân máy tiếp; KHÔNG phải hoàn thành công đoạn', async () => {
    const info = await dom('FOU', 'amgStageInfo(order,runs,"keo_tinh")');
    eq(info.resumable, true); eq(info.complete, false); eq(info.resumeRemain, 7000.7); eq(info.endedRunCount, 1); ok(info.state !== 'complete');
    eq(await dom('FOU', 'amgResumeLabel(amgStageInfo(order,runs,"keo_tinh"),"kg")'), 'Đã kết thúc lượt chạy – Còn 7.000,7 kg – Có thể phân máy tiếp');
    eq((await dom('FOU', 'amgStageAssignable(order,"keo_tinh")')).ok, true, 'amgStageAssignable');
    const b = await dom('FOU', 'amgPlanBucket(order,runs)'); ok(b.bucket !== 'stage_done' && b.resumable === true, JSON.stringify(b.bucket)); eq(b.stageKey, 'keo_tinh');
    // domain/pipeline.js (gối đầu) không nằm trong index.html → nạp thủ công để kiểm tra tương thích
    R(require('fs').readFileSync(require('path').join(process.env.APP_DIR || '../..', 'domain/pipeline.js'), 'utf8'));
    const pl = await dom('FOU', 'amgPipelineStages(order,null,runs).find(s=>s.key==="keo_tinh")'); eq(pl.complete, false); eq(pl.resumable, true);
    eq(await dom('FOU', 'amgPipelineStageStatus(amgPipelineStages(order,null,runs).find(s=>s.key==="keo_tinh"))'), 'ket_thuc_luot');
    // Số liệu nhóm: phần kế hoạch chưa chạy của lượt kết thúc sớm được GIẢI PHÓNG (không tính là đã phân công)
    eq(await dom('FOU', 'amgGroupTotal(amgGroupRuns(runs,order.id,"keo_tinh"))'), 9499.3); const sm = await dom('FOU', 'amgStageOutputSummary(order,runs,"keo_tinh")'); eq(sm.assigned, 9499.3); eq(sm.actual, 9499.3); eq(sm.remainPlan, 0);
  });

  /* ===== TÌNH HUỐNG 2: máy vừa kết thúc nhận đơn khác ===== */
  await mk('OTH', 3000, {}, { customer: 'KHACH-KHAC' });
  let othRun;
  await T('2. KTI-03 vừa kết thúc đơn FOUSINE → phân đơn khác vào KTI-03 thành công', async () => {
    const r = await create(D, 'OTH', 'keo_tinh', [K3], 3000); othRun = r.runs[0]; eq(othRun.machineId, K3);
    const m = await get('machines', K3); eq(m.activeRunId, othRun.id);
    eq((await runsOf('FOU')).filter(isLive).length, 0, 'đơn FOUSINE không bị ảnh hưởng');
  });

  /* ===== TÌNH HUỐNG 3: FOUSINE muốn chạy tiếp khi KTI-03 bận → chọn máy Kéo tinh khác ===== */
  let run2;
  await T('3a. KTI-03 bận: báo rõ máy đang bận + ĐƠN nào đang chạy', async () => {
    const ck = await dom('FOU', `amgMachineAssignable(machines.find(m=>m.id==="${K3}"),"keo_tinh",${JSON.stringify(await list('productionRuns'))})`);
    eq(ck.ok, false); eq(ck.busy, true); ok(/đang bận/.test(ck.reason) && /OTH|KH-OTH/.test(ck.reason) && new RegExp(othRun.id).test(ck.reason), ck.reason);
    const e = await fails(`await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'FOU', stageKey: 'keo_tinh', total: 16500, shift: 'Ca Ngày', operator: 'X', knownRunIds: await knownIds('FOU', 'keo_tinh'), expectedSig: await sigOf('FOU', 'keo_tinh'), addItems: [{ runId: 'R2-BUSY', machineId: K3 }] })})`);
    ok(e && /vừa được phân lệnh|đang bận|đang giữ lệnh/.test(e.message), 'chặn chọn máy bận: ' + (e && e.message));
    eq((await runsOf('FOU')).length, 1, 'bị chặn thì không ghi gì');
  });
  await T('3b. Chọn máy Kéo tinh khác còn trống: máy mới nhận ĐÚNG phần còn lại 7.000,7; lượt cũ giữ nguyên', async () => {
    const r = await resume(D, 'FOU', 'keo_tinh', [KT[3]], 16500); run2 = r.runs[0];
    eq(r.runs.length, 1); eq(run2.plannedQuantity, 7000.7, 'không phân lại toàn bộ 16.500'); eq(run2.machineId, KT[3]); eq(run2.productionStatus, 'running');
    eq(run2.producedQuantity, 0, 'lượt mới bắt đầu từ 0 nhưng KHÔNG làm mất 9.499,3 của lượt trước');
    const o = await ord('FOU'); eq(C(o.stages.keo_tinh.done), C(9499.3)); ok(!(o.stageComplete || {}).keo_tinh);
    const old = await get('productionRuns', run1.id); eq(old.plannedQuantity, 16500); eq(old.producedQuantity, 9499.3); eq(old.productionStatus, 'completed');
    eq(await dom('FOU', 'amgGroupTotal(amgGroupRuns(runs,order.id,"keo_tinh"))'), 16500, 'đã chạy 9.499,3 + phân 7.000,7 = 16.500');
    eq(C((await runsOf('FOU')).filter(isLive).reduce((s, x) => s + x.plannedQuantity, 0)), C(7000.7));
  });

  /* ===== TÌNH HUỐNG 4: nhiều lượt, nhiều máy: cộng dồn chính xác ===== */
  await T('4. Nhiều lượt trên nhiều máy: tổng cộng dồn chính xác (không mất, không nhân đôi) và khớp từng lượt + sổ ghi', async () => {
    await outp(D, run2.id, 2000.5, 'OUT-FOU-2');
    await finish(D, run2.id);                                       // kết thúc lượt 2 (sớm)
    eq(await dom('FOU', 'amgStageInfo(order,runs,"keo_tinh").resumeRemain'), 5000.2);
    await finish(D, othRun.id);                                     // đơn khác xong lượt → KTI-03 trống
    const r = await resume(D, 'FOU', 'keo_tinh', [K3], 16500);      // chọn lại KTI-03 (đang trống)
    eq(r.runs[0].machineId, K3); eq(r.runs[0].plannedQuantity, 5000.2, 'chỉ phân phần còn lại sau 2 lượt');
    await outp(D, r.runs[0].id, 1200.2, 'OUT-FOU-3');
    const o = await ord('FOU'), rs = await runsOf('FOU'), entries = (await list('productionEntries')).filter(e => e.orderId === 'FOU');
    const sumRuns = rs.reduce((s, x) => s + C(x.producedQuantity || 0), 0), sumEnt = entries.reduce((s, e) => s + C(e.qty), 0);
    eq(sumRuns, C(9499.3 + 2000.5 + 1200.2)); eq(C(o.stages.keo_tinh.done), sumRuns, 'order.stages = tổng các lượt'); eq(sumEnt, sumRuns, 'sổ ghi khớp, không nhân đôi');
    eq(rs.filter(x => x.productionStatus === 'completed').length, 2); eq(rs.filter(isLive).length, 1); eq(new Set(rs.map(x => x.id)).size, rs.length);
    eq(await dom('FOU', 'amgStageInfo(order,runs,"keo_tinh").remain'), 3800);
  });

  /* ===== TÌNH HUỐNG 5: hoàn thành thật → không phân tiếp như đơn còn dở ===== */
  await T('5a. Công đoạn hoàn thành thực sự: không cho phân máy tiếp (amgStageAssignable + giao dịch)', async () => {
    await mk('DONE', 1000, {}, {}); const r = await create(D, 'DONE', 'keo_tinh', [KT[4]], 1000);
    await outp(D, r.runs[0].id, 1000, 'OUT-DONE-1'); const f = await finish(D, r.runs[0].id, { completeStage: true });
    eq(f.stageCompleted, true); eq(f.resumable, false);
    const ck = await dom('DONE', 'amgStageAssignable(order,"keo_tinh")'); eq(ck.ok, false); eq(ck.code, 'stage_done');
    const info = await dom('DONE', 'amgStageInfo(order,runs,"keo_tinh")'); eq(info.resumable, false); eq(info.complete, true); eq(await dom('DONE', 'amgResumeLabel(amgStageInfo(order,runs,"keo_tinh"),"kg")'), null);
    const e = await fails(`await amgFlowAssignMulti({orderId:"DONE",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",startNow:false,autoSplit:true,total:500,items:[{runId:"R-DONE-X",machineId:"${KT[5]}"}]})`); ok(e && /đã hoàn thành/.test(e.message), e && e.message);
    eq((await runsOf('DONE')).length, 1, 'không tạo lệnh');
  });
  await T('5b. Đơn đã hoàn thành (status completed): không phân máy, không chạy tiếp', async () => {
    await mk('CLOSED', 800, {}, { status: 'completed' });
    const ck = await dom('CLOSED', 'amgStageAssignable(order,"keo_tinh")'); eq(ck.code, 'completed');
    const e = await fails(`await amgFlowAssignMulti({orderId:"CLOSED",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",autoSplit:true,total:500,items:[{runId:"R-CLOSED-X",machineId:"${KT[5]}"}]})`); ok(e && /đã hoàn thành/.test(e.message), e && e.message);
  });
  await T('5c. Công đoạn đã lỡ bị đóng khi còn thiếu: chỉ Admin/Quản đốc MỞ LẠI được, bắt buộc lý do, có nhật ký, không mất dữ liệu', async () => {
    await mk('SHORT', 1000, {}, {}); const r = await create(D, 'SHORT', 'keo_tinh', [KT[6]], 1000); await outp(D, r.runs[0].id, 400, 'OUT-SH-1');
    const e0 = await fails(`await amgFlowFinishRun({runId:"${r.runs[0].id}",completeStage:true})`); ok(e0 && /lý do/i.test(e0.message), 'thiếu số lượng phải có lý do: ' + (e0 && e0.message));
    await finish(D, r.runs[0].id, { completeStage: true, shortReason: 'bấm nhầm' });
    eq((await dom('SHORT', 'amgStageAssignable(order,"keo_tinh")')).code, 'stage_done');
    D.setUser(EMP); try { const e1 = await fails(`await amgFlowReopenStage({orderId:"SHORT",stageKey:"keo_tinh",reason:"Bấm nhầm hoàn thành công đoạn"})`); ok(e1 && /quyền/.test(e1.message), 'nhân viên không được mở lại: ' + (e1 && e1.message)); } finally { D.setUser(MGR); }
    try {
      const e2 = await fails(`await amgFlowReopenStage({orderId:"SHORT",stageKey:"keo_tinh",reason:"ngắn"})`); ok(e2 && /lý do/i.test(e2.message));
      const before = JSON.stringify((await ord('SHORT')).stages);
      const a = await J(`return await amgFlowReopenStage({orderId:"SHORT",stageKey:"keo_tinh",reason:"Bấm nhầm hoàn thành công đoạn, còn thiếu 600 kg"})`); eq(a.duplicate, false);
      const b = await J(`return await amgFlowReopenStage({orderId:"SHORT",stageKey:"keo_tinh",reason:"Bấm nhầm hoàn thành công đoạn, còn thiếu 600 kg"})`); eq(b.duplicate, true, 'bấm lại không ghi thêm');
      const o = await ord('SHORT'); ok(!(o.stageComplete || {}).keo_tinh); eq(JSON.stringify(o.stages), before, 'sản lượng không đổi'); eq(o.stageReopenHistory.length, 1); eq(o.stageReopenHistory[0].previous.short, true); ok(/Bấm nhầm/.test(o.stageReopenHistory[0].reason));
      eq((await list('auditLog')).filter(x => x.type === 'stage_reopen' && x.targetId === 'SHORT').length, 1);
      eq((await dom('SHORT', 'amgStageAssignable(order,"keo_tinh")')).ok, true, 'sau khi mở lại: phân máy tiếp được');
      eq(await dom('SHORT', 'amgStageInfo(order,runs,"keo_tinh").resumeRemain'), 600);
      const r2 = await resume(D, 'SHORT', 'keo_tinh', [KT[6]], 1000); eq(r2.runs[0].plannedQuantity, 600);
      const o2 = await J(`return await amgFlowReopenStage({orderId:"CLOSED",stageKey:"keo_tinh",reason:"Thử đơn đã hoàn thành"})`).catch(e => ({ err: String(e.message || e) })); ok(o2.err && /hoàn thành/.test(o2.err), 'đơn completed phải dùng Mở lại đơn: ' + JSON.stringify(o2));
    } finally { D.setUser(ADMIN); }
  });

  /* ===== TÌNH HUỐNG 6: bấm nhiều lần / hai thiết bị cùng lúc ===== */
  await mk('DBL', 5000, {}, { customer: 'DOUBLE' });
  let dblRun;
  await T('6a. Hai thiết bị cùng bấm KẾT THÚC đồng thời: chỉ một lần kết thúc, không trùng audit, trạng thái đơn đúng', async () => {
    const r = await create(D, 'DBL', 'keo_tinh', [KT[7] || KT[1]], 5000); dblRun = r.runs[0]; await outp(D, dblRun.id, 1234.5, 'OUT-DBL-1');
    const v0 = (await get('productionRuns', dblRun.id)).version;
    for (let i = 0; i < 200 && !(await B.get('productionRuns', dblRun.id)); i++) await sleep(25);   // chờ thiết bị B nhận bản sao lệnh
    const res = await Promise.allSettled([finish(D, dblRun.id), finish(B, dblRun.id), finish(D, dblRun.id)]);
    ok(res.some(x => x.status === 'fulfilled'), 'ít nhất một thao tác thành công');
    for (const x of res) if (x.status === 'rejected') ok(/kết thúc|hủy|mạng|xung đột|làm mới/i.test(String(x.reason && x.reason.message)), 'lỗi hợp lý: ' + (x.reason && x.reason.message));
    const run = await get('productionRuns', dblRun.id); eq(run.productionStatus, 'completed'); eq(run.version, v0 + 1, 'chỉ tăng phiên bản MỘT lần');
    eq(run.producedQuantity, 1234.5); eq((await list('auditLog')).filter(a => a.type === 'run_finish' && a.targetId === 'DBL').length, 1, 'chỉ MỘT dòng nhật ký kết thúc');
    const o = await ord('DBL'); ok(o.status !== 'completed' && !(o.stageComplete || {}).keo_tinh); eq(C(o.stages.keo_tinh.done), C(1234.5)); eq((o.openRunIds || []).includes(dblRun.id), false);
    const again = await finish(B, dblRun.id); eq(again.duplicate, true, 'bấm lại sau khi đã kết thúc → duplicate, không đổi gì');
    const late = await finish(D, dblRun.id, { completeStage: true }); eq(late.duplicate, true); ok(!((await ord('DBL')).stageComplete || {}).keo_tinh, 'bấm lại KHÔNG được tự hoàn thành công đoạn');
  });
  await T('6b. Bấm Phân máy tiếp nhiều lần / hai thiết bị cùng lúc: chỉ tạo MỘT lệnh, tổng không đổi', async () => {
    const mid = KT[8] || KT[0]; const rid = 'R2-DBL-SAME'; const base = { orderId: 'DBL', stageKey: 'keo_tinh', total: 5000, shift: 'Ca Ngày', operator: 'A', knownRunIds: await knownIds('DBL', 'keo_tinh'), expectedSig: await sigOf('DBL', 'keo_tinh'), addItems: [{ runId: rid, machineId: mid }] };
    const call = dv => dv.J(`return await amgFlowRebalanceGroup(${JSON.stringify(base)})`);
    const res = await Promise.allSettled([call(D), call(B), call(D)]);
    ok(res.some(x => x.status === 'fulfilled'));
    for (const x of res) if (x.status === 'rejected') ok(/vừa được|làm mới|xung đột|đang giữ|vừa được phân/i.test(String(x.reason && x.reason.message)), 'lỗi hợp lý: ' + (x.reason && x.reason.message));
    const live = (await runsOf('DBL')).filter(isLive); eq(live.length, 1, 'đúng một lệnh mở'); eq(live[0].id, rid); eq(live[0].plannedQuantity, C(3765.5) / 100, 'đúng phần còn lại 3.765,5');
    eq((await runsOf('DBL')).filter(x => x.id === rid).length, 1);
    eq((await get('machines', mid)).activeRunId, rid);
    eq(C(((await ord('DBL')).stages.keo_tinh.done)), C(1234.5), 'phân lại không làm đổi sản lượng');
  });

  /* ===== Ủ nhiệt: một máy nhiều mã hàng không bị ảnh hưởng ===== */
  await T('7. Ủ nhiệt (một máy nhiều đơn): kết thúc lượt chạy của một đơn → đơn kia vẫn chạy; đơn vừa kết thúc phân lại được', async () => {
    const um = UN[0];
    await mk('AN1', 1000, { keo_sieu_tinh: { done: 800, remain: 0 } }, { routing: ['keo_sieu_tinh', 'u_nhiet'] }); await mk('AN2', 700, { keo_sieu_tinh: { done: 700, remain: 0 } }, { routing: ['keo_sieu_tinh', 'u_nhiet'] });
    const asg = (oid, id) => J(`return await amgFlowAssign({runId:"${id}",orderId:"${oid}",machineId:"${um}",stageKey:"u_nhiet",plannedQuantity:500,shift:"Ca Ngày",operator:"A",startNow:true,knownMachineRunIds:[]})`);
    const a1 = await asg('AN1', 'R-AN1'), a2 = await asg('AN2', 'R-AN2'); eq((await get('machines', um)).openRunIds.length, 2);
    await outp(D, 'R-AN1', 300, 'OUT-AN1'); const f = await finish(D, 'R-AN1');
    eq(f.resumable, true); eq((await get('productionRuns', 'R-AN2')).productionStatus, 'running', 'đơn khác trên cùng máy không bị ảnh hưởng');
    eq((await get('machines', um)).openRunIds, ['R-AN2']);
    ok(!((await ord('AN1')).stageComplete || {}).u_nhiet && (await ord('AN1')).status !== 'completed');
    eq((await dom('AN1', 'amgStageAssignable(order,"u_nhiet")')).ok, true);
    const a3 = await asg('AN1', 'R-AN1-B'); eq(a3.run.machineId, um); eq((await get('machines', um)).openRunIds.sort(), ['R-AN1-B', 'R-AN2'].sort());
    eq(C((await ord('AN1')).stages.u_nhiet.done), C(300));
  });

  /* ===== Chức năng chia đều nhiều máy vẫn đúng ===== */
  await T('8. Chia đều Kéo tinh nhiều máy vẫn đúng và không đổi: 3.850 kg / 6 máy = 4×641,67 + 2×641,66', async () => {
    await mk('EVEN', 3850, {}, {}); const r = await create(D, 'EVEN', 'keo_tinh', KT.slice(10, 16), 3850);
    eq(r.runs.map(x => x.plannedQuantity), [641.67, 641.67, 641.67, 641.67, 641.66, 641.66]); eq(C(r.runs.reduce((s, x) => s + x.plannedQuantity, 0)), C(3850));
    // một máy kết thúc sớm (đã chạy 100) → chốt phần đã chạy; các máy mở chia lại phần còn lại; tổng nhóm vẫn đúng
    await outp(D, r.runs[0].id, 100, 'OUT-EVEN-1'); await finish(D, r.runs[0].id);
    const g = await dom('EVEN', 'amgGroupTotal(amgGroupRuns(runs,order.id,"keo_tinh"))'); eq(g, C(3850 - 641.67 + 100) / 100, 'nhóm = 100 (đã chạy, chốt) + kế hoạch 5 máy còn mở');
    const rb = await J(`return await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'EVEN', stageKey: 'keo_tinh', total: 3850, shift: 'Ca Ngày', operator: 'A', knownRunIds: await knownIds('EVEN', 'keo_tinh'), expectedSig: await sigOf('EVEN', 'keo_tinh'), addItems: [] })})`);
    const live = (await runsOf('EVEN')).filter(isLive); eq(live.length, 5); eq(C(live.reduce((s, x) => s + x.plannedQuantity, 0)), C(3750), 'phần còn lại 3.750 chia cho 5 máy mở');
    eq(live.map(x => x.plannedQuantity), [750, 750, 750, 750, 750]);
  });

  /* ===== Giao diện ===== */
  await T('9. Giao diện: dòng kế hoạch hiện nhãn trạng thái + nút Phân máy; chi tiết đơn hiện số liệu; modal phân máy có thông báo cộng dồn', async () => {
    const e0 = D.errs.length;
    const orders = await list('orders'), machines = await list('machines'), runs = await list('productionRuns');
    R(`window.__t={orders:${JSON.stringify(orders)},machines:${JSON.stringify(machines)},runs:${JSON.stringify(runs)}};window.__AMG_USER=${JSON.stringify(ADMIN)}`);
    // FOU đang có lệnh mở trên K3 → dùng đơn DBL (đã kết thúc 1 lượt, giờ đã chạy tiếp) không phù hợp; dựng riêng một đơn chờ phân tiếp
    await mk('UI1', 16500, {}, { customer: 'FOUSINE', spec: '46/0.240BC' }); const r = await create(D, 'UI1', 'keo_tinh', [KT[20]], 16500); await outp(D, r.runs[0].id, 9499.3, 'OUT-UI1'); await finish(D, r.runs[0].id);
    const o2 = await list('orders'), r2 = await list('productionRuns'); R(`window.__t.orders=${JSON.stringify(o2)};window.__t.runs=${JSON.stringify(r2)}`);
    const html = comp => R(`(()=>{const d=document.createElement("div");document.body.appendChild(d);const root=ReactDOM.createRoot(d);return new Promise(res=>{ReactDOM.flushSync(()=>root.render(React.createElement(DialogProvider,null,${comp})));setTimeout(()=>{const h=d.innerHTML;root.unmount();d.remove();res(h)},60)})})()`);
    const can = '{plan:true,output:true,manager:true,cancel:true,editMachines:true,completeOrder(){}}';
    const hp = await html(`React.createElement(PlanBoard,{orders:__t.orders,machines:__t.machines,runs:__t.runs,can:${can},openModal(){},isAdmin:true,initialOrderId:"UI1"})`);
    ok(/Đã kết thúc lượt chạy – Còn 7\.000,7 kg – Có thể phân máy tiếp/.test(hp), 'nhãn trạng thái trên Kế hoạch'); ok(/>Phân máy</.test(hp), 'nút Phân máy vẫn hiện'); ok(!/Hoàn thành công đoạn/.test(hp.replace(/title="[^"]*"/g, '')), 'không hiện nhầm "Hoàn thành công đoạn"');
    ok(!/HOÀN THÀNH ĐƠN/.test(hp), 'không hiện nút hoàn thành đơn');
    const hd = await html(`React.createElement(OrderPlanDetail,{order:__t.orders.find(o=>o.id==="UI1"),runs:__t.runs,machines:__t.machines,orders:__t.orders,auditLog:[],can:${can},openModal(){},onClose(){},act(){}})`);
    ok(/Chờ phân máy tiếp/.test(hd) && /Đã kết thúc lượt chạy – Còn 7\.000,7 kg/.test(hd) && /9\.499,3/.test(hd), 'chi tiết đơn'); ok(/data-testid="stage-assign-keo_tinh"/.test(hd) && !/disabled=""[^>]*data-testid="stage-assign-keo_tinh"/.test(hd), 'nút Phân máy bật');
    const hm = await html(`React.createElement(MultiAssignModal,{order:__t.orders.find(o=>o.id==="UI1"),stageKey:"keo_tinh",orders:__t.orders,machines:__t.machines,runs:__t.runs,staff:[],onClose(){},onDone(){}})`);
    ok(/Phân máy tiếp \(chạy tiếp\)/.test(hm) && /cộng dồn/.test(hm), 'modal chạy tiếp'); ok(/value="16\.500|value="16500/.test(hm) || /16\.500/.test(hm), 'tổng đề xuất = đã chạy + còn lại = 16.500'); ok(/đã chạy 9\.499,3/.test(hm), 'hiện phần cố định đã chạy 9.499,3 (không phải kế hoạch cũ)');
    const hf = await html(`React.createElement(FinishRunModal,{run:__t.runs.find(r=>r.id==="R2-DBL-SAME"),orders:__t.orders,runs:__t.runs,onClose(){},onDone(){}})`);
    ok(/Kết thúc lượt chạy/.test(hf) && /CHƯA hoàn thành/.test(hf) && /Kết thúc lượt chạy &amp; giải phóng máy/.test(hf), 'hộp thoại kết thúc nêu rõ khác biệt');
    // Đơn đã lỡ bị đóng thiếu: hiện nút Mở lại công đoạn cho Quản đốc
    await mk('UI2', 1000, {}, {}); const q = await create(D, 'UI2', 'keo_tinh', [KT[21]], 1000); await outp(D, q.runs[0].id, 300, 'OUT-UI2'); await finish(D, q.runs[0].id, { completeStage: true, shortReason: 'bấm nhầm' });
    const o3 = await list('orders'), r3 = await list('productionRuns'); R(`window.__t.orders=${JSON.stringify(o3)};window.__t.runs=${JSON.stringify(r3)}`);
    const hr = await html(`React.createElement(OrderPlanDetail,{order:__t.orders.find(o=>o.id==="UI2"),runs:__t.runs,machines:__t.machines,orders:__t.orders,auditLog:[],can:${can},openModal(){},onClose(){},act(){}})`);
    ok(/data-testid="stage-reopen-keo_tinh"/.test(hr) && /Mở lại công đoạn/.test(hr) && /Hoàn thành công đoạn/.test(hr), 'nút Mở lại công đoạn');
    const hr2 = await html(`React.createElement(OrderPlanDetail,{order:__t.orders.find(o=>o.id==="UI2"),runs:__t.runs,machines:__t.machines,orders:__t.orders,auditLog:[],can:{plan:true,output:true,manager:false},openModal(){},onClose(){},act(){}})`);
    ok(!/data-testid="stage-reopen-keo_tinh"/.test(hr2), 'nhân viên không thấy nút Mở lại công đoạn');
    eq(D.errs.slice(e0).filter(e => !/Warning:|CSS/.test(e)), []);
  });

  await T('10. Không có lỗi console trong suốt quá trình (thiết bị A, B)', async () => { eq(D.errs.concat(B.errs).filter(e => !/Warning:|CSS stylesheet/.test(e)), []); });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
