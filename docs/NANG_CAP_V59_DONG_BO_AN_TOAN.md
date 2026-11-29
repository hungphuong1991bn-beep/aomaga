# Nâng cấp v59 — Đồng bộ đa thiết bị an toàn dữ liệu

Nâng cấp **trên nền source hiện tại**, không viết lại, không đổi cấu trúc dữ liệu trên máy chủ: vẫn là `/amg/<bộ sưu tập>/<mã>` với `{ d: "<JSON>", t }`.
Chỉ **thêm** ba trường dấu vết bên cạnh `d`/`t`: `v` (số lần ghi), `by` (người ghi), `dev` (thiết bị ghi). Bản cũ đọc bình thường, không cần migration.

## 1. Kiến trúc đồng bộ TRƯỚC nâng cấp (kết quả kiểm tra source)
- Backend là **Firebase Realtime Database qua REST + SSE** (không phải Firestore SDK, không có Firebase Auth/Admin) — xem `docs/CHUYEN_SANG_REALTIME_DATABASE.md`.
- Đọc: một luồng SSE tới `/amg.json` → mọi thiết bị thấy thay đổi tức thì. Ghi: PATCH nhiều đường dẫn; mất mạng thì xếp hàng `localStorage`.
- Đã sẵn có và **giữ nguyên**: ghi có điều kiện theo ETag (`casDoc`) cho hoàn thành/mở lại đơn, điểm danh, lịch làm việc; cổng quyền ghi `amgCheckWrite`; chỉ báo đồng bộ duy nhất ở header.

Lỗ hổng tìm thấy (đã tái hiện bằng test trên source gốc: **7/12 kịch bản thất bại**):
| # | Lỗi | Hậu quả |
|---|---|---|
| 1 | Mọi `set(..., {merge:true})`/`update` ghi **cả tài liệu** từ bản đang hiển thị | Hai người sửa hai trường khác nhau → người ghi sau xóa mất thay đổi của người ghi trước (đặc biệt khi offline/form cũ) |
| 2 | `amgSafeUpdate` không có `runTransaction` trên RTDB nên rơi vào "đọc rồi ghi tuần tự" | Mất cập nhật khi hai thiết bị sửa cùng lúc (test: 10 lần cộng, kết quả 0) |
| 3 | Biểu mẫu sửa đơn ghi lại **mọi** trường từ dữ liệu cũ của form | Đúng tình huống DH001 trong yêu cầu: đổi khách hàng làm số lượng quay về số cũ |
| 4 | Máy chủ trả 400 → thao tác bị **bỏ khỏi hàng đợi** | Mất dữ liệu âm thầm |
| 5 | Hàng đợi không có mã/người/thiết bị/thời điểm | Không truy vết, không đối chiếu được |
| 6 | Máy chủ trống + thiết bị mới → **gieo 37 đơn mẫu**, nhân sự, phế liệu mẫu vào dữ liệu thật | Trộn dữ liệu demo vào sản xuất |
| 7 | Không có trạng thái "xung đột", không đếm thao tác bị từ chối | Người dùng không biết có dữ liệu bị bỏ qua |

## 2. Kiến trúc SAU nâng cấp
**Realtime**: giữ SSE (một luồng, một listener cho mỗi bộ sưu tập, hủy khi rời). Có mạng lại → tự nối lại để nhận bản đầy đủ mới (không bỏ sót thay đổi lúc mất mạng).

**Chống ghi đè (core/runtime.js)** — hai loại mục hàng đợi:
- `patch`: ghi nguyên tài liệu (tạo mới, xóa) — gửi lặp lại cho cùng kết quả.
- `merge`: **chỉ các trường thật sự đổi**, kèm giá trị gốc lúc sửa. Khi gửi: đọc bản mới nhất + ETag → so **3 chiều** từng trường → ghi `if-match` (412 thì đọc lại, thử tối đa 12 lần, giãn cách ngẫu nhiên).
  - Máy chủ chưa đổi trường đó → áp dụng.
  - Máy chủ đã đổi sang đúng giá trị của mình → bỏ qua (idempotent).
  - Máy chủ đã đổi **khác** → **xung đột**: không ghi đè; giữ giá trị của mình trong kho xung đột + một dòng `auditLog` loại `sync_conflict` (mã cố định theo thao tác nên gửi lại không nhân đôi).
  - Tài liệu đã bị người khác xóa → không "hồi sinh" bản thiếu trường, ghi nhận xung đột.
