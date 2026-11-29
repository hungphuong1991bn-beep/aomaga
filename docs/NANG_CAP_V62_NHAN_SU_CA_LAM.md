# Nâng cấp v62 — Nhân sự: danh mục ca, giờ 24 giờ, phân ca an toàn

## Đã làm (chạy được, có kiểm thử accept62_hr_shifts.js)
- Danh mục ca trong `schedule/_settings.shifts` (mã, tên, loại ngày/chiều/đêm/khác, giờ, nghỉ giữa ca, công chuẩn, trạng thái). Ca chỉ "ngừng sử dụng", không xóa.
- Giờ 24 giờ HH:mm; ca qua ngày (kết thúc ≤ bắt đầu) kết thúc ngày hôm sau; bắt đầu = kết thúc bị từ chối.
- Giữ giờ hiện hành (ca ngày 06:00–18:00, ca đêm 18:00–06:00). Mẫu 3 ca 8 giờ là nút áp dụng thủ công, chỉ cho lịch mới.
- Kiểm tra: đã có lịch, trùng giờ liền kề, ghi nghỉ phép, giới hạn giờ, nghỉ tối thiểu, ngày nghỉ hằng tuần, chưa thuộc tổ. Xem trước trước khi lưu; ghi lại kiểm tra lúc ghi nên không đè lịch người khác vừa xếp.
- Sao chép ngày/tuần/tổ→tổ, chọn nhiều người, mẫu luân phiên (nhóm lệch pha), danh sách Chưa xếp ca/Nghỉ phép/Đổi ca.
- Sửa danh mục dùng số phiên bản từng ca: hai người sửa cùng ca → người sau được báo, không ghi đè.

## CHƯA làm (giai đoạn sau, cần quyết định)
1. Phân quyền 4 vai trò + giới hạn theo bộ phận: hệ thống hiện chỉ có 3 vai trò (Admin, Quản đốc, Nhân viên) từ v46. Thêm vai trò là thay đổi tài khoản/đăng nhập.
2. Nhân viên gửi yêu cầu nghỉ phép/đổi ca và quy trình duyệt, lịch sử xử lý: cần collection mới và quyền ghi cho Nhân viên.
3. Kéo-thả; Dashboard giờ công/tăng ca theo ca chiều; chấm công so giờ ca để tự tính đi muộn/về sớm.
4. Mục lịch cũ (trước v62) chưa có giờ riêng vẫn đọc theo danh mục hiện hành (đổi giờ ca sẽ đổi cách hiển thị các mục này).
5. Chưa kiểm thử trên thiết bị thật; hàng đợi offline của lịch dùng cơ chế ghi hiện có, chưa kiểm thử riêng.
