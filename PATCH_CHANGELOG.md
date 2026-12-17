# PATCH_CHANGELOG — v85.0 Enterprise Premium UI

Chỉ thay đổi HIỂN THỊ. Không đổi logic nghiệp vụ, dữ liệu, database, phân quyền, realtime, OTA/Force Update.

## v85.1 — Premium Polish (bổ sung)
- Sidebar rộng 268px: hiển thị đủ tên tab dài (vd. "Theo dõi thời gian dừng máy"), vạch nhấn mục đang chọn, tự nén khoảng cách khi màn thấp ≤900px nên hiện đủ các nhóm.
- Card/bảng: bóng 2 lớp, tiêu đề cột nhỏ gọn, hàng xen kẽ, hover xanh nhạt; thanh cuộn mảnh; focus bàn phím thống nhất.
- Thẻ KPI tab Dừng máy đồng bộ chuẩn (nhãn 1 dòng, 2 cột trên tablet/mobile).
- Tab con: trên mobile cuộn ngang một hàng thay vì xuống 3 hàng; thẻ thống kê Quản trị không cắt chữ trên mobile.

## v85.2 — Bảng → thẻ trên điện thoại
- `amgTableCards()` (ui/premium.js) tự gắn `data-label` từ tiêu đề cột; ≤560px mọi `.mes-table` ≥4 cột hiển thị dạng thẻ 2 cột có nhãn (Chất lượng, Báo cáo nâng cao, Phân quyền, danh sách nhân sự…). Chỉ thêm thuộc tính hiển thị, không đổi dữ liệu/sự kiện.

## File mới
- `ui/premium.js` — Design System hợp nhất: token chữ/màu trạng thái/khoảng cách, CSS chống xuống dòng vụn, Reduce Motion, `LoadingSkeleton`, `amgToast`.
- `docs/kiem-thu/accept85_premium_ui.js` — 15 kiểm thử nghiệm thu lớp giao diện mới.

## File đã sửa
- `ui/globalstyle.js` — nhúng `amgPremiumCss()` làm lớp cuối cùng trong cùng thẻ `<style>`.
- `ui/components.js` — `SectionHeading` thành PageHeader chuẩn (`pm-pagehead`).
- `ui/recordkit.js` — GuideBox gọn hơn; toast phản hồi khi xuất Excel.
- `modules/plan/plan.js` — `amgKpiTile` (nhãn 1 dòng, số + ghi chú cùng hàng, tooltip); lưới KPI; khoảng ngày gom nhóm.
- `modules/orders/ordersboard.js` — KPI gọn, bộ lọc sắp xếp + ngày gộp một hàng, khoảng ngày gom nhóm.
- `modules/dashboard/overview.js`, `dashboard.js` — tooltip đầy đủ cho KPI.
- `index.html`, `sw.js` — nạp `premium.js`, nâng phiên bản v85.0, cache `mes-v85-0-enterprise-premium`.
- `docs/kiem-thu/check_assets.js`, `chay_tat_ca.sh` — cập nhật phiên bản, thêm test v85.

## Thành phần dùng chung đã nâng cấp
Sidebar (mục 1 dòng, logo gọn), Global Header (cao 56px, không chồng lấn ở 320px), PageHeader, KPI (`.amg-kpi`, `.dx-kpi`, `.ov-km`), FilterPanel/SearchBar, Badge/Button (không tách dòng), Skeleton, Toast, Modal (hiệu ứng mượt).

## Breakpoint
≤560 (mobile) · ≤860 (tablet dọc/menu) · ≤1100 (laptop nhỏ) · ≥2200 (TV/2K+). Cỡ chữ theo `--amg-fs`.

## Kiểm thử
- Trình duyệt thật: 16 tab × 11 độ phân giải (320→2560) = 176 màn, 0 lỗi tràn ngang/chồng lấn/lỗi JS; TV Mode 1366/1920/3840 đạt.
- Xuống dòng ngắn (dò tự động): giảm ~38% ở 1366px, ~27% ở 390px.
- Jsdom: 37/40 bộ đạt; 3 bộ (ota_core, ota_android, accept78_force_update) lỗi y hệt trên source gốc do môi trường.

