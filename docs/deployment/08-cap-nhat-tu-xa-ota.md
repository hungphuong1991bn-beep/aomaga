# 08 — Cập nhật từ xa (OTA): cài EXE/APK một lần, mọi thay đổi giao diện tự đến thiết bị

> Mục tiêu: sau khi cài **một lần**, mỗi lần `git push` lên nhánh `main`, mọi thiết bị tự nhận giao diện/chức năng mới — không tải lại, không cài lại EXE/APK, không mất dữ liệu.

## 1. Kiến trúc

```
 git push main
      │
      ▼
 GitHub Actions  ota-deploy.yml
   ① verify    : npm run verify + kiểm thử lõi OTA + toàn bộ bộ kiểm thử AOMAGA (lỗi → DỪNG)
   ② publish   : dựng bản phát hành (SHA-256 từng tệp) → KÝ SỐ (ECDSA P-256, khoá riêng trong GitHub Secret)
                 → đăng lên nhánh `ota-hosting` (GitHub Pages, HTTPS/CDN) → kênh STAGING
                 → verify-live: tải lại từ URL công khai như một thiết bị thật, kiểm chữ ký + hash TẤT CẢ tệp
   ③ promote   : (environment "production": có thể bật duyệt tay) → kênh STABLE → verify-live lần nữa
      │
      ▼
 https://<tài-khoản>.github.io/<repo>/
   ├─ index.html, sw.js, …            bản PWA = bản stable mới nhất (người dùng trình duyệt)
   └─ ota/
       ├─ channels/stable.json + .sig     con trỏ phiên bản đã ký (seq tăng dần)
       ├─ channels/staging.json + .sig
       ├─ history.json                    lịch sử hiển thị trong Update Center
       └─ releases/<phiên-bản>-<commit>/  mỗi bản bất biến: release.json + release.sig + toàn bộ tệp web
      │
      ▼
 Thiết bị (kiểm tra khi mở app, mỗi 10 phút, khi có mạng lại, hoặc khi Admin bấm "Báo mọi thiết bị kiểm tra ngay")
   Windows : EXE = vỏ Electron. Giao diện nạp qua app://aomaga/ từ bản OTA đã kiểm (userData/ota/releases/<id>);
             không có/hỏng → bản đóng gói sẵn www/.
   Android : APK = vỏ Capacitor. Tải bản OTA vào bộ nhớ riêng, đổi bằng WebView.setServerBasePath.
   Web/PWA : Service Worker tải ngầm vào cache; chỉ kích hoạt khi an toàn.
```

### Vì sao KHÔNG mất dữ liệu
- **Origin giữ nguyên** (`app://aomaga` trên Windows, `https://localhost` trên Android) ⇒ `localStorage` (bộ nhớ đệm Firebase, **hàng đợi ghi chưa đồng bộ**, thiết lập) không đổi. Không có đoạn mã nào xoá LocalStorage/IndexedDB/Firebase; không đổi cấu trúc database; không tạo database mới.
- **Chỉ đổi phiên bản khi an toàn** (`core/ota.js`): không còn thay đổi chưa gửi (`__rtdbStatus.pending = 0`), không có hộp thoại nhập liệu, không đang gõ dở, và người dùng đã ngừng thao tác ≥ 45 giây (hoặc đang ở màn hình đăng nhập). Lớp native kiểm tra lại lần cuối. Nếu không an toàn → hiện thanh "Cập nhật ngay / Để sau", hoặc áp dụng ở lần mở app kế tiếp.
- **Giữ phiên đăng nhập + tab đang xem** qua lần đổi phiên bản bằng "phiếu trao tay" (sessionStorage, sống ≤ 5 phút, chỉ chứa tên đăng nhập + tab, không mật khẩu; tài khoản bị khoá/không còn tồn tại thì không khôi phục).
  > Lưu ý: bản gốc **không** lưu phiên đăng nhập khi tải lại trang. Phiếu trao tay chỉ dùng cho lần tải lại do cập nhật; mở lại app bình thường vẫn phải đăng nhập như trước (không đổi hành vi cũ).
- `dataSchema` trong mỗi bản phát hành: thiết bị từ chối bản có cấu trúc dữ liệu **thấp hơn** bản đã từng chạy (chống ghi đè dữ liệu mới bằng logic cũ). Bản nào đổi cấu trúc dữ liệu phải tăng `AMG_DATA_SCHEMA` và kèm migration tương thích ngược.
- Không đụng vào thư mục `data/`, `domain/`, danh mục 163 máy / 10 nhóm máy: các tệp này **không bị sửa** (xem danh sách tệp ở mục 7).

