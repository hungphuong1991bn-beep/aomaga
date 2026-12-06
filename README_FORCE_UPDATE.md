# AOMAGA MES — Hệ thống CẬP NHẬT BẮT BUỘC (Force Update) · v78

Bạn chỉ cần **đẩy code lên nhánh `main`**. Khi bản mới deploy xong và đã phục vụ nhất quán, **mọi thiết bị đang mở AOMAGA MES** (Admin, Quản đốc, Tổ trưởng, Nhân viên; laptop, desktop, điện thoại, TV; trình duyệt, PWA, Windows, Android) nhận cửa sổ cập nhật bắt buộc. Không đóng được, không bỏ qua được; chỉ mở khóa sau khi **đã tải và đang chạy đúng phiên bản mới** (so khớp `buildId` với máy chủ).

---

## 1. Cách hệ thống hoạt động

```
git push main
   │
   ▼  .github/workflows/ota-deploy.yml
 verify (kiểm thử)  →  build + ký số  →  đăng STAGING (ota/releases/<id>)  →  verify-live staging
   │   (nếu bất kỳ bước nào lỗi: DỪNG — thiết bị không bị ảnh hưởng)
   ▼  job "promote" (môi trường production, có thể bắt duyệt tay)
 đổi con trỏ STABLE + chép bản vào thư mục gốc trang (index.html, sw.js, version.json…) trong MỘT commit
   → verify-live stable → verify-root (version.json + index.html + sw.js + MỌI tệp tiền nạp tải được)
   → signal-realtime (Firebase: amg/ota_control/release)
   ▼
 Mỗi thiết bị: Global Update Manager (core/forceupdate.js)
   đọc version.json từ máy chủ → buildId khác bản đang chạy + mandatory + bản đã sẵn sàng
   → KHÓA toàn màn hình → bấm CẬP NHẬT NGAY → tải/làm mới → khởi động lại → xác nhận buildId → mở khóa
```

**Các lớp bảo đảm "không khóa nhầm":**

| Tình huống | Kết quả |
|---|---|
| Deploy lỗi ở bất kỳ bước nào | `version.json` gốc **không đổi** → không ai bị khóa |
| `version.json` đã mới nhưng `index.html` trên máy chủ chưa trỏ buildId mới (CDN chưa lan) | Thiết bị **chưa khóa**, kiểm tra lại sau ~45 giây |
| Mất mạng / máy chủ không đọc được | Không khóa mới; nếu đang khóa thì **giữ khóa** |
| `version.json` kiểu cũ (không có `mandatory`) | Coi là cập nhật thường, **không ép buộc** |
| Bản chạy thử/dev (không phải bản dựng của CI) | Tắt hoàn toàn |
| EXE/APK đang ở kênh Beta (staging) | Không bị ép về stable |

**Các đường phát hiện bản mới (đều dùng chung một bộ quản lý):** ngay khi đăng nhập · mỗi ~45 giây · khi tab hiện lại / có mạng lại · **tức thời** qua Firebase realtime · khi F5/mở lại trình duyệt (khóa lại ngay nếu chưa cập nhật, rồi xác minh với máy chủ) · đồng bộ giữa các tab cùng trình duyệt (BroadcastChannel).

---

## 2. Cách phát hành phiên bản mới

1. Sửa code, commit, `git push origin main`.
2. Vào **GitHub → Actions → "OTA - Kiểm tra, dựng, triển khai"** xem tiến trình. Khi job **promote** xanh, các thiết bị bắt đầu nhận popup (tối đa ~1 phút; có Firebase thì gần như tức thì).
3. Nếu đã bật **Required reviewers** cho môi trường `production` (Settings → Environments), bấm **Approve** ở bước promote.

Yêu cầu cấu hình một lần (nếu chưa có): secret `OTA_SIGNING_KEY` (chạy `npm run ota:keygen`), GitHub Pages phát từ nhánh `ota-hosting`, biến `OTA_BASE_URL` nếu dùng tên miền riêng — xem `README_CAP_NHAT_GITHUB.md`.

### Số phiên bản
Tự động (`scripts/compute-version.js`): `MAJOR.MINOR` lấy từ `package.json`, `PATCH` = số commit. Mỗi lần push số phiên bản tăng. Muốn lên 1.2.x: sửa `"version": "1.2.0"` trong `package.json`. `buildId` = `<version>-<7 ký tự commit SHA>`, duy nhất cho từng bản dựng.

### Nội dung cập nhật hiển thị trên popup
Lấy từ **thông điệp commit** (CI gom vào `releaseNotes`, tối đa 12 dòng). Viết commit rõ ràng, ví dụ `Thêm cột STT vào bảng kế hoạch`.

---

## 3. Cách kích hoạt / điều chỉnh bắt buộc cập nhật

`version.json` (sinh tự động mỗi lần build) có các trường:

```json
{ "version": "1.1.413", "buildId": "1.1.413-a1b2c3d", "releaseDate": "2026-12-06T08:00:00Z",
  "releaseType": "mandatory", "mandatory": true,
  "title": "Đã có phiên bản mới!", "message": "…", "releaseNotes": ["…"],
  "minimumVersion": "" }
```

| `releaseType` | Hành vi |
|---|---|
| **`mandatory`** (mặc định) | Khóa toàn bộ ứng dụng, không bỏ qua được |
| **`normal`** | Thanh thông báo cũ có nút "Để sau" (không khóa) |
| **`silent`** | Không thông báo; tự thay khi an toàn |

`minimumVersion` (X.Y.Z): thiết bị chạy phiên bản **thấp hơn** mức này bị chặn **dù `releaseType` là gì**. Không được lớn hơn phiên bản đang phát hành (build sẽ dừng).

**Cách đặt:**
- **Mặc định cho mọi lần push:** sửa `ota/release-policy.json` (`releaseType`, `minimumVersion`, `title`, `message`) rồi commit.
- **Riêng một lần phát hành:** Actions → "OTA - Kiểm tra, dựng, triển khai" → **Run workflow** → chọn `release_type` (`policy` = theo tệp), `min_version`, `title`, `message`.
- **Thu hồi bản đang chạy bất kỳ lúc nào:** dùng rollback (mục 6) — luôn bắt buộc.

---

## 4. Kiểm tra các thiết bị đã nhận thông báo

**Trong ứng dụng (Admin → Trung tâm cập nhật):**
- Khối **"Cập nhật bắt buộc"**: trạng thái thiết bị này, loại bản trên máy chủ, realtime có đang nghe không, lần kiểm tra cuối, nút **Kiểm tra ngay**.
- Danh sách **Thiết bị**: mỗi máy báo phiên bản đang chạy và nhãn **"Đang khóa chờ cập nhật" / "Đang cập nhật" / "Cập nhật lỗi"** (cập nhật ngay khi trạng thái đổi), cùng "Đã cập nhật / Chưa cập nhật".
- Nút **Báo mọi thiết bị kiểm tra** (có sẵn; mọi thiết bị đang nghe sẽ kiểm tra ngay) cũng kích hoạt kiểm tra tức thì.

**Từ dòng lệnh:**
```bash
curl -s "https://<owner>.github.io/<repo>/version.json?t=$(date +%s)"          # bản đang phát hành
node scripts/ota/verify-root.js "https://<owner>.github.io/<repo>/ota/" --expect-id <buildId>   # máy chủ phục vụ nhất quán?
```

**Thử nhanh:** mở app trên 2 thiết bị/2 tab, push một commit nhỏ, theo dõi Actions → trong ≤ ~1 phút cả hai hiện popup; bấm CẬP NHẬT NGAY ở một máy, máy kia vẫn bị khóa cho tới khi nó tự cập nhật.

---

## 5. Hành vi chi tiết của cửa sổ cập nhật

- Khóa: lớp phủ toàn màn hình + phần còn lại `inert`; chặn click/phím tắt/Tab/ESC/điều hướng; không có nút đóng; tự dựng lại nếu bị gỡ hoặc ẩn bằng DevTools. **F5 và Ctrl+R vẫn được phép** (sẽ khóa lại ngay nếu chưa cập nhật).
- Bấm **CẬP NHẬT NGAY**: ① lưu nháp ô đang nhập + chờ đẩy hết thay đổi chưa gửi → ② tải bản mới (tiến trình thật) → ③ xác nhận cache `mes-<buildId>` có **đủ** các tệp mà `index.html` máy chủ yêu cầu → ④ kích hoạt + nạp lại (giữ phiên đăng nhập) → ⑤ xác nhận buildId đang chạy.
- Lỗi (mất mạng, thiếu tệp, SW không kích hoạt): **giữ khóa**, báo lỗi dễ hiểu, nút **Thử lại** và **Tải lại ứng dụng** (đường dự phòng cứng: gỡ Service Worker + xóa cache mã `mes-*`, tải lại từ máy chủ).
- **Dữ liệu:** không xóa localStorage / IndexedDB / dữ liệu nghiệp vụ / hàng đợi ghi / phiên đăng nhập. Ô đang nhập trong hộp thoại/biểu mẫu được lưu nháp trước khi khóa và **khôi phục thận trọng** sau cập nhật (chỉ khi cùng người dùng, cùng tab, cùng hộp thoại và ô đang trống — mang tính nỗ lực tối đa, không thay thế việc lưu dữ liệu).
- **TV/trình chiếu** (không ai bấm): tự cập nhật sau đếm ngược 15 giây. Lỗi → thử lại sau 60 giây.
- **Windows/Android:** dùng lõi OTA có chữ ký số; chỉ đổi bản khi dữ liệu đã đẩy hết (nếu còn thay đổi chưa gửi sẽ chờ và báo).

