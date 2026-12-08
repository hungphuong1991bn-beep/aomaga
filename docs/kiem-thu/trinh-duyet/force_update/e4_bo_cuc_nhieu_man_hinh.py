# -*- coding: utf-8 -*-
"""Kiểm tra BỐ CỤC popup trên nhiều kích thước màn hình (điện thoại nhỏ → TV 4K) và nhiều trạng thái:
   khóa (nội dung thường / nội dung rất dài + chuỗi không có khoảng trắng), đang cập nhật, lỗi, hoàn tất.
   Tự đo: không cuộn ngang, khung nằm trọn trong màn hình và căn giữa, nút luôn nhìn thấy, không tràn chữ, không chồng khối, không vỡ từ,
   danh sách nội dung cuộn riêng, đủ thông tin. Chụp ảnh vào $WORK/shots."""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
WORK = os.environ.get('WORK', '/tmp/amg-fu-e2e'); SH = WORK + '/shots'; os.makedirs(SH, exist_ok=True)
VIEWS = [  # (tên, rộng, cao, mobile, safe-area top/bottom)
    ('m320x568', 320, 568, True, (0, 0)), ('m360x800', 360, 800, True, (24, 0)), ('m375x812', 375, 812, True, (47, 34)),
    ('m390x844', 390, 844, True, (47, 34)), ('m412x915', 412, 915, True, (24, 0)), ('m430x932', 430, 932, True, (59, 34)),
    ('tab768x1024', 768, 1024, True, (0, 0)), ('land812x375', 812, 375, True, (0, 21)),
    ('lap1280x720', 1280, 720, False, (0, 0)), ('lap1366x768', 1366, 768, False, (0, 0)), ('pc1920x1080', 1920, 1080, False, (0, 0)),
    ('pc2560x1440', 2560, 1440, False, (0, 0)), ('tv3840x2160', 3840, 2160, False, (0, 0))]
REL2 = json.load(open(WORK + '/rel2/version.json', encoding='utf8')); REL2_INDEX = open(WORK + '/rel2/index.html', encoding='utf8').read()
LONG_NOTES = ['Thêm cột STT vào bảng kế hoạch sản xuất và cho phép sắp xếp theo thứ tự ưu tiên của từng lệnh', 'Sửa lỗi chồng chữ ở màn hình Gối đầu khi tên sản phẩm quá dài và có nhiều ký tự đặc biệt',
              'Tối ưu tốc độ tải trang Tổng quan trên điện thoại cấu hình thấp', 'Cải thiện giao diện popup cập nhật trên mobile', 'Bảo mật: kiểm tra quyền truy cập theo vai trò chặt chẽ hơn',
              'Đồng bộ dữ liệu nhân sự và chấm công ổn định hơn khi mạng yếu', 'Thêm báo cáo sản lượng theo ca', 'Sửa lỗi lệch số liệu khi xuất thành phẩm',
              'Tối ưu bộ nhớ khi mở nhiều tab', 'Cập nhật thư viện giao diện', 'MÃ_LỖI_RẤT_DÀI_KHÔNG_CÓ_KHOẢNG_TRẮNG_ABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789_ABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789',
              'Thêm mục mới 12', 'Thêm mục mới 13', 'Thêm mục mới 14']