## 2. Mô hình tin cậy & bảo mật
| Lớp | Cơ chế |
|---|---|
| Nguồn phát hành | HTTPS bắt buộc (bản đã cài); Electron/Android chỉ tải từ `baseUrl` đã nhúng trong bộ cài |
| Xác thực | Con trỏ + `release.json` ký ECDSA P-256/SHA-256. **Khoá công khai nhúng trong EXE/APK** (gốc tin cậy); khoá riêng chỉ ở GitHub Secret `OTA_SIGNING_KEY` |
| Toàn vẹn | `release.json` liệt kê SHA-256 + kích thước từng tệp; con trỏ ràng buộc SHA-256 của `release.json`; sai 1 byte → từ chối toàn bộ |
| Chống phát lại | Con trỏ có `seq` tăng dần; thiết bị từ chối `seq` nhỏ hơn đã chấp nhận. Quay lại = con trỏ **mới** (seq lớn hơn) trỏ về bản cũ |
| Tệp độc hại | Đường dẫn trong manifest bị chặn `..`, `/`, `\`, ổ đĩa; giới hạn số tệp/dung lượng; Electron chỉ phục vụ tệp có trong manifest |
| Toàn vẹn trên đĩa | Windows: kiểm lại SHA-256 toàn bộ bản đang chạy mỗi lần mở app. Android: kiểm khi tải + kiểm nhẹ lúc mở |
| CSP | `default-src 'self'`; script chỉ từ chính ứng dụng (thư viện đã đóng gói trong `vendor/`, không CDN); không `unsafe-eval`; kết nối chỉ tới Firebase và máy chủ phát hành |
| Quyền native | Preload Electron chỉ lộ 6 lệnh OTA cố định; tiến trình chính chỉ nhận lệnh từ `app://aomaga/`. Mã từ xa không có quyền Node |
| Khoá ký | Không có trong source (`.gitignore` + `verify-repo` O3 chặn); workflow không in khoá ra log |

**Rủi ro còn lại (nói thẳng):** ai nắm được khoá riêng có thể đẩy mã lên mọi thiết bị. Hãy bật *Required reviewers* cho environment `production`, bật 2FA cho tài khoản GitHub, và cất bản sao khoá riêng ngoại tuyến. Đổi khoá = phải cài lại EXE/APK (khoá công khai nằm trong bộ cài).

## 3. Thiết lập MỘT LẦN
1. **Tạo khoá ký** (trên máy của chủ sở hữu): `npm ci && npm run ota:keygen` → sinh `ota/ota-public-key.pem` (commit) và `aomaga-ota-private-key.pem` (KHÔNG commit).
2. GitHub → *Settings → Secrets and variables → Actions → New repository secret*: `OTA_SIGNING_KEY` = nội dung file khoá riêng. Sau đó cất file ở nơi an toàn và xoá khỏi máy làm việc.
3. (Tuỳ chọn) *Variables*: `OTA_BASE_URL` nếu dùng tên miền riêng/hosting khác (mặc định tự suy ra `https://<owner>.github.io/<repo>/ota/`).
4. *Settings → Environments → New environment* `production` (tuỳ chọn: thêm *Required reviewers* nếu muốn duyệt tay trước khi lên stable).
5. Chạy workflow **OTA - Kiểm tra, dựng, triển khai** một lần (hoặc push `main`) để tạo nhánh `ota-hosting`.
6. *Settings → Pages → Build and deployment → Deploy from a branch → `ota-hosting` / `(root)`*. (Trước đây Pages có thể đang phát từ `main`; đổi sang `ota-hosting` — địa chỉ giữ nguyên nên người dùng trình duyệt không mất dữ liệu cục bộ.)
7. Build EXE/APK lần đầu (mục 4).

## 4. Build EXE/APK lần đầu (chỉ làm một lần, sau đó hiếm khi cần)
Như trước: đẩy tag `v1.1.0` → `release.yml` build EXE + APK (workflow đã được bổ sung: nhúng `baseUrl` + khoá công khai, và **dừng** nếu thiếu `ota/ota-public-key.pem` để không phát hành bộ cài không nhận được cập nhật). Cài EXE/APK này lên máy — **đây là lần cài duy nhất**.

Chỉ cần phát hành EXE/APK mới khi đổi: Electron, plugin native/quyền Android (`AndroidManifest`), khoá công khai OTA, hoặc một bản yêu cầu `minShell` cao hơn (thiết bị sẽ báo "cần cài bộ cài mới").