- Trường dấu vết (`updatedAt`, `updatedBy`, `version`, `lastEditedBy`) lấy lần ghi sau, không tính xung đột. Ghi mà không có trường nghiệp vụ nào đổi → **không ghi**, không phát tín hiệu.
- `amgSafeUpdate` nay dùng `casDoc` (nguyên tử theo ETag). Chỉ khi **không có mạng**/máy chủ không công khai ETag mới ghi cục bộ + xếp hàng (khi gửi lên vẫn ghép theo trường như trên).
- Sửa đơn (`amgMergeOrderEdit`): biểu mẫu giữ bản chụp lúc mở; trường không sửa giữ bản mới nhất trên máy chủ; trường sửa mà người khác cũng đổi khác từ lúc mở → báo lỗi rõ, form giữ nguyên dữ liệu đã nhập, **không ghi gì**.

**Offline-first**: mục hàng đợi có `id`, `ts`, `user`, `dev`, `kind`; lưu `localStorage` (`amg_mes_rtdb_queue_v1`), sống qua đóng/mở lại và qua cập nhật phiên bản (đọc được định dạng cũ `{w}`). Retry 3s→30s kèm độ lệch ngẫu nhiên. Chỉ xóa khỏi hàng đợi khi máy chủ xác nhận. Máy chủ từ chối (400) → chuyển sang kho `amg_mes_rtdb_failed_v1` (xem / gửi lại / bỏ), **không còn mất**.

**Thiết bị mới / khởi tạo**: tải dữ liệu thật từ máy chủ qua SSE. Khởi tạo chỉ chạy khi đã nhận bản đầy đủ **từ máy chủ** và thiết bị chưa có bản lưu cục bộ; chỉ tạo **danh mục máy** và **tài khoản quản trị đầu tiên** khi bộ sưu tập trống hoàn toàn. Đơn/nhân sự/phế liệu mẫu **không còn tự gieo** vào máy chủ dùng chung.

**Chỉ báo header (một chỉ báo duy nhất, bấm để xem chi tiết)**: Đang đồng bộ (n) · Đã đồng bộ (+ giờ) · Mất kết nối (n chờ gửi) · Có lỗi đồng bộ / n thao tác bị từ chối · **Cần kiểm tra n xung đột**. Bảng chi tiết: hàng đợi, đã gửi, thiết bị này, danh sách xung đột (Giữ bản máy chủ / Dùng giá trị của tôi), thao tác bị từ chối (Gửi lại / Bỏ), nút Đồng bộ lại ngay. Cảnh báo cũng xuất hiện trong khu Cảnh báo của Tổng quan.

## 3. File đã sửa
`core/runtime.js` (lớp dữ liệu), `core/concurrency.js`, `data/useAppData.js`, `domain/search.js`, `ui/layout.js`, `ui/globalstyle.js`, `modules/app/appinner.js`, `modules/orders/ordersboard.js`, `modules/plan/plan.js`, `index.html` + `sw.js` (v59: buộc thiết bị tải mã mới), test `docs/kiem-thu/accept59_sync.js` (mới) + 3 test cũ chỉ đổi chuỗi phiên bản.
**Không đổi**: collection, mã tài liệu, trường nghiệp vụ, 163 máy / 10 nhóm máy, quy trình sản xuất, phân quyền. Không có migration phá hủy.

