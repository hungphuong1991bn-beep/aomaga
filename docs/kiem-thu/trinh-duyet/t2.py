from lib import *
import sys
res=[]
def T(name,cond,extra=""):
    res.append(("PASS" if cond else "FAIL",name,extra)); print(res[-1][0],name,extra)
TODAY="2026-11-27"
def kpi(pg,label):
    for el in pg.locator(".dx-kpi").all():
        t=el.inner_text().split("\n")
        if t[0].strip().lower()==label.lower(): return t[1].strip()
    return None
with sync_playwright() as p:
    b,pg,errs=open_app(p)
    login(pg)
    pg.wait_for_timeout(800)
    seed=f"""(async()=>{{
      const d=db; const day='{TODAY}';
      await d.collection(FS.attendance).doc(day).set({{NV001:{{caNgay:true}},NV002:{{caNgay:true,diLamMuon:true}},NV003:{{nghiPhep:true}},NV004:{{nghiKhongPhep:true}},NV005:{{caDem:true,veSom:true}}}});
      const ot=(id,s,h,st)=>d.collection('overtime').doc(id).set({{id,staffId:s,date:day,hours:h,status:st,reason:'Gấp đơn'}});
      await ot('TC1','NV001',2,'da_duyet'); await ot('TC2','NV002',3,'da_duyet'); await ot('TC3','NV003',4,'cho_duyet');
      const tr=(id,s,o)=>d.collection('training').doc(id).set(Object.assign({{id,staffId:s,kind:'dao_tao',title:'An toàn máy',date:day,trainer:'QC'}},o));
      await tr('DT1','NV001',{{result:'chua'}}); await tr('DT2','NV002',{{result:'dat',expiry:'2026-11-26'}}); await tr('DT3','NV004',{{result:'dat',expiry:'2027-06-01',date:'2026-10-01'}});
      await d.collection(FS.staff).doc('NV010').set({{joinDate:'2026-11-20',position:'Công nhân',contractType:'Thử việc',phone:'0912345678',managerId:'NV001'}},{{merge:true}});
      return 'ok';}})()"""
    print("seed:",pg.evaluate(seed))
    pg.wait_for_timeout(800)
    pg.locator("button.mes-nav-item").filter(has_text=re.compile(r"^\s*Nhân sự\s*$")).last.click()
    pg.wait_for_timeout(1200)
    exp={"Tổng nhân viên":"53","Đang làm việc":"53","Nhân viên mới":"1","Có mặt":"3","Đi muộn":"1","Nghỉ phép":"1","Vắng không phép":"1","Đang tăng ca":"2","Tổng giờ tăng ca":"5","Cần đào tạo":"2","Lượt đào tạo trong kỳ":"2"}
    for k,v in exp.items(): T("KPI "+k,kpi(pg,k)==v,f"got {kpi(pg,k)} want {v}")
    # drill-down
    pg.locator(".dx-kpi",has_text="Đi muộn").click(); pg.wait_for_timeout(300)
    T("Drill Đi muộn hiện đúng 1 người", pg.locator(".hr-list-row").count()==1, pg.locator(".hr-list-row").first.inner_text().replace("\n"," ") if pg.locator(".hr-list-row").count() else "")
    pg.locator(".hr-list-row").first.click(); pg.wait_for_timeout(400)
    T("Mở hồ sơ từ drill-down", pg.locator(".hr-drawer").count()==1)
    pg.screenshot(path="/tmp/e2e/s2_profile.png")
    for tab in ["Công việc","Chấm công","Đào tạo","Lịch sử"]:
        pg.locator(".hr-drawer [role=tab]",has_text=tab).click(); pg.wait_for_timeout(200)
        if tab=="Chấm công":
            t=pg.locator(".hr-drawer-b").inner_text(); T("Chấm công NV002: đi muộn 1 & tăng ca 3 giờ", "Số lần đi muộn\n1" in t and "3 giờ (1 lần)" in t, t.replace("\n"," | ")[:300])
        if tab=="Đào tạo":
            t=pg.locator(".hr-drawer-b").inner_text(); T("Đào tạo NV002 có An toàn máy + Hết hiệu lực","An toàn máy" in t and "Hết hiệu lực" in t)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    T("Esc đóng drawer", pg.locator(".hr-drawer").count()==0)
    # tháng
    pg.locator("select").first.select_option("month"); pg.wait_for_timeout(300)
    T("KPI tháng Có đi làm=3", kpi(pg,"Có đi làm")=="3", str(kpi(pg,"Có đi làm")))
    # list tab
    pg.get_by_role("tab",name="Danh sách nhân viên").click(); pg.wait_for_timeout(400)
    T("Danh sách: 20 dòng đầu + đếm", pg.locator("tbody tr").count()==20 and "53 / 53" in pg.inner_text("body"))
    pg.get_by_label("Tìm nhân viên").fill("tuyen"); pg.wait_for_timeout(300)
    T("Tìm không dấu 'tuyen' ra Phùng Văn Tuyến", pg.locator("tbody tr").count()>=1 and "Tuyến" in pg.locator("tbody").inner_text(), str(pg.locator("tbody tr").count()))
    pg.get_by_label("Tìm nhân viên").fill("0912345678"); pg.wait_for_timeout(300)
    T("Tìm theo số điện thoại (admin)", pg.locator("tbody tr").count()==1)
    pg.get_by_label("Tìm nhân viên").fill(""); pg.wait_for_timeout(200)
    pg.get_by_label("Tất cả tổ").select_option("KÉO"); pg.wait_for_timeout(300)
    T("Lọc tổ KÉO = 16", "16 / 53" in pg.inner_text("body"))
    pg.get_by_label("Tất cả tổ").select_option("all")
    pg.get_by_role("button",name="Nhân viên mới").click(); pg.wait_for_timeout(300)
    T("Chip Nhân viên mới = 1", "1 / 53" in pg.inner_text("body"))
    pg.get_by_role("button",name="Tất cả",exact=True).click()
    pg.get_by_role("button",name="Dạng thẻ").click(); pg.wait_for_timeout(300)
    T("Dạng thẻ hiển thị 20 thẻ", pg.locator(".hr-card").count()==20)
    pg.screenshot(path="/tmp/e2e/s3_cards.png")
    pg.get_by_role("button",name="Dạng bảng").click()
    pg.get_by_role("button",name="Xuất Excel").click(); pg.wait_for_timeout(300)
    x=pg.evaluate("window.__xlsx&&{fn:window.__xlsx.fn,n:window.__xlsx.wb.s[0].ws.__d.length,keys:Object.keys(window.__xlsx.wb.s[0].ws.__d[0])}")
    T("Xuất Excel đúng số dòng & cột", x and x["n"]==53 and "Mã NV" in x["keys"], str(x))
    # pager
    pg.get_by_role("button",name="2",exact=True).click(); pg.wait_for_timeout(200)
    T("Trang 2 có 20 dòng", pg.locator("tbody tr").count()==20)
    pg.screenshot(path="/tmp/e2e/s4_list.png")
    print("ERRS",[e for e in errs if "ERR_FAILED" not in e])
    b.close()
print(sum(1 for r in res if r[0]=="FAIL"),"FAIL /",len(res))