## 5. Hằng ngày: cập nhật code
```
git add -A && git commit -m "Mô tả thay đổi" && git push origin main
```
→ tự kiểm thử → staging → stable. Theo dõi tại tab *Actions*. Thiết bị nhận trong vòng ≤ 10 phút (hoặc ngay khi Admin bấm **Báo mọi thiết bị kiểm tra ngay**), và tự đổi khi an toàn. Không bước nào cần nhân viên thao tác.

- **Thử trước ở staging:** Admin → Trung tâm cập nhật → *Kênh staging* trên một máy thử. Staging dùng **cùng Firebase** với production (chưa có DB riêng) nên đây là vòng thử "canary", không phải sandbox dữ liệu.
- **Duyệt tay trước khi lên stable:** bật *Required reviewers* ở environment `production`; job `promote` sẽ chờ bấm duyệt.
- **Đặt số phiên bản:** sửa `version` trong `package.json` khi muốn tăng số hiển thị. Mỗi lần push vẫn có mã bản duy nhất `<version>-<commit>`; ghi chú thay đổi lấy từ các commit gần nhất (hoặc mục `## [version]` trong `CHANGELOG.md`).

## 6. Quay lại phiên bản ổn định
| Tình huống | Cách làm | Thời gian |
|---|---|---|
| Toàn bộ thiết bị | GitHub → Actions → **OTA - Quay lại phiên bản** → Run workflow: `release_id = previous` (hoặc mã bản cụ thể) | vài phút (chờ Pages + chu kỳ kiểm tra) |
| Một thiết bị | Admin → Trung tâm cập nhật → **Quay lại bản trước (máy này)** | ngay |
| Tự động | Bản mới không dựng được giao diện/không báo "khoẻ": Windows sau 60 giây, Android sau 60 giây hoặc 2 lần mở lại → tự cách ly bản đó và quay về bản tốt trước (hoặc bản trong bộ cài). Bản bị cách ly không tải lại | tự động |

Rollback không cần build lại, vì mọi bản cũ nằm sẵn trên máy chủ (giữ 20 bản gần nhất, `OTA_KEEP_RELEASES`).

## 7. Danh sách tệp
**Sửa (13):** `.github/workflows/release.yml`, `.gitignore`, `docs/kiem-thu/chay_tat_ca.sh`, `electron-builder.yml`, `electron/main.js`, `electron/preload.js`, `index.html`, `modules/admin/admin.js`, `modules/app/appinner.js`, `package.json`, `scripts/prepare-www.js`, `scripts/verify-repo.js`, `sw.js`.

**Mới:** `ota/ota-core.js`, `ota/node-platform.js`, `ota/ota-config.json`, `electron/ota.js`, `native/ota-android.js`, `core/ota.js`, `modules/admin/updatecenter.js`, `scripts/lib/build-web.js`, `scripts/ota/{build-release,publish,sign,keygen,verify-live}.js`, `.github/workflows/{ota-deploy,ota-rollback}.yml`, `docs/kiem-thu/{ota_core,ota_android,ota_client,ota_app,e2e_ota_electron}.js`, tài liệu này.

Không sửa: `data/`, `domain/`, các module nghiệp vụ, `core/runtime.js` (lớp dữ liệu), `native/native-bridge.js`, `capacitor.config.json`, `package-lock.json`.

Thay đổi đáng chú ý trong tệp có sẵn: `index.html` (thêm `core/ota.js`, `updatecenter.js`; khối Service Worker chỉ chạy ở trình duyệt, bản mới chỉ kích hoạt khi an toàn); `sw.js` (offline khớp bất kể `?v=`, không `skipWaiting` tự động); `prepare-www.js` (giờ dùng chung hàm dựng với bản OTA; `www/` bản đóng gói sẵn có thêm `release.json` để lần OTA đầu chỉ tải phần khác biệt); `appinner.js` (khôi phục phiên sau cập nhật).

## 8. Update Center (Admin → Quản trị)
Phiên bản hiện tại/mới nhất, ngày phát hành, nội dung thay đổi, trạng thái triển khai, số thiết bị đã/chưa cập nhật (từ nhịp thiết bị 30 phút/lần ghi vào `amg/ota_devices/<id>` — nằm trong nhánh `amg` mà luật Realtime Database của bạn đã mở sẵn, không cần sửa luật), lịch sử, nút kiểm tra ngay / báo mọi thiết bị / cập nhật ngay / quay lại bản trước / đổi kênh. Quay lại **toàn đội** và triển khai chính thức đi qua GitHub Actions (có chữ ký số); giao diện không giữ khoá ký nên chỉ dẫn tới workflow.

## 9. Kết quả kiểm thử & phần chưa thể kiểm thử
Xem `07-bao-cao-kiem-thu.md`, mục "Cập nhật từ xa (OTA)".
