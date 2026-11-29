from lib import *
res=[]
def T(n,c,e=""): res.append(c); print("PASS" if c else "FAIL",n,e)
def goto_staff(pg):
    pg.locator("button.mes-nav-item").filter(has_text=re.compile(r"^\s*Nhân sự\s*$")).last.click(); pg.wait_for_timeout(900)
def overflow(pg): return pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
with sync_playwright() as p:
    for name,vp in [("mobile",{"width":390,"height":800}),("tablet",{"width":820,"height":1100})]:
        b,pg,errs=open_app(p,vp); login(pg)
        # mở menu nếu sidebar thu gọn trên mobile
        if pg.get_by_label("Mở menu").is_visible():
            pg.get_by_label("Mở menu").click(); pg.wait_for_timeout(400)
        pg.locator("button.mes-nav-item").filter(has_text=re.compile(r"^\s*Nhân sự\s*$")).last.click(); pg.wait_for_timeout(1000)
        pg.screenshot(path=f"/tmp/e2e/m_{name}_overview.png")
        o=overflow(pg); T(f"{name}: tổng quan không tràn ngang",o[0]<=o[1],str(o))
        pg.get_by_role("tab",name="Danh sách nhân viên").click(); pg.wait_for_timeout(500)
        o=overflow(pg); T(f"{name}: danh sách không tràn ngang",o[0]<=o[1],str(o))
        T(f"{name}: dùng dạng thẻ (không bảng)", pg.locator(".hr-card").count()>0 and pg.locator("tbody tr").count()==0 if name=="mobile" else True, f"cards={pg.locator('.hr-card').count()} rows={pg.locator('tbody tr').count()}")
        pg.screenshot(path=f"/tmp/e2e/m_{name}_list.png")
        first=pg.locator(".hr-card").first if pg.locator(".hr-card").count() else pg.locator("tbody tr").first.locator("button.hr-row-link")
        first.click(); pg.wait_for_timeout(400)
        dw=pg.locator(".hr-drawer").evaluate("e=>e.getBoundingClientRect().width")
        T(f"{name}: drawer vừa màn hình", dw<=vp["width"]+0.5, str(dw)); o=overflow(pg); T(f"{name}: mở hồ sơ không tràn ngang",o[0]<=o[1],str(o))
        pg.screenshot(path=f"/tmp/e2e/m_{name}_profile.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        pg.get_by_role("tab",name="Điểm danh theo ngày").click(); pg.wait_for_timeout(500)
        o=overflow(pg); print("INFO điểm danh (chưa đổi, giai đoạn 2):",name,o)
        print("ERRS",[e for e in errs if "ERR_FAILED" not in e]); b.close()
print(res.count(False),"FAIL /",len(res))
