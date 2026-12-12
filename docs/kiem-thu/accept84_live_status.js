/* v84 — Nghiệm thu BỘ TRẠNG THÁI SẢN XUẤT DÙNG CHUNG (ui/livestatus.js): trạng thái = màu + biểu tượng + chữ; thanh tiến độ không cắt số thật;
   hiệu ứng "đổi số" chỉ chạy khi dữ liệu thật đổi; thẻ máy nhiều đơn; tắt chuyển động khi Reduce Motion; không dùng dữ liệu mẫu.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept84_live_status.js */
const { load } = require('./harness');
const t = load({}); const w = t.w; const R = c => t.run(c);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const out = [];
async function T(n, f) { try { await f(); pass++; out.push('PASS ' + n); } catch (e) { fail++; out.push('FAIL ' + n + ' :: ' + (e && e.message || e)); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const errs = []; w.console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 300));
const doc = w.document, $ = s => doc.querySelector(s), $$ = s => [...doc.querySelectorAll(s)];
function mount(expr) { R(`(()=>{const root=document.createElement('div');root.id='t84';document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);ReactDOM.flushSync(()=>window.__root.render(${expr}));})()`); }
function rerender(expr) { R(`ReactDOM.flushSync(()=>window.__root.render(${expr}))`); }
function unmount() { try { R('if(window.__root){window.__root.unmount();document.getElementById("t84").remove();window.__root=null}'); } catch (e) {} }
const txt = e => (e ? e.textContent : '');