## 4. Kết quả kiểm thử (jsdom + máy chủ RTDB giả lập nhiều thiết bị)
Toàn bộ 18 bộ test: **tất cả đạt**; `accept59_sync.js`: **15/15** (trên source gốc: 5/12 đạt).
| KT | Nội dung | Kết quả |
|---|---|---|
| 1 | A tạo/sửa đơn → B nhận không F5 | Đạt |
| 2 | Hai trường khác nhau (B giữ dữ liệu cũ) → giữ cả hai (+ 2b: biểu mẫu sửa đơn) | Đạt |
| 3 | Cùng một trường → phát hiện xung đột, máy chủ không bị ghi đè, giá trị của B được giữ (+ 3b, 3c: không báo xung đột giả) | Đạt |
| 4 | Mất mạng → hàng đợi (có mã/người/thiết bị) → đóng/mở lại → tự gửi | Đạt |
| 5 | Thiết bị mới: tải dữ liệu thật; máy chủ trống không gieo dữ liệu mẫu | Đạt |
| 6 | Mở bản mới với hàng đợi định dạng cũ → được gửi, không mất | Đạt |
| 7 | Phản hồi bị mất, gửi lại nhiều lần → 1 đơn, 1 dòng nhật ký (+ 7b: hai thiết bị cùng cập nhật đồng thời → không mất lần nào) | Đạt |
| 8 | Máy chủ lỗi rồi hoạt động lại; máy chủ từ chối 400 → thao tác được giữ lại | Đạt |

## 5. GIỚI HẠN CÒN TỒN TẠI (cần biết rõ)
1. **Bảo mật phía máy chủ chưa thể đạt yêu cầu mục 9.** Ứng dụng không dùng Firebase Auth (đã gỡ từ v52) nên Rules buộc phải `.read/.write: true` cho nút `amg`: **ai biết URL đều đọc/ghi được, kể cả mã băm mật khẩu**. Kiểm tra quyền hiện chỉ ở trình duyệt (`amgCheckWrite`). Thu hồi quyền thiết bị từ xa cũng chưa làm được. Muốn đạt đúng yêu cầu cần giai đoạn riêng: đưa xác thực Firebase (custom token qua Cloud Function hoặc Auth) + Rules theo vai trò. Đây là thay đổi kiến trúc, cần bạn duyệt trước.
2. **Chưa làm: trung tâm theo dõi số thiết bị đang kết nối / người đang đăng nhập (mục 8)**. Cần ghi "hiện diện" định kỳ lên máy chủ — sẽ phát tín hiệu tới mọi thiết bị qua luồng SSE chung; nên làm cùng giai đoạn xác thực để giới hạn quyền xem.
3. **Chưa có phân loại offline từng nghiệp vụ (mục 5)**: các thao tác dùng `casDoc` (hoàn thành/mở lại đơn, phân máy, điểm danh, lịch…) vẫn **bắt buộc có mạng** (như trước) để không ghi sai khi mất mạng; các thao tác còn lại ghi offline và được ghép theo trường khi gửi. Nếu muốn chặn riêng một số thao tác offline (vd. phê duyệt), cần danh sách cụ thể từ nghiệp vụ.
4. **Dữ liệu `set` nguyên tài liệu** (tạo mới, `setDoc` không merge) vẫn là "ghi cả tài liệu" — an toàn cho bản ghi mới có mã duy nhất; những chỗ ghi đè tài liệu cũ nên chuyển sang `casDoc`/merge khi có dịp (đã kiểm tra: điểm danh/lịch dùng `casDoc`).
5. **Hiệu năng cho 20–50 người**: mỗi thiết bị vẫn tải **toàn bộ** nút `amg` qua một luồng SSE và giữ trong bộ nhớ/`localStorage`. Đã hạn chế: không polling, một luồng, hủy listener; chưa phân trang/tải theo phạm vi thời gian ở tầng này (nhật ký và sản lượng đã giới hạn cửa sổ ở tầng ứng dụng). Cần đo thực tế với 20–50 thiết bị; chưa thể đo trong môi trường test.
6. **Test là mô phỏng.** Máy chủ RTDB giả lập tái hiện ETag/412/PATCH/SSE nhưng **chưa chạy trên Firebase thật, EXE thật, APK thật**. Phải thử theo mục 6 trước khi dùng cho sản xuất.
7. Xác nhận ETag: lớp dữ liệu cần trình duyệt đọc được header `ETag` của Firebase RTDB (bản v52 đã dựa vào điều này). Nếu môi trường nào không đọc được, `casDoc` báo `no-etag` và ứng dụng lùi về ghi cục bộ + ghép theo trường (vẫn không ghi đè âm thầm, nhưng cửa sổ đua nhỏ hơn không bằng 0).
8. Khi hai người sửa **cùng trường**, người gửi sau **không** tự động thắng; giá trị của họ nằm trong bảng xung đột cho đến khi họ chọn. Quy ước này an toàn hơn nhưng đòi hỏi người dùng bấm xử lý.

