# v95.0 — Tách hai nhánh Kéo tinh / Kéo siêu tinh

## File đã sửa
- domain/stages.js: định nghĩa nhánh; quy trình chỉ chứa một nhánh; đơn suy luận không còn tự chèn cả hai; nhánh siêu tinh không tự thêm Ủ nhiệt/Mạ thiếc/Bện.
- domain/flow.js: hai công đoạn không phụ thuộc nhau; đơn cũ còn cả hai phải chọn nhánh mới phân máy mới được; kiểm tra quyền và lịch sử khi đổi nhánh.
- modules/orders/ordersboard.js: nút chọn nhánh, lưu `processBranch`, cảnh báo xác nhận khi đổi nhánh đã chạy.
- modules/plan/plan.js: khung "đơn chưa chọn nhánh" kèm nút Chọn nhánh.
- modules/app/appinner.js: áp dụng kiểm tra đổi nhánh khi lưu đơn, ghi `branchHistory`.
- index.html, sw.js: phiên bản cache 95.0.
- docs/kiem-thu/accept95_branch.js (mới), chay_tat_ca.sh.

## Đơn cũ
- Dữ liệu không bị sửa tự động. Đơn đã xác nhận quy trình còn cả hai công đoạn hiện ở tab Kế hoạch để quản lý chọn nhánh.
- Công đoạn đã có sản lượng vẫn phân máy tiếp được; lệnh đang mở vẫn ghi sản lượng. Công đoạn chưa có sản lượng phải chờ chọn nhánh.
- Trước khi chọn nhánh, đơn vẫn hiển thị cả hai và cần đủ cả hai để hoàn thành.

## Kiểm thử (giả lập jsdom + RTDB giả)
- accept95_branch: 8/8 đạt, gồm Test 1–5 và 7 của yêu cầu; Test 6 chỉ kiểm ở mức danh sách công đoạn.
- Bộ test cũ dùng đơn mẫu chứa cả hai công đoạn (48, 56, 57, 74, 81, 82, 86, 92, 93) và accept.js SẼ BÁO LỖI với bản này do chốt chọn nhánh. Khi tạm tắt chốt: chỉ còn 3 mục lỗi, đều đòi hỏi quan hệ nối tiếp/suy luận cũ. Chưa cập nhật dữ liệu mẫu của các bộ này.
- accept75_pipeline, accept77_goi_dau_ui: lỗi sẵn từ bản gốc, cùng số đạt/lỗi.
- accept52, 55, 80, 83, 84, 85, 87, 88, 91, render, check_assets (đã đổi sang v=95.0): đạt.
- CHƯA kiểm thử: trình duyệt thật, TV Mode và báo cáo trên giao diện, Firebase nhiều thiết bị, e2e.

---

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
