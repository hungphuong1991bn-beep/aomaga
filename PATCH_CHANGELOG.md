# Ghi chú phát hành chi tiết

## File thay đổi
- modules/system/releasenotes.js
- index.html
- sw.js
- modules/admin/updatecenter.js
- modules/app/appinner.js
- ui/layout.js
- core/policy.js
- core/forceupdate.js
- docs/firestore.rules

## Nội dung
- Trung tâm cập nhật: Admin soạn, sắp xếp, xem trước, lưu nháp, phát hành; bản đã phát hành bị khóa, không trùng số.
- Người dùng: cửa sổ "Phiên bản mới đã cài đặt" (một lần mỗi phiên bản/thiết bị), nút lịch sử trên thanh trên cùng.
- Cửa sổ cập nhật thường và bắt buộc hiển thị nội dung chi tiết nếu phiên bản đó đã phát hành ghi chú. Chính sách FORCE UPDATE không đổi.

## Kiểm thử
- node --check các file JS đã sửa: đạt. scripts/verify-repo.js: exit 0, 51 PASS, 0 FAIL.
- Logic số phiên bản, điều kiện phát hành, quyền ghi (chỉ Admin): đạt.
- CHƯA kiểm thử: giao diện trên trình duyệt/di động/TV, đồng bộ Firebase nhiều thiết bị, OTA thực tế.

## Cần lưu ý
- docs/firestore.rules chỉ là bản soạn sẵn; nếu chưa áp dụng thì quyền Admin chỉ được chặn phía ứng dụng.
- Số phiên bản ghi chú phải trùng số phiên bản ứng dụng được triển khai.
- Máy đang chạy bản cũ chưa có giao diện này cho lần cập nhật đầu tiên.
