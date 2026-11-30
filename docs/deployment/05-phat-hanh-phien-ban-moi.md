# 5. Phát hành phiên bản mới

## Cách mới (khuyên dùng): số phiên bản tự động

- **Cài EXE/APK đúng MỘT LẦN** (từ trang Releases hoặc Artifacts). Sau đó chỉ việc đẩy code lên `main`.
- Mỗi lần đẩy lên `main`, workflow **OTA** tự kiểm thử → đăng staging → thăng cấp stable. Máy đã cài tự nhận bản mới (không cài lại).
- **Số phiên bản tự sinh** (`scripts/compute-version.js`): `MAJOR.MINOR` lấy từ `package.json` + `PATCH` = số commit của nhánh. Ví dụ `1.1.413` → đẩy thêm code → `1.1.414`. Muốn đổi sang dòng 1.2.x: sửa `"version"` trong `package.json` thành `1.2.0` (PATCH vẫn tự tăng).
- **Cần bộ cài mới** (máy mới, hoặc đổi phần vỏ EXE/APK): Actions → *Build & Phát hành* → *Run workflow* (nhánh `main`). Muốn đăng lên trang Releases thì tích **Tạo GitHub Release**. Bộ cài build ra luôn mang phiên bản mới nhất của commit.
- `versionCode` Android = MAJOR·10.000.000 + MINOR·100.000 + PATCH (luôn tăng).
- Lưu ý: khi dùng Secret `ANDROID_KEYSTORE_BASE64` mới cài đè được APK lên APK cũ; không có thì APK là bản debug, mỗi lần build ký khác nhau (OTA vẫn cập nhật giao diện bình thường).

## Cách cũ: phát hành bằng tag

1. Sửa code, đẩy lên nhánh chính (CI `ci.yml` tự chạy kiểm thử).
2. Mở `CHANGELOG.md`, thêm mục lên đầu: `## [1.0.1] - 2026-12-05` với **Chức năng mới / Thay đổi / Lỗi đã sửa**.
3. Tạo tag và đẩy lên:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
   (hoặc GitHub → Releases → *Draft a new release* → tạo tag `v1.0.1`).
4. Tab **Actions → "Build & Phát hành"** tự chạy: kiểm tra → kiểm thử → build EXE (Windows runner) + APK (Ubuntu runner) → kiểm tra file đầu ra → tạo Release → tải lên:
   `AOMAGA-MES-Setup-x64.exe`, `AOMAGA-MES-Setup-x64.exe.blockmap`, `latest.yml` (cho tự cập nhật), `AOMAGA-MES-Android.apk`.
   Nội dung Release (số phiên bản, ngày, thay đổi, lỗi đã sửa, link tải EXE/APK) sinh từ `CHANGELOG.md`.
5. Người dùng Windows nhận bản mới tự động (hỏi trước khi cài). Android: tải APK mới cài đè.

Quy tắc đặt số: `vMAJOR.MINOR.PATCH` — sửa lỗi nhỏ tăng PATCH, thêm chức năng tăng MINOR, thay đổi lớn tăng MAJOR. Số phiên bản Android (`versionCode`) tự tính = MAJOR·10.000.000 + MINOR·100.000 + PATCH nên luôn tăng.
Tag sai định dạng hoặc thiếu mục CHANGELOG → workflow dừng ngay, không tạo Release.
**Thử build không phát hành:** Actions → Build & Phát hành → *Run workflow* (file nằm ở mục Artifacts, không tạo Release).
**Lần phát hành đầu tiên**: chạy thử bằng *Run workflow* trước để xác nhận Windows/Android build được trên GitHub, rồi mới tạo tag `v1.0.0`.