MEASURE = r"""() => {
  const q = s => document.querySelector(s), root = q('#amg-force-update'); if (!root) return {err: 'không có popup'};
  const vw = innerWidth, vh = innerHeight, card = q('.amgf-card'), main = q('.amgf-main'), R = e => e.getBoundingClientRect(), vis = e => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none';
  const out = {vw, vh, issues: []}, c = R(card);
  out.card = {l: c.left, t: c.top, r: c.right, b: c.bottom, w: c.width, h: c.height};
  if (document.documentElement.scrollWidth > vw + 1 || document.body.scrollWidth > vw + 1 || root.scrollWidth > root.clientWidth + 1) out.issues.push('cuộn ngang trang/lớp phủ');
  if (c.left < -0.5 || c.top < -0.5 || c.right > vw + 0.5 || c.bottom > vh + 0.5) out.issues.push('khung vượt màn hình ' + JSON.stringify(out.card));
  if (Math.abs((c.left + c.right) / 2 - vw / 2) > 1.5) out.issues.push('không căn giữa ngang');
  const btns = [...root.querySelectorAll('button')].filter(vis); out.buttons = btns.map(b => b.textContent.trim());
  btns.forEach(b => { const r = R(b); if (r.bottom > vh + 0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.left < -0.5 || r.right > c.right + 0.5 || r.bottom > c.bottom + 0.5) out.issues.push('nút bị tràn/che: ' + b.textContent.trim()); if (r.height < 40) out.issues.push('nút quá thấp ' + r.height); });
  // tràn chữ theo chiều ngang trong mọi phần tử của thẻ
  root.querySelectorAll('.amgf-card *').forEach(e => { if (!vis(e)) return; const cs = getComputedStyle(e); if (e.tagName === 'svg' || e.closest('svg')) return; if (e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline') out.issues.push('tràn ngang: ' + e.className + ' "' + (e.textContent || '').slice(0, 30) + '"'); });
  // các khối trong vùng nội dung không chồng nhau
  const blocks = [...main.children].filter(vis).map(e => [e.className, R(e)]);
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) { const a = blocks[i][1], b = blocks[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1 && a.height > 0 && b.height > 0) out.issues.push('chồng khối: ' + blocks[i][0] + ' × ' + blocks[j][0]); }
  const kv = [...root.querySelectorAll('.amgf-kv')].filter(vis).map(R); if (kv.length === 2 && kv[0].left < kv[1].right - 1 && kv[1].left < kv[0].right - 1 && kv[0].top < kv[1].bottom - 1 && kv[1].top < kv[0].bottom - 1) out.issues.push('hai thẻ phiên bản chồng nhau');
  // không vỡ từ: từ dài nhất của tiêu đề/mô tả phải vừa chiều rộng khung chứa (ngoại trừ chuỗi cố tình không có khoảng trắng)
  const fit = (e, label) => { if (!vis(e)) return; const cs = getComputedStyle(e), w = e.clientWidth, s = document.createElement('span'); s.style.cssText = 'position:fixed;visibility:hidden;white-space:nowrap;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing + ';text-transform:' + cs.textTransform; document.body.appendChild(s); let worst = 0; String(e.textContent).split(/\s+/).forEach(t => { s.textContent = t; worst = Math.max(worst, s.getBoundingClientRect().width); }); s.remove(); if (worst > w + 1) out.issues.push('vỡ từ ở ' + label + ' (từ dài ' + Math.round(worst) + ' > ' + Math.round(w) + ')'); };
  fit(q('.amgf-h'), 'tiêu đề'); fit(q('.amgf-msg'), 'mô tả'); [...root.querySelectorAll('.amgf-kv b')].forEach(e => fit(e, 'phiên bản')); fit(q('.amgf-brand b'), 'tên hệ thống'); fit(q('.amgf-badge'), 'huy hiệu');
  const ul = q('.amgf-notes ul'); out.notes = ul ? {items: ul.children.length, scroll: ul.scrollHeight > ul.clientHeight + 1, h: ul.clientHeight} : null;
  out.mainScroll = main.scrollHeight > main.clientHeight + 1; out.mainDims = [main.scrollHeight, main.clientHeight, Math.round(c.height), vh];
  out.text = root.innerText; out.title = q('.amgf-h').innerText; out.phase = root.getAttribute('data-phase');
  out.logo = !!(q('.amgf-logo') && q('.amgf-logo').naturalWidth > 0);
  return out;
}"""

def ev(pg, js):
    for _ in range(6):
        try:
            pg.wait_for_function('window.AMG_FORCE', timeout=30000); return pg.evaluate(js)
        except Exception as e:
            if 'not defined' not in str(e) and 'context' not in str(e).lower(): raise
            time.sleep(1)
    raise RuntimeError('trang không ổn định')

def mock(ctx, notes, title, message, delay):
    v = dict(REL2); v['releaseNotes'] = notes
    if title: v['title'] = title
    if message: v['message'] = message
    def vj(route):
        if '_fu=' not in route.request.url: return route.continue_()   # chỉ giả lập cho Global Update Manager (có _fu); OTA cũ vẫn thấy bản thật
        if delay[0]: delay.append(route); return          # GIỮ yêu cầu (không chặn vòng lặp); bài test sẽ hủy sau khi đo
        route.fulfill(status=200, content_type='application/json', body=json.dumps(v, ensure_ascii=False), headers={'cache-control': 'no-store'})
    def ix(route): route.fulfill(status=200, content_type='text/html; charset=utf-8', body=REL2_INDEX, headers={'cache-control': 'no-store'})
    ctx.route('**/version.json*', vj); ctx.route('**/index.html?_fu*', ix)

def check(name, state, m, expect_text, need_scroll=False, strict_main=True):
    base = f'{name}/{state}'
    if m.get('err'): ok(base + ' có popup', False, m['err']); return
    if not m.get('card'): return
    ok(base + ': bố cục không lỗi', not m['issues'], m['issues'])
    ok(base + ': đủ thông tin', all(t.lower() in m['text'].lower() for t in expect_text), [t for t in expect_text if t.lower() not in m['text'].lower()])
    ok(base + ': logo hiển thị', m['logo'])
    if need_scroll and m['notes']: ok(base + ': danh sách nội dung cuộn riêng, khung không vượt màn hình', m['notes']['scroll'] and m['card']['h'] <= m['vh'] + 0.5, m['notes'])
    if strict_main: ok(base + ': chỉ danh sách cập nhật cuộn (vùng nội dung không cuộn)', not m['mainScroll'], m.get('mainDims'))

