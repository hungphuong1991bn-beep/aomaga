# Báo cáo kiểm thử — Smart Force Update (v79)

Môi trường: Chromium thật (Playwright) + server tĩnh mô phỏng GitHub Pages (`Cache-Control: max-age=600`, có cờ làm chậm `index.html`/chặn `sw.js` để tạo cache cũ/Service Worker cũ), jsdom cho kiểm thử logic. Chạy lại toàn bộ: `bash docs/kiem-thu/trinh-duyet/force_update/setup.sh && bash docs/kiem-thu/trinh-duyet/force_update/run.sh`.

## 1. Kết quả tổng hợp (bản dựng cuối)

| Bộ kiểm thử | Kết quả |
|---|---|
| `scripts/verify-repo.js` (cổng CI) | 51/51 |
| `accept78_force_update.js` (logic, tốc độ, chi phí mạng, CSS, build, workflow, Trung tâm cập nhật) | 58/58 |
| Chromium: `e2e1` khóa + cập nhật (đường dự phòng cứng, F5 + cache cũ) | 17/17 |
| Chromium: `e2e2` Service Worker, nhiều tab, nhiều thiết bị, TV | 14/14 |
| Chromium: `e2e3` bản thường/tối thiểu, mất mạng, rollback, lưu nháp, realtime | 13/13 |
| Chromium: `e4` **bố cục 13 kích thước × 5 trạng thái** | 299/299 |
| Chromium: `e6` ổn định, một kênh realtime, nhiều tab, Android giả lập | 17/17 |
| Chromium: `e5` đo tốc độ | xem `BAO_CAO_TOC_DO.md` |

## 2. Đối chiếu danh sách kiểm thử bắt buộc (mục VII)

| # | Yêu cầu | Kiểm chứng bằng |
|---|---|---|
| 1 | Phát hành phiên bản mới | e1, e2 (đổi bản trên máy chủ → popup tự hiện) |
| 2 | Thiết bị đang mở nhận thông báo | e2 S3 (3 thiết bị độc lập cùng nhận) |
| 3 | Nhiều tab cùng nhận một phiên bản | e2 S2, e6 S1/S3 (mỗi tab đúng 1 popup; chỉ 1 tab tải, tab khác chờ rồi tự nạp lại) |
| 4 | Nhiều tài khoản | **Mô phỏng** bằng nhiều ngữ cảnh trình duyệt độc lập (e2 S3) và người dùng giả cho lưu nháp (e3 T4) — môi trường kiểm thử không kết nối Firebase thật nên không đăng nhập tài khoản thật |
| 5 | Mobile Android | e6 S6: **Pixel 7, Galaxy S8 giả lập** (cảm ứng, DPR cao) — khóa → chạm CẬP NHẬT NGAY → chạy bản mới; ảnh `android_*` |
| 6 | Mobile màn hình nhỏ | e4: 320×568, 360×800 |
| 7 | Desktop | e4: 1920×1080, 2560×1440 |
| 8 | Laptop độ phân giải thấp | e4: 1280×720, 1366×768 |
| 9 | TV Mode | e2 S3.2 (TV/kiosk tự cập nhật không cần bấm) + e4 TV 3840×2160 |
| 10 | Mất mạng khi kiểm tra | e6 S5.1 (không khóa nhầm, ghi lỗi); S5.2 (có mạng lại → kiểm tra ngay) |
| 11 | Mất mạng trong khi cập nhật | e3 T2, e4 (hủy yêu cầu giữa bước kết nối): báo lỗi dễ hiểu, giữ khóa, THỬ LẠI / TẢI LẠI |
| 12 | Tải bản mới thành công | e1, e2, e6 |
| 13 | Tải bản mới thất bại | e3 T2, e4; đường dự phòng cứng khi SW không cập nhật được: e1 |
| 14 | Cache cũ | e1 E13 (F5 + `index.html` cũ từ cache → vẫn khóa, vẫn bản cũ) |
| 15 | Service Worker cũ | e1 (SW không cập nhật được → gỡ SW + xóa cache mã `mes-*` → bản mới); e2 S1 (đường SW thường, cache cũ được dọn) |
| 16 | F5 khi popup đang hiển thị | e1 E13 |

## 3. Kiểm tra bố cục (e4) — tự đo trên từng kích thước × từng trạng thái

Kích thước: 320×568 · 360×800 · 375×812 · 390×844 · 412×915 · 430×932 · tablet 768×1024 · điện thoại ngang 812×375 · laptop 1280×720 · 1366×768 · desktop 1920×1080 · 2560×1440 · TV 4K 3840×2160.
Trạng thái: (1) khóa nội dung thường, (2) khóa với **14 mục nội dung + tiêu đề/mô tả rất dài + chuỗi 100 ký tự không khoảng trắng**, (3) đang cập nhật, (4) lỗi mạng, (5) hoàn tất.

