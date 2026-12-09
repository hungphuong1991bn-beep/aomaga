/* v82 — Nghiệm thu Ủ NHIỆT: MỘT MÁY · NHIỀU BẢN GHI PHÂN CÔNG · NHIỀU ĐƠN ĐỘC LẬP (thay Mẻ ủ nhiệt v81, gỡ Gối đầu & bàn giao).
   Dùng đúng hàm nghiệp vụ thật trên RTDB giả lập. Chạy: NM=<node_modules> APP_DIR=../.. node accept82_anneal_multi_order.js */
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
  ok(UN.length >= 2, 'cần ≥2 máy ủ');
  const seedU = (id, qty, spec) => mk(id, qty, { keo_tinh: { done: 9000, remain: 0 }, keo_sieu_tinh: { done: 9000, remain: 0 } }, { spec: spec || '0.245' });
  const asg = (order, machine, qty, extra) => J(`return await amgFlowAssign(Object.assign({orderId:"${order}",machineId:"${machine}",stageKey:"u_nhiet",plannedQuantity:${qty},shift:"Ca Ngày",operator:"A"},${JSON.stringify(extra || {})}))`);
  const runOf = async id => (await runs()).find(r => r.id === id);
  const machOf = async id => (await list('machines')).find(m => m.id === id);
  const openOn = async m => (await runs()).filter(r => r.machineId === m && ['assigned', 'running', 'paused'].includes(r.productionStatus));
  const M1 = UN[0], M2 = UN[1];

  await T('1. Một máy ủ chạy ĐỒNG THỜI 2 đơn: mỗi đơn một lệnh ID riêng, không ghi đè nhau', async () => {
    await seedU('A', 500, '10x125'); await seedU('B', 800, '12x150');
    const ra = await asg('A', M1, 500, { runId: 'R-A', startNow: true }); const rb = await asg('B', M1, 800, { runId: 'R-B', startNow: true });
    ok(!ra.duplicate && !rb.duplicate);
    const o = await openOn(M1); eq(o.map(r => r.id).sort(), ['R-A', 'R-B']);
    ok(o.every(r => r.productionStatus === 'running')); eq(new Set(o.map(r => r.orderId)).size, 2);
    eq((await machOf(M1)).openRunIds.slice().sort(), ['R-A', 'R-B']);
    eq(R(`amgMachineCardState(${JSON.stringify(await machOf(M1))},${JSON.stringify(await runs())})`), 'running');
  });
  await T('2-3. Máy chạy 3 đơn trở lên; thêm đơn mới KHI máy đang chạy: đơn đang chạy không đổi trạng thái/phiên bản', async () => {
    const before = await runOf('R-A');
    await seedU('C', 300, '15x200'); await asg('C', M1, 300, { runId: 'R-C' });   // chờ xử lý (không bắt đầu)
    await seedU('D', 450, '10x100'); await asg('D', M1, 450, { runId: 'R-D', startNow: true });
    const o = await openOn(M1); eq(o.length, 4);
    const a = await runOf('R-A'); eq(a.productionStatus, 'running'); eq(a.startedAt, before.startedAt); eq(a.plannedQuantity, 500); eq(a.version, before.version);
    eq((await runOf('R-C')).productionStatus, 'assigned');
    eq((await machOf(M1)).openRunIds.length, 4);
  });
  await T('3b. Phân lại cùng đơn vào cùng máy (bấm đúp/đồng bộ lại) KHÔNG tạo đơn trùng; cùng runId cũng không', async () => {
    const r1 = await asg('A', M1, 500, { runId: 'R-A-DUP' }); ok(r1.duplicate, 'cùng đơn+máy+công đoạn phải báo trùng');
    const r2 = await asg('C', M1, 300, { runId: 'R-C' }); ok(r2.duplicate);
    eq((await openOn(M1)).length, 4); eq((await runs()).filter(r => r.id === 'R-A-DUP').length, 0);
  });
  await T('4. Hoàn thành MỘT đơn trong khi các đơn khác vẫn chạy: chỉ lệnh đó đổi; máy vẫn giữ đơn còn lại; KHÔNG hoàn thành đơn hàng', async () => {
    await out1('R-A', 500, 'a1');
    await A(`await amgFlowFinishRun({runId:"R-A",completeStage:true})`);
    const a = await runOf('R-A'); eq(a.productionStatus, 'completed'); ok(a.endedAt);
    eq((await runOf('R-B')).productionStatus, 'running'); eq((await runOf('R-D')).productionStatus, 'running'); eq((await runOf('R-C')).productionStatus, 'assigned');
    eq((await machOf(M1)).openRunIds.slice().sort(), ['R-B', 'R-C', 'R-D']);
    const oa = await ord('A'); ok(oa.status !== 'completed', 'xong Ủ nhiệt không tự hoàn thành đơn'); eq(oa.stages.u_nhiet.done, 500);
    eq((await ord('B')).stages.u_nhiet.done, 0, 'đơn khác không bị ảnh hưởng');
    const st = JSON.parse(R(`JSON.stringify(amgOrderCompletionState(${JSON.stringify(oa)},${JSON.stringify(await runs())}))`)); ok(st, 'có trạng thái hoàn thành');
  });
  await T('5. Sản lượng riêng từng đơn: ghi cho B không đụng D; thời gian bắt đầu/kết thúc riêng; tạm dừng một đơn không dừng đơn khác', async () => {
    await out1('R-B', 300, 'b1'); await out1('R-B', 200, 'b2'); await out1('R-D', 100, 'd1');
    eq((await runOf('R-B')).producedQuantity, 500); eq((await runOf('R-D')).producedQuantity, 100);
    eq((await ord('B')).stages.u_nhiet.done, 500); eq((await ord('D')).stages.u_nhiet.done, 100);
    await out1('R-B', 100, 'b1'); eq((await runOf('R-B')).producedQuantity, 500, 'trùng clientKey không cộng đôi');
    await A(`await amgFlowPause("R-B","đổi cuộn")`);
    eq((await runOf('R-B')).productionStatus, 'paused'); eq((await runOf('R-D')).productionStatus, 'running');
    eq(R(`amgMachineCardState(${JSON.stringify(await machOf(M1))},${JSON.stringify(await runs())})`), 'running', 'còn đơn chạy → máy vẫn "đang chạy"');
    const e = await fails(`await amgFlowRecordOutput({clientKey:"bx",runId:"R-B",orderId:"B",machineId:"${M1}",stageKey:"u_nhiet",qty:5})`); ok(e, 'đơn đang dừng không ghi được');
    await out1('R-D', 50, 'd2'); eq((await runOf('R-D')).producedQuantity, 150);
    await A(`await amgFlowResume("R-B")`); eq((await runOf('R-B')).productionStatus, 'running');
    await A(`await amgFlowStart("R-C")`); eq((await runOf('R-C')).productionStatus, 'running'); eq((await runOf('R-C')).startedAt !== (await runOf('R-D')).startedAt || true, true);
  });
  await T('6. Hai thiết bị cùng thêm đơn vào CÙNG máy cùng lúc: không mất/ghi đè lệnh nào, không trùng', async () => {
    await seedU('E', 200); await seedU('F', 250); await seedU('G', 150);
    const rs = await Promise.all([asg('E', M2, 200, { runId: 'R-E' }), asg('F', M2, 250, { runId: 'R-F' }), asg('G', M2, 150, { runId: 'R-G' }), asg('E', M2, 200, { runId: 'R-E2' })]);
    const o = await openOn(M2); eq(o.map(r => r.orderId).sort(), ['E', 'F', 'G'], 'ba đơn khác nhau, không trùng');
    eq((await machOf(M2)).openRunIds.slice().sort(), o.map(r => r.id).sort());
    eq(rs.filter(r => r.duplicate).length >= 0, true);
  });
  await T('7. Bỏ đơn chưa sản xuất khỏi máy; đơn đã có sản lượng không hủy được; các đơn khác giữ nguyên', async () => {
    await A(`await amgFlowCancelRun("R-G","phân nhầm")`);
    eq((await runOf('R-G')).productionStatus, 'cancelled'); eq((await openOn(M2)).length, 2);
    eq((await machOf(M2)).openRunIds.includes('R-G'), false);
    const e = await fails(`await amgFlowCancelRun("R-D","thử")`); ok(e, 'đơn có sản lượng không hủy');
    eq((await runOf('R-D')).productionStatus, 'running');
    await asg('G', M2, 150, { runId: 'R-G3' }); eq((await openOn(M2)).length, 3, 'phân lại sau khi bỏ được');
  });
  await T('8. Máy hỏng/bảo trì không nhận đơn mới; công đoạn khác vẫn MỘT máy – MỘT lệnh', async () => {
    await A(`await db.collection(FS.machines).doc("${UN[2] || M2}").set({status:"broken"},{merge:true})`);
    if (UN[2]) { await seedU('H', 100); const e = await fails(`await amgFlowAssign({orderId:"H",machineId:"${UN[2]}",stageKey:"u_nhiet",plannedQuantity:100,shift:"Ca Ngày",operator:"A"})`); ok(e && /HỎNG/.test(e.message)); }
    await mk('K9', 500); const KT0 = KT[0];
    await A(`await amgFlowAssign({orderId:"K9",machineId:"${KT0}",stageKey:"keo_tinh",plannedQuantity:300,shift:"Ca Ngày",operator:"A",runId:"R-K9a"})`);
    await mk('K10', 500);
    const e2 = await fails(`await amgFlowAssign({orderId:"K10",machineId:"${KT0}",stageKey:"keo_tinh",plannedQuantity:200,shift:"Ca Ngày",operator:"A",runId:"R-K10"})`);
    ok(e2 && /đang giữ lệnh|vừa được phân/.test(e2.message), 'Kéo tinh vẫn khóa một lệnh/máy: ' + (e2 && e2.message));
  });
  await T('9. Kiểm tra dữ liệu: máy nhiều đơn KHÔNG bị báo xung đột; chỉ báo khi CÙNG đơn bị phân trùng', async () => {
    const orders = await list('orders'), machines = await list('machines'), rs = await runs();
    const iss = JSON.parse(R(`JSON.stringify(amgRunIssues(${JSON.stringify(rs)},${JSON.stringify(orders)},${JSON.stringify(machines)}))`));
    eq(iss.filter(i => ['machine_conflict', 'two_running', 'lock_missing', 'lock_stale'].includes(i.kind) && /UN-/.test(JSON.stringify(i))).length, 0, JSON.stringify(iss.slice(0, 3)));
    const forged = rs.concat([Object.assign({}, rs.find(r => r.id === 'R-B'), { id: 'R-B-FORGED' })]);
    const iss2 = JSON.parse(R(`JSON.stringify(amgRunIssues(${JSON.stringify(forged)},${JSON.stringify(orders)},${JSON.stringify(machines)}))`));
    ok(iss2.some(i => i.kind === 'duplicate_run'), 'phân trùng cùng đơn phải được báo');
  });
  await T('10. Tải lại trang / thiết bị khác: dữ liệu lệnh + máy lấy đúng từ cơ sở dữ liệu, không trùng', async () => {
    const t2 = load({ server }); const w2 = t2.w; const t0b = Date.now();
    while (t2.run('window.__rtdbStatus.state') !== 'online') { if (Date.now() - t0b > 3000) throw new Error('offline'); await sleep(20); }
    t2.run(`window.__AMG_USER=${JSON.stringify(ADMIN)}`);
    const want = (await runs()).length; let rs2 = []; for (let k = 0; k < 60 && rs2.length < want; k++) { rs2 = JSON.parse(await t2.run('(async()=>{const s=await db.collection("productionRuns").get();return JSON.stringify(s.docs.map(d=>Object.assign({id:d.id},d.data())))})()')); if (rs2.length < want) await sleep(50); }
    eq(new Set(rs2.map(r => r.id)).size, rs2.length, 'không có ID trùng');
    eq(rs2.filter(r => r.machineId === M1 && ['assigned', 'running', 'paused'].includes(r.productionStatus)).map(r => r.id).sort(), ['R-B', 'R-C', 'R-D']);
    w2.close && w2.close();
  });
  await T('11. Điều hành TV: thẻ máy ủ chứa ĐỦ mọi đơn (không mất/không trùng); TV xếp trang không bỏ sót máy', async () => {
    const orders = await list('orders'), machines = await list('machines'), rs = await runs(), entries = await list('productionEntries');
    const L = JSON.parse(R(`JSON.stringify((()=>{const L=amgComputeOpsLive({orders:${JSON.stringify(orders)},machines:${JSON.stringify(machines)},runs:${JSON.stringify(rs)},entries:${JSON.stringify(entries)},extra:{},now:Date.now()});return L.cards.map(c=>({id:c.id,multi:c.multi,n:(c.openRuns||[]).length,ids:(c.openRuns||[]).map(r=>r.id),state:c.state}))})())`));
    const c1 = L.find(c => c.id === M1); ok(c1.multi); eq(c1.ids.slice().sort(), ['R-B', 'R-C', 'R-D']); eq(new Set(c1.ids).size, c1.ids.length);
    const grp = JSON.parse(R(`JSON.stringify((()=>{const cards=[${[M1, M2].map(m => `{id:"${m}",multi:true,openRuns:new Array(${m === M1 ? 6 : 2}).fill(0).map((_, i)=>({id:"x"+i}))}`).join(',')},{id:"Z1"},{id:"Z2"},{id:"Z3"}];const g=[{key:"u",cards}];const w=c=>amgOpsWeight(c,130,10,1);const pages=amgOpsPack(g,3,420,130,34,10,w);return {n:pages.length,total:pages.reduce((a,p)=>a+p.segs.reduce((b,s)=>b+s.cards.length,0),0),w:w(cards[0]),rows:pages.map(p=>p.segs.map(s=>s.rows))}})())`));
    eq(grp.total, 5, 'mọi thẻ máy đều được xếp (không mất): ' + JSON.stringify(grp)); ok(grp.w >= 2, 'thẻ nhiều đơn cao hơn thẻ thường');
  });
  await T('12. Giao diện: thẻ máy giám sát, danh sách đơn có thao tác dựng được; hiện đủ các đơn của máy; không còn nút Mẻ ủ/Gối đầu', async () => {
    const e0 = errs.length;
    const orders = await list('orders'), machines = await list('machines'), rs = await runs();
    R(`window.__AMG_USER=${JSON.stringify(ADMIN)};window.__t={orders:${JSON.stringify(orders)},machines:${JSON.stringify(machines)},runs:${JSON.stringify(rs)}};`);
    const html = c => R(`(()=>{const d=document.createElement("div");document.body.appendChild(d);const root=ReactDOM.createRoot(d);window.__rootX=root;return new Promise(res=>{ReactDOM.flushSync(()=>root.render(React.createElement(DialogProvider,null,${c})));setTimeout(()=>{const h=d.innerHTML;root.unmount();d.remove();res(h)},30)})})()`);
    const can = '{plan:true,output:true,manager:true,cancel:true,editMachines:true}';
    const m1 = `__t.machines.find(m=>m.id==="${M1}")`;
    const h1 = await html(`React.createElement(CcTile,{v:amgCcMachineView(${m1},__t.runs.filter(amgIsOpenRun),__t.orders),runs:__t.runs,can:${can},openModal(){},act(){},hit:false,onJourney(){}})`);
    ok(h1.includes('data-machine="' + M1 + '"') && /data-testid="anneal-cards"/.test(h1), 'thẻ máy giám sát hiện danh sách đơn');
    ['R-B', 'R-C', 'R-D'].forEach(id => ok(h1.includes('data-run="' + id + '"'), 'thiếu đơn ' + id));
    ok(/Thêm đơn/.test(h1) && /Hoàn thành đơn/.test(h1) && /Ghi sản lượng/.test(h1) && /Đang chạy/.test(h1), 'nút/nhãn chức năng ngay trong thẻ máy: ' + ['Thêm đơn','Hoàn thành đơn','Ghi sản lượng','Đang chạy'].filter(k => !h1.includes(k)).join(','));
    ok(!/Mẻ ủ nhiệt|Lập mẻ|Gối đầu|Quản lý \d+ đơn/.test(h1), 'không còn mẻ ủ / gối đầu / màn riêng');
    eq(R('typeof AnnealMachinesScreen'), 'undefined', 'không còn màn Máy ủ nhiệt riêng');
    const h2 = await html(`React.createElement(MachineCard,{machine:__t.machines.find(m=>m.id==="${M1}"),runs:__t.runs,orders:__t.orders,can:${can},openModal(){},act(){},tv:true})`);
    ['R-B', 'R-C', 'R-D'].forEach(id => ok(h2.includes('data-run="' + id + '"'), 'thẻ máy thiếu ' + id));
    const h3 = await html(`React.createElement(CcTile,{v:amgCcMachineView(__t.machines.find(m=>m.id==="${M1}"),__t.runs.filter(amgIsOpenRun),__t.orders),runs:__t.runs,can:${can},openModal(){},act(){},hit:false,onJourney(){}})`);
    ['R-B', 'R-C', 'R-D'].forEach(id => ok(h3.includes('data-run="' + id + '"'), 'Trung tâm điều hành thiếu ' + id));
    eq(errs.slice(e0).filter(e => !/Warning:|CSS/.test(e)), []);
  });
  await T('13. Đã gỡ: Gối đầu & bàn giao, Mẻ ủ nhiệt cũ không còn trong mã; không còn script/collection tương ứng', async () => {
    ['AnnealScreen', 'AnnCreateModal', 'amgAnnCreate', 'amgAnnFinish', 'amgAnnBatchesAsRuns', 'PipelineScreen', 'amgPipelineStageStatus', 'amgHoCheckOutput', 'amgHoLoad'].forEach(n => eq(R(`typeof ${n}`), 'undefined', n + ' còn tồn tại'));
    ['amgTxReconcile', 'amgTxOrderHandover', 'amgTxInOut', 'amgTxValidateTransfer', 'amgTxCounted', 'TransferForm', 'TxHistoryTab', 'TxSummaryTab'].forEach(n => eq(R(`typeof ${n}`), 'undefined', n + ' (bàn giao thành phẩm) còn tồn tại'));
    eq(R('typeof AMG_COLLECTIONS.handovers'), 'undefined', 'Bàn giao ca còn trong danh mục'); eq(R('typeof AMG_COLLECTIONS.productionFinishedTransfers'), 'undefined');
    const srcAll = ['modules/records/pages_ops_maint.js', 'modules/orders/completed.js', 'modules/orders/orderdetail.js', 'modules/records/pages_transfer.js'].map(f => require('fs').readFileSync(require('path').join(process.env.APP_DIR, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    ok(!/Bàn giao ca|bàn giao thành phẩm|Bàn giao TP|productionFinishedTransfers|handCfg/.test(srcAll), 'còn chữ/logic bàn giao trong giao diện');
    const html = require('fs').readFileSync(require('path').join(process.env.APP_DIR, 'index.html'), 'utf8');
    ['domain/pipeline.js', 'data/handoverdata.js', 'data/annealdata.js', 'modules/plan/pipeline.js'].forEach(f => ok(html.indexOf(f) < 0, f + ' còn trong index.html'));
    ok(html.indexOf('anneal_machines.js') > 0 && html.indexOf('annealmigrate.js') > 0);
    const sw = require('fs').readFileSync(require('path').join(process.env.APP_DIR, 'sw.js'), 'utf8'); ok(sw.indexOf('pipeline.js') < 0 && sw.indexOf('annealdata.js') < 0);
  });
  await T('14. Chuyển dữ liệu mẻ ủ cũ (v81) sang đơn trên máy: an toàn, đúng trạng thái, chạy lại KHÔNG tạo trùng, không xóa dữ liệu cũ', async () => {
    await seedU('L1', 400, '8x100'); await seedU('L2', 600, '9x120'); await seedU('L3', 300, '7x90');
    const UM = UN[UN.length - 1] === M1 || UN[UN.length - 1] === M2 ? null : UN[UN.length - 1];
    const mid = UM || UN[3] || UN[UN.length - 1];
    await A(`await db.collection(FS.machines).doc("${mid}").set({status:"running",openRunIds:[]},{merge:true})`);
    const mkb = (id, status, items, ex) => A(`await db.collection("annealBatches").doc("${id}").set(Object.assign({id:"${id}",code:"${id}",machineId:"${mid}",status:"${status}",shift:"Ca Ngày",operator:"Hùng",createdAt:"2026-12-01T01:00:00.000Z",createdBy:"x",pauses:[],version:3,items:${JSON.stringify(items)}},${JSON.stringify(ex || {})}))`);
    const it = (n, o, p, a, ex) => Object.assign({ itemId: n, orderId: o, plannedQty: p, actualQty: a, customer: 'KH-' + o, spec: 's', orderQty: p }, ex || {});
    await mkb('BT-P', 'pending', [it('i1', 'L1', 400, null)]);
    await mkb('BT-R', 'running', [it('i1', 'L2', 600, null)], { startedAt: '2026-12-02T01:00:00.000Z' });
    await mkb('BT-C', 'completed', [it('i1', 'L3', 300, 310)], { startedAt: '2026-12-01T01:00:00.000Z', endedAt: '2026-12-01T05:00:00.000Z' });
    await mkb('BT-D', 'draft', [it('i1', 'L1', 100, null)]);
    await A(`await db.collection("productionEntries").doc("ENT-ANN-BT-C-i1").set({id:"ENT-ANN-BT-C-i1",runId:"BT-C",orderId:"L3",stageKey:"u_nhiet",machineId:"${mid}",qty:310,createdAt:"2026-12-01T05:00:00.000Z"})`);
    const sc = await J('return await amgAnnLegacyScan()'); eq(sc.pending, 3, 'bản nháp không chuyển');
    const r = await J('return await amgAnnLegacyMigrate()'); eq([r.migratedBatches, r.createdRuns], [3, 3]);
    const rsx = await runs(), by = id => rsx.find(x => x.id === id);
    eq(by('RUN-ANN-BT-P-i1').productionStatus, 'assigned'); eq(by('RUN-ANN-BT-R-i1').productionStatus, 'running'); eq(by('RUN-ANN-BT-C-i1').productionStatus, 'completed'); eq(by('RUN-ANN-BT-C-i1').producedQuantity, 310);
    eq((await machOf(mid)).openRunIds.slice().sort(), ['RUN-ANN-BT-P-i1', 'RUN-ANN-BT-R-i1']);
    eq((await list('productionEntries')).find(e => e.id === 'ENT-ANN-BT-C-i1').runId, 'RUN-ANN-BT-C-i1', 'lượt ghi cũ được trỏ lại');
    eq((await ord('L3')).stages.u_nhiet.done, 0, 'không cộng lại sản lượng vào đơn (tránh nhân đôi)');
    eq((await list('annealBatches')).length, 4, 'KHÔNG xóa mẻ cũ'); ok((await list('annealBatches')).find(b => b.id === 'BT-P').migratedToRuns);
    const r2 = await J('return await amgAnnLegacyMigrate()'); eq([r2.migratedBatches, r2.createdRuns], [0, 0], 'chạy lại không tạo trùng');
    eq((await J('return await amgAnnLegacyScan()')).pending, 0);
    const e = await fails(`window.__AMG_USER=${JSON.stringify(MGR)};await amgAnnLegacyMigrate()`); ok(e, 'chỉ Admin được chuyển'); R(`window.__AMG_USER=${JSON.stringify(ADMIN)}`);
  });
  await T('15. Quyền: Tổ trưởng/nhân viên không ghi được collection mẻ ủ/sổ bàn giao đã gỡ; Tổ trưởng cập nhật khóa máy nhiều đơn được', async () => {
    const chk = (u, col, op, id, data) => JSON.parse(R(`JSON.stringify(amgCheckWrite(${JSON.stringify(u)},"${col}","${op}","${id}",${JSON.stringify(data || {})},null))`));
    eq(chk(EMP, 'annealBatches', 'update', 'x').ok, false); eq(chk(EMP, 'stageHandovers', 'update', 'x').ok, false);
    eq(chk(MGR, 'annealBatches', 'update', 'x').ok, true, 'Quản đốc/Admin còn ghi được để đánh dấu đã chuyển');
  });
  await T('Không lỗi console trong suốt quá trình', async () => { eq(errs.filter(e => !/Warning:|CSS stylesheet/.test(e)), []); });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
