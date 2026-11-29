# v63 — Giao diện Đơn hàng, Quản trị, khởi động; dọn "Đơn đã xóa"

## Tab Đơn hàng
- 15 cột và mọi thông tin giữ nguyên; chỉ nâng cấp kiểu chữ (Inter, số tabular), khoảng cách, ô Quy cách dạng thẻ chữ mono, số lượng + đơn vị, ngày nhận kèm giờ, chip "Còn N ngày / Giao hôm nay / Trễ N ngày", nhãn Ưu tiên (cờ) và Trạng thái dạng viên thuốc.
- Bảng dùng khi vùng nội dung ≥ 1440px (đủ cho 15 cột, không vỡ khung); hẹp hơn tự chuyển sang thẻ dòng đủ thông tin. Chữ dài tự xuống dòng, không cắt.

## Quản trị hệ thống
- Thẻ trạng thái nhanh + 5 tab: Tài khoản · Đơn đã xóa · Dữ liệu & đồng bộ · Cập nhật · Nhật ký (có tìm kiếm, lọc, "xem thêm").
- Đã bỏ thẻ hướng dẫn chia sẻ link Claude.ai (lỗi thời).

## Đơn đã xóa (chỉ Admin)
- Khôi phục từng đơn: bắt buộc lý do ≥ 3 ký tự, ghi tombstoneLog + Audit `order_restore`.
- **Xóa tất cả / từng đơn đã xóa**: `db.purgeDeleted("orders", "all" | [ids], {reason, confirmed:true})`. Bắt buộc lý do + gõ XOA; ghi tombstoneLog (`purge`) + Audit `order_purge`.
- Dọn = xóa bản chụp khôi phục khỏi máy chủ nhưng **giữ dấu chặn rút gọn** (`purged:true`) để đơn không tự sống lại từ F5, hàng đợi cũ hay thiết bị khác. Sau khi dọn chỉ lấy lại được từ tệp sao lưu. Nên tải sao lưu trước.
- Tab "Lịch sử" hiển thị xóa / khôi phục / dọn.

## Khởi động
- Splash mới: hiện ngay, thanh tiến độ theo số tệp đã tải, tan dần sau khi khung hình đầu được vẽ; tôn trọng `prefers-reduced-motion`.
- Mã ứng dụng tải bằng `defer` (không chặn vẽ splash, thứ tự giữ nguyên); đăng ký Service Worker sau sự kiện `load`. Splash của bản Windows cũng được làm mới. Tham số phiên bản `?v=63.0`.

## Kiểm thử
`accept63_purge.js` (5 kịch bản) và `e2e/e2e_admin63.js` (12 kiểm tra giao diện); toàn bộ bộ test cũ vẫn đạt.