## Cập nhật GitHub
Giải nén PATCH ZIP đè lên thư mục dự án (giữ nguyên đường dẫn), sau đó:
```
git status
git add .
git commit -m "Upgrade AOMAGA MES Enterprise Premium UI"
git push origin main
```
Nếu dùng nhánh khác, thay `main` bằng tên nhánh (`git branch --show-current`). Sau khi deploy, người dùng cần tải lại trang một lần để Service Worker nhận cache v85.

## v88 — Tổng quan & tự tải lại
- Tự tải lại / cập nhật phiên bản: sau khi tải lại luôn về tab **Tổng quan** (không còn giữ tab cũ). Phiên đăng nhập vẫn được giữ.
- Tổng quan: bỏ thẻ "Theo dõi sản xuất trực tiếp".
- "Đơn hàng cần chú ý" cao bằng cột "Hoạt động gần đây" + "Cảnh báo & việc cần xử lý" (màn ≥1500px); danh sách tự cuộn trong thẻ, tiêu đề bảng dính trên.
- Giao diện mới: tab lọc có huy hiệu số lượng, vạch màu trạng thái từng dòng, tiêu đề thẻ có biểu tượng nền, hàng cảnh báo/hoạt động thoáng hơn.

## v89 — Tổ trưởng sửa/hủy sản lượng ở Kế hoạch SX
- Chi tiết lệnh (tab Kế hoạch SX → Lịch sử ghi sản lượng): mỗi lượt có nút **Sửa** (đổi số lượng đúng) và **Hủy** (ghi nhầm/ghi trùng/quá sản lượng). Admin, Quản đốc và Tổ trưởng dùng được; Nhân viên thì không.
- Tổ trưởng bắt buộc ghi lý do; lịch sử sửa + lý do được lưu và vào nhật ký. Sản lượng của lệnh và của công đoạn trong đơn tự điều chỉnh theo chênh lệch (một giao dịch).
- Cổng ghi (core/policy.js): Tổ trưởng chỉ đổi được số lượng/trạng thái hủy của lượt, không đổi đơn/máy/công đoạn/người ghi; lượt đã hủy bị khóa; không xóa hẳn lượt. Đơn đã hoàn thành vẫn phải mở lại trước khi sửa.

## v90 — Sửa sản lượng ghi nhầm: đơn giản hơn
- Hộp thoại "Sửa sản lượng đã ghi" gọn: chọn **Sửa số lượng / Xóa lượt**, chọn lý do bằng một chạm (Nhập nhầm số · Ghi trùng lượt · Quá sản lượng · Nhập nhầm máy/đơn), Enter để lưu.
- Xem trước ngay: số lệnh sau khi sửa so với kế hoạch và mức thay đổi; nút "Giảm về đúng kế hoạch" khi lệnh đang vượt.
- Nút **Sửa** có ngay trong hộp thoại "Ghi sản lượng" (các lượt ghi gần nhất) và trong Chi tiết lệnh; Chi tiết lệnh cảnh báo khi lệnh vượt kế hoạch.
- Lý do bắt buộc với Tổ trưởng; Admin/Quản đốc không bắt buộc.

## v91 — Chống treo ở "Đang tải phiên bản mới"
- sw.js: tải bản mới chỉ 6 tệp song song (trước đây cả trăm yêu cầu cùng lúc làm máy yếu/mạng chập chờn/proxy bị nghẽn), mỗi tệp tối đa 30 giây và tự thử lại 3 lần; tệp lỗi bị bỏ qua, đợt cài đặt luôn kết thúc. Bộ kiểm tra đủ tệp của forceupdate.js vẫn chặn áp dụng nếu thiếu.
- Thêm test accept91_sw_install.js.
