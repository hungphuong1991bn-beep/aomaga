# 7. Báo cáo kiểm thử và vấn đề còn tồn tại

Ngày: 2026-11-27 · Phiên bản đóng gói: 1.0.0 (mã nghiệp vụ web v56).

## 7.1 ĐÃ chạy thực tế
| Hạng mục | Kết quả |
|---|---|
| Bộ kiểm thử nghiệp vụ cũ + mới (accept, accept48/52/55/56, roles, render, 8 bộ e2e) | **Tất cả đạt** (`npm test`) |
| Mã nguồn web (core/data/domain/modules/ui/index.html/sw.js/manifest) so với bản sao lưu trước khi làm | **Không đổi** (chỉ thêm file build) → GitHub Pages/PWA/Service Worker không bị ảnh hưởng |
| `npm run verify` (31 kiểm tra: cấu hình NSIS, Android, quyền, ký APK qua biến môi trường, quét bí mật, workflow, Pages) | 31/31 đạt |
| `actionlint` trên 2 workflow | Sạch lỗi (đã sửa 1 lỗi biểu thức phát hiện được) |
| Cầu nối native Android (jsdom + plugin giả lập): tải file blob, tên tệp, huỷ chia sẻ, nút Quay lại, ẩn splash, không ảnh hưởng Web/Electron | 7/7 đạt |
| Electron chạy thật (Linux, xvfb) từ thư mục và từ `app.asar` đóng gói: nạp qua `app://aomaga`, React/Recharts/xlsx từ bản đóng gói sẵn, localStorage hoạt động, không lỗi console, không lộ Node ra trang web, có CSP | Đạt |
| electron-builder đóng gói Windows (win-unpacked, `app.asar` 5 MB, `app-update.yml` sinh đúng) | Đạt tới bước tạo bộ cài |
| `cap add android` + `cap sync`: sinh được dự án Android hợp lệ, có icon/splash, cấu hình ký bằng biến môi trường | Đạt |

## 7.2 CHƯA kiểm thử được (không có trong môi trường làm việc) — cần xác nhận khi chạy GitHub Actions lần đầu
| Hạng mục | Lý do | Cách xác nhận |
|---|---|---|
| **Bộ cài `.exe` hoàn chỉnh** | Wine trong môi trường làm việc bị lỗi khi chạy stub NSIS (`free(): invalid pointer`); file 187 KB sinh ra là stub, **không dùng** | Job `windows` của GitHub Actions (runner Windows thật) tự build + kiểm tra kích thước + chữ ký |
| Cài đặt/gỡ cài đặt/cài lại trên Windows 10/11, shortcut, chọn thư mục, SmartScreen | Không có Windows | Cài thử theo tài liệu 02 trên 1 máy trước khi triển khai |
| Tự cập nhật Windows end-to-end | Cần 2 Release liên tiếp trên repo thật | Phát hành v1.0.0 rồi v1.0.1, mở app bản 1.0.0 |
| **APK** (build, cài, chạy) | Không có Android SDK/JDK đầy đủ, không truy cập được kho Google/Gradle | Job `android` (có kiểm tra `aapt`: mã gói, versionName, `apksigner`) |
| Chạy trên điện thoại thật: đăng nhập, ghi sản lượng, xuất/tải file, mạng yếu, quay lại, chạy nền, đồng bộ với máy tính | Không có thiết bị | Checklist ở 7.4 |
| Kết nối Firebase thật từ Electron/Android | Môi trường làm việc không truy cập được máy chủ Firebase | Mở app, đăng nhập, xem dữ liệu; ghi thử 1 sản lượng ở Windows, xem trên Android |
| Hiển thị thực tế trên màn hình điện thoại/TV | Không có trình duyệt thật (CSS của Trung tâm điều hành mới chỉ kiểm tra logic, chưa nhìn bằng mắt) | Xem bằng mắt trên Web/Windows/Android |

## 7.3 Vấn đề còn tồn tại / quyết định cần chủ sản phẩm
1. Thông báo đẩy Android **chưa làm** (cần FCM). 2. In/PDF trên Android không hỗ trợ. 3. Bản Windows chưa ký số (cảnh báo SmartScreen) cho tới khi có chứng thư. 4. Chưa có keystore Android → build debug thử nghiệm. 5. Tự cập nhật Windows cần repo/Releases công khai. 6. Quy tắc Firebase Database cần rà soát (xem 01). 7. Số máy trong source là 160 (không phải 163) — xem docs/NANG_CAP_V56. 8. Font Google vẫn cần mạng (có font dự phòng).

## 7.4 Checklist nghiệm thu trên thiết bị thật
**Windows:** cài EXE → mở → đăng nhập → mở các tab → Kế hoạch sản xuất/Giám sát máy → ghi sản lượng → xuất Excel (hộp thoại Lưu) → ngắt mạng (thanh "Mất kết nối") → nối lại (tự đồng bộ) → đóng khi còn dữ liệu chưa gửi (có hỏi) → gỡ → cài lại (dữ liệu cục bộ còn).
**Android:** cài APK → đăng nhập → chọn nhóm máy → ghi sản lượng → xuất Excel (hộp thoại Chia sẻ) → Quay lại (đóng hộp thoại / thu nhỏ) → chuyển app khác rồi quay lại (giữ nguyên) → bật chế độ máy bay (cảnh báo mất kết nối) → bật lại → đối chiếu dữ liệu với máy tính.
**Web:** mở GitHub Pages → PWA vẫn cài được → Service Worker không báo lỗi phiên bản.

