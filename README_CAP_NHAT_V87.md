# AOMAGA MES v87 — Sửa lỗi "Cập nhật bắt buộc" xoay mãi ở bước 2/5

## Nguyên nhân (suy luận từ mã nguồn — CHƯA tái hiện trên mạng/thiết bị thật của công ty)
Trong `core/forceupdate.js` nhiều lệnh chờ **không có giới hạn thời gian**: `getRegistration()`, `reg.update()`, tải `version.json`/`index.html`, và vòng `OTA.check()` của Windows/Android (tải >100 tệp tuần tự, một tệp lỗi là bỏ làm lại từ đầu). Mạng chập chờn / máy chủ chậm → bước "Đang tải phiên bản mới" treo vô hạn, lỗi thật không hiện, và không có nút nào để thoát.

## Thay đổi (chỉ 1 tệp logic: `core/forceupdate.js`)
- Timeout tải `version.json`/`index.html` (20 s).
- Web/PWA: `getRegistration` 8 s, `reg.update` 20 s, cài Service Worker 90 s → quá hạn tự rơi về đường dự phòng cứng (xóa cache mã `mes-*` + tải lại; không đụng localStorage/IndexedDB).
- Windows/Android: mỗi lần `OTA.check()` bị cắt sau 90 s; tổng tối đa 240 s; hiển thị số lần thử + lý do thật của lớp OTA (`lastError`); nhận diện bản đã tải theo cả `id` lẫn `buildId`.
- Watchdog cho từng bước (60/150–270/60/60–300 s): quá hạn → báo lỗi rõ ràng kèm **THỬ LẠI** / **TẢI LẠI ỨNG DỤNG**.
- Đang cập nhật quá 40 s: hiện bộ đếm giây và nút **TẢI LẠI ỨNG DỤNG** làm lối thoát (vẫn không có nút đóng/để sau).
- Nâng `index.html` `?v=87.0`, `sw.js` cache `mes-v87-0-update-watchdog`; thêm `docs/kiem-thu/accept87_update_watchdog.js` (17 test).

## Cách cập nhật
Chép đè các tệp trong ZIP (giữ cấu trúc thư mục) lên GitHub, chạy quy trình phát hành như mọi bản.

## Lưu ý quan trọng
1. **Máy đang kẹt vẫn chạy mã cũ v1.1.91** nên không tự thoát được. Mỗi máy cần làm 1 lần: đóng hẳn ứng dụng rồi mở lại (Electron/Android), hoặc Ctrl+F5 (web); với PWA đã cài: xóa dữ liệu trang/gỡ Service Worker. Sau khi lên bản có sửa này thì các lần sau không còn kẹt vô hạn.
2. Tệp phía vỏ ứng dụng (`electron/ota.js`, `ota/ota-core.js` — tải tuần tự, không thử lại từng tệp) **không đổi** trong bản này; thay đổi chúng cần cài lại EXE/APK.
3. Kiểm thử: jsdom với mạng/Service Worker/OTA **giả lập**. Chưa thử trên Firebase thật, trên máy Windows/Android/PWA thật.

## Kết quả kiểm thử
accept87 17/17; accept78 58/58; accept71 22/22; accept64 13/13; ota_core 45/45; ota_android 14/14; ota_client 12/12; ota_app 8/8; check_assets 13/13; accept86 35/35; roles 10/10.