INIT_DONE = "if(location.search.indexOf('done=1')>=0){localStorage.setItem('amg_force_lock_v1',JSON.stringify({t:Date.now(),remote:{buildId:'1.1.1-aaaaaaa',version:'1.1.1',releaseDate:'2026-12-05T23:00:00Z',releaseNotes:[]}}));window.__AMG_FORCE_TEST.doneMs=600000;}"
reset_site('rel1'); srv = start_server()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h, mob, (st, sb) in VIEWS:
        ctx = b.new_context(bypass_csp=True, viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, device_scale_factor=2 if mob else 1)
        ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:600000,noRealtime:true,noLeader:true};" + INIT_DONE)
        delay = [0]; notes = ['Thêm cột STT vào bảng kế hoạch', 'Sửa lỗi chồng chữ ở Gối đầu', 'Tối ưu tốc độ tải trang']
        mock(ctx, notes, None, None, delay)
        pg, _ = boot(ctx)   # đợi Service Worker kiểm soát trang (lần tải đầu tiên có một lần nạp lại của ứng dụng)
        try:
            cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': st, 'bottom': sb, 'left': 0, 'right': 0}})
        except Exception as e: pass
        ev(pg, "AMG_FORCE.check()"); wait_lock(pg, 20000); time.sleep(.4)
        m = pg.evaluate(MEASURE); pg.screenshot(path=f'{SH}/{name}_1_khoa.png')
        base = ['Đã có phiên bản mới!', 'v1.1.1', 'v1.1.2', '1.1.2-bbbbbbb', '1.1.1-aaaaaaa', 'Ngày phát hành', 'Nội dung cập nhật', 'Thêm cột STT', 'CẬP NHẬT NGAY', 'Bản cập nhật bắt buộc', 'Hệ thống vừa phát hành']
        check(name, 'khoa', m, base, strict_main=True)
        if st or sb:
            ok(f'{name}/khoa: tôn trọng safe-area (đỉnh {st}px, đáy {sb}px)', m['card']['t'] >= st - 0.5 and m['card']['b'] <= m['vh'] - sb + 0.5, m['card'])
        # nội dung RẤT DÀI + chuỗi không khoảng trắng + tiêu đề/mô tả dài
        ctx.unroute('**/version.json*'); mock(ctx, LONG_NOTES, 'Cập nhật quan trọng cho toàn bộ hệ thống quản lý sản xuất AOMAGA', 'Phiên bản này bổ sung nhiều tính năng mới và sửa nhiều lỗi quan trọng, vui lòng cập nhật ngay để tiếp tục sử dụng AOMAGA MES.', delay)
        ev(pg, "AMG_FORCE.check()"); time.sleep(1.2); pg.wait_for_selector('.amgf-notes ul', state='attached', timeout=15000); pg.evaluate("document.querySelector('.amgf-notes ul').scrollTop=0"); time.sleep(.3)
        m2 = pg.evaluate(MEASURE); pg.screenshot(path=f'{SH}/{name}_2_noidung_dai.png')
        check(name, 'noidung_dai', m2, ['Cập nhật quan trọng', 'CẬP NHẬT NGAY', 'Nội dung cập nhật'], need_scroll=True, strict_main=(h >= 700))
        ok(f'{name}/noidung_dai: đủ 14 mục trong danh sách (không mất nội dung)', m2['notes'] and m2['notes']['items'] == 14, m2['notes'])
        # đang cập nhật (kẹt ở bước kết nối bằng cách trì hoãn version.json)
        delay[0] = 1; pg.click('[data-testid=force-update-go]'); time.sleep(1.2)
        m3 = pg.evaluate(MEASURE); pg.screenshot(path=f'{SH}/{name}_3_dang_cap_nhat.png')
        check(name, 'dang_cap_nhat', m3, ['Đang kết nối máy chủ', 'ĐANG CẬP NHẬT'], strict_main=(h >= 700))
        ok(f'{name}/dang_cap_nhat: nút bị khóa (không bấm lặp)', pg.evaluate("document.querySelector('[data-testid=force-update-go]').disabled") is True)
        # lỗi mạng thật: hủy các yêu cầu đang giữ → "Failed to fetch"
        delay[0] = 0
        for r in delay[1:]:
            try: r.abort('failed')
            except Exception: pass
        pg.wait_for_selector('[data-testid=force-update-retry]', state='visible', timeout=40000); time.sleep(.4)
        m4 = pg.evaluate(MEASURE); pg.screenshot(path=f'{SH}/{name}_4_loi.png')
        check(name, 'loi', m4, ['Cập nhật chưa hoàn tất', 'THỬ LẠI', 'TẢI LẠI ỨNG DỤNG', 'mạng'], strict_main=(h >= 700))
        ctx.close()
        # hoàn tất cập nhật
        ctx = b.new_context(bypass_csp=True, viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, device_scale_factor=2 if mob else 1)
        ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:600000,noRealtime:true,noLeader:true};" + INIT_DONE)
        pg = ctx.new_page(); pg.goto(URL + '?done=1'); pg.wait_for_selector('#amg-force-update', state='visible', timeout=30000); time.sleep(.4)
        m5 = pg.evaluate(MEASURE); pg.screenshot(path=f'{SH}/{name}_5_hoan_tat.png')
        check(name, 'hoan_tat', m5, ['Hoàn tất cập nhật', 'Đang chạy phiên bản v1.1.1'], strict_main=True)
        ctx.close()
    b.close()
finally:
    srv.terminate()
sys.exit(done())
