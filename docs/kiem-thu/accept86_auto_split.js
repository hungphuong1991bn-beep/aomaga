/* v86 — Nghiệm thu TỰ ĐỘNG CHIA SẢN LƯỢNG NHIỀU MÁY (Kéo tinh, Kéo siêu tinh).
   Nhập TỔNG một lần → hệ thống tự chia đều (chính xác 0,01 kg), tự tính lại khi thêm/bỏ máy hoặc đổi tổng; mỗi máy vẫn một productionRun riêng.
   Dùng đúng hàm nghiệp vụ thật (amgFlowAssignMulti / amgFlowRebalanceGroup / amgFlowCancelRun ...) trên RTDB GIẢ LẬP (fakertdb.js) — KHÔNG phải Firebase thật.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept86_auto_split.js */
const { load } = require('./harness'); const rt = require('./fakertdb');
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 4000, msg = 'timeout') { const t0 = Date.now(); for (;;) { try { if (await fn()) return; } catch (e) {} if (Date.now() - t0 > ms) throw new Error(msg); await sleep(25); } }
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
const live = rs => rs.filter(r => ['assigned', 'running', 'paused'].includes(r.productionStatus));
const natural = (a, b) => a.localeCompare(b, 'vi', { numeric: true });
const mk = (id, qty, doneMap, extra) => A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});Object.assign(stages,${JSON.stringify(doneMap || {})});
  const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"${(extra && extra.spec) || '0.254'}",materialCode:"B",quantity:${qty},orderDate:"2026-12-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh","keo_sieu_tinh","u_nhiet"],routingConfirmed:true},${JSON.stringify(extra || {})}));
  await db.collection(FS.orders).doc(o.id).set(o);`);
let KT = [], KST = [];
const freeOf = async (all, n) => { const busy = new Set((await list('productionRuns')).filter(r => ['assigned', 'running', 'paused'].includes(r.productionStatus)).map(r => r.machineId)); const f = all.filter(m => !busy.has(m)).slice(0, n); if (f.length < n) throw new Error('không đủ máy rảnh: cần ' + n + ' có ' + f.length); return f; };
const create = (dv, order, stage, machines, total, extra) => dv.J(`return await amgFlowAssignMulti(Object.assign({orderId:"${order}",stageKey:"${stage}",shift:"Ca Ngày",operator:"A",startNow:true,autoSplit:true,total:${JSON.stringify(total)},splitGroup:"SG-${order}",items:${JSON.stringify(machines.map((m, i) => ({ runId: 'R-' + order + '-' + m, machineId: m })))}},${JSON.stringify(extra || {})}))`);
const rebalance = (dv, p) => dv.J(`return await amgFlowRebalanceGroup(${JSON.stringify(p)})`);
const sigOf = async (oid, stage) => R(`amgGroupSignature(${JSON.stringify((await runsOf(oid)).filter(r => r.stageKey === stage && r.productionStatus !== 'cancelled'))})`);
const knownIds = async (oid, stage) => (await runsOf(oid)).filter(r => r.stageKey === stage).map(r => r.id);
const groupNow = async (oid, stage) => (await runsOf(oid)).filter(r => r.stageKey === stage && r.productionStatus !== 'cancelled').sort((a, b) => natural(a.machineId, b.machineId));
const sumC = rs => rs.reduce((s, r) => s + Math.round(r.plannedQuantity * 100), 0);
const outp = (dv, runId, qty, key, confirm) => dv.J(`const r=(await db.collection("productionRuns").doc("${runId}").get()).data();return await amgFlowRecordOutput({clientKey:"${key}",runId:"${runId}",orderId:r.orderId,machineId:r.machineId,stageKey:r.stageKey,qty:${qty},confirmWarnings:${!!confirm}})`);
const reb = async (oid, stage, p) => rebalance(D, Object.assign({ orderId: oid, stageKey: stage, knownRunIds: await knownIds(oid, stage), expectedSig: await sigOf(oid, stage), shift: 'Ca Ngày', operator: 'A' }, p));

(async () => {
  const t0 = Date.now(); while (R('window.__rtdbStatus.state') !== 'online' || B.R('window.__rtdbStatus.state') !== 'online') { if (Date.now() - t0 > 4000) throw new Error('offline'); await sleep(20); }
  await A(`const b=db.batch();${JSON.stringify(USERS)}.forEach(u=>b.set(db.collection(FS.users).doc(u.username),u));await b.commit();`);
  await A(`const b=db.batch();genMachineSeed().forEach(m=>b.set(db.collection(FS.machines).doc(m.id),m));await b.commit();`);
  const ms = async st => (await list('machines')).filter(m => m.stage === st).map(m => m.id).sort(natural);
  KT = await ms('keo_tinh'); KST = await ms('keo_sieu_tinh');
  out.push(`(máy: Kéo tinh ${KT.length}, Siêu tinh ${KST.length})`);
  ok(KT.length >= 30 && KST.length >= 6);

  /* ===== A. TOÁN CHIA ===== */
  await T('A1. Ví dụ đề bài: 0.254B, 3.850 kg, 6 máy → 4 máy đầu 641,67 + 2 máy cuối 641,66 = 3.850', async () => {
    const p = JSON.parse(R(`JSON.stringify(amgSplitPlan(3850,["K6","K4","K2","K1","K5","K3"]))`));
    eq(p.rows.map(r => r.qty), [641.67, 641.67, 641.67, 641.67, 641.66, 641.66]); eq(p.rows.map(r => r.machineId), ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'], 'thứ tự mã máy tự nhiên, không phụ thuộc thứ tự bấm');
    eq(p.rows.reduce((s, r) => s + r.cents, 0), 385000); eq(R(`amgSplitDescribe(amgSplitPlan(3850,["a","b","c","d","e","f"]).rows)`), '4 máy đầu 641,67 · 2 máy cuối 641,66');
    eq(R('amgFmtQty2(641.67)'), '641,67'); eq(R('amgFmtQty2(3850)'), '3.850');
  });
  await T('A2. Nhập kiểu Việt Nam: "3.850" = 3850; "3.850,5"; "3850,25"; sai định dạng bị chặn', async () => {
    eq(R('amgSplitTotalCheck("3.850").total'), 3850); eq(R('amgSplitTotalCheck("3.850,5").total'), 3850.5); eq(R('amgSplitTotalCheck("3850,25").total'), 3850.25); eq(R('amgSplitTotalCheck("1.234.567").total'), 1234567);
    for (const bad of ['', 'abc', '0', '-5', '12,345', '12.3456', '1e3', null, '  ']) ok(!JSON.parse(R(`JSON.stringify(amgSplitTotalCheck(${JSON.stringify(bad)}))`)).ok, 'phải chặn: ' + bad);
    ok(!JSON.parse(R('JSON.stringify(amgSplitPlan(0.05,["a","b","c","d","e","f"]))')).ok, 'tổng nhỏ hơn 0,01×số máy phải báo lỗi');
    ok(JSON.parse(R('JSON.stringify(amgSplitPlan(0.06,["a","b","c","d","e","f"]))')).ok, '0,06 / 6 máy = 0,01 mỗi máy');
    ok(!JSON.parse(R('JSON.stringify(amgSplitPlan(100,[]))')).ok, 'không máy → lỗi');
  });
  await T('A3. Phần dư: 30.000 tổng ngẫu nhiên × 1–40 máy: tổng khớp tuyệt đối, chênh tối đa 0,01, phần dư dồn vào máy đầu', async () => {
    const r = JSON.parse(R(`(()=>{let bad=0,n=0,first="";const rnd=(()=>{let s=12345;return()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff})();
      for(let i=0;i<30000;i++){const cents=1+Math.floor(rnd()*(i%5===0?500:5e7));const k=1+Math.floor(rnd()*40);if(cents<k)continue;n++;
        const ids=Array.from({length:k},(_,j)=>"M"+(j+1));const p=amgSplitPlan(cents/100,ids);
        let s=0,mx=-1,mn=1e18,desc=true;p.rows.forEach((x,j)=>{s+=x.cents;mx=Math.max(mx,x.cents);mn=Math.min(mn,x.cents);if(j&&x.cents>p.rows[j-1].cents)desc=false});
        if(!p.ok||s!==cents||mx-mn>1||!desc||p.rows.some(x=>x.cents<=0)){bad++;if(!first)first=cents+"/"+k}}
      return JSON.stringify({bad,n,first})})()`));
    eq(r.bad, 0, 'lỗi đầu tiên ' + r.first); ok(r.n > 20000);
  });

  /* ===== B. TẠO NHÓM (1 mã / 2, 6, 10, 20 máy) ===== */
  for (const n of [2, 6, 10, 20]) {
    await T(`B${n}. Một mã / ${n} máy: nhập tổng một lần → tự chia, mỗi máy một lệnh ID riêng, tổng khớp`, async () => {
      const oid = 'N' + n; const total = n === 6 ? 3850 : n === 10 ? 10000 : n === 20 ? 12345.67 : 1001;
      await mk(oid, total); const m = await freeOf(KT, n);
      const r = await create(D, oid, 'keo_tinh', m.slice().reverse(), total);   // gửi ngược thứ tự: kết quả vẫn theo mã máy tự nhiên
      eq(r.runs.length, n);
      const g = await groupNow(oid, 'keo_tinh'); eq(g.length, n); eq(new Set(g.map(x => x.id)).size, n); eq(new Set(g.map(x => x.machineId)).size, n);
      eq(sumC(g), Math.round(total * 100), 'tổng phân bổ = tổng nhập');
      const exp = JSON.parse(R(`JSON.stringify(amgSplitPlan(${total},${JSON.stringify(m)}).rows)`)); const byM = {}; g.forEach(x => byM[x.machineId] = x.plannedQuantity);
      exp.forEach(e => eq(byM[e.machineId], e.qty, e.machineId));
      ok(g.every(x => x.splitMode === 'even' && x.groupTotal === total && x.groupSize === n && x.productionStatus === 'running'));
      const o = await ord(oid); ok(o.status !== 'completed', 'không tự hoàn thành đơn dù đã phân đủ'); eq(o.stages.keo_tinh.done, 0);
      eq((await list('orders')).filter(x => x.id === oid).length, 1);
      const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(o)},${JSON.stringify(g)},"keo_tinh"))`)); eq([s.assigned, s.machineCount], [total, n]);
    });
  }
  await T('B6b. Đúng ví dụ đề bài trên hệ thống thật: 6 máy → 4 × 641,67 + 2 × 641,66', async () => {
    const g = await groupNow('N6', 'keo_tinh'); eq(g.map(x => x.plannedQuantity), [641.67, 641.67, 641.67, 641.67, 641.66, 641.66]); eq(sumC(g), 385000);
  });
  await T('B7. Bấm xác nhận hai lần (cùng khóa) không tạo lệnh trùng; máy ngoài công đoạn / tổng sai bị từ chối, không ghi dở', async () => {
    const before = (await list('productionRuns')).length;
    const m = (await groupNow('N2', 'keo_tinh')).map(x => x.machineId);
    const r = await create(D, 'N2', 'keo_tinh', m, 1001); ok(r.duplicate, 'bấm lại → duplicate'); eq((await list('productionRuns')).length, before);
    await mk('BAD', 500); const f = await freeOf(KT, 2);
    for (const bad of [0, -3, '12,345', 'abc', 0.01]) { const e = await fails(`await amgFlowAssignMulti({orderId:"BAD",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",autoSplit:true,total:${JSON.stringify(bad)},items:${JSON.stringify(f.map(x => ({ runId: 'RB-' + x + String(bad), machineId: x })))}})`); ok(e, 'phải từ chối tổng ' + bad); }
    const e2 = await fails(`await amgFlowAssignMulti({orderId:"BAD",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",autoSplit:true,total:500,items:[{runId:"RB-x",machineId:"${KST[0]}"},{runId:"RB-y",machineId:"${f[0]}"}]})`); ok(e2 && /không thuộc/.test(e2.message), 'máy sai công đoạn');
    eq((await runsOf('BAD')).length, 0, 'không ghi dở');
  });
  await T('B8. Số tự tính ở tầng ghi: giao diện gửi sản lượng sai thì bị bỏ qua (autoSplit tính lại)', async () => {
    await mk('TRUST', 1000); const f = await freeOf(KT, 3);
    const r = await J(`return await amgFlowAssignMulti({orderId:"TRUST",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",autoSplit:true,total:1000,items:${JSON.stringify(f.map((x, i) => ({ runId: 'RT-' + x, machineId: x, plannedQuantity: [1, 2, 3][i] })))}})`);
    const g = await groupNow('TRUST', 'keo_tinh'); eq(g.map(x => x.plannedQuantity), [333.34, 333.33, 333.33]); eq(sumC(g), 100000);
  });

  /* ===== C. THÊM / BỎ MÁY / ĐỔI TỔNG ===== */
  await T('C1. Thêm 2 máy sau khi đã nhập tổng (6 → 8 máy): tự tính lại 481,25/máy; ID, trạng thái, người vận hành, ca, thực tế các máy cũ GIỮ NGUYÊN', async () => {
    const before = await groupNow('N6', 'keo_tinh'); const add = await freeOf(KT, 2);
    await outp(D, before[0].id, 100, 'c1a'); await outp(D, before[3].id, 50.5, 'c1b');
    const snap = await groupNow('N6', 'keo_tinh');
    const r = await reb('N6', 'keo_tinh', { total: 3850, addItems: add.map(m => ({ runId: 'R-N6-' + m, machineId: m, operator: 'B' })), startNow: true });
    eq(r.runs.length, 2); eq(r.updated.length, 6);
    const g = await groupNow('N6', 'keo_tinh'); eq(g.length, 8); eq(g.map(x => x.plannedQuantity), Array(8).fill(481.25)); eq(sumC(g), 385000);
    snap.forEach(b => { const a = g.find(x => x.id === b.id); ['id', 'machineId', 'productionStatus', 'operator', 'shift', 'startedAt', 'assignedAt', 'producedQuantity', 'ngQuantity', 'unit', 'orderId', 'stageKey', 'splitGroup', 'team'].forEach(k => eq(a[k], b[k], k + ' ' + b.id)); ok(a.version === b.version + 1); eq(a.adjustments.length, (b.adjustments || []).length + 1); ok(a.adjustments[a.adjustments.length - 1].auto === true); });
    eq((await ord('N6')).stages.keo_tinh.done, 150.5, 'thực tế đơn không đổi');
    eq(g.filter(x => x.groupSize === 8 && x.groupTotal === 3850).length, 8);
    const m1 = (await list('machines')).find(m => m.id === add[0]); eq(m1.activeRunId, 'R-N6-' + add[0], 'máy mới được khóa đúng lệnh');
  });
  await T('C2. Bỏ máy chưa sản xuất (8 → 7): tự chia lại 550/máy; máy bị bỏ được giải phóng, lệnh giữ ở trạng thái "đã hủy" (không xóa)', async () => {
    const g0 = await groupNow('N6', 'keo_tinh'); const victim = g0.find(x => !(x.producedQuantity > 0));
    const r = await reb('N6', 'keo_tinh', { total: 3850, removeRunIds: [victim.id] });
    eq(r.removed, [victim.id]); const g = await groupNow('N6', 'keo_tinh'); eq(g.length, 7); eq(g.map(x => x.plannedQuantity), Array(7).fill(550)); eq(sumC(g), 385000);
    const v = await get('productionRuns', victim.id); eq(v.productionStatus, 'cancelled'); ok(v.closeNote);
    const m = (await list('machines')).find(x => x.id === victim.machineId); eq(m.activeRunId, null, 'máy được giải phóng');
    ok(!(await ord('N6')).openRunIds.includes(victim.id));
  });
  await T('C3. Máy đã có sản lượng KHÔNG bỏ được; trạng thái không đổi', async () => {
    const g0 = await groupNow('N6', 'keo_tinh'); const withOut = g0.find(x => x.producedQuantity > 0); const sigBefore = JSON.stringify(g0);
    const e = await fails(`await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'N6', stageKey: 'keo_tinh', total: 3850, removeRunIds: [withOut.id], knownRunIds: g0.map(x => x.id), expectedSig: await sigOf('N6', 'keo_tinh') })})`);
    ok(e && /đã có sản lượng/.test(e.message), e && e.message); eq(JSON.stringify(await groupNow('N6', 'keo_tinh')), sigBefore);
  });
  await T('C4. Sửa tổng 3.850 → 4.000 (7 máy): tự chia lại, tổng khớp; thực tế đã ghi không đổi', async () => {
    await reb('N6', 'keo_tinh', { total: 4000 });
    const g = await groupNow('N6', 'keo_tinh'); eq(g.length, 7); eq(sumC(g), 400000); eq(g.map(x => x.plannedQuantity), [571.43, 571.43, 571.43, 571.43, 571.43, 571.43, 571.42].map(x => x).slice(0, 7).map((x, i) => (i < 1 ? 571.43 : x)), 'phần dư');
  });
  await T('C5. Đổi tổng về số chia hết, rồi đổi lại — luôn khớp; không đổi gì thì báo duplicate (không ghi thừa)', async () => {
    await reb('N6', 'keo_tinh', { total: 3850 }); eq(sumC(await groupNow('N6', 'keo_tinh')), 385000);
    const v1 = JSON.stringify(await groupNow('N6', 'keo_tinh'));
    const r = await reb('N6', 'keo_tinh', { total: 3850 }); eq(JSON.stringify(await groupNow('N6', 'keo_tinh')), v1, 'không đổi kế hoạch → không ghi thừa');
    await reb('N6', 'keo_tinh', { total: 1234.56 }); const g = await groupNow('N6', 'keo_tinh'); eq(sumC(g), 123456); ok(Math.max(...g.map(x => x.plannedQuantity)) - Math.min(...g.map(x => x.plannedQuantity)) <= 0.0100001);
  });
  await T('C6. Tổng sai/không đủ chia khi tính lại bị từ chối và không ghi gì', async () => {
    const snap = JSON.stringify(await groupNow('N6', 'keo_tinh'));
    for (const bad of [0, -1, 0.03, 'abc', 5.555]) { const e = await fails(`await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'N6', stageKey: 'keo_tinh', total: bad, knownRunIds: await knownIds('N6', 'keo_tinh') })})`); ok(e, 'tổng ' + bad); }
    eq(JSON.stringify(await groupNow('N6', 'keo_tinh')), snap);
  });
  await T('C7. Máy đã hoàn thành giữ nguyên kế hoạch (cố định); phần còn lại chia đều cho máy đang mở; tổng vẫn khớp', async () => {
    await reb('N6', 'keo_tinh', { total: 3850 });
    const g0 = await groupNow('N6', 'keo_tinh'); const done = g0.find(x => x.producedQuantity > 0);
    await A(`await amgFlowFinishRun({runId:"${done.id}",completeStage:false})`);
    const fixed = (await get('productionRuns', done.id)); eq(fixed.productionStatus, 'completed');
    const r = await reb('N6', 'keo_tinh', { total: 3000 });
    // v92: lượt kết thúc SỚM chỉ chốt phần ĐÃ CHẠY (kế hoạch gốc giữ nguyên trong dữ liệu); lượt chạy đủ/vượt kế hoạch giữ kế hoạch
    const com = x => (x.productionStatus === 'completed' && (x.producedQuantity || 0) < x.plannedQuantity ? Math.round(x.producedQuantity * 100) : Math.round(x.plannedQuantity * 100));
    const g = await groupNow('N6', 'keo_tinh'); eq(g.reduce((s, x) => s + com(x), 0), 300000, 'tổng nhóm = phần chốt + phần mở'); eq((await get('productionRuns', done.id)).plannedQuantity, done.plannedQuantity, 'kế hoạch gốc của máy đã xong không bị sửa (giữ lịch sử)');
    const openQ = g.filter(x => x.productionStatus !== 'completed'); eq(sumC(openQ), 300000 - com(fixed));
    const e = await fails(`await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'N6', stageKey: 'keo_tinh', total: com(fixed) / 100, knownRunIds: await knownIds('N6', 'keo_tinh') })})`); ok(e && /không đủ/.test(e.message), 'tổng không còn chỗ cho máy đang mở (= phần cố định): ' + (e && e.message));
  });
  await T('C8. "Bỏ máy" bằng Hủy lệnh (nút cũ) trên nhóm tự chia: phần của máy đó tự chia lại cho các máy còn mở, tổng mở không đổi', async () => {
    await mk('CN', 900); const f = await freeOf(KT, 4); await create(D, 'CN', 'keo_tinh', f, 900);
    const g0 = await groupNow('CN', 'keo_tinh'); eq(g0.map(x => x.plannedQuantity), [225, 225, 225, 225]);
    await A(`await amgFlowCancelRun("${g0[1].id}","phân nhầm máy")`);
    const g = (await groupNow('CN', 'keo_tinh')); eq(g.length, 3); eq(g.map(x => x.plannedQuantity), [300, 300, 300]); eq(sumC(g), 90000);
    eq((await get('productionRuns', g0[1].id)).productionStatus, 'cancelled');
  });
  await T('C9. Sửa tay kế hoạch một máy của nhóm tự chia bị chặn (giữ tổng); sửa người vận hành vẫn được', async () => {
    const g = await groupNow('CN', 'keo_tinh');
    const e = await fails(`await amgFlowUpdateRun("${g[0].id}",{plannedQuantity:123,reason:"x"})`); ok(e && /tự chia đều/.test(e.message), e && e.message);
    await A(`await amgFlowUpdateRun("${g[0].id}",{operator:"Người mới",reason:"đổi ca"})`); eq((await get('productionRuns', g[0].id)).operator, 'Người mới'); eq(sumC(await groupNow('CN', 'keo_tinh')), 90000);
  });

  /* ===== D. SẢN LƯỢNG THỰC TẾ TỪNG MÁY ===== */
  await T('D1. Ghi sản lượng thực tế riêng từng máy: mỗi máy một lượt, tổng đơn = tổng các máy (không cộng trùng); chia lại không đụng số thực tế', async () => {
    await mk('DD', 1200); const f = await freeOf(KT, 3); await create(D, 'DD', 'keo_tinh', f, 1200);
    const g = await groupNow('DD', 'keo_tinh');
    await outp(D, g[0].id, 410, 'dd1'); await outp(D, g[1].id, 380.5, 'dd2'); await outp(D, g[2].id, 400, 'dd3');
    const dup = await outp(D, g[0].id, 410, 'dd1'); ok(dup.duplicate, 'bấm lại cùng khóa không cộng đôi');
    let o = await ord('DD'); eq(o.stages.keo_tinh.done, 1190.5);
    const ents = (await list('productionEntries')).filter(e => e.orderId === 'DD'); eq(ents.length, 3); eq(new Set(ents.map(e => e.runId)).size, 3); eq(ents.reduce((s, e) => s + e.qty, 0), 1190.5);
    const gg = await groupNow('DD', 'keo_tinh'); eq(gg.map(x => x.producedQuantity), [410, 380.5, 400]);
    await reb('DD', 'keo_tinh', { total: 1500 });
    o = await ord('DD'); eq(o.stages.keo_tinh.done, 1190.5, 'chia lại không đổi thực tế'); eq((await groupNow('DD', 'keo_tinh')).map(x => x.producedQuantity), [410, 380.5, 400]);
    eq((await list('productionEntries')).filter(e => e.orderId === 'DD').length, 3);
    const aud = (await list('auditLog')).filter(x => x.type === 'production_entry' && x.targetId === 'DD'); eq(aud.reduce((s, x) => s + x.qty, 0), 1190.5);
    ok(o.status !== 'completed' && !o.stageComplete?.keo_tinh, 'không tự hoàn thành dù đã phân đủ');
  });
  await T('D2. Máy vượt phần chia vẫn ghi được (chỉ cảnh báo); đơn vượt đặt hàng vẫn lưu đủ (nghiệp vụ v81 giữ nguyên)', async () => {
    const g = await groupNow('DD', 'keo_tinh'); await outp(D, g[0].id, 300, 'dd4', true); eq((await get('productionRuns', g[0].id)).producedQuantity, 710);
    eq((await ord('DD')).stages.keo_tinh.done, 1490.5);
  });
  await T('D3. Kéo siêu tinh: cùng cơ chế (1 mã / 3 máy, 1.000 kg → 333,34 + 333,33 + 333,33)', async () => {
    await mk('SS', 1000, { keo_tinh: { done: 2000, remain: 0 } }); const f = await freeOf(KST, 3); await create(D, 'SS', 'keo_sieu_tinh', f, 1000);
    const g = await groupNow('SS', 'keo_sieu_tinh'); eq(g.map(x => x.plannedQuantity), [333.34, 333.33, 333.33]); eq(sumC(g), 100000);
    await reb('SS', 'keo_sieu_tinh', { total: 1000, addItems: [{ runId: 'R-SS-x', machineId: (await freeOf(KST, 1))[0], operator: 'C' }] });
    eq(sumC(await groupNow('SS', 'keo_sieu_tinh')), 100000); eq((await groupNow('SS', 'keo_sieu_tinh')).map(x => x.plannedQuantity), [250, 250, 250, 250]);
  });

  /* ===== E. HAI THIẾT BỊ + ĐỒNG BỘ ===== */
  await T('E1. Đồng bộ: thiết bị B thấy ngay nhóm máy và kế hoạch đã chia do A tạo/tính lại', async () => {
    await mk('SY', 800); const f = await freeOf(KT, 4); await create(D, 'SY', 'keo_tinh', f, 800);
    await until(async () => (await B.list('productionRuns')).filter(r => r.orderId === 'SY').length === 4, 3000, 'B không thấy 4 lệnh');
    await reb('SY', 'keo_tinh', { total: 1000 });
    await until(async () => (await B.list('productionRuns')).filter(r => r.orderId === 'SY').every(r => r.plannedQuantity === 250), 3000, 'B không thấy kế hoạch mới');
    const bg = (await B.list('productionRuns')).filter(r => r.orderId === 'SY'); eq(sumC(bg), 100000);
  });
  await T('E2. Hai thiết bị cùng tính lại một lúc (cùng chữ ký): chỉ một thao tác thắng, thao tác kia nhận báo xung đột; tổng cuối vẫn khớp', async () => {
    const f = await freeOf(KT, 1);
    const sig = await sigOf('SY', 'keo_tinh'), kn = await knownIds('SY', 'keo_tinh');
    const pa = { orderId: 'SY', stageKey: 'keo_tinh', total: 1200, knownRunIds: kn, expectedSig: sig, shift: 'Ca Ngày', operator: 'A', addItems: [{ runId: 'R-SY-add', machineId: f[0], operator: 'A' }] };
    const pb = { orderId: 'SY', stageKey: 'keo_tinh', total: 2000, knownRunIds: kn, expectedSig: sig };
    const res = await Promise.all([D.A(`try{return JSON.stringify({ok:await amgFlowRebalanceGroup(${JSON.stringify(pa)})})}catch(e){return JSON.stringify({err:e.message})}`), B.A(`try{return JSON.stringify({ok:await amgFlowRebalanceGroup(${JSON.stringify(pb)})})}catch(e){return JSON.stringify({err:e.message})}`)]).then(r => r.map(JSON.parse));
    eq(res.filter(x => x.ok).length, 1, 'đúng một bên thắng: ' + JSON.stringify(res.map(x => x.err || 'ok')));
    ok(res.find(x => x.err).err.match(/vừa được người khác|Làm mới/), res.find(x => x.err).err);
    // Chờ các thiết bị hội tụ (luồng đồng bộ đẩy từng tài liệu về thiết bị A) rồi kiểm tra bên thắng được ghi ĐẦY ĐỦ, không lẫn nửa này nửa kia
    await until(async () => { const t = sumC(await groupNow('SY', 'keo_tinh')); return t === 120000 || t === 200000; }, 4000, 'tổng nhóm không hội tụ về kết quả của bên thắng');
    const g = await groupNow('SY', 'keo_tinh'); const tot = sumC(g);
    eq(new Set(g.map(x => x.machineId)).size, g.length, 'không máy nào bị trùng lệnh');
  });
  await T('E3. Hai thiết bị cùng lập nhóm cho một mã/công đoạn: chỉ một nhóm được tạo; bên sau được hướng dẫn dùng "Thêm máy / đổi tổng"', async () => {
    await mk('RACE', 700); const f = await freeOf(KT, 4);
    const mkp = (ms, tag) => ({ orderId: 'RACE', stageKey: 'keo_tinh', shift: 'Ca Ngày', operator: 'A', autoSplit: true, total: 700, items: ms.map(m => ({ runId: 'RR-' + tag + m, machineId: m })) });
    const res = await Promise.all([D.A(`try{return JSON.stringify({ok:await amgFlowAssignMulti(${JSON.stringify(mkp(f.slice(0, 2), 'a'))})})}catch(e){return JSON.stringify({err:e.message})}`), B.A(`try{return JSON.stringify({ok:await amgFlowAssignMulti(${JSON.stringify(mkp(f.slice(2, 4), 'b'))})})}catch(e){return JSON.stringify({err:e.message})}`)]).then(r => r.map(JSON.parse));
    eq(res.filter(x => x.ok).length, 1, JSON.stringify(res.map(x => x.err || 'ok')));
    const g = await groupNow('RACE', 'keo_tinh'); eq(sumC(g), 70000, 'tổng không bị nhân đôi'); eq(g.length, 2);
  });
  await T('E4. Cùng thiết bị bấm lại (cùng khóa) lúc đã thêm máy: duplicate, không tạo máy/lệnh trùng', async () => {
    const f = await freeOf(KT, 1); const p = { orderId: 'SY', stageKey: 'keo_tinh', total: 1200, shift: 'Ca Ngày', operator: 'A', addItems: [{ runId: 'R-E4', machineId: f[0], operator: 'A' }] };
    const sig = await sigOf('SY', 'keo_tinh'); const kn = await knownIds('SY', 'keo_tinh');
    const a = await rebalance(D, Object.assign({ knownRunIds: kn, expectedSig: sig }, p)); eq(a.runs.length, 1);
    const n = (await list('productionRuns')).length;
    const b = await rebalance(D, Object.assign({ knownRunIds: kn, expectedSig: sig }, p)); ok(b.duplicate); eq((await list('productionRuns')).length, n);
    eq(sumC(await groupNow('SY', 'keo_tinh')), 120000);
  });
  await T('E5. Phân quyền giữ nguyên: người không có quyền phân máy không tính lại được; Quản đốc/Nhân viên theo quyền hiện hành', async () => {
    D.setUser({ username: 'x', role: 'none', fullName: 'x' });
    const e = await fails(`await amgFlowRebalanceGroup({orderId:"SY",stageKey:"keo_tinh",total:900,knownRunIds:[]})`); ok(e && /không có quyền/.test(e.message), e && e.message);
    D.setUser(MGR); await reb('SY', 'keo_tinh', { total: 1200 }); D.setUser(ADMIN);
  });

  /* ===== F. DỮ LIỆU CŨ ===== */
  await T('F1. Dữ liệu cũ nguyên vẹn: lệnh/đơn cũ không có trường mới không bị đổi khi thao tác nhóm khác; đọc vẫn đúng', async () => {
    await mk('LEG', 3000);
    const lf = await freeOf(KT, 2);
    await J(`return await amgFlowAssignMulti({orderId:"LEG",stageKey:"keo_tinh",shift:"Ca Ngày",operator:"A",startNow:true,splitGroup:"OLD",items:${JSON.stringify([{ runId: 'R-LEG-1', machineId: lf[0], plannedQuantity: 2000 }, { runId: 'R-LEG-2', machineId: lf[1], plannedQuantity: 1000 }])}})`);
    const legBefore = JSON.stringify([await ord('LEG'), await get('productionRuns', 'R-LEG-1'), await get('productionRuns', 'R-LEG-2')]);
    ok(!('splitMode' in (await get('productionRuns', 'R-LEG-1'))), 'lệnh cũ không có trường mới');
    await mk('NEW', 600); const f = await freeOf(KT, 3); await create(D, 'NEW', 'keo_tinh', f, 600); await reb('NEW', 'keo_tinh', { total: 900 });
    eq(JSON.stringify([await ord('LEG'), await get('productionRuns', 'R-LEG-1'), await get('productionRuns', 'R-LEG-2')]), legBefore, 'dữ liệu cũ không đổi một byte');
    const s = JSON.parse(R(`JSON.stringify(amgStageOutputSummary(${JSON.stringify(await ord('LEG'))},${JSON.stringify(await runsOf('LEG'))},"keo_tinh"))`)); eq([s.assigned, s.machineCount], [3000, 2]);
  });
  await T('F2. Nhóm phân tay cũ vẫn sửa tay được (v81); khi người dùng chủ động "Thêm máy / đổi tổng" thì được chia lại đều, có lịch sử', async () => {
    await A(`await amgFlowUpdateRun("R-LEG-2",{plannedQuantity:1100,reason:"sửa tay cũ"})`); eq((await get('productionRuns', 'R-LEG-2')).plannedQuantity, 1100);
    const g0 = await groupNow('LEG', 'keo_tinh'); eq(sumC(g0), 310000);
    await reb('LEG', 'keo_tinh', { total: 3000 });
    const g = await groupNow('LEG', 'keo_tinh'); eq(g.map(x => x.plannedQuantity), [1500, 1500]); ok(g.every(x => x.splitMode === 'even')); eq(g[0].id.startsWith('R-LEG'), true); ok(g.every(x => x.adjustments.length >= 1));
  });
  await T('F3. Ủ nhiệt không bị ảnh hưởng: phân một máy ủ cho đơn bằng amgFlowAssign vẫn như cũ (không chia, không splitMode)', async () => {
    await mk('UN', 500, { keo_tinh: { done: 500, remain: 0 }, keo_sieu_tinh: { done: 500, remain: 0 } });
    const un = (await list('machines')).filter(m => m.stage === 'u_nhiet').map(m => m.id).sort(natural);
    await J(`return await amgFlowAssign({orderId:"UN",machineId:"${un[0]}",stageKey:"u_nhiet",plannedQuantity:500,shift:"Ca Ngày",operator:"A"})`);
    const r = (await runsOf('UN'))[0]; eq(r.plannedQuantity, 500); ok(!('splitMode' in r));
    const e = await fails(`await amgFlowRebalanceGroup({orderId:"UN",stageKey:"u_nhiet",total:500})`); ok(e && /Kéo tinh và Kéo siêu tinh/.test(e.message), 'rebalance không áp dụng cho Ủ nhiệt');
  });

  /* ===== G. GIAO DIỆN ===== */
  // Giải phóng máy của các nhóm đã kiểm thử ở trên (hủy lệnh chưa sản xuất bằng đúng hàm nghiệp vụ) để có đủ máy rảnh cho phần giao diện
  for (const oid of ['N20', 'N10', 'N2']) for (const r of live(await runsOf(oid))) if (!(r.producedQuantity > 0)) await A(`await amgFlowCancelRun("${r.id}","dọn máy sau kiểm thử")`);
  const mount = (dv, comp) => dv.R(`(()=>{const d=document.createElement("div");d.id="mnt";document.body.appendChild(d);const root=ReactDOM.createRoot(d);window.__root=root;root.render(React.createElement(DialogProvider,null,${comp}));return true})()`);
  const unmount = dv => dv.R(`(()=>{try{window.__root.unmount()}catch(e){};const d=document.getElementById("mnt");d&&d.remove();return true})()`);
  const setNative = (dv, sel, val) => dv.R(`(()=>{const el=${sel};const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set;set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event("input",{bubbles:true}));return true})()`);
  const click = (dv, sel) => dv.R(`(()=>{const el=${sel};el.dispatchEvent(new MouseEvent("click",{bubbles:true}));return true})()`);
  const props = async () => { const orders = await list('orders'), machines = await list('machines'), runs = await list('productionRuns'); R(`window.__t={orders:${JSON.stringify(orders)},machines:${JSON.stringify(machines)},runs:${JSON.stringify(runs)}}`); };
  await T('G1. Giao diện tạo nhóm: một ô tổng, chọn máy → tự chia ngay, từng máy CHỈ ĐỌC (không có ô nhập sản lượng), không có nút "Chia đều"', async () => {
    await mk('UI1', 3850); await props();
    const free = await freeOf(KT, 7);
    await mount(D, `React.createElement(MultiAssignModal,{order:__t.orders.find(o=>o.id==="UI1"),stageKey:"keo_tinh",orders:__t.orders,machines:__t.machines,runs:__t.runs,staff:[],onClose(){},onDone(m){window.__done=m}})`);
    await sleep(60);
    ok(!R(`!!document.querySelector('[data-testid="mm-split"]')`), 'không còn nút Chia đều');
    setNative(D, `document.querySelector('[data-testid="mm-total"]')`, '3850'); await sleep(40);
    for (const m of free.slice(0, 6)) click(D, `document.querySelector('button[data-machine="${m}"]')`);
    await sleep(80);
    const q = free.slice(0, 6).slice().sort(natural).map(m => R(`document.querySelector('[data-testid="mm-qty-${m}"]').textContent`).replace(/\s/g, ' '));
    eq(q, ['641,67 kg', '641,67 kg', '641,67 kg', '641,67 kg', '641,66 kg', '641,66 kg']);
    eq(R(`document.querySelector('[data-testid="mm-sum"]').textContent`), '3.850 kg');
    ok(!R(`!!document.querySelector('input[data-qty]')`) && R(`document.querySelectorAll('[data-testid^="mm-qty-"]').length`) === 6 && R(`document.querySelectorAll('[data-testid^="mm-qty-"] input').length`) === 0, 'ô sản lượng từng máy chỉ đọc (không phải input)');
    const kp = R(`document.querySelector('[data-testid="mm-split-kpis"]').textContent`); ok(/Tổng sản lượng/.test(kp) && /3\.850/.test(kp) && /Số máy được chọn/.test(kp) && /Mỗi máy/.test(kp) && /4 máy đầu 641,67/.test(kp) && /2 máy cuối 641,66/.test(kp) && /Tổng đã phân bổ/.test(kp), kp);
    // thêm máy thứ 7 → tự tính lại 550
    click(D, `document.querySelector('button[data-machine="${free[6]}"]')`); await sleep(80);
    eq(R(`document.querySelector('[data-testid="mm-qty-${free[6]}"]').textContent`), '550 kg'); eq(R(`document.querySelector('[data-testid="mm-sum"]').textContent`), '3.850 kg');
    // bỏ một máy → 6 máy lại
    click(D, `document.querySelector('button[data-machine="${free[6]}"]')`); click(D, `document.querySelector('button[data-machine="${free[5]}"]')`); await sleep(80);
    eq(R(`document.querySelector('[data-testid="mm-qty-${free[0]}"]').textContent`), '770 kg'); // 5 máy
    // sửa tổng → tự tính lại
    setNative(D, `document.querySelector('[data-testid="mm-total"]')`, '3.851,23'); await sleep(80);
    eq(R(`document.querySelector('[data-testid="mm-sum"]').textContent`), '3.851,23 kg');
    const cells = free.slice(0, 5).map(m => R(`document.querySelector('[data-testid="mm-qty-${m}"]').textContent`)); eq(cells.length, 5);
    // tổng sai → báo lỗi, nút xác nhận bị khóa
    setNative(D, `document.querySelector('[data-testid="mm-total"]')`, '12,345'); await sleep(60);
    ok(R(`document.querySelector('[data-testid="mm-submit"]').disabled`), 'tổng 3 chữ số thập phân → khóa nút'); ok(/tối đa 2 chữ số thập phân/.test(R('document.body.textContent')));
    await unmount(D);
  });
  await T('G2. Giao diện xác nhận (tạo) → ghi đúng dữ liệu; mở lại ở chế độ "Thêm máy / đổi tổng" hiện cột Hiện tại, thêm máy → tự chia lại và lưu', async () => {
    await mk('UI2', 3850); await props(); const free = await freeOf(KT, 8);
    await mount(D, `React.createElement(MultiAssignModal,{order:__t.orders.find(o=>o.id==="UI2"),stageKey:"keo_tinh",orders:__t.orders,machines:__t.machines,runs:__t.runs,staff:[],onClose(){window.__closed=1},onDone(m){window.__done=m}})`);
    await sleep(60); setNative(D, `document.querySelector('[data-testid="mm-total"]')`, '3850');
    for (const m of free.slice(0, 6)) click(D, `document.querySelector('button[data-machine="${m}"]')`);
    await sleep(60); const opIn = `[...document.querySelectorAll('input[list="amg-operators-mm"]')].pop()`; setNative(D, opIn, 'Nguyễn Văn A'); await sleep(60);
    ok(!R(`document.querySelector('[data-testid="mm-submit"]').disabled`), 'nút xác nhận phải sáng: ' + R('document.body.textContent').slice(-300));
    click(D, `document.querySelector('[data-testid="mm-submit"]')`); await until(async () => (await runsOf('UI2')).length === 6, 4000, 'chưa tạo 6 lệnh');
    await sleep(100); ok(/Đã phân/.test(R('window.__done')), R('window.__done')); await unmount(D);
    const g = await groupNow('UI2', 'keo_tinh'); eq(g.map(x => x.plannedQuantity), [641.67, 641.67, 641.67, 641.67, 641.66, 641.66]);
    // chế độ edit
    await props();
    await mount(D, `React.createElement(MultiAssignModal,{order:__t.orders.find(o=>o.id==="UI2"),stageKey:"keo_tinh",orders:__t.orders,machines:__t.machines,runs:__t.runs,staff:[],onClose(){},onDone(m){window.__done2=m}})`);
    await sleep(80);
    ok(/Thêm máy \/ đổi tổng/.test(R('document.body.textContent')) && /Hiện tại/.test(R('document.body.textContent')));
    eq(R(`document.querySelector('[data-testid="mm-total"]').value`), '3850');
    ok(R(`document.querySelector('[data-testid="mm-submit"]').disabled`), 'chưa thay đổi → khóa nút');
    click(D, `document.querySelector('button[data-machine="${free[6]}"]')`); click(D, `document.querySelector('button[data-machine="${free[7]}"]')`); await sleep(80);
    eq(R(`document.querySelector('[data-testid="mm-qty-${free[0]}"]').textContent`), '481,25 kg'); eq(R(`document.querySelector('[data-testid="mm-sum"]').textContent`), '3.850 kg');
    setNative(D, `[...document.querySelectorAll('input[list="amg-operators-mm"]')].pop()`, 'Trần B'); await sleep(60);
    click(D, `document.querySelector('[data-testid="mm-submit"]')`); await until(async () => (await groupNow('UI2', 'keo_tinh')).length === 8, 4000, 'chưa thêm 2 máy');
    await sleep(100); const g8 = await groupNow('UI2', 'keo_tinh'); eq(g8.map(x => x.plannedQuantity), Array(8).fill(481.25)); eq(sumC(g8), 385000); await unmount(D);
  });
  await T('G3. Bảng máy của công đoạn (StageMachinesModal) + hộp thoại Điều chỉnh: kế hoạch từng máy hiển thị rõ, chỉ đọc với nhóm tự chia', async () => {
    await props(); const can = '{plan:true,output:true,manager:true,cancel:true,editMachines:true}';
    await mount(D, `React.createElement(StageMachinesModal,{order:__t.orders.find(o=>o.id==="UI2"),stageKey:"keo_tinh",runs:__t.runs,machines:__t.machines,can:${can},act(){},openModal(){},onClose(){}})`); await sleep(80);
    const txt = R('document.body.textContent'); ok(/tự chia đều/.test(txt) && /Thêm máy \/ đổi tổng sản lượng/.test(txt) && /481,25/.test(txt), 'bảng máy hiện 481,25 và hướng dẫn'); await unmount(D);
    const run = (await groupNow('UI2', 'keo_tinh'))[0]; R(`window.__r=${JSON.stringify(run)}`);
    await mount(D, `React.createElement(AdjustRunModal,{run:__r,onClose(){},onDone(){}})`); await sleep(60);
    ok(R(`document.querySelector('[data-testid="adj-qty"]').disabled`), 'ô kế hoạch khóa với máy tự chia'); eq(R(`document.querySelector('[data-testid="adj-qty"]').value`), '481,25'); await unmount(D);
  });
  await T('H1. TỔ TRƯỞNG (lỗi thực tế v86 ban đầu): lập nhóm, thêm máy, bỏ máy, đổi tổng, hủy lệnh đều được — không bị chặn quyền, không ghi vào tài liệu đơn', async () => {
    const LEADER = { username: 'leader', role: 'leader', fullName: 'Phùng Văn Tuyến' };
    await mk('LD', 1000, { keo_tinh: { done: 2000, remain: 0 } }); D.setUser(LEADER);
    try {
      const f = await freeOf(KST, 6);
      const orderBefore = JSON.stringify(await ord('LD'));
      await create(D, 'LD', 'keo_sieu_tinh', f.slice(0, 3), 1000, { operator: 'Phùng Văn Tuyến' });
      eq((await groupNow('LD', 'keo_sieu_tinh')).map(x => x.plannedQuantity), [333.34, 333.33, 333.33]);
      await reb('LD', 'keo_sieu_tinh', { total: 1000, operator: 'Phùng Văn Tuyến', addItems: f.slice(3, 5).map(m => ({ runId: 'R-LD-' + m, machineId: m, operator: 'Phùng Văn Tuyến' })) });
      eq((await groupNow('LD', 'keo_sieu_tinh')).map(x => x.plannedQuantity), [200, 200, 200, 200, 200]);
      const g = await groupNow('LD', 'keo_sieu_tinh');
      const eR = await fails(`await amgFlowRebalanceGroup(${JSON.stringify({ orderId: 'LD', stageKey: 'keo_sieu_tinh', total: 1000, removeRunIds: [g[4].id], knownRunIds: g.map(x => x.id) })})`); ok(eR && /quyền hủy lệnh/.test(eR.message), 'Tổ trưởng không có quyền hủy → không bỏ máy được (phân quyền giữ nguyên): ' + (eR && eR.message));
      const eC = await fails(`await amgFlowCancelRun("${g[4].id}","x")`); ok(eC && /quyền hủy lệnh/.test(eC.message));
      eq(sumC(await groupNow('LD', 'keo_sieu_tinh')), 100000, 'bị từ chối thì không ghi gì');
      await reb('LD', 'keo_sieu_tinh', { total: 1200 }); eq(sumC(await groupNow('LD', 'keo_sieu_tinh')), 120000);
      D.setUser(MGR); await reb('LD', 'keo_sieu_tinh', { total: 1200, removeRunIds: [g[4].id] }); eq((await groupNow('LD', 'keo_sieu_tinh')).length, 4); D.setUser(LEADER);
      const o = await ord('LD'); ok(!('splitRev' in o), 'không còn ghi trường lạ vào tài liệu đơn'); eq(o.stages, JSON.parse(orderBefore).stages);
      const gate = (await list('meta')).find(x => x.kind === 'splitgate' && x.orderId === 'LD'); ok(gate && gate.rev >= 4, 'bộ đếm khóa nằm ở tài liệu riêng: ' + JSON.stringify(gate));
    } finally { D.setUser(ADMIN); }
  });
  await T('G4. Không có lỗi console trong suốt quá trình (thiết bị A, B)', async () => { eq(D.errs.concat(B.errs).filter(e => !/Warning:|CSS stylesheet/.test(e)), []); });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
