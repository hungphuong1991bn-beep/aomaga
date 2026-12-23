# v95.1 — Cập nhật bộ kiểm thử cho npm test (không đổi mã ứng dụng)
- accept74, 81, 82, 86, 92, 93: đơn mẫu chỉ còn một nhánh; kiểm tra Kéo siêu tinh dùng đơn nhánh siêu tinh.
- accept56, 57: giữ đơn chạy dở cả hai công đoạn, mô phỏng là dữ liệu có từ trước khi nâng cấp.
- accept48, e2e48: bước thứ hai của quy trình nối tiếp đổi từ Kéo siêu tinh sang Mạ thiếc.
- accept.js: đơn cũ suy ra Kéo tinh → Ủ nhiệt.
- e2e_admin63: bảng đơn hàng 8 cột thay cho 13.

# v95.1 — Giao diện tab Đơn hàng & BOM

- modules/orders/ordersboard.js: 13 cột gộp còn 8; quy trình thành một dải ngang rộng hết dòng; bảng dùng từ vùng nội dung 900px (trước là 1290px).
- ui/globalstyle.js: kiểu cho dải quy trình và các cột gộp.
- index.html, sw.js, check_assets.js: phiên bản cache 95.1.
- Đã kiểm: đo trên Chromium ở 960px và 1366px không tràn ngang; check_assets, accept52, 55, 84, 85, 95, roles, render, e2e_orders52 đạt. Chưa thử trên thiết bị thật.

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
- (Đã xử lý ở bản sửa test bên dưới: các bộ test cũ dùng đơn mẫu chứa cả hai công đoạn.)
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
