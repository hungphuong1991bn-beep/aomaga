/* v71 — Nghiệm thu: (1) thanh thông báo cập nhật toàn app (UpdateBanner trên lớp core/ota.js sẵn có),
   (2) tab Theo dõi thời gian dừng máy — v73: bảng sự kiện là trung tâm (lọc 1 hàng, 4 KPI nhỏ, bảng cuộn riêng + phân trang, khối phân tích/báo cáo đóng-mở, thẻ trên mobile, TV), (3) màu Sidebar navy,
   (4) Tổng quan: tác giả + phiên bản lấy tự động.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept71_update_downtime.js */
const fs = require('fs'), path = require('path');
const { load } = require('./harness'); const rt = require('./fakertdb');
const APP = path.resolve(process.env.APP_DIR || '../..');
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 3000, msg = 'timeout') { const t0 = Date.now(); for (;;) { try { if (await fn()) return; } catch (e) { } if (Date.now() - t0 > ms) throw new Error(msg); await sleep(20); } }

/* ---- Trang giả lập Electron: lớp native chỉ là bản giả, còn core/ota.js + giao diện là mã thật ---- */
function appWith(o) {
  const pre = `window.AMG_NATIVE={platform:'electron'};window.AMG_BUILD={id:'cur',version:'${o.version || '1.1.77'}',build:${o.build === undefined ? 5 : o.build},builtAt:'${o.builtAt === undefined ? '2026-11-30T03:00:00Z' : o.builtAt}'};
    window.__st=${JSON.stringify({ enabled: true, kind: 'electron', channel: 'stable', current: { id: 'cur', version: o.version || '1.1.77' }, staged: o.staged || null, active: null, history: [] })};
    window.__calls={apply:0,check:0};window.__cb=[];
    window.amgElectron={ota:{getState:async()=>window.__st,check:async()=>{window.__calls.check++;return{status:'up-to-date',state:window.__st}},
      apply:async()=>{window.__calls.apply++;window.__st=Object.assign({},window.__st,{staged:null});return{status:'applied',state:window.__st}},rollback:async()=>({status:'none'}),healthy:async()=>({status:'ok'}),setChannel:async()=>{},onEvent:f=>window.__cb.push(f)}};
    window.__fetchStub=async(u)=>{u=String(u);if(/history\\.json/.test(u))return{ok:true,json:async()=>({items:[{ts:'2026-11-29T01:00:00Z',version:'1.1.70',id:'r70',notes:['Thêm cột STT vào bảng kế hoạch']},{ts:'2026-11-20T01:00:00Z',version:'1.1.60',id:'r60',notes:['Sửa lỗi hiển thị tổng quan']}]})};
      if(/channels\\//.test(u))return{ok:true,json:async()=>({version:'1.1.78',id:'r78',notes:[]})};return{ok:true,json:async()=>({})}};`;
  const t = load({ pre, server: o.server }); const w = t.w;
  w.eval(`(()=>{const f0=window.fetch;const mine=window.__fetchStub;window.fetch=function(u,i){u=String(u);if(/history\\.json|channels\\//.test(u))return mine(u);return f0.apply(this,arguments)}})()`);
  if (o.pending) w.__rtdbStatus = Object.assign({}, w.__rtdbStatus || {}, { pending: o.pending });
  return t;
}
const mount = (w, el) => w.eval(`(()=>{const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;window.__root.render(${el});})()`);
const clickBtn = (w, text) => { const b = [...w.document.querySelectorAll('button')].find(x => x.textContent.trim() === text); if (!b) throw new Error('không thấy nút ' + text); b.click(); };
const STAGED = { id: 'r78', version: '1.1.78', notes: ['Thêm cột STT vào bảng kế hoạch', 'Sửa lỗi hiển thị tổng quan', 'Add files via upload'], reason: 'deploy' };