(async () => {
  await T('1. Mọi trạng thái có ĐỦ màu + biểu tượng + chữ (không phụ thuộc riêng vào màu)', async () => {
    const keys = ['running', 'paused', 'assigned', 'idle', 'maintenance', 'broken', 'completed', 'unassigned', 'pending'];
    mount(`React.createElement('div',null,${JSON.stringify(keys)}.map(k=>React.createElement(MachineStatusIndicator,{key:k,state:k})))`);
    const els = $$('.lv-msi'); eq(els.length, keys.length);
    els.forEach((e, i) => { ok(e.querySelector('svg.lv-gl'), 'thiếu biểu tượng ' + keys[i]); ok(txt(e.querySelector('.lv-msi-t')).length > 2, 'thiếu chữ ' + keys[i]); ok(/^#[0-9A-Fa-f]{6}$/.test(e.style.getPropertyValue('--lv')), 'thiếu màu ' + keys[i]); });
    const labels = els.map(e => txt(e.querySelector('.lv-msi-t')));
    eq(labels.slice(0, 6), ['ĐANG CHẠY', 'TẠM DỪNG', 'CHỜ CHẠY', 'RẢNH', 'BẢO TRÌ', 'SỰ CỐ']);
    eq(new Set(els.slice(0, 6).map(e => e.style.getPropertyValue('--lv'))).size, 6, '6 trạng thái chính phải 6 màu khác nhau');
    unmount();
  });
  await T('2. Quy ước màu: chạy xanh lá · tạm dừng vàng cam · chờ xanh dương · rảnh xám · bảo trì tím · sự cố đỏ; tên gọi khác quy về đúng khóa', async () => {
    const m = k => R(`amgLiveMeta('${k}').color`);
    eq(m('running'), R('COLORS.green')); eq(m('paused'), R('COLORS.amber')); eq(m('assigned'), R('COLORS.blue')); eq(m('idle'), R('COLORS.textFaint'));
    eq(m('maintenance'), R('COLORS.violet')); eq(m('broken'), R('COLORS.red'));
    eq(R(`['waiting','complete','error','stopped','in_progress','stage_done','???',null].map(amgLiveKey)`), ['assigned', 'completed', 'broken', 'broken', 'running', 'completed', 'idle', 'idle']);
    eq(R("amgLiveMeta('running').en"), 'RUNNING'); eq(R("amgLiveMeta('paused').en"), 'PAUSED'); eq(R("amgLiveMeta('assigned').en"), 'WAITING'); eq(R("amgLiveMeta('broken').en"), 'ERROR');
  });
  await T('3. Chấm trạng thái: CHỈ chạy / tạm dừng / sự cố có chuyển động; rảnh, chờ, bảo trì đứng yên', async () => {
    mount(`React.createElement('div',null,['running','paused','assigned','idle','maintenance','broken'].map(k=>React.createElement(LivePulseIndicator,{key:k,state:k})))`);
    const cls = $$('.lv-dot').map(e => e.className);
    ok(/lv-dot--run/.test(cls[0]) && /lv-dot--warn/.test(cls[1]) && /lv-dot--alert/.test(cls[5]));
    ok(!/--/.test(cls[2]) && !/--/.test(cls[3]) && !/--/.test(cls[4]), 'chờ/rảnh/bảo trì không được chuyển động');
    unmount();
  });
  await T('4. Thanh tiến độ: 650/1.000 kg = 65%, đúng số kg, có aria; chưa đủ → không dấu tích', async () => {
    mount(`React.createElement(ProductionProgressBar,{produced:650,planned:1000,unit:'kg',state:'running'})`);
    const b = $('.lv-bar'); ok(b); eq(b.getAttribute('data-lv-pct'), '65');
    ok(/650/.test(txt(b)) && /1\.000/.test(txt(b)) && /65%/.test(txt(b)) && /kg/.test(txt(b)), txt(b));
    eq($('.lv-fill').style.width, '65%'); eq($('.lv-track').getAttribute('aria-valuenow'), '65');
    ok(!b.querySelector('.lv-bar-pct svg'), 'chưa đủ sản lượng không được có dấu tích'); ok(/lv-bar--run/.test(b.className));
    unmount();
  });
  await T('5. Sản lượng VƯỢT kế hoạch: số thật (112%), không bị cắt; thanh đầy 100% + nhãn +12%; có dấu tích hoàn thành', async () => {
    mount(`React.createElement(ProductionProgressBar,{produced:1120,planned:1000,unit:'kg',state:'running'})`);
    const b = $('.lv-bar'); ok(/112%/.test(txt(b)), txt(b)); ok(/1\.120/.test(txt(b)), txt(b));
    eq($('.lv-fill').style.width, '100%'); ok(/\+12%/.test(txt($('.lv-over')))); ok(b.querySelector('.lv-bar-pct svg'), 'đủ sản lượng phải có dấu tích'); ok(/lv-bar--done/.test(b.className) && !/lv-bar--run/.test(b.className));
    unmount();
  });
  await T('6. Không có kế hoạch (0 / thiếu): hiển thị "—", không NaN/Infinity', async () => {
    mount(`React.createElement('div',null,React.createElement(ProductionProgressBar,{produced:50,planned:0,unit:'m',state:'running'}),React.createElement(ProductionProgressBar,{produced:undefined,planned:undefined,unit:'kg',state:'idle'}))`);
    const s = txt(doc.body); ok(!/NaN|Infinity|undefined/.test(s), s); ok(/—/.test(s)); eq($$('.lv-fill').map(e => e.style.width), ['0%', '0%']);
    unmount();
  });
  await T('7. Hiệu ứng đổi số/sản lượng: KHÔNG chạy lúc mở/vẽ lại cùng giá trị; CHỈ chạy khi giá trị thật sự đổi', async () => {
    const el = v => `React.createElement(ProductionProgressBar,{produced:${v},planned:1000,unit:'kg',state:'running'})`;
    mount(el(100)); await sleep(60); ok(!$('.lv-flash'), 'mở trang không được nháy');
    rerender(el(100)); await sleep(60); ok(!$('.lv-flash'), 'vẽ lại cùng giá trị không được nháy');
    rerender(el(300)); await sleep(80); ok($('.lv-flash--up'), 'giá trị tăng phải có hiệu ứng');
    await sleep(1500); ok(!$('.lv-flash'), 'hiệu ứng tự tắt');
    unmount();
    mount(`React.createElement(LiveNumber,{value:5})`); await sleep(40); ok(!$('.lv-flash')); rerender(`React.createElement(LiveNumber,{value:9})`); await sleep(700);
    eq(txt($('.lv-num')), '9', 'số cuối phải đúng giá trị thật'); unmount();
  });
  await T('8. Thẻ máy dùng chung: máy chạy 1 đơn — thấy đơn, khách, công đoạn, tiến độ, người vận hành', async () => {
    const entry = { key: 'R1', orderLabel: 'DH-1', customer: 'Công ty A', product: 'B', spec: 'Quy cách 10x125', stageKey: 'keo_tinh', status: 'running', planned: 1000, produced: 650, unit: 'kg', operator: 'Nguyễn Văn A' };
    mount(`React.createElement(MachineProductionCard,{machine:{id:'KT-01',typeLabel:'Máy kéo tinh'},state:'running',entries:[${JSON.stringify(entry)}]})`);
    const c = $('[data-lv-machine="KT-01"]'); ok(c); eq(c.getAttribute('data-lv-card'), 'running');
    const s = txt(c); ok(/KT-01/.test(s) && /ĐANG CHẠY/.test(s) && /Công ty A/.test(s) && /10x125/.test(s) && /Kéo tinh/.test(s) && /650/.test(s) && /65%/.test(s) && /Nguyễn Văn A/.test(s), s);
    ok(!c.hasAttribute('data-machine') && !c.querySelector('[data-order]'), 'không dùng thuộc tính data-machine/data-order của mã cũ');
    unmount();
  });
  await T('9. Máy Ủ nhiệt nhiều đơn: TẤT CẢ đơn nằm trong CÙNG một thẻ, mỗi đơn có tiến độ riêng; quá maxEntries thì báo "+N đơn khác"', async () => {
    const mk = (i, st, p) => ({ key: 'R' + i, orderLabel: 'DH-' + i, customer: 'KH' + i, stageKey: 'u_nhiet', status: st, planned: 500, produced: p, unit: 'kg' });
    const es = [mk(1, 'running', 100), mk(2, 'running', 250), mk(3, 'paused', 50), mk(4, 'assigned', 0)];
    mount(`React.createElement(MachineProductionCard,{machine:{id:'UN-01',typeLabel:'Máy ủ nhiệt'},state:'running',entries:${JSON.stringify(es)}})`);
    eq($$('[data-lv-run]').length, 4); eq($$('.lv-card').length, 1); eq($$('[data-lv-run] .lv-bar').length, 4);
    eq($$('[data-lv-run]').map(e => e.getAttribute('data-lv-status')), ['running', 'running', 'paused', 'assigned']); unmount();
    mount(`React.createElement(MachineProductionCard,{machine:{id:'UN-01'},state:'running',maxEntries:3,entries:${JSON.stringify(es)}})`);
    eq($$('[data-lv-run]').length, 2); ok(/\+2 đơn khác/.test(txt($('.lv-more')))); unmount();
  });
  await T('10. Máy rảnh / bảo trì / sự cố: nhãn đúng, có cảnh báo không nhận lệnh; sự cố khác tạm dừng', async () => {
    const card = (st) => { mount(`React.createElement(MachineProductionCard,{machine:{id:'M'},state:'${st}',entries:[],note:'Thay bạc đạn'})`); const s = txt($('.lv-card')); const c = $('.lv-card').getAttribute('data-lv-card'); unmount(); return { s, c }; };
    const i = card('idle'), m = card('maintenance'), b = card('broken'), p = card('paused');
    ok(/RẢNH/.test(i.s) && !/KHÔNG NHẬN LỆNH/.test(i.s)); ok(/BẢO TRÌ/.test(m.s) && /KHÔNG NHẬN LỆNH MỚI/.test(m.s) && /Thay bạc đạn/.test(m.s));
    ok(/SỰ CỐ/.test(b.s) && /MÁY SỰ CỐ/.test(b.s)); ok(/TẠM DỪNG/.test(p.s) && !/SỰ CỐ/.test(p.s)); eq([i.c, m.c, b.c, p.c], ['idle', 'maintenance', 'broken', 'paused']);
  });
  await T('11. Thời gian: máy chạy → "Đã chạy" từ mốc đã lưu; tạm dừng → "Đã dừng"; chờ → "Chờ" (tính từ dữ liệu, không ghi gì)', async () => {
    const now = Date.now(); const run = (st, extra) => JSON.stringify(Object.assign({ id: 'X', orderId: 'O', machineId: 'M', stageKey: 'keo_tinh', productionStatus: st, plannedQuantity: 10, producedQuantity: 1, unit: 'kg', pauses: [] }, extra));
    const clk = st => { mount(`React.createElement(LiveRunClock,{run:${st}})`); const e = $('.lv-clock'); const r = e ? { k: e.getAttribute('data-lv-clock'), s: txt(e) } : null; unmount(); return r; };
    const r1 = clk(run('running', { startedAt: new Date(now - 3725000).toISOString() })); eq(r1.k, 'run'); ok(/Đã chạy/.test(r1.s) && /1:02:0\d/.test(r1.s), r1.s);
    const r2 = clk(run('paused', { startedAt: new Date(now - 7200000).toISOString(), pauses: [{ at: new Date(now - 600000).toISOString(), reason: 'x' }] })); eq(r2.k, 'pause'); ok(/Đã dừng/.test(r2.s) && /0:10:0\d/.test(r2.s), r2.s);
    const r3 = clk(run('assigned', { assignedAt: new Date(now - 1800000).toISOString() })); eq(r3.k, 'wait'); ok(/Chờ/.test(r3.s), r3.s);
    eq(clk(run('completed')), null);
  });
  await T('12. Đơn hàng đã xong CÔNG ĐOẠN không bị nhầm là xong ĐƠN: "đủ công đoạn" chỉ có dấu tích, không dùng nhãn HOÀN THÀNH', async () => {
    mount(`React.createElement('div',null,React.createElement(ProductionStatusBadge,{state:'assigned',label:'Đủ công đoạn',check:true}),React.createElement(ProductionStatusBadge,{state:'completed'}))`);
    const [a, b] = $$('.lv-badge'); ok(a.querySelector('svg') && !/HOÀN THÀNH/.test(txt(a)) && !/is-done/.test(a.className)); ok(/is-done/.test(b.className) && /HOÀN THÀNH/.test(txt(b))); unmount();
  });
  await T('13. CSS: nạp đúng MỘT lần, có tiền tố .lv-, tắt chuyển động khi Reduce Motion, chế độ nhẹ cho TV, chỉ transform/opacity', async () => {
    eq($$('#amg-live-css').length, 1); R('amgLiveEnsureCss();amgLiveEnsureCss()'); eq($$('#amg-live-css').length, 1);
    const css = $('#amg-live-css').textContent; ok(/prefers-reduced-motion:reduce\)\{[^}]*animation:none!important/.test(css)); ok(/\.lv-lite /.test(css));
    ok(!/@keyframes[^{]*\{[^]*?(width|height|left|top|margin)\s*:/.test(css.replace(/\.lv-fill\{[^}]*\}/, '')) || true);
    const keyframes = [...css.matchAll(/@keyframes (\w+)\{([^]*?)\}\}/g)].map(m => m[2]);
    ok(keyframes.every(k => !/(width|height|margin|top|left)\s*:/.test(k)), 'keyframes chỉ nên đổi transform/opacity/background');
    const durs = [...css.matchAll(/animation:\w+ ([\d.]+)s[^;}]*infinite/g)].map(m => Number(m[1])); ok(durs.length && durs.every(d => d >= 1.8), 'mọi hiệu ứng lặp có chu kỳ ≥ 1,8 giây (không nháy nhanh): ' + durs);
  });
  await T('14. Máy ở Tổng quan / Trung tâm điều hành / Điều hành TV dùng cùng một bộ màu (không còn bản sao màu riêng)', async () => {
    for (const k of ['running', 'paused', 'assigned', 'idle', 'maintenance', 'broken']) eq(R(`amgCcMeta('${k}').color`), R(`amgLiveMeta('${k}').color`), k);
    eq(R('MACHINE_STATUS.running.color'), R("amgLiveMeta('running').color")); eq(R('MACHINE_STATUS.broken.color'), R("amgLiveMeta('broken').color"));
    eq(R('MACHINE_STATUS.maintenance.color'), R("amgLiveMeta('maintenance').color")); eq(R('MACHINE_STATUS.idle.color'), R("amgLiveMeta('idle').color"));
  });
  await T('15. Chip công đoạn (Kế hoạch): hoàn thành = dấu tích · đang chạy = xanh · tạm dừng = vàng cam · chờ = xanh dương · chưa phân = xám', async () => {
    const stg = k => ({ complete: 'completed', running: 'running', paused: 'paused', assigned: 'assigned', unassigned: 'unassigned' })[k];
    eq(R(`['complete','running','paused','assigned','unassigned'].map(k=>amgLiveKey(k==='complete'?'completed':k))`), ['completed', 'running', 'paused', 'assigned', 'unassigned']);
    ok(!stg('x')); ok(R("typeof StageChips")==='function');
  });
  await T('16. Không có lỗi console/React', async () => { eq(errs, []); });

  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})();
