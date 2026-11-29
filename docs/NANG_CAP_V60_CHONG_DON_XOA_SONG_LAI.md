# v60 — Chống đơn đã xóa tự sống lại (tombstone)

## Nguyên nhân (đã tái hiện trên bản gốc)
1. **Báo "đã xóa" trước khi máy chủ xác nhận.** Lệnh xóa chỉ xóa ở bộ nhớ + xếp hàng đợi rồi báo thành công. Nếu máy chủ từ chối (400/Rules) hoặc lệnh chưa tới máy chủ, F5 / thiết bị mới tải lại từ máy chủ → đơn hiện lại.
2. **Hàng đợi ghi cũ không biết đơn đã bị xóa.** Thiết bị khác (offline/cache cũ) gửi bản ghi đầy đủ cũ → tạo lại đơn.
3. **Không có dấu xóa trên máy chủ**, và trạng thái "đã khởi tạo" suy ra từ "danh sách trống" (gieo dữ liệu nền khi trống; nhập dữ liệu mẫu nhập lại được đơn đã xóa).

## Cơ chế
- `/amg/tombstones/orders:<id>`: ghi **cùng một lượt PATCH nguyên tử** với lệnh xóa. Có: ai xóa, lúc nào (+ giờ máy chủ `sv`), lý do, `docVersion` lúc xóa, thiết bị, bản chụp đơn. Lịch sử: `/amg/tombstoneLog` (delete / restore_begin / restore_done / reap).
- **Gửi hàng đợi** (`core/runtime.js`): trước khi gửi, hỏi máy chủ dấu xóa. Ghi nhắm đơn đã xóa bị chặn, **giữ** trong danh sách lỗi (`__rtdbFailed`, mã `tombstoned`) + nhật ký `sync_blocked_deleted`; các thao tác hợp lệ cùng mục vẫn gửi. Không xóa hàng đợi mù. `casDoc` cũng chặn. Áp cho `orders`, `productionRuns`, `productionEntries` (theo `orderId`).
- **Đọc**: `applyDoc/applyCol` bỏ qua đơn có dấu xóa (kể cả cache/hàng đợi cục bộ); nạp dấu xóa trước. Bản ghi lọt lên máy chủ sau dấu xóa tự được dọn (lưu bản chụp vào `tombstoneLog`).
- **Xác nhận**: `db.confirmDeleted(col, ids)` chờ hàng đợi rồi đọc lại máy chủ (đơn biến mất + có dấu xóa). Các hàm xóa (`handleDeleteOrder`, `handleBulkDeleteOrders`, `amgFlowForceDeleteOrder`) chỉ báo thành công/ghi Audit sau khi xác nhận; lỗi → báo "chưa xác nhận".
- **Khởi tạo**: `amgSeedSystemOnce()` (data/useAppData.js) dùng cờ bền `/amg/meta/system`. Có cờ → không gieo gì dù danh sách trống. Máy chủ cũ đang chạy (có dữ liệu, chưa cờ) → chỉ ghi cờ. Thiết bị mới chờ bản từ máy chủ, không gieo.
- **Khôi phục**: `db.restoreDeleted("orders", id, {reason, confirmed:true})` — chỉ Admin, bắt buộc xác nhận + lý do, đọc dấu xóa từ máy chủ, 2 bước (gỡ dấu → tạo lại đơn nếu chưa tồn tại), làm tiếp được nếu đứt giữa chừng, ghi `tombstoneLog` + Audit `order_restore`. UI: Quản trị → "Đơn đã xóa". Chỉ khôi phục **bản ghi đơn**; lệnh máy/sản lượng đã xóa tận gốc không tự quay lại (lấy từ sao lưu).
- **Sao lưu/Nhập**: sao lưu nay kèm `tombstones`, `tombstoneLog`, `meta`; mọi công cụ nhập từ tệp phải qua `amgFilterBackupByTombstones()`. "Nhập dữ liệu mẫu" bỏ đơn đã có dấu xóa và chỉ Admin.
- Cổng quyền: không ai ghi tay `tombstones/tombstoneLog` qua `db.collection()`.

## Khuyến nghị: khóa ở tầng máy chủ (Rules)
Client chặn được ~mọi đường, nhưng chỉ Rules mới chặn tuyệt đối cả công cụ ngoài. Thêm vào Rules (kiểm thử trong Rules Playground trước):
```json
"amg": { "orders": { "$id": {
  ".write": "newData.val() === null || !root.child('amg/tombstones/orders:' + $id).exists()" } } }
```
(Khôi phục đã thiết kế gỡ dấu xóa trước rồi mới tạo lại đơn nên tương thích.)

## Sao lưu / khôi phục dữ liệu
Trước khi nâng cấp: Quản trị → "Tải tệp sao lưu" (nay gồm dấu xóa). Có thể xuất thêm trong Firebase Console (Realtime Database → Export JSON). Bản source gốc giữ ở `aomaga_v1_1_0_ota_source.zip`.

## Kiểm thử
`docs/kiem-thu/accept60_tombstone.js` (13 kịch bản), đã thêm vào `chay_tat_ca.sh`.
