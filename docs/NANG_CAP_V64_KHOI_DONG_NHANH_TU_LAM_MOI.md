# v64 — Khởi động nhanh hơn + tự làm mới khi không thao tác

## Nguyên nhân kẹt ở "Khởi động quá lâu"
`index.html` tải 5 thư viện (React, ReactDOM, PropTypes, Recharts, xlsx ≈ 1,5 MB) từ `cdn.jsdelivr.net` bằng thẻ `<script>` **đồng bộ**. Trình duyệt dừng phân tích trang cho tới khi các thư viện này về xong, trong khi toàn bộ ~80 tệp mã ứng dụng (`defer`) phải chờ phía sau. CDN chậm/bị chặn/mạng yếu ⇒ cả trang đứng ở màn hình khởi động. `boot.js` là tệp cuối cùng nên splash không bao giờ tan.

## Đã thay đổi
| Hạng mục | Trước | Sau |
|---|---|---|
| Thư viện | CDN, đồng bộ, chặn trang | `vendor/` cùng site, `defer`; xlsx `async` (chỉ cần khi xuất Excel) |
| Kết nối dữ liệu | mở khi ứng dụng chạy | `preconnect` tới Realtime Database ngay từ đầu |
| Service Worker | mạng trước cho MỌI tệp (80+ yêu cầu kiểm tra mỗi lần mở) | tệp có `?v=` dùng cache trước; trang chính mạng trước, chờ ≤ 3,5 giây |
| Cài Service Worker | tải lại toàn bộ mã lần nữa (`cache: reload`) | dùng lại bộ nhớ đệm HTTP vừa tải (`no-cache` = chỉ hỏi lại) |
| Khi kẹt | chỉ hiện chữ cảnh báo | 12 giây: nút "Tải lại ngay"; 20 giây: tự dọn SW + cache mã rồi tải lại (1 lần/phiên) |

Thư viện giữ nguyên phiên bản đã ghim: react 18.2.0, react-dom 18.2.0, prop-types 15.8.1, recharts 2.8.0, xlsx 0.18.5. `verify-repo.js` (P4) kiểm tra tệp trong `vendor/` trùng từng byte với gói npm tương ứng.

## Tự làm mới khi không thao tác (`core/autorefresh.js`)
- Không có thao tác (chuột, phím, chạm, cuộn, gõ) **5 phút** → thanh đếm ngược 8 giây → tải lại trang.
- Bất kỳ thao tác nào trong lúc đếm ngược sẽ **hủy**; có nút "Để sau".
- **Chỉ tải lại khi an toàn** — dùng đúng `AMG_OTA.isSafe()`: không còn thay đổi chưa gửi lên máy chủ, không có hộp thoại nhập liệu, không có ô đang gõ dở. Không an toàn → chờ và kiểm tra lại.
- Chỉ khi có mạng, tab đang hiển thị và ứng dụng đã khởi động xong. Tab bị ẩn lâu rồi quay lại cũng được làm mới.
- Giữ phiên đăng nhập + tab đang xem (phiếu trao tay của `ota.js`). Nếu đã có bản mới tải sẵn thì áp dụng luôn bản đó.
- Hai lần tự tải lại cách nhau tối thiểu 60 giây (chống vòng lặp).
- Đổi thời gian: `localStorage.setItem('amg_idle_reload_min','10')` (1–240 phút); `0` = tắt. Xem trạng thái: `AMG_AUTOREFRESH.status()`.

## Phát hành
1. Giải nén đè lên repo (có thư mục mới `vendor/`; nhớ commit cả thư mục này).
2. Push lên GitHub. GitHub Pages triển khai tự động.
3. Lần đầu mở sau khi cập nhật: Ctrl+Shift+R một lần. Từ đó trở đi máy tự cập nhật.
4. **Mỗi lần sửa mã sau này**: đổi tên cache `V` trong `sw.js` và `?v=` trong `index.html` (như mọi phiên bản trước).

## Kiểm thử
`check_assets.js` (13), `accept64_autorefresh.js` (13 kịch bản), `verify-repo.js` (45) và toàn bộ bộ cũ.