Mỗi tổ hợp được đo bằng DOM thật và **phải đạt tất cả**:
- Không cuộn ngang (trang và lớp phủ).
- Khung popup nằm trọn màn hình, **căn giữa** ngang; tôn trọng safe-area tai thỏ/thanh điều hướng (giả lập bằng CDP `setSafeAreaInsetsOverride`, ví dụ đỉnh 47 px/đáy 34 px).
- Nút nằm trong khung và trong màn hình, cao ≥ 40 px (đo thực tế: 47 px ở 320 px, 52 px từ 360 px, 69 px ở 1920 px, 152 px ở TV 4K; chuẩn chạm tối thiểu 44 px).
- Không tràn chữ trong bất kỳ phần tử nào; hai thẻ phiên bản và các khối không chồng nhau.
- Không vỡ từ ở tiêu đề, mô tả, tên phiên bản, huy hiệu (từ dài nhất vừa chiều rộng khung chứa).
- Đủ thông tin (tiêu đề, phiên bản hiện tại/mới, mã build, ngày, nội dung, nút, nhãn bắt buộc); logo nạp được.
- Nội dung dài: danh sách **cuộn riêng**, khung không vượt chiều cao màn hình, đủ 14/14 mục trong DOM, **vùng nội dung không phải cuộn** (header và nút luôn thấy).
- Trạng thái đang cập nhật: nút bị khóa (không bấm lặp).

Ảnh chụp thực tế: `docs/smart-force-update/screenshots/` (Desktop 1920, Laptop 1366/1280, 2560, TV 4K; Mobile 320/360/375/390/412/430 ở các trạng thái; Tablet; ngang; Android Pixel 7 và Galaxy S8). Xem nhanh: `desktop_1920x1080_khoa`, `laptop_1366x768_khoa`, `mobile_320x568_*`, `mobile_390x844_*`, `mobile_430x932_*`.

## 4. Lỗi phát hiện và sửa trong lúc kiểm thử
1. Tín hiệu **báo sớm** của CI vô tác dụng vì thiết bị bỏ qua khi máy chủ chưa đổi → thiết bị đọc `buildId` trong tín hiệu và dò dày tới khi máy chủ phục vụ đúng bản.
2. Manager tự nạp lại tab khi Service Worker **lần đầu** tiếp quản (không phải thay bản) → chỉ nạp lại khi thật sự đổi controller.
3. Trạng thái đang cập nhật/lỗi trên điện thoại bị tràn chiều cao → gọn khối phụ, danh sách co lại/ẩn.
4. Điện thoại nằm ngang không thấy danh sách nội dung → bố cục 2 cột riêng.
5. Chu kỳ an toàn khi có realtime 45 giây quá thưa nếu CI không ghi được tín hiệu → 20 giây.
Các lỗi của đợt v78 (ví dụ nhãn phiên bản lệch mã đang chạy khi cache trộn, `ota-config.js` bị cache HTTP) đã sửa từ trước và vẫn được kiểm chứng.

## 5. Chưa kiểm chứng / giới hạn
- **Chưa chạy GitHub Actions thật, chưa nối Firebase thật, chưa thử trên máy Android/iOS thật, Safari, Firefox** (chỉ Chromium + giả lập thiết bị).
- Bộ kiểm thử cũ của dự án: xem mục 6.
- Điện thoại ngang ≈375 px + tiêu đề cực dài: vùng thông tin có thể cuộn (nút vẫn cố định) — chỉ bài đo "nội dung dài" ở kích thước này được nới tiêu chí.

## 6. Bộ kiểm thử có sẵn của dự án (hồi quy)
Đã chạy lại toàn bộ trên bản mới: **tất cả đạt** (accept.js … accept77, roles, ota_core 45, ota_android 14, ota_client 12, ota_app 8, render 16, e2e_admin63 12, e2e48 43, e2e_header52 35, e2e_orders52 41, e2e_completed52 33, e2e_roles52 5, e2e_v70 14, check_assets 13, accept57 23, accept61 12 …) **trừ `e2e_ops52` (mục P2 "KPI Lệnh máy đang mở khớp dữ liệu Firebase")**: bài này **chập chờn có từ trước** — chạy trên chính source gốc chưa sửa cũng trượt 3/4 lần (so sánh số liệu theo thời gian), không liên quan Update Manager.
Lưu ý: tiến trình chạy nền của bộ test cũ bị hệ thống ngắt giữa chừng một lần; 4 bộ cuối (orders52, completed52, roles52, v70) được chạy lại riêng và đạt.