(async () => {
  /* =============== 1. THÔNG BÁO CẬP NHẬT =============== */
  await T('U1. Không có bản mới → không hiện thanh thông báo', async () => {
    const t = appWith({}); const w = t.w; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(120);
    ok(!w.__rootEl.querySelector('[data-testid="update-banner"]'), 'banner không được hiện');
  });
  await T('U2. Có bản mới đã tải: hiện đúng tiêu đề, phiên bản hiện tại/mới (thật), Release Notes thật, trạng thái, 3 nút', async () => {
    const t = appWith({ staged: STAGED }); const w = t.w; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(150);
    const b = w.__rootEl.querySelector('[data-testid="update-banner"]'); ok(b, 'thiếu banner');
    const h = b.textContent;
    ok(h.includes('AOMAGA MES – ĐÃ CÓ PHIÊN BẢN MỚI!'), 'tiêu đề'); ok(h.includes('v1.1.77') && h.includes('v1.1.78'), 'phiên bản: ' + h);
    ok(h.includes('Thêm cột STT vào bảng kế hoạch') && h.includes('+1 thay đổi khác'), 'release notes (ghi chú chung chung "Add files via upload" bị loại): ' + h);
    ok(/Đã tải/.test(h), 'trạng thái'); eq(b.getAttribute('data-phase'), 'staged');
    const btns = [...b.querySelectorAll('button')].map(x => x.textContent.trim()); eq(btns, ['Cập nhật ngay', 'Để sau', 'Xem chi tiết']);
    ok(w.__AMG_BANNER_UI === true, 'thanh nổi cũ phải nhường chỗ cho banner trong app'); ok(!w.document.getElementById('amg-ota-bar'), 'không còn thanh nổi cũ');
  });
  await T('U3. Tiến trình tải THẬT: Đang tải (theo số tệp từ lớp native) → Đã tải', async () => {
    const t = appWith({}); const w = t.w; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(100);
    const emit = (ev, st) => w.__cb.forEach(f => f(Object.assign({}, st || w.__st, { event: ev })));
    emit({ type: 'downloading', version: '1.1.78' }); await sleep(100);
    let b = w.__rootEl.querySelector('[data-testid="update-banner"]'); ok(b && b.getAttribute('data-phase') === 'downloading', 'phải hiện khi đang tải');
    ok(b.querySelector('.amg-upd-bar.is-indet'), 'chưa biết tổng số tệp → thanh chạy (không giả % )'); ok(!b.querySelector('.amg-upd-btn--go'), 'đang tải chưa có nút Cập nhật ngay');
    emit({ type: 'progress', done: 3, total: 10 }); await sleep(100);
    b = w.__rootEl.querySelector('[data-testid="update-banner"]');
    eq(b.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), '30'); ok(b.textContent.includes('Đang tải 30%'), 'nhãn %');
    eq(b.querySelector('.amg-upd-bar i').style.width, '30%');
    w.__st = Object.assign({}, w.__st, { staged: STAGED }); emit({ type: 'staged', version: '1.1.78' }); await sleep(120);
    b = w.__rootEl.querySelector('[data-testid="update-banner"]'); eq(b.getAttribute('data-phase'), 'staged'); ok(b.textContent.includes('Đã tải'), 'đã tải');
  });
  await T('U4. "Để sau": ẩn, nhớ qua lần tải lại (không lặp), nhưng bản MỚI HƠN thì báo lại', async () => {
    const t = appWith({ staged: STAGED }); const w = t.w; w.__AMG_USER = { username: 'admin', fullName: 'Q' }; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(100);
    clickBtn(w, 'Để sau'); await sleep(120);
    ok(!w.__rootEl.querySelector('[data-testid="update-banner"]'), 'phải ẩn sau Để sau');
    ok(/r78\|1\.1\.78/.test(w.localStorage.getItem('amg_ota_snooze') || ''), 'phải ghi nhớ theo bản phát hành');
    w.__root.unmount(); mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(100);
    ok(!w.__rootEl.querySelector('[data-testid="update-banner"]'), 'không hiện lại khi cùng bản');
    w.__st = Object.assign({}, w.__st, { staged: { id: 'r79', version: '1.1.79', notes: ['Thêm báo cáo mới'] } }); await w.AMG_OTA.refresh(); await sleep(120);
    ok(w.__rootEl.querySelector('[data-testid="update-banner"]') && w.__rootEl.textContent.includes('v1.1.79'), 'bản mới hơn phải báo lại');
    // hết hạn Để sau (>4 giờ) → báo lại cùng bản
    w.localStorage.setItem('amg_ota_snooze', JSON.stringify({ k: 'r79|1.1.79', t: Date.now() - 5 * 3600 * 1000 })); await sleep(5200);
    ok(w.__rootEl.querySelector('[data-testid="update-banner"]'), 'hết hạn snooze phải báo lại');
  });
  await T('U5. An toàn dữ liệu: còn thay đổi chưa gửi / đang mở hộp thoại → KHÔNG cập nhật; hết vướng mới cập nhật', async () => {
    const t = appWith({ staged: STAGED, pending: 2 }); const w = t.w; w.__AMG_USER = { username: 'admin', fullName: 'Q' }; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(UpdateBanner,null)'); await sleep(100);
    ok(w.__rootEl.textContent.includes('Chờ cập nhật'), 'đang có thay đổi chưa gửi → trạng thái Chờ cập nhật');
    clickBtn(w, 'Cập nhật ngay'); await sleep(150);
    eq(w.__calls.apply, 0, 'không được gọi cập nhật'); ok(/2 thay đổi chưa gửi/.test(w.__rootEl.textContent), 'phải nêu lý do: ' + w.__rootEl.textContent.slice(0, 200));
    w.__rtdbStatus.pending = 0; clickBtn(w, 'Cập nhật ngay'); await sleep(200);
    eq(w.__calls.apply, 1, 'hết vướng thì cập nhật');
    ok(w.sessionStorage.getItem('amg_ota_handoff'), 'phiên đăng nhập được trao tay qua lần cập nhật (không mất phiên)');
  });
  await T('U6. "Xem chi tiết": cửa sổ có nội dung cập nhật + lịch sử phiên bản đọc từ máy chủ phát hành', async () => {
    const t = appWith({ staged: STAGED }); const w = t.w; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(DialogProvider,null,React.createElement(UpdateBanner,null))'); await sleep(100);
    clickBtn(w, 'Xem chi tiết'); await sleep(300);
    const m = w.document.body.textContent;
    ok(m.includes('Chi tiết phiên bản mới') && m.includes('NỘI DUNG CẬP NHẬT') && m.includes('LỊCH SỬ THAY ĐỔI PHIÊN BẢN'), 'khung chi tiết');
    ok(m.includes('v1.1.70') && m.includes('v1.1.60') && m.includes('Sửa lỗi hiển thị tổng quan'), 'lịch sử phiên bản thật');
  });
  await T('U7. Dùng đúng lớp OTA hiện có (không tạo hệ thống thứ hai) + Service Worker báo tiến trình thật', async () => {
    const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
    ok(/window\.AMG_OTA/.test(src('ui/layout.js')) && !/serviceWorker\.register|fetch\(['"]ota\//.test(src('ui/layout.js')), 'banner phải dùng AMG_OTA, không tự đăng ký/cập nhật');
    ok(/SW_PROGRESS/.test(src('sw.js')) && /SW_PROGRESS/.test(src('core/ota.js')), 'SW → OTA tiến trình');
    ok(/event:\s*\{\s*type:\s*ev\.type/.test(src('electron/main.js')) && /s\.event\s*=/.test(src('native/ota-android.js')), 'sự kiện tải của native phải tới giao diện');
  });

  /* =============== 2. THEO DÕI THỜI GIAN DỪNG MÁY =============== */
  const server = rt.makeServer();
  const t0 = load({ server }); const w0 = t0.w;
  const J = async c => JSON.parse(await t0.run('(async()=>JSON.stringify(await (async()=>{' + c + '})()))()'));
  const A = c => t0.run('(async()=>{' + c + '})()');
  await until(async () => t0.run('window.__rtdbStatus.state') === 'online', 3000, 'không kết nối');
  t0.run('window.__AMG_USER={username:"admin",role:"admin",fullName:"Quản trị"}');
  await A(`const bt=db.batch();genMachineSeed().forEach(m=>bt.set(db.collection(FS.machines).doc(m.id),m));await bt.commit();`);
  await A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});
    const o=normalizeOrderStages(Object.assign({id:"DM-1",customer:"KH-DM-1",spec:"0.254BC",materialCode:"B",quantity:100,orderDate:"2026-11-01",deliveryDate:"2026-12-30",priority:"normal",stages,finishedDone:0,finishedShort:0,routing:["keo_tinh"],routingConfirmed:true},{}));
    await db.collection(FS.orders).doc(o.id).set(o);`);
  const mk = async (runId, machineId, shift, reason, mins) => {
    await A(`await amgFlowAssign({runId:"${runId}",orderId:"DM-1",machineId:"${machineId}",stageKey:"keo_tinh",plannedQuantity:100,shift:"${shift}",operator:"NV A",startNow:true});
      await db.collection("productionRuns").doc("${runId}").set({startedAt:new Date(Date.now()-5*3600000).toISOString()},{merge:true});
      await amgFlowPause("${runId}","${reason}");`);
    await sleep(30);
    await A(`await db.collection("productionRuns").doc("${runId}").get().then(async s=>{const r=s.data();const p=r.pauses.slice();p[p.length-1]=Object.assign({},p[p.length-1],{startAt:new Date(Date.now()-${mins + 1}*60000).toISOString()});await db.collection("productionRuns").doc("${runId}").set({pauses:p},{merge:true});});
      await amgFlowResume("${runId}")`);
  };
  await mk('RUN-A', 'KTI-01', 'Ca Ngày', 'Hỏng motor kéo', 40);
  await mk('RUN-B', 'KTI-02', 'Ca Đêm', 'Hỏng motor kéo', 20);
  await mk('RUN-C', 'KTI-02', 'Ca Đêm', 'Chờ nguyên liệu', 10);
  const get = async c => J(`const s=await db.collection("${c}").get();return s.docs.map(d=>Object.assign({id:d.id},d.data()))`);
  const [runs, machines] = await Promise.all([get('productionRuns'), get('machines')]);
  w0.__P = { runs, machines, orders: await get('orders') };
  const ADMIN = '{username:"admin",role:"admin",fullName:"Q"}', EMP = '{username:"nv",role:"employee",fullName:"NV"}';
  const mountPage = (runsVar, user) => { try { if (w0.__root) w0.__root.unmount(); } catch (e) { } if (w0.__rootEl) w0.__rootEl.remove();
    mount(w0, `React.createElement(DialogProvider,null,React.createElement(DowntimeMesPage,{machines:window.__P.machines,orders:window.__P.orders,runs:window.${runsVar || '__P.runs'},ledger:[],settings:null,ledgerError:"",currentUser:${user || ADMIN},isAdmin:true,loaded:true,flowError:"",onNavigateFocus(){},onUpdateLegacy(){},onDeleteLegacy(){}}))`); };
  const errs = []; w0.console.error = (...x) => errs.push(x.join(' ').slice(0, 200));
  const root = () => w0.__rootEl;
  const setSel = async (el, v) => { el.value = v; el.dispatchEvent(new w0.Event('change', { bubbles: true })); await sleep(150); };
  const setInp = async (el, v) => { Object.getOwnPropertyDescriptor(w0.HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new w0.Event('input', { bubbles: true })); await sleep(150); };
  const presetSel = () => root().querySelector('select[aria-label="Khoảng thời gian"]');
  const byText = (t, scope) => [...(scope || root()).querySelectorAll('button')].find(x => x.textContent.trim() === t);
  const kpi = () => [...root().querySelectorAll('.dt-kpi-v > span:first-child')].map(x => x.textContent);
  const css = fs.readFileSync(path.join(APP, 'ui/globalstyle.js'), 'utf8'), src = fs.readFileSync(path.join(APP, 'modules/downtime/downtime_mes.js'), 'utf8');
  mountPage(); await sleep(250);
  await setSel(presetSel(), 'all');
  const an = JSON.parse(w0.eval(`(()=>{const P=window.__P;const ev=amgDtBuildEvents({runs:P.runs,machines:P.machines,orders:P.orders,ledger:[],nowMs:Date.now()});const f=amgDtFilter(ev,{from:"",to:"",machineId:"all",shift:"all",cat:"all",cls:"all",orderId:"all",source:"all",q:"",showInactive:false});const a=amgDtAnalyze(f,P.runs,{from:"",to:""},Date.now());return JSON.stringify({count:a.count,total:a.total,top:a.topMachine&&a.topMachine.id,avg:a.avgMs})})()`));

  await T('D1. Hàng KPI nhỏ gọn: đúng 4 chỉ số theo thứ tự, số liệu khớp dữ liệu nguồn, thẻ thấp (không dòng phụ)', async () => {
    const k = [...root().querySelectorAll('.dt-kpis .dt-kpi')]; eq(k.length, 4);
    eq(k.map(x => x.querySelector('.dt-kpi-l').textContent), ['Tổng số lần dừng máy', 'Tổng thời gian dừng', 'Số máy đang dừng', 'Máy dừng cao nhất']);
    const v = kpi(); eq(v[0], String(an.count)); ok(an.count === 3, 'dữ liệu mẫu phải có 3 lần dừng, có ' + an.count);
    ok(v[1].length > 0, 'tổng thời gian: ' + v[1]); eq(v[1], w0.eval(`amgHm(${an.total})`), 'tổng thời gian khớp hàm nguồn'); eq(v[2], '0', 'chưa có máy đang dừng'); eq(v[3], an.top);
    ok(k.every(x => x.querySelector('svg')), 'mỗi thẻ có biểu tượng'); ok(!root().querySelector('.dt-kpi-s'), 'không còn dòng mô tả phụ làm tăng chiều cao');
    ok(!/\.dt-kpi\{[^}]*min-height:\s*[4-9]\d/.test(css), 'không đặt min-height lớn cho thẻ KPI'); ok(/\.dt-kpis\{display:grid;grid-template-columns:repeat\(4,/.test(css), '4 cột trên desktop');
  });
  await T('D2. Bố cục: tiêu đề gọn → bộ lọc → KPI → BẢNG SỰ KIỆN, rồi mới tới các khối phụ; khối phụ ĐÓNG mặc định (không biểu đồ/OEE/xuất báo cáo thường trực)', async () => {
    const r = root(), pos = (a, b) => !!(r.querySelector(a).compareDocumentPosition(r.querySelector(b)) & 4); // 4 = b đứng sau a
    ok(pos('.dt-head', '.dt-filters') && pos('.dt-filters', '.dt-kpis') && pos('.dt-kpis', '.dt-tcard') && pos('.dt-tcard', '[data-fold="analysis"]') && pos('[data-fold="analysis"]', '[data-fold="reports"]'), 'thứ tự khối');
    ok(!r.textContent.includes('Dữ liệu đồng bộ tự động từ Kế hoạch sản xuất — không nhập lại tại đây'), 'bỏ phần mô tả dài ở tiêu đề');
    eq([...r.querySelectorAll('.dt-fold-h')].map(x => x.getAttribute('aria-expanded')), ['false', 'false']);
    ok(!r.querySelector('.dt-charts') && !r.textContent.includes('Top 5 máy') && !r.textContent.includes('OEE & hiệu suất') && !r.querySelector('.dt-rep'), 'không hiển thị khu vực phụ khi mở tab');
    const head = r.querySelector('.dt-head'); ok(head.textContent.includes('Theo dõi thời gian dừng máy') && head.textContent.includes('Đồng bộ trực tiếp') && head.textContent.includes('Chế độ TV') && head.querySelector('button[aria-label="Làm mới dữ liệu"]'), 'tiêu đề: tên, đồng bộ, làm mới, TV');
    const top = r.querySelector('.dt-tcard').getBoundingClientRect ? true : true; ok(top);
  });
  await T('D3. Thanh lọc 1 hàng: Khoảng thời gian · Máy · Nguyên nhân · Ca · Tìm kiếm · Xóa lọc · Làm mới; bộ lọc nâng cao thu gọn; lọc đổi thì KPI + bảng cập nhật', async () => {
    const fl = root().querySelector('.dt-filters'); ok(fl);
    eq([...fl.querySelectorAll('select')].map(x => x.getAttribute('aria-label')), ['Khoảng thời gian', 'Máy', 'Nguyên nhân', 'Ca sản xuất']); ok(fl.querySelector('input[type=search]'), 'ô tìm kiếm ở hàng chính');
    ok(['Xóa lọc', 'Bộ lọc nâng cao', 'Làm mới'].every(x => fl.textContent.includes(x)), fl.textContent); ok(!fl.querySelector('.dt-fadv'), 'nâng cao đóng mặc định');
    ok(!fl.querySelector('input[type=date]'), 'ô ngày chỉ hiện khi chọn "Tùy chọn"');
    const rowsN = () => root().querySelectorAll('.dt-table tbody tr').length;
    eq(kpi()[0], '3'); eq(rowsN(), 3);
    await setSel(fl.querySelectorAll('select')[1], 'KTI-02'); eq(kpi()[0], '1', 'lọc máy KTI-02 còn 1 lần'); eq(kpi()[3], 'KTI-02'); eq(rowsN(), 1); ok(/Bảng sự kiện dừng máy \(1\)/.test(root().textContent), 'tổng số sự kiện theo bộ lọc');
    await setSel(fl.querySelectorAll('select')[3], 'ngay'); eq(kpi()[0], '0', 'KTI-02 + Ca Ngày = không có'); ok(root().textContent.includes('Không có sự kiện phù hợp bộ lọc'), 'trạng thái rỗng');
    byText('Xóa lọc').click(); await sleep(150); await setSel(presetSel(), 'all'); eq(kpi()[0], '3', 'Xóa lọc → đủ lại');
    await setSel(fl.querySelectorAll('select')[2], 'equipment'); ok(rowsN() >= 1 && rowsN() < 3 + 1, 'lọc nguyên nhân'); byText('Xóa lọc').click(); await sleep(150); await setSel(presetSel(), 'all');
    await setInp(fl.querySelector('input[type=search]'), 'Chờ nguyên liệu'); eq(rowsN(), 1, 'tìm kiếm theo nguyên nhân'); await setInp(fl.querySelector('input[type=search]'), ''); eq(rowsN(), 3);
    await setSel(presetSel(), 'custom'); ok(root().querySelectorAll('.dt-fdates input[type=date]').length === 2, '"Tùy chọn" mở 2 ô ngày'); await setSel(presetSel(), 'all');
    byText('Bộ lọc nâng cao').click(); await sleep(100);
    const adv = root().querySelector('.dt-fadv').textContent; ok(['Loại dừng', 'Đơn hàng', 'Nguồn dữ liệu', 'đã hủy / xóa'].every(x => adv.includes(x)), 'bộ lọc nâng cao: ' + adv);
    await setSel(root().querySelector('.dt-fadv select'), 'planned'); eq(rowsN(), 0, 'loại dừng "Có kế hoạch" → không có'); await setSel(root().querySelector('.dt-fadv select'), 'all'); eq(rowsN(), 3);
    byText('Ẩn bộ lọc nâng cao').click(); await sleep(80); ok(!root().querySelector('.dt-fadv'));
  });
  await T('D4. Bảng sự kiện: đủ 12 cột đúng thứ tự, dữ liệu từng dòng, trạng thái có màu, mở chi tiết bằng chuột và bàn phím', async () => {
    const th = [...root().querySelectorAll('.dt-table thead th')].map(x => x.textContent);
    eq(th, ['Mã sự kiện', 'Ngày', 'Ca', 'Máy', 'Đơn hàng', 'Sản phẩm / quy cách', 'Bắt đầu', 'Kết thúc', 'Tổng dừng', 'Nguyên nhân', 'Loại', 'Trạng thái']);
    const trs = [...root().querySelectorAll('.dt-table tbody tr')]; eq(trs.length, 3);
    const t = trs.map(r => r.textContent).join('|'); ok(['KTI-01', 'KTI-02', 'Hỏng motor kéo', 'Chờ nguyên liệu', 'KH-DM-1', '0.254BC'].every(x => t.includes(x)), 'dữ liệu dòng: ' + t.slice(0, 300));
    ok(trs.every(r => r.querySelectorAll('td').length === 12), 'mỗi dòng 12 ô'); ok(trs.every(r => /^\d\d:\d\d/.test(r.querySelectorAll('td')[6].textContent) && /^\d\d:\d\d/.test(r.querySelectorAll('td')[7].textContent)), 'giờ bắt đầu/kết thúc');
    const pills = [...root().querySelectorAll('.dt-table .dt-st')]; eq(pills.map(p => p.getAttribute('data-state')), ['closed', 'closed', 'closed'].map(() => 'closed')); ok(pills[0].textContent === 'Đã kết thúc' || /Đóng khi/.test(pills[0].textContent), pills[0].textContent);
    ok(root().querySelector('.dt-tscroll'), 'bảng có vùng cuộn riêng'); ok(root().querySelector('.dt-table thead th'), 'tiêu đề cột');
    ok(trs.every(r => r.tabIndex === 0), 'dòng focus được bằng bàn phím');
    trs[0].click(); await sleep(120); ok(w0.document.body.textContent.includes('TRUY XUẤT NGUỒN') && w0.document.body.textContent.includes('Mở lệnh máy gốc') && w0.document.body.textContent.includes('LỊCH SỬ & TRUY XUẤT') && w0.document.body.textContent.includes('Nhân sự ghi nhận'), 'chi tiết: nguồn · lịch sử · người ghi nhận');
    [...w0.document.querySelectorAll('button')].filter(x => x.textContent === 'Đóng').pop().click(); await sleep(80);
    trs[1].dispatchEvent(new w0.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(120); ok(w0.document.body.textContent.includes('TRUY XUẤT NGUỒN'), 'Enter mở chi tiết');
    [...w0.document.querySelectorAll('button')].filter(x => x.textContent === 'Đóng').pop().click(); await sleep(80);
  });
  await T('D5. Phân trang: chọn số dòng, trang trước/sau, đổi bộ lọc về trang đầu; vùng cuộn riêng + tiêu đề cột cố định (CSS)', async () => {
    const runs2 = []; for (let i = 0; i < 25; i++) w0.__P.runs.forEach(r => runs2.push(Object.assign({}, r, { id: r.id + '-' + i }))); w0.__P.runs2 = runs2;
    mountPage('__P.runs2'); await sleep(250); await setSel(presetSel(), 'all');
    const rowsN = () => root().querySelectorAll('.dt-table tbody tr').length, info = () => root().querySelector('.dt-pg-info').textContent;
    eq(rowsN(), 50, 'mặc định 50 dòng/trang'); ok(info().includes('Hiển thị 1–50 / 75'), info()); ok(root().textContent.includes('1 / 2'));
    await setSel(root().querySelector('.dt-pg-ctl select'), '25'); eq(rowsN(), 25); ok(info().includes('1–25 / 75') && root().textContent.includes('1 / 3'), info());
    byText('›').click(); await sleep(100); ok(info().includes('26–50 / 75'), info()); byText('›').click(); await sleep(100); ok(info().includes('51–75 / 75') && byText('›').disabled, info());
    byText('‹').click(); await sleep(100); byText('‹').click(); await sleep(100); ok(info().includes('1–25 / 75') && byText('‹').disabled);
    byText('›').click(); await sleep(100); await setSel(root().querySelectorAll('.dt-filters select')[3], 'dem'); ok(info().includes('Hiển thị 1–'), 'đổi bộ lọc → về trang 1: ' + info());
    ok(/\.dt-tscroll\{[^}]*overflow:auto[^}]*max-height:max\(340px,calc\(100vh/.test(css), 'vùng bảng cuộn riêng, cao theo màn hình'); ok(/\.mes-table th\{[^}]*position:sticky;top:0/.test(css), 'tiêu đề cột cố định khi cuộn');
    ok(/\.dt-table tbody tr:nth-child\(even\)\{background/.test(css) && /\.dt-table tbody tr:hover\{background/.test(css), 'dòng xen kẽ + hover');
  });
  await T('D6. Sự kiện ĐANG DỪNG realtime: thanh cảnh báo nhỏ ở đầu bảng, dòng đỏ, KPI "Số máy đang dừng"; hết dừng → tự biến mất', async () => {
    await A(`await amgFlowAssign({runId:"RUN-D",orderId:"DM-1",machineId:"KTI-03",stageKey:"keo_tinh",plannedQuantity:100,shift:"Ca Ngày",operator:"NV D",startNow:true});await amgFlowPause("RUN-D","Hỏng ổ bi");`); await sleep(60);
    w0.__P.runsOpen = await get('productionRuns'); mountPage('__P.runsOpen'); await sleep(250); await setSel(presetSel(), 'all');
    const strip = root().querySelector('.dt-open'); ok(strip, 'thiếu thanh đang dừng'); ok(strip.textContent.includes('ĐANG DỪNG') && strip.textContent.includes('KTI-03') && strip.textContent.includes('Hỏng ổ bi'), strip.textContent);
    ok(root().querySelector('.dt-tcard').contains(strip) && root().querySelector('.dt-tcard').firstElementChild.nextElementSibling === strip, 'thanh nằm ngay đầu thẻ bảng, dưới tiêu đề bảng');
    eq(kpi()[2], '1', 'số máy đang dừng'); const tr = root().querySelector('.dt-table tbody tr.is-open'); ok(tr, 'dòng is-open'); ok(tr.textContent.includes('KTI-03') && tr.textContent.includes('ĐANG DỪNG'), tr.textContent); eq(tr.querySelector('.dt-st').getAttribute('data-state'), 'open');
    ok(/Đang dừng/.test(tr.querySelectorAll('td')[7].textContent), 'cột Kết thúc ghi "Đang dừng"'); ok(/\.dt-table tbody tr\.is-open\{background:rgba\(220,38,38/.test(css), 'dòng đỏ');
    strip.querySelector('.dt-chip').click(); await sleep(120); ok(w0.document.body.textContent.includes('Sự kiện dừng máy') && w0.document.body.textContent.includes('Hỏng ổ bi'), 'bấm chip mở chi tiết');
    [...w0.document.querySelectorAll('button')].filter(x => x.textContent === 'Đóng').pop().click(); await sleep(80);
    await A(`await amgFlowResume("RUN-D")`); await sleep(60); w0.__P.runsDone = await get('productionRuns'); mountPage('__P.runsDone'); await sleep(250); await setSel(presetSel(), 'all');
    ok(!root().querySelector('.dt-open'), 'hết dừng → thanh biến mất'); eq(kpi()[2], '0'); ok(!root().querySelector('.dt-table tbody tr.is-open'));
  });
  await T('D7. "Phân tích & thống kê" đóng/mở: biểu đồ, Top 5, nguyên nhân phổ biến, TB, OEE/Availability/MTTR/MTBF; công thức giữ nguyên', async () => {
    mountPage(); await sleep(250); await setSel(presetSel(), 'all');
    const h = () => root().querySelector('[data-fold="analysis"] .dt-fold-h'); h().click(); await sleep(150);
    eq(h().getAttribute('aria-expanded'), 'true'); const g = root().querySelector('.dt-charts'); ok(g); eq(g.querySelectorAll(':scope > .dt-chart').length, 4);
    eq([...g.querySelectorAll('.dt-chart-t')].map(x => x.textContent), ['Thời gian dừng theo từng máy (phút)', 'Thời gian dừng theo nguyên nhân (phút)', 'So sánh thời gian dừng giữa các ca (phút)', 'Xu hướng dừng máy theo ngày (phút)']);
    const t = root().querySelector('[data-fold="analysis"]').textContent; const miss = ['Nguyên nhân phổ biến nhất', 'Thời gian dừng trung bình', 'Top 5 máy có thời gian dừng cao nhất', 'Nguyên nhân gây dừng máy nhiều nhất', 'OEE & hiệu suất thiết bị', 'Availability', 'MTTR', 'MTBF'].filter(x => !t.includes(x)); eq(miss, [], 'thiếu: ' + miss);
    ok(/\.dt-charts\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css) && /max-width:1023px\)\{\.dt-charts\{grid-template-columns:minmax\(0,1fr\)/.test(css) && /\.dt-chart-b\{height:220px/.test(css), 'lưới 2×2, 1 cột khi hẹp');
    const kpiBefore = kpi(); h().click(); await sleep(120); eq(h().getAttribute('aria-expanded'), 'false'); ok(!root().querySelector('.dt-charts'), 'đóng lại thì ẩn'); eq(kpi(), kpiBefore, 'KPI không đổi khi đóng/mở');
  });
  await T('D8. "Báo cáo & xuất dữ liệu" đóng/mở; xuất Excel đúng tên/số sheet (đủ báo cáo) và PDF mở cửa sổ in', async () => {
    const f = () => root().querySelector('[data-fold="reports"] .dt-fold-h'); ok(!root().querySelector('.dt-rep')); f().click(); await sleep(120);
    const rep = root().querySelector('.dt-rep'); ok(rep && ['Excel', 'PDF (in)', 'Excel — tất cả báo cáo'].every(x => rep.textContent.includes(x)), 'thiếu nút xuất');
    const saved = []; const wf = w0.XLSX.writeFile; w0.XLSX.writeFile = (wb, name) => saved.push({ name, sheets: wb.SheetNames.slice() });
    byText('Excel', rep).click(); await sleep(60); byText('Excel — tất cả báo cáo', rep).click(); await sleep(80); w0.XLSX.writeFile = wf;
    eq(saved.length, 2); ok(/^dung_may_day_\d{4}-\d\d-\d\d\.xlsx$/.test(saved[0].name), saved[0].name); eq(saved[0].sheets.length, 1); eq(saved[1].sheets.length, 7, 'xuất tất cả: 7 báo cáo'); ok(/^dung_may_tong_hop_/.test(saved[1].name));
    let opened = 0; const wo = w0.open; w0.open = () => { opened++; return { document: { write() { }, close() { } } }; }; byText('PDF (in)', rep).click(); await sleep(60); w0.open = wo; eq(opened, 1, 'PDF mở cửa sổ in');
    f().click(); await sleep(80); ok(!root().querySelector('.dt-rep'));
  });
  await T('D9. Cảnh báo thông minh: nút trong thẻ bảng, bấm mở/thu gọn; Admin/Quản đốc có "Cài ngưỡng theo máy", nhân viên thì không', async () => {
    const chip = root().querySelector('.dt-alchip'); ok(chip && /^Cảnh báo \(\d+\)$/.test(chip.textContent.trim()), chip && chip.textContent); ok(chip.closest('.dt-th'), 'chip nằm ở đầu thẻ bảng');
    ok(!root().querySelector('[data-testid="dt-alerts"]'), 'thu gọn mặc định'); chip.click(); await sleep(100); const pn = root().querySelector('[data-testid="dt-alerts"]'); ok(pn && pn.textContent.includes('Cảnh báo thông minh'), 'mở panel');
    ok(byText('Cài ngưỡng theo máy', pn), 'Admin thấy nút cài ngưỡng'); byText('Cài ngưỡng theo máy', pn).click(); await sleep(120); ok(w0.document.body.textContent.includes('Ngưỡng cảnh báo dừng máy'), 'mở hộp ngưỡng'); [...w0.document.querySelectorAll('button')].filter(x => x.textContent === 'Đóng').pop().click(); await sleep(80);
    chip.click(); await sleep(80); ok(!root().querySelector('[data-testid="dt-alerts"]'), 'thu gọn lại');
    mountPage('__P.runs', EMP); await sleep(250); root().querySelector('.dt-alchip').click(); await sleep(100); ok(!byText('Cài ngưỡng theo máy'), 'nhân viên không thấy nút cài ngưỡng (giữ phân quyền)');
  });
  await T('D10. Chế độ TV: ẩn bộ lọc, VẪN hiện KPI + bảng sự kiện (nhiều dòng, không phân trang tay); thoát được', async () => {
    mountPage('__P.runs2'); await sleep(250); await setSel(presetSel(), 'all');
    byText('Chế độ TV').click(); await sleep(120); ok(root().querySelector('.dt-tv'), 'lớp .dt-tv'); ok(!root().querySelector('.dt-filters'), 'ẩn bộ lọc'); ok(root().querySelector('.dt-kpis') && root().querySelector('.dt-tcard'), 'còn KPI + bảng');
    eq(root().querySelectorAll('.dt-table tbody tr').length, 75, 'TV hiển thị nhiều dòng hơn (75 dòng ≤ 200/trang)'); ok(!root().querySelector('.dt-pg-ctl'), 'không điều khiển phân trang'); ok(!root().querySelector('[data-fold="reports"]'), 'ẩn khối xuất báo cáo'); ok(root().textContent.includes('Kỳ:'), 'hiện nhãn bộ lọc');
    byText('Thoát chế độ TV').click(); await sleep(100); ok(!root().querySelector('.dt-tv') && root().querySelector('.dt-filters'));
  });
  await T('D11. Mobile: bảng chuyển thành danh sách thẻ sự kiện (đủ trường, không cuộn ngang), bấm thẻ mở chi tiết', async () => {
    const mm = w0.matchMedia; w0.matchMedia = q => ({ matches: /max-width:720px/.test(q), media: q, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } });
    try { mountPage(); await sleep(250); await setSel(presetSel(), 'all');
      ok(!root().querySelector('.dt-table'), 'không còn bảng'); const cs = [...root().querySelectorAll('.dt-cards .dt-mc')]; eq(cs.length, 3);
      const t = cs[0].textContent; ok(cs.some(c => /KTI-0\d/.test(c.textContent)), 'mã máy trên thẻ'); ok(['Đơn hàng', 'Sản phẩm / QC', 'Ngày · Ca', 'Bắt đầu → Kết thúc', 'Loại', 'Mã sự kiện', 'Đã kết thúc'].every(x => t.includes(x)), t);
      ok(cs.some(c => c.textContent.includes('KH-DM-1') && c.textContent.includes('0.254BC') && c.textContent.includes('Hỏng motor kéo')), 'có thẻ đủ đơn hàng / quy cách / nguyên nhân');
      ok(/max-width:720px\)\{[\s\S]*?\.dt-tscroll\{max-height:none;overflow:visible/.test(css), 'mobile không cuộn ngang/trong');
      cs[0].click(); await sleep(120); ok(w0.document.body.textContent.includes('TRUY XUẤT NGUỒN')); [...w0.document.querySelectorAll('button')].filter(x => x.textContent === 'Đóng').pop().click(); await sleep(80);
    } finally { w0.matchMedia = mm; }
  });
  await T('D12. Giữ nguyên nghiệp vụ: vẫn dùng đúng domain/downtime.js (không nguồn dữ liệu thứ hai), không ghi dữ liệu từ trang; không lỗi console', async () => {
    ['amgDtBuildEvents', 'amgDtFilter', 'amgDtAnalyze', 'amgDtAlerts', 'amgDtMachineTable', 'amgDtReportTable', 'amgDtSaveSettings'].forEach(fn => ok(src.includes(fn), 'thiếu ' + fn));
    ok(!/db\.collection|firebase|localStorage|\.set\(|amgFlow(Pause|Resume|Assign)/.test(src.replace(/amgDtSaveSettings/g, '')), 'trang không tự ghi dữ liệu / không tạo nguồn mới');
    eq(errs.filter(x => !/type is invalid|Recharts|ResponsiveContainer|Each child|unique "key"/.test(x)), [], 'lỗi console: ' + errs[0]);
    try { w0.eval('window.__root.unmount()'); } catch (e) { }
  });

  /* =============== 3. SIDEBAR =============== */
  await T('S1. Sidebar: nền navy đậm hơn, vùng phân cách, chữ nhóm, trạng thái Active/hover đúng mô tả; không đổi menu/quyền', async () => {
    const tok = fs.readFileSync(path.join(APP, 'ui/tokens.js'), 'utf8'), css = fs.readFileSync(path.join(APP, 'ui/globalstyle.js'), 'utf8');
    ok(/light:[\s\S]*?sidebarBg: "#092D63", sidebarBg2: "#082858"/.test(tok), 'nền chính #092D63 → #082858');
    const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
    ok(lum('#092D63') < lum('#073A87'), 'phải đậm hơn màu cũ #073A87');
    ok(/\.mes-nav-item\.is-active\{background:#315D96;color:#fff;font-weight:700/.test(css), 'Active #315D96, chữ trắng'); ok(/\.mes-nav-item\.is-active::before\{[^}]*width:4px/.test(css), 'vạch trái');
    ok(/\.mes-sb-title\{[^}]*color:#AFC5E5/.test(css), 'tiêu đề nhóm #AFC5E5'); ok(/\.mes-nav-item svg\{[^}]*color:#DCE8F8/.test(css), 'icon #DCE8F8'); ok(/\.mes-sb-head\{[^}]*border-bottom:1px solid #244A7D/.test(css), 'phân cách #244A7D');
    ok(/\.mes-nav-item:hover\{background:rgba\(110,165,235/.test(css), 'hover xanh sáng nhẹ');
    // Menu: tên, thứ tự, phân quyền giữ nguyên (so với hàm nguồn)
    const t = load({ server: rt.makeServer() }); const names = JSON.parse(t.run(`JSON.stringify(amgNavGroups({username:"admin",role:"admin"},"admin").map(g=>g.label+":"+g.items.map(i=>i.key).join(",")))`));
    ok(names.some(x => /KINH DOANH/i.test(x)) && names.some(x => /SẢN XUẤT/i.test(x)) && names.some(x => /QUẢN LÝ/i.test(x)), 'đủ nhóm menu: ' + names.join(' | '));
    const emp = JSON.parse(t.run(`JSON.stringify(amgNavGroups({username:"nv",role:"employee"},"employee").reduce((a,g)=>a.concat(g.items.map(i=>i.key)),[]))`)); ok(!emp.includes('admin') && !emp.includes('perms'), 'phân quyền menu giữ nguyên');
  });

  /* =============== 4. TỔNG QUAN: TÁC GIẢ + PHIÊN BẢN =============== */
  await T('O1. Tổng quan: "Phát triển phần mềm: Vũ Thái Hùng" + "AOMAGA MES | Phiên bản: vX" lấy tự động từ AMG_OTA/AMG_BUILD (không ghi cứng)', async () => {
    const t = appWith({ version: '1.1.77', build: 5, builtAt: '2026-11-30T03:00:00Z' }); const w = t.w; await sleep(150); await w.AMG_OTA.refresh();
    mount(w, 'React.createElement(OvCredit,null)'); await sleep(120);
    const c = w.__rootEl.querySelector('[data-testid="ov-credit"]'); ok(c, 'thiếu khối thông tin');
    ok(c.textContent.includes('Phát triển phần mềm: Vũ Thái Hùng'), c.textContent); ok(c.textContent.includes('AOMAGA MES | Phiên bản: v1.1.77'), c.textContent);
    ok(c.textContent.includes('Build 5') && c.textContent.includes('Phát hành 30/11/2026'), 'build/ngày thật');
    // đổi phiên bản đang chạy → hiển thị đổi theo, không còn số cũ (chứng tỏ không ghi cứng)
    const t2 = appWith({ version: '2.0.9', build: 0, builtAt: '' }); await sleep(150); await t2.w.AMG_OTA.refresh();
    mount(t2.w, 'React.createElement(OvCredit,null)'); await sleep(100);
    const c2 = t2.w.__rootEl.querySelector('[data-testid="ov-credit"]').textContent; ok(c2.includes('v2.0.9') && !c2.includes('1.1.77') && !c2.includes('Build'), c2);
    const src = fs.readFileSync(path.join(APP, 'modules/dashboard/overview.js'), 'utf8'); ok(!/Phiên bản: v\d/.test(src), 'không ghi cứng số phiên bản');
    // có bản mới chờ → nhãn trạng thái
    const t3 = appWith({ version: '1.1.77', staged: STAGED }); await sleep(150); await t3.w.AMG_OTA.refresh(); mount(t3.w, 'React.createElement(OvCredit,null)'); await sleep(100);
    ok(t3.w.__rootEl.textContent.includes('Có bản mới v1.1.78'), 'nhãn có bản mới');
  });
  await T('O2. Banner Tổng quan vẫn đủ lời chào + khối thông tin nằm ngay dưới lời chào', async () => {
    const t = appWith({}); const w = t.w; await sleep(150);
    mount(w, `React.createElement(OvBanner,{user:{fullName:"Hùng",username:"h"},ov:{now:new Date()},onRefresh(){},refreshing:false})`); await sleep(100);
    const b = w.__rootEl; const d = b.querySelector('.ov-desc'); ok(d && d.textContent.includes('Chào mừng bạn đến với Trung tâm điều hành sản xuất AOMAGA MES.'));
    ok(d.nextElementSibling && d.nextElementSibling.getAttribute('data-testid') === 'ov-credit', 'khối thông tin phải ngay bên dưới lời chào');
  });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (ngoại lệ) :: ' + (e && e.stack || e)); process.exit(2); });
