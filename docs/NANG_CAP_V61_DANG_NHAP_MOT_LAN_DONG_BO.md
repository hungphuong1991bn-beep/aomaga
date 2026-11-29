# v61 — Đăng nhập một lần, đồng bộ dự phòng, không reset

## Hiện trạng đã xác định (trước khi sửa)
- **Xác thực**: KHÔNG dùng Firebase Auth. Đăng nhập = so băm SHA-256 `amg:<user>:<mật khẩu>` với hồ sơ trong bộ `users` (Realtime Database).
- **Phiên**: chỉ là `useState` trong `AppInner` → mọi lần mở lại/F5 đều phải đăng nhập lại. (Đây là nguyên nhân yêu cầu #2.)
- **Realtime**: đã có MỘT luồng SSE (`core/runtime.js`), cập nhật theo từng bản ghi; header đã có đủ 5 trạng thái (v59). Thiếu: chu kỳ dự phòng, phát hiện luồng "chết", đồng bộ khi quay lại từ nền.
- **Cache**: Service Worker (mạng trước, chỉ xóa cache MÃ của phiên bản cũ), bộ nhớ đệm dữ liệu `amg_mes_rtdb_cache_v1`, hàng đợi `amg_mes_rtdb_queue_v1` — không nơi nào xóa hàng loạt.
- **Cập nhật phiên bản**: `core/ota.js` đã có `isSafe()`. Lỗ hổng: `index.html` gọi `location.reload()` vô điều kiện khi Service Worker đổi.
- **Xóa/seed**: xem v60.

## Thay đổi
| Yêu cầu | Cách làm | File |
|---|---|---|
| Đăng nhập một lần | Sau đăng nhập đúng: sinh mã phiên 256-bit; thiết bị chỉ lưu mã (không mật khẩu, không băm mật khẩu); máy chủ chỉ lưu **băm của mã** tại `/amg/sessions/<băm>`. Mở lại: đối chiếu với máy chủ + hồ sơ/quyền mới nhất. Mất mạng: dùng hồ sơ trong bộ nhớ đệm (tối đa 30 ngày), có mạng lại thì đối chiếu. | `core/security.js`, `modules/app/appinner.js`, `modules/auth/login.js` |
| Thu hồi | Đăng xuất xóa phiên; Admin khóa/xóa tài khoản/đổi mật khẩu → xóa mọi phiên của tài khoản; thiết bị đang mở thoát **có thông báo** chỉ khi MÁY CHỦ xác nhận (không thoát vì lỗi mạng/đồng bộ). Đổi vai trò → quyền cập nhật ngay, không bắt đăng nhập lại. | `modules/admin/accounts.js`, `appinner.js` |
| Chu kỳ dự phòng | 30s: kiểm tra kết nối, luồng im >75s thì nối lại (luôn đóng luồng cũ → chỉ MỘT luồng), đẩy hàng đợi. 60s: so danh sách mã bản ghi (`shallow`, chỉ tải khóa), bộ sưu tập nào lệch mới tải riêng bộ đó. Mở app / quay lại từ nền / focus / có mạng lại / Capacitor `appStateChange`: `syncNow()`. Không reload, không xóa gì. | `core/runtime.js` (`AMG_SYNC_CFG` chỉnh chu kỳ) |
| Mở lại nhanh khi mất mạng | Chờ dữ liệu cũ 8s → 2,5s | `core/runtime.js` |
| Không ghi đè biểu mẫu | Biểu mẫu giữ nội dung đang nhập; hook `useRemoteDocNotice` báo "đơn vừa được thiết bị khác cập nhật/xóa"; khi lưu vẫn ghép từng trường + báo xung đột (v59). | `core/runtime.js`, `modules/orders/ordersboard.js` |
| Cập nhật không gián đoạn | `controllerchange` chỉ nạp lại khi `AMG_OTA.isSafe()`, ngược lại chờ (kiểm tra mỗi 5s). Cache SW đổi tên `mes-v61-…`. | `index.html`, `sw.js` |
| Header | Hiện giờ đồng bộ gần nhất ("Đã đồng bộ 14:32", "Mất kết nối · lần cuối 14:30"). Không thêm header riêng. | `domain/search.js` |

## Phân loại dữ liệu cục bộ (không loại nào bị xóa theo chu kỳ)
1. Mã & tài nguyên giao diện: cache Service Worker (chỉ bản cũ bị thay khi có phiên bản mới).
2. Dữ liệu sản xuất: `amg_mes_rtdb_cache_v1` (cập nhật theo sự kiện/đối chiếu).
3. Phiên: `amg_mes_session_v1` (chỉ xóa khi đăng xuất/bị thu hồi).
4. Hàng đợi offline: `amg_mes_rtdb_queue_v1` (+ `…failed…`, `…conflicts…`).
5. Biểu mẫu: giữ trong trạng thái giao diện, không bị dữ liệu máy chủ ghi đè.

## Giới hạn / việc cần quyết định
1. **Mức bảo mật xác thực là điểm yếu có sẵn, v61 không thay đổi được**: hồ sơ `users` (kèm `pwHash`) đọc được bởi mọi thiết bị vì Rules đang `amg: .read/.write = true`, và băm SHA-256 không muối riêng nên có thể dò ngoại tuyến. Phiên mới không làm yếu thêm, nhưng ai ghi được vào `/amg` thì tự tạo được phiên. Hướng đúng: chuyển sang Firebase Authentication + Rules theo `auth.uid` (cần cấu hình Console, đổi toàn bộ tài khoản — không làm "ngầm" được).
2. Thời hạn phiên mặc định là tới khi bị thu hồi; hạn 30 ngày chỉ áp dụng cho chế độ mất mạng. Đồng hồ thiết bị chỉ dùng cho mốc thô đó.
3. Đối chiếu 60s phát hiện bản ghi **thêm/xóa** bị lỡ; **sửa tại chỗ** bị lỡ được bù bằng việc phát hiện luồng im lặng + nối lại (nhận lại toàn bộ trạng thái, chỉ áp dụng chỗ khác biệt).
4. Chưa kiểm thử trên Windows EXE / Android APK thật; Electron dùng phiên mặc định bền và Android WebView giữ localStorage, nhưng cần thử trên máy thật trước khi phát hành.

## Kiểm thử
`docs/kiem-thu/accept61_session_sync.js` (12 kịch bản, đã thêm vào `chay_tat_ca.sh`).