---

## 6. Rollback khi có sự cố

1. **GitHub → Actions → "OTA - Quay lại phiên bản / thăng cấp thủ công" → Run workflow.**
2. `channel = stable`, `release_id = previous` (bản liền trước) hoặc mã cụ thể (xem `ota/history.json` trên nhánh `ota-hosting`, ví dụ `1.1.412-a1b2c3d`), nhập `reason`.
3. Workflow đổi con trỏ + `version.json` gốc về bản đó, **luôn ở chế độ bắt buộc** (tiêu đề "Cần chuyển về phiên bản ổn định"), xác minh máy chủ rồi phát tín hiệu realtime. Mọi thiết bị đang chạy bản bị thu hồi sẽ bị khóa và chuyển về bản ổn định.
4. Muốn chặn hẳn các bản cũ hơn một mốc: điền `min_version` ở bước này.
5. Sửa lỗi xong: push commit mới như bình thường (không cần gỡ rollback).

Rollback chỉ đổi **mã ứng dụng**. Dữ liệu Firebase không bị đụng; vì vậy **không đổi cấu trúc dữ liệu theo kiểu không tương thích ngược** — mọi thay đổi schema phải có migration tương thích và đường quay lại, nếu không bản cũ sau rollback có thể không đọc được dữ liệu mới.

---

## 7. Giới hạn cần biết

- **Khóa phía trình duyệt là rào chắn trải nghiệm, không phải rào bảo mật:** người có DevTools vẫn có thể gỡ lớp phủ (hệ thống tự dựng lại nhưng không chống được người cố tình). Nếu cần chặn cứng bản cũ ghi dữ liệu, phải có kiểm tra phiên bản ở phía máy chủ dữ liệu (quy tắc Firebase / hàm máy chủ) — ngoài phạm vi hiện tại.
- **Tín hiệu realtime** cần quy tắc Firebase cho phép CI ghi `amg/ota_control/release` (giống cách thiết bị đang ghi `ota_control/nudge`). Bị từ chối → chỉ cảnh báo, thiết bị vẫn tự phát hiện bằng polling ≤ ~1 phút.
- Máy **tắt hẳn/offline** không thể nhận tin; khi mở lại và có mạng sẽ bị khóa ngay (kiểm tra khi khởi động).
- GitHub Pages giữ tệp tĩnh ~10 phút ở bộ đệm biên; hệ thống tránh bằng truy vấn kiểm tra riêng và chỉ khóa khi máy chủ đã phục vụ đúng tệp mới.
- Phiên bản đang chạy được xác định bằng `?v=<buildId>` trên chính các thẻ script đã nạp (không chỉ `AMG_BUILD`), nên cache trộn bản cũ/mới không đánh lừa được hệ thống.

---

## 8. Kiểm thử

```bash
npm ci
node scripts/verify-repo.js                       # cổng CI (51 kiểm tra, gồm FU1–FU5)
node docs/kiem-thu/accept78_force_update.js       # 46 kiểm tra: logic khóa/mở khóa, build, workflow, render Trung tâm cập nhật (không cần trình duyệt)
bash docs/kiem-thu/trinh-duyet/force_update/setup.sh && bash docs/kiem-thu/trinh-duyet/force_update/run.sh   # Chromium thật
```
Bộ Chromium thật (khóa/ESC/Tab/DevTools, F5 với cache cũ, cập nhật qua Service Worker và đường dự phòng, nhiều tab, nhiều thiết bị, TV, mất mạng → Thử lại, bản thường/dưới mức tối thiểu, rollback, lưu & khôi phục nháp, realtime) dùng khóa ký **thử** và server giả lập GitHub Pages — không đụng khóa/hạ tầng thật.

## 9. Danh sách tệp

| Tệp | Vai trò |
|---|---|
| `core/forceupdate.js` | **Global Update Manager** (phát hiện, khóa, cập nhật, xác minh) |
| `ota/release-policy.json` | Chính sách mặc định (loại bản, tiêu đề, thông báo, phiên bản tối thiểu) |
| `scripts/lib/build-web.js` | Sinh `version.json` mở rộng; gắn `?v=<buildId>`; kiểm tra chính sách |
| `scripts/ota/publish.js` | Ghi `version.json` gốc cùng commit với tệp ứng dụng; rollback luôn bắt buộc |
| `scripts/ota/verify-root.js` · `signal-realtime.js` | Xác minh máy chủ phục vụ nhất quán · phát tín hiệu realtime |
| `.github/workflows/ota-deploy.yml` · `ota-rollback.yml` | Quy trình phát hành / rollback |
| `core/ota.js`, `ui/layout.js`, `modules/app/appinner.js`, `modules/admin/updatecenter.js`, `index.html`, `sw.js`, `electron/*`, `native/ota-android.js` | Tích hợp |
