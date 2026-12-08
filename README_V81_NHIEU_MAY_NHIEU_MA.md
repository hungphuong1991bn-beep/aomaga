# AOMAGA MES v81 — Nhiều máy / nhiều mã hàng (Kéo tinh · Kéo siêu tinh · Ủ nhiệt)

Gói này chứa **các file đã sửa + file mới**, giữ nguyên cấu trúc thư mục gốc (không có node_modules, .git, build/cache). Không đụng tới Gối đầu & Bàn giao.

## Cập nhật lên GitHub
1. Giải nén ZIP, **chép đè** vào thư mục gốc dự án (các thư mục được gộp, không xóa file khác).
2. `git add -A && git commit -m "v81: nhiều máy / nhiều mã hàng, sản lượng thực tế được vượt đơn" && git push`
3. Mở app, Ctrl+F5 (hoặc mở 2 lần) để Service Worker tải cache mới `mes-v81-multi-machine-multi-product`. Force Update sẽ tự nhắc các thiết bị khác.
4. Không cần migration: collection `annealBatches` tự xuất hiện khi lập mẻ đầu tiên. Nếu dùng luật Firestore mẫu, áp `docs/firestore.rules` (đã thêm `annealBatches`).

## File sửa
`domain/flow.js` · `data/flowdata.js` · `core/policy.js` · `core/backup.js` · `modules/plan/plan.js` · `modules/app/appinner.js` · `modules/reports/reports_plus.js` · `index.html` · `sw.js` · `docs/firestore.rules` · `CHANGELOG.md` · `docs/kiem-thu/check_assets.js` · `docs/kiem-thu/accept57.js` · `docs/kiem-thu/chay_tat_ca.sh`

## File mới
`domain/multimachine.js` · `data/annealdata.js` · `modules/plan/multimachine_ui.js` · `docs/kiem-thu/accept81_multi_machine.js` · `README_V81_NHIEU_MAY_NHIEU_MA.md`

## Cách dùng
- **Kéo tinh / Kéo siêu tinh:** Kế hoạch → nút *Phân máy* của đơn → chọn nhiều máy → *Chia đều* hoặc nhập tay từng máy → Xác nhận. Nút *Bảng máy*: phân công / thực tế / còn lại / vượt đơn, ô ghi sản lượng riêng từng máy, Điều chỉnh, Bỏ máy chưa chạy, + Thêm máy.
- **Ủ nhiệt:** tab *Mẻ ủ nhiệt* (hoặc nút *Thêm vào mẻ ủ* trên đơn) → Lập mẻ → thêm mã + sản lượng → Gửi xác nhận → Xác nhận bắt đầu → Kết thúc mẻ, nhập thực tế từng mã. Admin/Quản đốc bấm *Cấu hình* trên thẻ máy để đặt số mã tối đa và tải trọng (để trống = mặc định 4 mã, không giới hạn kg).
- Sản lượng thực tế vượt đơn/kế hoạch: cảnh báo cam + số kg vượt, hỏi xác nhận, vẫn lưu đủ; không tự NG, không tự hoàn thành/xuất kho.

## Báo cáo kiểm thử (jsdom + RTDB giả lập, hàm nghiệp vụ thật)
- `accept81_multi_machine.js`: **21/21** — 10.000 kg → 10 máy chia đều; phân không đều; thêm/bỏ máy; điều chỉnh có lịch sử + xung đột phiên bản; một máy xong trước/một máy dừng; thực tế vượt phân công; đơn 1.000 kg ghi 1.200 và 1.500 (và 5.500) không bị chặn/cắt; số âm/không hợp lệ bị chặn; Siêu tinh nhiều máy + tổng hợp; Ủ nhiệt 3 và 4 mã, tổng 2.200 kg, mã thứ 5 bị chặn, tải trọng chặn xác nhận khi có cấu hình, vượt đơn từng mã, kết thúc mẻ không cộng trùng (bấm lại), lịch sử từng mã, đơn không vào hai mẻ, máy đang ủ không nhận lệnh đơn lẻ, đơn trong mẻ chưa hoàn thành được, dừng máy → sổ dừng máy, hai thiết bị thêm mã cùng lúc không mất dữ liệu, phân quyền, dữ liệu cũ, dựng giao diện không lỗi runtime.
- Hồi quy: check_assets 13/13, accept 27, accept48 18, accept52 20, accept55 21, accept56 26, accept57 23, accept58 14, accept59 15, accept60 13, accept61 12, accept62 21, accept63 5, accept64 13, accept71 22, accept74 27, accept75 19, accept77 7, accept80 7, roles 10, render 0 lỗi, e2e_orders52 41, e2e_completed52 33, e2e_roles52 5, e2e_v70 14, e2e48 43, e2e_header52 35, e2e_ops52 28, `verify-repo` 51/51.
- Lưu ý: `accept78_force_update.js` và `ota_*` cần môi trường riêng (Chromium/`npm ci`) nên chưa chạy trong lần này; e2e_ops52 từng có 1 lần chập chờn (không lặp lại, bản gốc cũng có).

## Giới hạn / việc cần xác nhận trên môi trường thật
1. Chưa đo bằng trình duyệt thật ở 1280×720 / 1366×768 / 1920×1080 / TV 4K / tablet / mobile: bố cục dùng lưới + media query (bảng → thẻ dưới 820px) nhưng cần mở thử trên thiết bị. Chưa kiểm thử trên Firebase thật (chỉ RTDB giả lập).
2. Quy tắc cũ được giữ: công đoạn sau không vượt công đoạn trước quá 1%, và kiểm soát bàn giao v75 (đơn bật `handoverMode`) — đây là giới hạn giữa hai công đoạn, không theo số lượng đặt; nếu muốn bỏ cũng phải đổi nghiệp vụ Gối đầu (ngoài phạm vi).
3. Nhập liệu cũ của Kéo trung (`appinner.js handleKeoTrungEntry`) vẫn cắt theo số lượng đặt — Kéo trung ngoài phạm vi lần này.
4. Xóa đơn bằng "force delete" chưa dọn mã hàng đó khỏi mẻ ủ đã tạo (mẻ giữ nguyên làm lịch sử).
5. Cảnh báo vượt đơn dùng hộp xác nhận hiện có; chưa bắt buộc nhập lý do vượt (ô ghi chú có sẵn, khuyến nghị nhập).
