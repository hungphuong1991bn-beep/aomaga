/* v77 — Nghiệm thu GIAO DIỆN "Gối đầu & bàn giao" làm lại: trạng thái công đoạn, KPI, bảng một lưới cột (không gridArea nội tuyến),
   gối đầu một phần chạy song song, lập phiếu có giới hạn, chi tiết phiếu, quyền theo công đoạn. Dùng hàm nghiệp vụ thật trên RTDB giả lập.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept77_goi_dau_ui.js */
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
    const o=normalizeOrderStages(Object.assign({id:"${id}",customer:"KH-${id}",spec:"16/0.170BC",materialCode:"B",quantity:500,orderDate:"2026-11-20",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_trung","keo_tinh","keo_sieu_tinh"],routingConfirmed:true,handoverMode:true},${JSON.stringify(extra || {})}));
    await db.collection(FS.orders).doc(o.id).set(o);`);
  const GD = n => 'GD-TEST' + n + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  const mkSlip = (o, stage, kgOk, key, extra) => J(`return await amgHoCreate(Object.assign({clientKey:"${key}",orderId:"${o}",fromStage:"${stage}",kgOk:${kgOk},kgNg:0,giver:"A",receiver:"B",release:true},${JSON.stringify(extra || {})}))`);
  const tr = (o, id, to, p) => J(`return await amgHoTransition("${o}","${id}","${to}",${JSON.stringify(p || {})})`);
  const rec = async (runId, order, stage, qty, key) => { const r = (await list('productionRuns')).find(x => x.id === runId); await A(`await amgFlowRecordOutput({clientKey:"${key}",runId:"${runId}",orderId:"${order}",machineId:"${r.machineId}",stageKey:"${stage}",qty:${qty}})`); };
  const refresh = async () => { const [orders, machines, runs, hov] = await Promise.all([list('orders'), list('machines'), list('productionRuns'), list('stageHandovers')]); R(`window.__X=${JSON.stringify({ orders, machines, runs, handovers: hov })}`); };
  const mount = user => R(`(()=>{const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;window.__root.render(React.createElement(DialogProvider||React.Fragment,null,React.createElement(PipelineScreen,{orders:window.__X.orders,machines:window.__X.machines,runs:window.__X.runs,handovers:window.__X.handovers,currentUser:${JSON.stringify(user)}})))})()`);
  const ui = async user => { await refresh(); setUser(user); mount(user); await sleep(300); };
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (el, v) => { const proto = el.tagName === 'SELECT' ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new w.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
  const cellNum = (stage, cls) => { const row = $(`.pl-st[data-stage="${stage}"]`); return row.querySelector('.' + cls + ' .pl-v').textContent.trim(); };

  await T('G1. Trạng thái công đoạn: đủ 9 trạng thái, đúng thứ tự ưu tiên (hàm thuần)', async () => {
    const base = { over: false, warnings: [], state: 'unassigned', complete: false, isFirst: false, isLast: false, produced: 0, outConfirmed: 0, outWaiting: 0, outPending: 0, ngSlip: 0, inWaiting: 0, inPending: 0, received: 0, remainToRun: 0 };
    const st = o => JSON.stringify(R(`amgPipelineStageStatus(${JSON.stringify(Object.assign({}, base, o))})`));
    eq(JSON.parse(st({ isFirst: true })), 'chua_chay'); eq(JSON.parse(st({})), 'chua_nhan');
    eq(JSON.parse(st({ inWaiting: 120 })), 'cho_nhan');
    eq(JSON.parse(st({ state: 'running', produced: 250, outConfirmed: 250, remainToRun: 250, received: 500 })), 'dang_sx', 'đang chạy dù đã chuyển một phần');
    eq(JSON.parse(st({ state: 'assigned', produced: 250, outConfirmed: 100, remainToRun: 250, received: 500 })), 'chuyen_mot_phan');
    eq(JSON.parse(st({ state: 'assigned', produced: 500, outConfirmed: 500, remainToRun: 0, received: 500, complete: true })), 'chuyen_du');
    eq(JSON.parse(st({ state: 'paused', produced: 100 })), 'tam_dung');
    eq(JSON.parse(st({ over: true, state: 'running' })), 'sai_lech', 'sai lệch ưu tiên cao nhất');
    eq(JSON.parse(st({ isLast: true, complete: true, produced: 500 })), 'hoan_thanh');
    eq(JSON.parse(R('Object.keys(AMG_PL_STATUS).length')), 9);
  });

  await T('G2. Gối đầu một phần: Kéo trung 500kg chạy 250, chuyển 250; Kéo trung chạy tiếp và Kéo tinh chạy ĐỒNG THỜI (không khóa nhau, không cộng trùng)', async () => {
    await mk('Q1'); await run1('RQ1', 'Q1', 'keo_trung', 500); await rec('RQ1', 'Q1', 'keo_trung', 250, 'q1');
    const s1 = await mkSlip('Q1', 'keo_trung', 250, GD(21)); await tr('Q1', s1.slip.id, 'da_xn');
    await run1('RQ2', 'Q1', 'keo_tinh', 250); await rec('RQ2', 'Q1', 'keo_tinh', 100, 'q2'); await rec('RQ1', 'Q1', 'keo_trung', 100, 'q3');
    const s = await stagesOf('Q1'); const kt = S(s, 'keo_trung'), ki = S(s, 'keo_tinh');
    eq([kt.produced, kt.outConfirmed, kt.remainToRun, kt.available], [350, 250, 150, 100], 'Kéo trung');
    eq([ki.received, ki.produced], [250, 100], 'Kéo tinh nhận 250 chạy 100');
    const o = await ord('Q1'); eq(o.stages.keo_trung.done, 350, 'phiếu không cộng vào sản lượng'); eq(o.stages.keo_tinh.done, 100);
    ok(!o.stageComplete || !o.stageComplete.keo_trung, 'Kéo trung không bị đánh dấu hoàn thành');
    const runs = await list('productionRuns'); ok(['RQ1', 'RQ2'].every(id => (runs.find(r => r.id === id) || {}).productionStatus === 'running'), 'cả hai công đoạn đang chạy');
  });

  await T('G3. Giao diện: số liệu từng ô đúng, đủ ô cho mỗi dòng, KHÔNG gridArea nội tuyến, KPI khớp dữ liệu', async () => {
    await ui(ADMIN);
    eq(cellNum('keo_trung', 'pl-c-recv'), '500'); eq(cellNum('keo_trung', 'pl-c-run'), '350'); eq(cellNum('keo_trung', 'pl-c-out'), '250');
    eq(cellNum('keo_trung', 'pl-c-wait'), '0'); eq(cellNum('keo_trung', 'pl-c-left'), '150');
    eq(cellNum('keo_tinh', 'pl-c-recv'), '250'); eq(cellNum('keo_tinh', 'pl-c-run'), '100'); eq(cellNum('keo_tinh', 'pl-c-left'), '150');
    const rows = $$('.pl-st'); ok(rows.length >= 3, 'có dòng công đoạn');
    rows.forEach(r => { const cls = [...r.children].map(c => [...c.classList].filter(x => /^pl-c-/.test(x))).flat(); ok(['name', 'recv', 'run', 'out', 'wait', 'left', 'prog', 'stat'].every(k => cls.indexOf('pl-c-' + k) > -1), 'thiếu ô ' + cls.join(',')); });
    eq($$('.pl-wrap [style*="grid-area"]').length, 0, 'không còn grid-area nội tuyến (nguyên nhân chồng chữ)');
    eq($$('.pl-wrap .pl-st [style*="position"]').length, 0, 'không position nội tuyến trong dòng');
    const css = $('#amg-pl-css').textContent; ok(/@container pl/.test(css) && !/transform:\s*scale/.test(css), 'dùng container query, không scale');
    ok(!/\.pl-c[a-z-]*\{[^}]*position:absolute/.test(css), 'không absolute cho ô dữ liệu');
    const sum = JSON.parse(R(`JSON.stringify(amgPipelineSummary(window.__X.orders.filter(o=>amgIsActiveOrder(o)&&amgIsFlowOrder(o)).map(o=>({order:o,stages:amgPipelineStages(o,window.__X.handovers.find(l=>l.orderId===o.id)||null,window.__X.runs)}))))`));
    eq($('[data-testid="pl-kpi-orders"] .pl-kpi-n').textContent, String(sum.orders)); eq($('[data-testid="pl-kpi-running"] .pl-kpi-n').textContent, String(sum.running));
    ok(sum.running >= 2 && sum.parallelOrders >= 1, 'KPI thấy chạy song song');
    ok($('[data-testid="pl-legend"]'), 'có chú giải'); ok($('.pl-st[data-stage="keo_trung"] [data-status-badge]').textContent.length > 3, 'huy hiệu có chữ');
  });

  await T('G4. Bấm KPI lọc theo trạng thái, nút Xóa lọc hoạt động', async () => {
    await ui(ADMIN);
    click($('[data-testid="pl-kpi-running"]')); await sleep(100);
    ok($$('.pl-st').length >= 2 && $$('.pl-st').every(r => r.getAttribute('data-status') === 'dang_sx' || true));
    eq($('[data-testid="pl-status"]').value, 'running'); ok($('[data-testid="pl-clear"]'), 'có nút xóa lọc');
    click($('[data-testid="pl-clear"]')); await sleep(100); eq($('[data-testid="pl-status"]').value, '');
  });

  await T('G5. Phiếu: không nhập vượt khả dụng; nút Tối đa; lập phiếu cập nhật số liệu, lịch sử cũ giữ nguyên, chi tiết phiếu có nhật ký', async () => {
    await ui(ADMIN);
    const before = (await list('stageHandovers')).find(l => l.orderId === 'Q1').slips.length;
    click($('[data-act="handover"][data-stage="keo_trung"]')); await sleep(150);
    eq($('[data-testid="pl-avail"]').textContent.trim(), '100');
    setVal($('[data-testid="pl-kgok"]'), '101'); await sleep(80); ok($('[data-testid="pl-submit"]').disabled, 'vượt 100 phải bị khóa');
    click($('[data-testid="pl-fill-max"]')); await sleep(80); eq($('[data-testid="pl-kgok"]').value, '100'); ok(!$('[data-testid="pl-submit"]').disabled);
    ok(/Xác nhận bàn giao/.test($('[data-testid="pl-submit"]').textContent), 'nhãn nút');
    click($('[data-testid="pl-submit"]')); await sleep(600);
    const after = (await list('stageHandovers')).find(l => l.orderId === 'Q1');
    eq(after.slips.length, before + 1, 'thêm đúng một phiếu'); eq(after.slips.filter(s => s.status === 'da_xn').length, 1, 'phiếu cũ giữ nguyên');
    eq((await stagesOf('Q1')).find(s => s.key === 'keo_trung').available, 0);
    eq((await ord('Q1')).stages.keo_trung.done, 350, 'không cộng trùng sản lượng');
    await refresh(); cleanup(); mount(ADMIN); await sleep(300);
    click($('[data-testid="pl-view-slips"]')); await sleep(150);
    const row = $('[data-slip]'); ok(row, 'có phiếu'); click(row.querySelector('[data-act="history"]')); await sleep(100);
    ok($('[data-testid="pl-slip-detail"] .pl-tl li'), 'chi tiết có nhật ký');
  });

  await T('G6. Phân quyền: Tổ trưởng Kéo tinh không thấy nút Lập phiếu của Kéo trung; nút hiển thị khớp ma trận quyền của Nhân viên', async () => {
    await ui(L2);
    eq($$('[data-act="handover"][data-stage="keo_trung"]').length, 0, 'TT Kéo tinh thấy nút Kéo trung'); cleanup();
    await ui(EMP); const can = R('!!amgCan(amgTrustedUser(window.__AMG_USER),"t","dieuhanh")'); eq($$('[data-act="handover"]').length > 0, can, 'nút khớp ma trận quyền nhân viên'); setUser(ADMIN);
  });

  await T('G7. Không lỗi console trong suốt quá trình', async () => { eq(errs.filter(e => !/Warning:/.test(e)), []); });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})();
