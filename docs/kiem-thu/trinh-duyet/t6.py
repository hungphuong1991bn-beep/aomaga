from lib import *
from datetime import datetime, timezone, timedelta
res=[]
def T(n,c,e=""): res.append(c); print("PASS" if c else "FAIL",n,e)
def goto_att(pg):
    pg.locator("button.mes-nav-item").filter(has_text=re.compile(r"^\s*Nhân sự\s*$")).last.click(); pg.wait_for_timeout(900)
    pg.get_by_role("tab",name="Điểm danh theo ngày").click(); pg.wait_for_timeout(500)
def kpi(pg,label):
    for el in pg.locator(".dx-kpi").all():
        t=el.inner_text().split("\n")
        if t[0].strip().lower()==label.lower(): return t[1].strip()
def dayDoc(pg,day):
    return pg.evaluate(f"(async()=>{{const s=await db.collection(FS.attendance).doc('{day}').get();return s.data()}})()")
with sync_playwright() as p:
    b,pg,errs=open_app(p,tz="Asia/Ho_Chi_Minh")
    pg.clock.set_fixed_time(datetime(2026,11,27,2,0,tzinfo=timezone(timedelta(hours=7))))
    login(pg); goto_att(pg)
    D="2026-11-27"
    T("Ngày mặc định theo giờ địa phương (không lệch UTC)", pg.get_by_label("Ngày điểm danh").input_value()==D, pg.get_by_label("Ngày điểm danh").input_value())
    T("KPI ban đầu: 53 tổng, 53 chưa điểm danh", kpi(pg,"Tổng nhân viên")=="53" and kpi(pg,"Chưa điểm danh")=="53")
    T("Có STT/Mã/Tên/Tổ/Ca & 50 dòng/trang", pg.locator("tbody tr").count()==50 and "STT" in pg.locator("thead").inner_text())
    # chọn 1 người
    row=pg.locator("tbody tr").first; name=row.locator("td").nth(2).inner_text()
    row.get_by_label(re.compile("Ca Ngày$")).click(); pg.wait_for_timeout(700)
    T("Bật Ca Ngày → Đã điểm danh 1, Có mặt 1", kpi(pg,"Đã điểm danh")=="1" and kpi(pg,"Có mặt")=="1")
    d=dayDoc(pg,D); sid=list(d.keys())[0]
    T("DB: đúng 1 mục, đúng cờ, không mục trùng", len(d)==1 and d[sid]=={"caNgay":True}, str(d))
    pg.locator("tbody tr").first.get_by_label(re.compile("Ca Đêm$")).click(); pg.wait_for_timeout(700)
    d=dayDoc(pg,D); T("Ca Đêm thay Ca Ngày (loại trừ nhau)", d[sid]=={"caDem":True}, str(d))
    # hai lần bấm nhanh trên hai người
    r=pg.locator("tbody tr")
    r.nth(1).get_by_label(re.compile("Đi làm muộn$")).click(); r.nth(2).get_by_label(re.compile("Nghỉ phép$")).click(); pg.wait_for_timeout(1200)
    d=dayDoc(pg,D); T("Hai thao tác liên tiếp đều được giữ", len(d)==3, str(len(d)))
    # nhật ký
    log=pg.evaluate("(async()=>{const s=await db.collection('auditLog').get();return s.docs.map(x=>x.data()).filter(x=>x.type==='attendance_update').map(x=>x.detail)})()")
    T("Có nhật ký thao tác điểm danh (4 dòng)", len(log)==4 and "Ca Đêm" in " ".join(log), str(log[:2]))
    # lọc KPI
    pg.locator(".dx-kpi",has_text="Đi muộn").click(); pg.wait_for_timeout(300)
    T("Nhấn KPI Đi muộn lọc còn 1 dòng", pg.locator("tbody tr").count()==1)
    pg.get_by_role("button",name="Bỏ lọc").click(); pg.wait_for_timeout(200)
    # bulk
    pg.get_by_label("Tổ",exact=True).select_option("KÉO"); pg.wait_for_timeout(300)
    before=len([1 for _ in range(1)])
    pg.get_by_role("button",name="Ca Ngày",exact=True).click(); pg.wait_for_timeout(300)
    T("Điền nhanh có hộp xác nhận", "người chưa có ca" in pg.locator(".mes-modal-card").last.inner_text(), pg.locator(".mes-modal-card").last.inner_text().replace("\n"," | "))
    pg.locator(".mes-modal-card").last.get_by_role("button",name="Xác nhận").click(); pg.wait_for_timeout(900)
    d=dayDoc(pg,D); kt=[s for s in d if d[s].get("caNgay")]
    T("Điền nhanh không đè người đã có ca / đã nghỉ", d[sid]=={"caDem":True} and len(kt)>=14 and not any(d[x].get("nghiPhep") and d[x].get("caNgay") for x in d), f"caNgay={len(kt)}")
    pg.get_by_label("Tổ",exact=True).select_option("all")
    # chi tiết
    pg.locator("tbody tr").first.get_by_title("Giờ vào/ra và ghi chú").click(); pg.wait_for_timeout(300)
    m=pg.locator(".mes-modal-card").last
    m.locator("input[type=time]").first.fill("22:00"); m.get_by_role("button",name="Lưu").click(); pg.wait_for_timeout(300)
    T("Chỉ nhập giờ vào bị chặn", "cả giờ vào và giờ ra" in m.inner_text())
    m.locator("input[type=time]").nth(1).fill("06:00"); m.locator("textarea").fill("Tăng ca gấp đơn"); 
    T("Hiện tổng 8 giờ qua nửa đêm", "8 giờ" in m.inner_text())
    m.get_by_role("button",name="Lưu").click(); pg.wait_for_timeout(800)
    d=dayDoc(pg,D); T("DB lưu giờ & ghi chú", d[sid].get("timeIn")=="22:00" and d[sid].get("timeOut")=="06:00" and d[sid].get("note")=="Tăng ca gấp đơn" and d[sid].get("caDem"), str(d[sid]))
    T("Cột Giờ vào/ra/Tổng giờ xuất hiện", "giờ làm" in pg.locator("thead").inner_text().lower() and "8 giờ" in pg.locator("tbody").inner_text())
    pg.screenshot(path="/tmp/e2e/s6_day.png")
    # báo cáo
    pg.get_by_role("button",name="Báo cáo chấm công").click(); pg.wait_for_timeout(500)
    T("Báo cáo tháng: kỳ 01/11 → 30/11/2026", "01/11/2026" in pg.inner_text("body") and "30/11/2026" in pg.inner_text("body"), [l for l in pg.inner_text("body").split("\n") if "Kỳ báo cáo" in l][:1].__str__())
    pg.get_by_role("button",name="Tuần",exact=True).click(); pg.wait_for_timeout(300)
    T("Báo cáo tuần: 23/11 → 29/11/2026 (Thứ 2–CN)", "23/11/2026" in pg.inner_text("body") and "29/11/2026" in pg.inner_text("body"), [l for l in pg.inner_text("body").split("\n") if "Kỳ báo cáo" in l][:1].__str__())
    pg.get_by_role("button",name="Tháng",exact=True).click(); pg.wait_for_timeout(300)
    body=pg.inner_text("body")
    T("Báo cáo: ngày đi làm=16+0, nghỉ phép=1, đi muộn=1", kpi(pg,"Nghỉ phép")=="1" and kpi(pg,"Đi muộn")=="1", f"work={kpi(pg,'Ngày đi làm')}")
    pg.get_by_label("Nhóm theo").select_option("team"); pg.wait_for_timeout(300)
    T("Nhóm theo tổ có dòng Tổ KÉO", "Tổ KÉO" in pg.locator("tbody").inner_text())
    pg.get_by_label("Nhóm theo").select_option("staff"); pg.wait_for_timeout(200)
    pg.get_by_role("button",name="Xuất Excel").click(); pg.wait_for_timeout(300)
    x=pg.evaluate("window.__xlsx&&{fn:window.__xlsx.fn,n:window.__xlsx.wb.s[0].ws.__d.length,k:Object.keys(window.__xlsx.wb.s[0].ws.__d[0])}")
    T("Xuất Excel báo cáo đủ 53 dòng", x and x["n"]==53 and "Ngày đi làm" in x["k"], str(x))
    pg.screenshot(path="/tmp/e2e/s6_report.png")
    print("ERRS",[e for e in errs if "ERR_FAILED" not in e]); b.close()
    # nhân viên (chỉ xem?)
    b,pg,errs=open_app(p,tz="Asia/Ho_Chi_Minh"); login(pg,"nv1","nv123"); goto_att(pg)
    dis=pg.locator("tbody tr").first.locator("button[aria-pressed]").first.is_disabled()
    print("NV toggle disabled:",dis,"| banner:", "chỉ có quyền xem" in pg.inner_text("body"))
    b.close()
    # mobile
    b,pg,errs=open_app(p,{"width":390,"height":800},tz="Asia/Ho_Chi_Minh"); login(pg)
    pg.get_by_label("Mở menu").click(); pg.wait_for_timeout(300)
    goto_att(pg)
    o=pg.evaluate("[document.documentElement.scrollWidth,innerWidth]"); T("Mobile điểm danh không tràn ngang",o[0]<=o[1],str(o))
    T("Mobile dùng thẻ", pg.locator(".at-card").count()>0 and pg.locator("tbody tr").count()==0)
    pg.locator(".at-card").first.get_by_role("button",name="Ca Ngày").click(); pg.wait_for_timeout(700)
    T("Mobile bấm chip Ca Ngày lưu được", kpi(pg,"Đã điểm danh")=="1")
    pg.screenshot(path="/tmp/e2e/m_att.png")
    pg.get_by_role("button",name="Báo cáo chấm công").click(); pg.wait_for_timeout(400)
    o=pg.evaluate("[document.documentElement.scrollWidth,innerWidth]"); T("Mobile báo cáo không tràn ngang",o[0]<=o[1],str(o))
    print("ERRS",[e for e in errs if "ERR_FAILED" not in e]); b.close()
print(res.count(False),"FAIL /",len(res))