## 6. Hướng dẫn kiểm tra thực tế (Windows + Android)
**Trước hết**: dùng nút Sao lưu trong Quản trị → tải file JSON. Nên thử trên **một Realtime Database bản sao** (đổi `AMG_RTDB_URL` trong `core/runtime.js`), không thử trên dữ liệu thật ngay.
1. **Đa thiết bị**: Windows (EXE) và Android (APK) cùng đăng nhập. Sửa số lượng một đơn trên Windows → Android đổi trong vài giây, không F5; chỉ báo header nháy "Vừa nhận cập nhật".
2. **Hai trường khác nhau**: cả hai máy mở sửa cùng một đơn; máy 1 đổi *Số lượng*, máy 2 đổi *Khách hàng* rồi lưu → đơn có cả hai thay đổi.
3. **Cùng trường**: cả hai mở đơn, máy 1 lưu Số lượng 200, máy 2 (form cũ) đổi Số lượng 300 rồi lưu → máy 2 báo "vừa được người khác sửa trường: Số lượng", **chưa ghi gì**.
4. **Mất mạng**: tắt Wi-Fi trên Android, điểm danh/sửa ghi chú vài bản ghi → header "Mất kết nối (n chờ gửi)"; đóng hẳn ứng dụng, mở lại → n vẫn còn; bật Wi-Fi → tự về "Đã đồng bộ". Bấm chỉ báo xem chi tiết.
5. **Thiết bị mới**: cài EXE/APK trên máy chưa dùng, đăng nhập → dữ liệu thật hiện đủ; Firebase Console không phát sinh đơn/nhân sự mẫu.
6. **Cập nhật phiên bản**: tạo thao tác offline, cài bản mới, mở lại → hàng đợi còn và được gửi.
7. Xem nhật ký xung đột: Hồ sơ Audit → loại `sync_conflict`.

## 7. Phương án quay lại (rollback)
Dữ liệu trên máy chủ chỉ **thêm** `v/by/dev` (bản cũ bỏ qua). Quay lại: triển khai lại source v58 (cache `mes-v58-nhan-su-gd3`) — không cần thao tác dữ liệu. Hàng đợi `localStorage` định dạng mới (`kind:"merge"`) **không** đọc được bởi bản cũ: trước khi quay lại, đợi hàng đợi về 0 (header "Đã đồng bộ") hoặc xử lý các xung đột/thao tác bị từ chối còn tồn.

## 8. Rules Firebase đề xuất (chỉ ràng buộc hình dạng dữ liệu — KHÔNG thay cho xác thực)
Không thay đổi quyền truy cập (vẫn mở, xem giới hạn 1) nhưng chặn ghi dữ liệu sai dạng. **Thử trên bản sao DB trước khi áp dụng.**
```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "amg": {
      ".read": true,
      ".write": true,
      "$col": { "$doc": {
        ".validate": "newData.hasChildren(['d','t']) && newData.child('d').isString() && newData.child('d').val().length < 8000000 && newData.child('t').isNumber()"
      } }
    }
  }
}
```
