/* v93 — Nghiệm thu: xác nhận hoàn thành công đoạn sau khi chạy tiếp. Hàm nghiệp vụ thật + giao diện render thật, RTDB GIẢ LẬP (fakertdb.js).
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
  const confirm = (dv, oid) => dv.J(`return await amgFlowConfirmStage({orderId:"${oid}",stageKey:"keo_tinh"})`);
  const state = oid => dom(oid, 'amgStageConfirmState(order,runs,"keo_tinh")');
  const last = async oid => (await runsOf(oid)).filter(isLive)[0];
  // Chạy các lượt: mỗi lượt [máy, kg]; kết thúc KHÔNG tích hoàn thành
  const runSeq = async (oid, seq, total) => {
    await mk(oid, total);
    let done = 0;
    for (let i = 0; i < seq.length; i++) {
      const [m, kg] = seq[i];
      if (i === 0) await create(D, oid, 'keo_tinh', [m], total); else await resume(D, oid, 'keo_tinh', [m], total);
      const run = await last(oid); await outp(D, run.id, kg, `O-${oid}-${i}`); await finish(D, run.id);
      done = Math.round((done + kg) * 100) / 100; eq(C((await ord(oid)).stages.keo_tinh.done), C(done), 'cộng dồn');
    }
  };
  const render = (oid, comp) => (async () => {
    const orders = await list('orders'), runs = await list('productionRuns'), machines = await list('machines');
    R(`window.__t={orders:${JSON.stringify(orders)},runs:${JSON.stringify(runs)},machines:${JSON.stringify(machines)},opened:[]};window.__AMG_USER=${JSON.stringify(ADMIN)};
      window.__o=__t.orders.find(o=>o.id==="${oid}");
      if(window.__root){__root.unmount();__div.remove()} window.__div=document.createElement("div");document.body.appendChild(__div);window.__root=ReactDOM.createRoot(__div);
      ReactDOM.flushSync(()=>__root.render(React.createElement(DialogProvider,null,${comp})))`);
    await sleep(60);
  })();
  const detail = 'React.createElement(OrderPlanDetail,{order:__o,runs:__t.runs,machines:__t.machines,orders:__t.orders,auditLog:[],can:{plan:true,output:true,manager:true},openModal:m=>__t.opened.push(m),onClose(){},act(){}})';
  const hasBtn = id => R(`!!document.querySelector('[data-testid="${id}"]')`);
  const click = id => R(`document.querySelector('[data-testid="${id}"]').click()`);

  await T('T1. 9.499,3 → kết thúc → phân lại → 7.000,7 → kết thúc (không tích): tổng 16.500, bấm nút trên giao diện và xác nhận được', async () => {
    await runSeq('T1', [[KT[0], 9499.3], [KT[0], 7000.7]], 16500);
    eq((await state('T1')).ok, true);
    await render('T1', detail); ok(hasBtn('stage-confirm-keo_tinh'), 'không thấy nút'); click('stage-confirm-keo_tinh');
    eq(JSON.parse(R('JSON.stringify(__t.opened.pop())')), { kind: 'confirm-stage', orderId: 'T1', stageKey: 'keo_tinh' });
    await render('T1', 'React.createElement(ConfirmStageModal,{order:__o,stageKey:"keo_tinh",runs:__t.runs,onClose(){},onDone(m){window.__msg=m}})');
    click('confirm-stage-submit');
    for (let i = 0; i < 100 && !(await ord('T1')).stageComplete; i++) await sleep(30);
    const rec = (await ord('T1')).stageComplete.keo_tinh; eq(rec.by, 'Quản trị'); ok(rec.at, 'thời gian'); eq(rec.doneAtClose, 16500);
  });
  await T('T2. Chạy tiếp trên MÁY KHÁC: cộng đúng 2 máy, xác nhận được', async () => {
    await runSeq('T2', [[KT[1], 9499.3], [KT[2], 7000.7]], 16500);
    eq((await confirm(D, 'T2')).duplicate, false);
  });
  await T('T3. 4 lượt / 3 máy: xác nhận được', async () => {
    await runSeq('T3', [[KT[3], 5000.1], [KT[4], 4000.2], [KT[5], 3000.3], [KT[3], 4499.4]], 16500);
    eq((await confirm(D, 'T3')).duplicate, false);
  });
  await T('T4. Sau xác nhận: trạng thái hoàn thành, mất nút Phân máy/xác nhận, khóa phân máy + ghi sản lượng, công đoạn sau nhận đơn, xác nhận lại không ghi thêm', async () => {
    const info = await dom('T1', 'amgStageInfo(order,runs,"keo_tinh")'); eq(info.state, 'complete'); eq(info.resumable, false);
    await render('T1', detail); ok(!hasBtn('stage-assign-keo_tinh') && !hasBtn('stage-confirm-keo_tinh')); ok(hasBtn('stage-assign-keo_sieu_tinh'));
    eq((await dom('T1', 'amgStageAssignable(order,"keo_tinh")')).code, 'stage_done');
    eq((await dom('T1', 'amgStageAssignable(order,"keo_sieu_tinh")')).ok, true);
    eq((await dom('T1', 'amgPlanBucket(order,runs)')).stageKey, 'keo_sieu_tinh');
    ok(await fails(`await amgFlowAssignMulti({orderId:"T1",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",autoSplit:true,total:10,splitGroup:"SGX",items:[{runId:"RX",machineId:"${KT[15]}"}]})`), 'vẫn phân máy được');
    const run = (await runsOf('T1'))[0];
    ok(await fails(`await amgFlowRecordOutput({clientKey:"LATE",runId:"${run.id}",orderId:"T1",machineId:"${run.machineId}",stageKey:"keo_tinh",qty:5,confirmWarnings:true})`), 'vẫn ghi được sản lượng');
    eq((await confirm(D, 'T1')).duplicate, true);
    eq((await list('auditLog')).filter(a => a.type === 'stage_complete' && a.targetId === 'T1').length, 1);
    eq((await ord('T1')).stages.keo_tinh.done, 16500);
  });
  await T('T5. Thiết bị khác (tải mới) thấy đúng trạng thái + lịch sử; hai thiết bị xác nhận cùng lúc chỉ ghi một lần', async () => {
    await runSeq('T5', [[KT[6], 9499.3], [KT[7], 7000.7]], 16500);
    await sleep(300);
    const r = await Promise.allSettled([confirm(D, 'T5'), confirm(B, 'T5')]);
    eq(r.filter(x => x.status === 'fulfilled' && !x.value.duplicate).length, 1, 'số lần ghi');
    await sleep(300); eq((await list('auditLog')).filter(a => a.type === 'stage_complete' && a.targetId === 'T5').length, 1, 'nhật ký');
    const C2 = dev('C'); for (let i = 0; i < 100 && C2.R('window.__rtdbStatus.state') !== 'online'; i++) await sleep(30);
    await sleep(300);
    const o = await C2.get('orders', 'T5'); ok(o.stageComplete.keo_tinh.at); eq(o.stages.keo_tinh.done, 16500);
    eq((await C2.list('productionRuns')).filter(x => x.orderId === 'T5').map(x => x.producedQuantity).sort(), [7000.7, 9499.3]);
  });
  await T('T6. Chưa đủ sản lượng / còn lệnh mở: không có nút, tầng nghiệp vụ từ chối', async () => {
    await runSeq('T6', [[KT[8], 9499.3], [KT[9], 1000]], 16500);
    eq((await state('T6')).code, 'not_enough'); await render('T6', detail); ok(!hasBtn('stage-confirm-keo_tinh'));
    ok(await fails(`await amgFlowConfirmStage({orderId:"T6",stageKey:"keo_tinh"})`)); ok(!((await ord('T6')).stageComplete || {}).keo_tinh);
    await mk('T7', 100); await create(D, 'T7', 'keo_tinh', [KT[10]], 100); await outp(D, (await last('T7')).id, 100, 'O-T7');
    eq((await state('T7')).code, 'open_runs'); ok(await fails(`await amgFlowConfirmStage({orderId:"T7",stageKey:"keo_tinh"})`));
  });
  await T('T8. Quyền: tài khoản Nhân viên (có quyền kết thúc lượt) xác nhận được; người không đăng nhập thì không', async () => {
    await runSeq('T8', [[KT[11], 60], [KT[12], 40]], 100);
    D.setUser({ username: 'x', role: 'none' }); ok(await fails(`await amgFlowConfirmStage({orderId:"T8",stageKey:"keo_tinh"})`));
    D.setUser(EMP); eq((await confirm(D, 'T8')).duplicate, false); D.setUser(ADMIN);
  });

  await T('T9. Tổ trưởng xác nhận được (qua cổng ghi quyền)', async () => {
    await runSeq('T9', [[KT[13], 60], [KT[14], 40]], 100);
    D.setUser(LEAD); eq((await confirm(D, 'T9')).duplicate, false); D.setUser(ADMIN);
    eq((await ord('T9')).stageComplete.keo_tinh.by, 'Tổ trưởng');
  });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