---

## Cập nhật từ xa (OTA) — kết quả kiểm thử

Chạy lại toàn bộ bộ kiểm thử có sẵn **sau** khi thêm OTA: tất cả đạt (check_assets 8, accept 27/18/20/21/26/23/14/15, roles 10, render 16, e2e…); `npm run verify` 44/44; `native_bridge` 7/7. (Lần chạy gốc trước khi sửa có 1 lỗi ngẫu nhiên ở `roles.js` do mô phỏng ô nhập của jsdom; lần sau không tái hiện — không liên quan OTA.)

| Bộ kiểm thử | Phạm vi | Kết quả |
|---|---|---|
| `ota_core.js` | Dựng → ký → đăng (CLI thật) → thiết bị mô phỏng: tải phần khác biệt, sai chữ ký, tráo manifest, tệp bị sửa, phát lại con trỏ cũ, `../` trong manifest, hạ cấp dataSchema, minShell, mất mạng, đứt mạng giữa chừng, cách ly bản lỗi, quay lại thủ công/toàn đội, tệp trên đĩa bị sửa, `state.json` hỏng, dọn bản cũ, `verify-live` | 45/45 |
| `e2e_ota_electron.js` | **Electron thật** (xvfb): chạy bản đóng gói sẵn → đẩy bản X → thiết bị đang mở tự nhận, tự đổi, `localStorage`/`sessionStorage` còn nguyên (cùng origin) → mất mạng vẫn chạy X → đẩy bản Y lỗi → tự quay lại X, không lặp → tệp trên đĩa bị sửa → về bản trong bộ cài | 13/13 |
| `ota_android.js` | Mã `native/ota-android.js` thật + WebCrypto thật + Filesystem thật trên đĩa; `setServerBasePath` giả lập: ghim khoá, tải/kiểm, từ chối khi còn dữ liệu chưa gửi, chuyển trang, mở lạnh khi mất mạng, tệp sửa/khoá lạ, cách ly sau các lần mở lại, thiếu plugin, minShell | 14/14 |
| `ota_client.js` | `core/ota.js` (jsdom): điều kiện an toàn (chưa gửi/hộp thoại/gõ dở), phiếu trao tay, nhịp thiết bị (không qua hàng đợi nghiệp vụ), báo mọi thiết bị | 12/12 |
| `ota_app.js` | Ứng dụng thật: phiên đăng nhập + tab được khôi phục sau cập nhật; tài khoản khoá/không tồn tại/phiếu quá hạn không khôi phục | 8/8 |
| Đóng gói | `electron-builder --dir`: asar chứa `electron/ota.js`, `ota/*`, `www/` có cầu nối OTA; bản đã đóng gói chạy và dựng được giao diện (chế độ đã cài: OTA chỉ bật khi có khoá công khai + HTTPS) | đạt |

### Việc CHƯA kiểm thử được trong môi trường này — cần làm trên thiết bị/GitHub thật
Tôi không có Windows để chạy bộ cài NSIS, không có thiết bị/giả lập Android (không có Android SDK), và không có quyền vào repository/GitHub Pages của bạn. Vì vậy các mục nghiệm thu sau **chưa được xác nhận thực tế**, bạn cần chạy:
1. **Cài EXE lần đầu trên Windows** (NSIS) và **APK trên điện thoại thật**; xác nhận thiết bị nhận bản mới không cần cài lại. Phần Android mới được kiểm bằng giả lập + đọc mã nguồn Capacitor (`WebView.setServerBasePath/setServerAssetPath` có sẵn trong `@capacitor/android` đang dùng); hành vi thật của WebView (đặc biệt `window.stop()` rồi chuyển trang lúc mở lạnh, thời gian nhấp nháy màn hình khi chuyển) cần thử trên máy.
2. **Chạy thật `ota-deploy.yml` trên GitHub**: tạo khoá (`npm run ota:keygen`), đặt Secret, đổi Pages sang nhánh `ota-hosting`, push một thay đổi giao diện, quan sát cả hai thiết bị. Workflow đã kiểm cú pháp YAML và logic bằng `verify-repo`, nhưng chưa chạy trên runner thật; độ trễ Pages (thường vài phút) do GitHub quyết định.
3. **Nhiều thiết bị đồng thời** với Firebase thật: đã kiểm nhiều thiết bị mô phỏng cùng một máy chủ và nhịp thiết bị bằng giả lập; chưa thử với Realtime Database thật (đường ghi `amg/ota_devices`, `amg/ota_control` nằm trong nhánh `amg` đã mở theo luật hiện có).
4. **Dữ liệu sản xuất thật trước/sau cập nhật** và **163 máy / 10 nhóm máy**: không có tệp dữ liệu/nghiệp vụ nào bị sửa và `localStorage` không đổi origin, nhưng hãy đối chiếu số liệu thật trên một thiết bị thử trước khi bật cho toàn xưởng.
