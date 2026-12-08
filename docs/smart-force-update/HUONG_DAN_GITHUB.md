# Hướng dẫn cập nhật lên GitHub

> ⚠️ **Lưu ý quan trọng:** đẩy bản này lên nhánh `main` sẽ **kích hoạt phát hành** — theo thiết kế, mọi thiết bị đang mở AOMAGA MES sẽ nhận **popup cập nhật bắt buộc**. Nếu muốn lần đầu triển khai nhẹ nhàng, đặt `"releaseType": "normal"` trong `ota/release-policy.json` ở commit đầu tiên (chỉ hiện thanh thông báo, có "Để sau"), rồi đổi lại `"mandatory"` ở các lần sau.

## Cách 1 — Dòng lệnh (khuyên dùng)
```bash
# 1. Giải nén ZIP vào một thư mục tạm, rồi chép ĐÈ vào thư mục dự án (giữ nguyên cấu trúc thư mục)
unzip AOMAGA-MES-SMART-FORCE-UPDATE-ENTERPRISE.zip -d /tmp/amg-update
cp -R /tmp/amg-update/. /đường/dẫn/tới/repo/

# 2. Kiểm tra cục bộ (tùy chọn nhưng nên làm)
cd /đường/dẫn/tới/repo && npm ci
node scripts/verify-repo.js                      # phải: 51 pass, 0 fail
node docs/kiem-thu/accept78_force_update.js      # phải: 58 pass, 0 fail

# 3. Đẩy lên
git add -A
git commit -m "Smart Force Update: phát hiện nhanh, realtime một kênh, popup Enterprise Update Center, tối ưu mobile"
git push origin main
```
Ghi chú commit chính là **nội dung cập nhật** hiển thị trên popup (tối đa 12 dòng đầu) — nên viết rõ ràng.

## Cách 2 — Giao diện web GitHub (không dùng dòng lệnh)
1. Giải nén ZIP trên máy.
2. Vào repo → **Add file → Upload files** → kéo thả **cả các thư mục** (`core`, `modules`, `ui`, `scripts`, `ota`, `docs`, `.github`, `electron`, `native` …) và các tệp lẻ (`index.html`, `sw.js`, `package.json`, `CHANGELOG.md`, `README_*.md`). GitHub giữ nguyên cấu trúc thư mục và ghi đè tệp cùng tên.
3. Mỗi lần tải lên tối đa 100 tệp: tách thành 2 lần nếu cần (thư mục `docs/smart-force-update/screenshots` là ảnh minh họa, **có thể bỏ qua**).
4. Ghi thông điệp commit → **Commit changes** (thư mục `.github/workflows` bị ẩn khi kéo thả trên một số trình duyệt: nếu thiếu, dùng **Add file → Create new file**, gõ đường dẫn `.github/workflows/ota-deploy.yml` rồi dán nội dung).

## Sau khi đẩy
1. **GitHub → Actions → "OTA - Kiểm tra, dựng, triển khai"**: theo dõi các bước `verify → publish → promote`. Bước **"Báo SỚM tới thiết bị"** chạy ngay sau khi đẩy lên nhánh phát hành; sau cùng là **verify-root** rồi **Phát tín hiệu REALTIME**.
2. Mở AOMAGA MES trên 2 thiết bị/2 tab bản cũ: cả hai hiện popup khi máy chủ sẵn sàng (thường ngay giây Pages triển khai xong). Bấm **CẬP NHẬT NGAY**.
3. Kiểm tra: **Admin → Trung tâm cập nhật → khối "Cập nhật bắt buộc"** và danh sách thiết bị (nhãn "Đang khóa chờ cập nhật / Đang cập nhật / Cập nhật lỗi"). Trong DevTools: `AMG_FORCE.stats()`.
4. Tín hiệu realtime cần quy tắc Firebase cho phép CI ghi `amg/ota_control/release` (giống `ota_control/nudge` đang dùng); nếu bị từ chối thì chỉ cảnh báo, thiết bị vẫn tự phát hiện trong ≤ ~22 giây (chu kỳ an toàn 20 giây khi đang nghe realtime; 12 giây khi không).

## Điều kiện đã có từ trước (không đổi)
Secret `OTA_SIGNING_KEY`; GitHub Pages phát từ nhánh `ota-hosting`; (tùy chọn) biến `OTA_BASE_URL`. Xem `README_CAP_NHAT_GITHUB.md`.

## Rollback
**Actions → "OTA - Quay lại phiên bản…" → Run workflow**: `channel=stable`, `release_id=previous` hoặc mã bản cụ thể. Rollback **luôn bắt buộc** (thiết bị đang chạy bản bị thu hồi bị khóa và chuyển về bản ổn định). Chi tiết: `README_FORCE_UPDATE.md` §6.
