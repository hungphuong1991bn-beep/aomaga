/* v85 — Nghiệm thu lớp giao diện Enterprise Premium (ui/premium.js).
   Kiểm tra tĩnh + dựng thật bằng jsdom: không đổi dữ liệu, không đổi nghiệp vụ. Chạy: NODE_PATH=<node_modules> APP_DIR=../.. node accept85_premium_ui.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.resolve(process.env.APP_DIR || '../..'); let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (x ? ' :: ' + x : '')); } };
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
const html = rd('index.html'), sw = rd('sw.js'), prem = rd('ui/premium.js'), gs = rd('ui/globalstyle.js');

ok('P1. ui/premium.js được nạp trước ui/globalstyle.js và có trong sw.js', html.indexOf('ui/premium.js') > -1 && html.indexOf('ui/premium.js') < html.indexOf('ui/globalstyle.js') && /'\.\/ui\/premium\.js'/.test(sw));
ok('P2. GlobalStyle đặt lớp premium CUỐI CÙNG trong cùng một thẻ <style>', /amgPremiumCss\(\)[^]*?`\);\s*\}\s*$/.test(gs.slice(-400)));

/* Chạy hàm CSS trong sandbox */
const ctx = { React: { createElement: () => ({}) }, document: undefined };
vm.createContext(ctx); vm.runInContext(prem + '\nthis.__css = amgPremiumCss(); this.__skel = typeof LoadingSkeleton; this.__toast = typeof amgToast;', ctx);
const css = ctx.__css;
ok('P3. CSS sinh ra không rỗng và có đủ token typography / trạng thái', css.length > 3000 && ['--pm-t-page', '--pm-t-kpi', '--st-run', '--st-stop', '--st-maint', '--st-idle'].every(t => css.includes(t)));
ok('P4. Móc ngoặc CSS cân bằng', (css.match(/\{/g) || []).length === (css.match(/\}/g) || []).length);
ok('P5. Tôn trọng Reduce Motion', /prefers-reduced-motion:\s*reduce/.test(css) && /animation-duration:\.001ms/.test(css));
ok('P6. Mục sidebar 1 dòng + ellipsis (tên tab dài không vỡ bố cục)', /\.mes-nav-item span\{[^}]*text-overflow:ellipsis/.test(css) && /\.mes-nav-item\{[^}]*white-space:nowrap/.test(css));
ok('P7. Badge / nút / nhãn trạng thái không xuống dòng', /\.mes-badge,\.mes-btn[^{]*\{white-space:nowrap/.test(css));
ok('P8. Có breakpoint 1100 / 860 / 560 và màn hình rất lớn 2200', ['max-width:1100px', 'max-width:860px', 'max-width:560px', 'min-width:2200px'].every(b => css.includes(b)));
ok('P9. Component dùng chung được định nghĩa (LoadingSkeleton, amgToast)', ctx.__skel === 'function' && ctx.__toast === 'function');
ok('P10. Không dùng CSS zoom để phóng giao diện', !/\bzoom\s*:/.test(css));

/* amgToast chạy được trong DOM thật và tự giới hạn 3 thông báo */
try {
  const { JSDOM } = require('jsdom'); const dom = new JSDOM('<!doctype html><body></body>');
  const c2 = { document: dom.window.document, setTimeout, React: { createElement: () => ({}) } }; vm.createContext(c2);
  vm.runInContext(prem + '\nfor(let i=0;i<5;i++) amgToast("Thông báo "+i, i===4?"err":"ok");', c2);
  const host = dom.window.document.getElementById('pm-toast-host');
  ok('P11. amgToast tạo host, giữ tối đa 3 thông báo, lỗi dùng role=alert', !!host && host.children.length === 3 && host.lastChild.getAttribute('role') === 'alert');
} catch (e) { ok('P11. amgToast', false, e.message); }

const kpi = rd('modules/plan/plan.js');
ok('P12. amgKpiTile: nhãn + số + ghi chú, có tooltip đầy đủ', /className: "amg-kpi-l"/.test(kpi) && /className: "amg-kpi-row"/.test(kpi) && /title: label \+/.test(kpi));
ok('P13. SectionHeading dùng PageHeader chuẩn (pm-pagehead)', /pm-pagehead-h/.test(rd('ui/components.js')));
ok('P14. Bộ lọc Đơn hàng: khoảng ngày gom nhóm, sắp xếp + ngày chung một hàng', /className: "pm-range"/.test(rd('modules/orders/ordersboard.js')) && /className: "pm-fmeta"/.test(rd('modules/orders/ordersboard.js')));
ok('P15. Không còn nhãn KPI "Đã hoàn thành (lưu trữ)" dài gây cắt chữ', !/amgKpiTile\("Đã hoàn thành \(lưu trữ\)"/.test(rd('modules/orders/ordersboard.js')));
try {
  const { JSDOM } = require('jsdom'); const d = new JSDOM('<!doctype html><body><table class="mes-table"><thead><tr><th>A</th><th>B</th><th>C</th><th>D</th></tr></thead><tbody><tr><td>1</td><td>2</td><td>3</td><td>4</td></tr><tr><td colspan="4">rỗng</td></tr></tbody></table></body>');
  const c3 = { document: d.window.document, window: d.window, React: { createElement: () => ({}) } }; vm.createContext(c3);
  vm.runInContext(prem + '\namgTableCards();', c3);
  const tb = d.window.document.querySelector('table'), tds = tb.querySelectorAll('td');
  ok('P16. amgTableCards gắn nhãn cột, bỏ qua dòng colspan, không đổi nội dung', tb.classList.contains('pm-cards') && tds[0].getAttribute('data-label') === 'A' && tds[3].getAttribute('data-label') === 'D' && !tds[4].hasAttribute('data-label') && tds[0].textContent === '1');
} catch (e) { ok('P16. amgTableCards', false, e.message); }
console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
