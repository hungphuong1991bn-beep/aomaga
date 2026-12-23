/* v95 — Nghiệm thu: hai nhánh Kéo tinh / Kéo siêu tinh. Hàm nghiệp vụ thật + giao diện render thật, RTDB GIẢ LẬP (fakertdb.js).
   Chạy: NM=<node_modules> APP_DIR=../.. node accept93_confirm_stage.js */
const { load } = require('./harness'); const rt = require('./fakertdb');
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ADMIN = { username: 'admin', role: 'admin', fullName: 'Quản trị' }, MGR = { username: 'qd', role: 'manager', fullName: 'Quản đốc' }, EMP = { username: 'nv', role: 'employee', fullName: 'Nhân viên' };
const LEAD = { username: 'tt', role: 'leader', fullName: 'Tổ trưởng', scopeStages: [] };
const USERS = [ADMIN, MGR, EMP, LEAD];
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
  const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"0.254",materialCode:"B",quantity:${qty},orderDate:"2026-12-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh","keo_sieu_tinh","u_nhiet"],routingConfirmed:true},${JSON.stringify(extra || {})}));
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
  const KT = (await list('machines')).filter(m => m.stage === 'keo_tinh').map(m => m.id).sort(natural);
  const last = async oid => (await runsOf(oid)).filter(isLive)[0];
  const KST = (await list('machines')).filter(m => m.stage === 'keo_sieu_tinh').map(m => m.id).sort(natural);
  const T_ = ['keo_trung', 'keo_tinh', 'u_nhiet'], S_ = ['keo_trung', 'keo_sieu_tinh'];
  const trung = { keo_trung: { done: 1000, remain: 0 } };
  const can = async (id, st) => (await dom(id, `amgStageAssignable(order,"${st}")`));
  const route = id => dom(id, 'amgOrderRoute(order)');
  const full = async (id, st, m) => { await create(D, id, st, [m], 1000); const r = await last(id); await outp(D, r.id, 400, id + 'a'); await finish(D, r.id);
    await resume(D, id, st, [m === KT[0] ? KT[1] : KST[1]], 1000); const r2 = await last(id); await outp(D, r2.id, 600, id + 'b'); await finish(D, r2.id);
    await A(`await amgFlowConfirmStage({orderId:"${id}",stageKey:"${st}"})`); eq((await ord(id)).stages[st].done, 1000); };
  await T('1+5. Nhánh Kéo tinh: chỉ phân Kéo tinh; kết thúc, phân lại, xác nhận; sang Ủ nhiệt', async () => {
    await mk('T', 1000, trung, { routing: T_, processBranch: 'tinh' });
    eq((await can('T', 'keo_tinh')).ok, true); eq((await can('T', 'keo_sieu_tinh')).code, 'not_in_route');
    await full('T', 'keo_tinh', KT[0]); eq((await can('T', 'u_nhiet')).ok, true); });
  await T('2+5. Nhánh siêu tinh: phân trực tiếp, không cần Kéo tinh; hoàn thành công đoạn = đủ công đoạn cuối', async () => {
    await mk('S', 1000, trung, { routing: S_, processBranch: 'sieu_tinh' });
    eq((await can('S', 'keo_sieu_tinh')).ok, true); eq((await can('S', 'keo_tinh')).code, 'not_in_route');
    await full('S', 'keo_sieu_tinh', KST[0]); const o = await ord('S'); eq(o.stages.keo_tinh.done, 0);
    eq((await dom('S', 'amgOrderReadiness(order).missing')), ['keo_trung']); });
  await T('3. 10 máy Kéo tinh chia đều', async () => {
    await mk('T10', 10000, trung, { routing: T_ }); await create(D, 'T10', 'keo_tinh', KT.slice(10, 20), 10000);
    const rs = await runsOf('T10'); eq(rs.length, 10); ok(rs.every(r => r.plannedQuantity === 1000)); });
  await T('4. Nhiều máy siêu tinh: không phát sinh dữ liệu Kéo tinh', async () => {
    await mk('S3', 900, trung, { routing: S_ }); await create(D, 'S3', 'keo_sieu_tinh', KST.slice(2, 5), 900);
    const rs = await runsOf('S3'); eq(rs.length, 3); ok(rs.every(r => r.stageKey === 'keo_sieu_tinh')); eq(await route('S3'), S_); });
  await T('6. Công đoạn ngoài nhánh không vào quy trình/tiến độ; suy luận đơn cũ không ép hai nhánh', async () => {
    eq(await route('S'), S_);
    eq(JSON.parse(R('JSON.stringify([getApplicableStages({spec:"0.2"}),getApplicableStages({spec:"0.2",processBranch:"sieu_tinh"})])')), [['keo_tinh', 'u_nhiet'], ['keo_sieu_tinh']]); });
  await T('7. Thiết bị khác đọc đúng nhánh', async () => {
    const o = await B.get('orders', 'S'); eq(o.processBranch, 'sieu_tinh'); eq(o.routing, S_); });
  await T('8. Đơn cũ còn cả hai: chờ chọn nhánh; công đoạn đã chạy vẫn tiếp tục; không phụ thuộc nhau', async () => {
    await mk('L0', 500, trung, { routing: ['keo_trung', 'keo_tinh', 'keo_sieu_tinh', 'u_nhiet'] });
    eq((await can('L0', 'keo_tinh')).code, 'branch'); eq((await can('L0', 'keo_sieu_tinh')).code, 'branch');
    await mk('L1', 500, Object.assign({ keo_sieu_tinh: { done: 100, remain: 400 } }, trung), { routing: ['keo_trung', 'keo_tinh', 'keo_sieu_tinh', 'u_nhiet'] });
    eq((await can('L1', 'keo_sieu_tinh')).ok, true); eq((await can('L1', 'u_nhiet')).ok, true); });
  await T('9. Đổi nhánh: chặn khi còn lệnh mở hoặc thiếu quyền; quản lý đổi được, giữ lịch sử', async () => {
    const go = (id, user) => dom(id, `(()=>{const m=Object.assign({},order,{routing:${JSON.stringify(S_)},processBranch:"sieu_tinh"});try{amgApplyBranchChange(order,m,runs,${JSON.stringify(user)})}catch(e){return {err:e.message}}return {h:m.branchHistory,done:m.stages.keo_tinh.done}})()`);
    ok((await go('T10', ADMIN)).err, 'còn lệnh mở'); ok((await go('T', EMP)).err, 'thiếu quyền');
    const r = await go('T', MGR); eq(r.h.length, 1); eq(r.h[0].from, 'tinh'); eq(r.done, 1000); });
  out.forEach(l => console.log(l)); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
