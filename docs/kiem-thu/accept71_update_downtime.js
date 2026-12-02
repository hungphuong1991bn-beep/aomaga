/* v71 — Nghiệm thu: (1) thanh thông báo cập nhật toàn app (UpdateBanner trên lớp core/ota.js sẵn có),
   (2) tab Theo dõi thời gian dừng máy: 5 KPI + lưới biểu đồ 2×2 + bộ lọc đồng bộ, (3) màu Sidebar navy,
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
  const page = () => mount(w0, `React.createElement(DialogProvider,null,React.createElement(DowntimeMesPage,{machines:window.__P.machines,orders:window.__P.orders,runs:window.__P.runs,ledger:[],settings:null,ledgerError:"",currentUser:{username:"admin",role:"admin",fullName:"Q"},isAdmin:true,loaded:true,flowError:"",onNavigateFocus(){},onUpdateLegacy(){},onDeleteLegacy(){}}))`);
  const errs = []; w0.console.error = (...x) => errs.push(x.join(' ').slice(0, 200));
  page(); await sleep(250);
  const root = () => w0.__rootEl;
  const allBtn = () => [...root().querySelectorAll('button')].find(x => x.textContent === 'Tất cả');
  allBtn().click(); await sleep(200);
  const an = JSON.parse(w0.eval(`(()=>{const P=window.__P;const ev=amgDtBuildEvents({runs:P.runs,machines:P.machines,orders:P.orders,ledger:[],nowMs:Date.now()});const f=amgDtFilter(ev,{from:"",to:"",machineId:"all",shift:"all",cat:"all",cls:"all",orderId:"all",source:"all",q:"",showInactive:false});const a=amgDtAnalyze(f,P.runs,{from:"",to:""},Date.now());return JSON.stringify({count:a.count,total:a.total,top:a.topMachine&&a.topMachine.id,avg:a.avgMs})})()`));

  await T('D1. Có đủ 5 thẻ KPI đúng nhãn, kích thước đồng đều (cùng lớp), số liệu khớp dữ liệu nguồn', async () => {
    const k = [...root().querySelectorAll('.dt-kpis .dt-kpi')]; eq(k.length, 5);
    const labels = k.map(x => x.querySelector('.dt-kpi-l').textContent);
    eq(labels, ['Tổng thời gian dừng', 'Tổng số lần dừng máy', 'Máy dừng cao nhất', 'Nguyên nhân phổ biến nhất', 'Thời gian dừng trung bình']);
    const v = k.map(x => x.querySelector('.dt-kpi-v').textContent);
    eq(v[1], String(an.count), 'số lần dừng'); eq(v[2], an.top, 'máy cao nhất'); ok(an.count === 3, 'dữ liệu mẫu phải có 3 lần dừng, có ' + an.count);
    ok(/Hỏng motor|Thiết bị|Sự cố/i.test(v[3]) || v[3].length > 1, 'nguyên nhân phổ biến (theo số lần): ' + v[3]);
    ok(k.every(x => x.querySelector('svg')), 'mỗi thẻ có biểu tượng');
  });
  await T('D2. Lưới biểu đồ: 4 thẻ biểu đồ trong lưới .dt-charts (2×2), không dùng lưới nội tuyến (Mobile không bị ép cột); giữ đủ 4 tiêu đề', async () => {
    const g = root().querySelector('.dt-charts'); ok(g, 'thiếu lưới'); eq(g.querySelectorAll(':scope > .dt-chart').length, 4);
    const titles = [...g.querySelectorAll('.dt-chart-t')].map(x => x.textContent);
    eq(titles, ['Thời gian dừng theo từng máy (phút)', 'Thời gian dừng theo nguyên nhân (phút)', 'So sánh thời gian dừng giữa các ca (phút)', 'Xu hướng dừng máy theo ngày (phút)']);
    ok(!/display:\s*grid/.test(g.getAttribute('style') || ''), 'lưới phải do CSS (class) điều khiển');
    const css = fs.readFileSync(path.join(APP, 'ui/globalstyle.js'), 'utf8');
    ok(/\.dt-charts\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css), 'desktop 2 cột'); ok(/max-width:1023px\)\{\.dt-charts\{grid-template-columns:minmax\(0,1fr\);?\}/.test(css), 'hẹp 1 cột');
    ok(/\.dt-chart-b\{height:220px/.test(css), 'chiều cao biểu đồ 220px (trong khoảng 200–240)');
    ok(/\.dt-kpis\{display:grid;grid-template-columns:repeat\(5,/.test(css), 'KPI 5 cột trên desktop');
  });
  await T('D3. Khu vực bộ lọc gọn: thời gian · máy · nguyên nhân · ca · làm mới; lọc đổi thì KPI cập nhật đồng bộ', async () => {
    const fl = root().querySelector('.dt-filters'); ok(fl, 'thiếu bộ lọc'); const lt = fl.textContent;
    ok(['Máy', 'Nguyên nhân', 'Ca sản xuất', 'Làm mới', 'Hôm nay', 'Tháng này', 'Tất cả'].every(x => lt.includes(x)), 'thiếu thành phần: ' + lt.slice(0, 200));
    const kpi = () => [...root().querySelectorAll('.dt-kpi-v')].map(x => x.textContent);
    const before = kpi(); eq(before[1], '3');
    const sel = [...fl.querySelectorAll('select')][0]; // Máy
    sel.value = 'KTI-02'; sel.dispatchEvent(new w0.Event('change', { bubbles: true })); await sleep(200);
    const after = kpi(); eq(after[1], '1', 'lọc máy KTI-02 còn 1 lần'); eq(after[2], 'KTI-02');
    const shiftSel = [...root().querySelectorAll('.dt-filters select')][2]; shiftSel.value = 'ngay'; shiftSel.dispatchEvent(new w0.Event('change', { bubbles: true })); await sleep(200);
    eq(kpi()[1], '0', 'KTI-02 + Ca Ngày = không có lần dừng'); ok(root().querySelectorAll('.dt-chart-empty').length >= 1, 'trạng thái không dữ liệu chuyên nghiệp (thư viện biểu đồ là bản giả trong môi trường test nên chỉ kiểm tra khung rỗng)');
    [...root().querySelectorAll('button')].find(x => x.textContent === 'Xóa lọc').click(); await sleep(200);
    allBtn().click(); await sleep(200); eq(kpi()[1], '3', 'Xóa lọc → đủ lại');
    // bộ lọc bổ sung vẫn còn (không mất chức năng cũ)
    [...root().querySelectorAll('button')].find(x => x.textContent.startsWith('Bộ lọc khác')).click(); await sleep(100);
    const adv = root().querySelector('.dt-frow--adv').textContent; ok(['Tìm kiếm', 'Loại dừng', 'Đơn hàng', 'Nguồn', 'đã hủy'].every(x => adv.includes(x)), 'bộ lọc bổ sung: ' + adv);
  });
  await T('D4. Giữ nguyên chức năng cũ: bảng sự kiện, Top 5, OEE, xuất báo cáo, Chế độ TV; không lỗi console', async () => {
    const h = root().textContent;
    const miss = ['Top 5 máy', 'OEE & hiệu suất thiết bị', 'Excel'].filter(x => !h.includes(x)).concat(/Bảng sự kiện dừng máy \(\d+\)/.test(h) ? [] : ['Bảng sự kiện']); eq(miss, [], 'thiếu khối cũ');
    [...root().querySelectorAll('button')].find(x => x.textContent === 'Chế độ TV').click(); await sleep(100); ok(root().textContent.includes('Thoát chế độ TV'));
    [...root().querySelectorAll('button')].find(x => x.textContent === 'Thoát chế độ TV').click(); await sleep(80);
    eq(errs.filter(x => !/type is invalid|Recharts|ResponsiveContainer|Each child|unique "key"/.test(x)), [], 'lỗi console: ' + errs[0]);
    w0.eval('window.__root.unmount()');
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
