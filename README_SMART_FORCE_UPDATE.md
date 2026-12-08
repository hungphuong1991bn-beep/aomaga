# AOMAGA MES — SMART FORCE UPDATE ENTERPRISE (v79)

Nâng cấp trên nền hệ thống Force Update (v78): **phát hiện bản mới nhanh hơn, đồng bộ nhiều thiết bị/nhiều tab, popup "Enterprise Update Center" thiết kế lại, tối ưu riêng cho điện thoại.** Cơ chế khóa/xác minh buildId của v78 được giữ nguyên (không đóng được, không bỏ qua được, chỉ mở khóa khi đang chạy đúng bản máy chủ công bố). Phần phát hành/rollback xem `README_FORCE_UPDATE.md`; số liệu và kiểm thử xem thư mục `docs/smart-force-update/`.

## 1. Cái gì đã đổi

| Hạng mục | v78 | v79 |
|---|---|---|
| Polling khi không có realtime | 45 giây | **12 giây** (±10%), thưa 60 giây khi tab ẩn; có realtime thì 20 giây (phòng khi tín hiệu không tới) |
| Mỗi lần kiểm tra tải | version.json **+ index.html** (~36 KB) | **chỉ version.json (~0,6 KB)**; index.html chỉ tải khi có bản mới khác bản đang chạy |
| Chống cache metadata | truy vấn đổi mỗi 10 giây | URL **luôn mới** mỗi yêu cầu + `cache:'no-store'` + Service Worker bỏ qua |
| Realtime | mỗi tab một luồng Firebase | **một luồng cho cả trình duyệt** (tab chính, Web Locks); tab chính đóng thì tab khác tự lên thay; tab phụ nhận kết quả qua BroadcastChannel |
| Báo từ CI | sau verify (~15–30 giây trễ) | thêm **báo SỚM** ngay sau khi đẩy lên nhánh phát hành: thiết bị dò dày 3 giây/lần, **chỉ khóa khi máy chủ đã phục vụ đủ tệp** |
| Kiểm tra thêm | đăng nhập, định kỳ | + mở app, tab hiện lại, focus, có mạng lại, chuyển tab trong ứng dụng (đã gộp/chặn dồn dập) |
| Nhiều tab | mỗi tab tự cập nhật | **chỉ một tab tải/cập nhật**, tab khác báo "tab khác đang cập nhật" rồi tự tải lại; tab vừa cập nhật phát tin để các tab khóa còn lại nạp lại |
| Tiến trình | % ước lượng theo bước | 5 giai đoạn đúng yêu cầu; **không giả lập %** — thanh % chỉ hiện khi có số tệp tải thật (x/y tệp) |
| Hoàn tất | mở khóa ngay | màn hình ngắn **"Hoàn tất cập nhật"** (đã xác nhận buildId) rồi mở khóa |
| Giao diện | thẻ 1 cột, thu nhỏ theo màn hình | thiết kế lại: header cố định · vùng nội dung (chỉ danh sách cập nhật cuộn) · chân chứa nút luôn thấy; **bố cục riêng cho điện thoại / nằm ngang / TV** |

## 2. Popup Enterprise Update Center

- **Header:** logo AOMAGA, "AOMAGA MES — Enterprise Update Center", nhãn **BẢN CẬP NHẬT BẮT BUỘC** (điện thoại: nhãn xuống hàng riêng).
- **Thông báo:** **ĐÃ CÓ PHIÊN BẢN MỚI!** + mô tả "Hệ thống vừa phát hành phiên bản mới. Vui lòng cập nhật để tiếp tục sử dụng AOMAGA MES." (tiêu đề/mô tả lấy từ `version.json`, mặc định ở `ota/release-policy.json`).
- **Thông tin:** thẻ *Phiên bản hiện tại* · *Phiên bản mới* (kèm **mã build**) · *Ngày phát hành*.
- **Nội dung cập nhật:** `releaseNotes` thật từ `version.json`, mỗi mục có **biểu tượng riêng** (sửa lỗi, tính năng, tốc độ, giao diện, bảo mật, dữ liệu, mặc định); khu vực **cuộn riêng**, popup không vượt màn hình, nút không bị đẩy ra ngoài.
- **Tiến trình:** Đang kết nối máy chủ → Đang tải phiên bản mới → Đang cập nhật tài nguyên → Đang kiểm tra phiên bản → Hoàn tất cập nhật. Thanh tiến trình 5 đoạn theo bước; thanh phần trăm chỉ khi biết số tệp thật.
- **Nút:** CẬP NHẬT NGAY (cao ≈ 47–52 px — vượt chuẩn chạm 44 px; toàn chiều rộng trên điện thoại; có biểu tượng); khi đang chạy bị khóa, không đóng được; lỗi → nguyên nhân dễ hiểu + **THỬ LẠI** + TẢI LẠI ỨNG DỤNG.
- **Kỹ thuật bố cục:** đơn vị `em` (cỡ chữ gốc đổi theo màn hình: 13,5 px → 44 px), `box-sizing:border-box`, `min-width:0`, flex/grid, `overflow-wrap` có kiểm soát, `max-height:100%` của khung cố định `100dvh`, **safe-area 4 phía**; **không** dùng `transform:scale`, `position:absolute` cho chữ, `word-break:break-all` hay chiều cao cố định.

## 3. Sử dụng / cấu hình (không đổi so với v78)

Đẩy code lên `main` → CI phát hành. Mặc định bản chính thức là BẮT BUỘC. Chi tiết: `README_FORCE_UPDATE.md`. Thêm ở v79:
- Workflow `ota-deploy.yml` có bước **"Báo SỚM"** (tự chạy, lỗi chỉ cảnh báo) trước khi kiểm tra stable; `signal-realtime.js --stage early|ready`.
- Kiểm tra nhanh trên máy: mở DevTools → Console: `AMG_FORCE.stats()` (số timer, listener, kết nối realtime, số yêu cầu/byte, thời gian kiểm tra) và `AMG_FORCE.getState()`.

## 4. Cấu hình máy chủ để tận dụng tối đa (tùy chọn)

GitHub Pages không cho đổi header, nên ứng dụng dùng URL luôn mới cho metadata. Nếu bạn phục vụ qua máy chủ riêng/Cloudflare, nên đặt cho `version.json`:
```
Cache-Control: no-cache, max-age=0, must-revalidate
ETag: bật (mặc định)
```
(Nginx: `location = /version.json { add_header Cache-Control "no-cache"; }` — thiết bị vẫn hoạt động đúng nếu không đặt.)

## 5. Giới hạn trung thực

- Thiết bị **đã đóng hẳn trình duyệt** không nhận được sự kiện tức thời (không có push nền); ngay khi mở lại, ứng dụng **kiểm tra lập tức** và khóa nếu còn bản cũ.
- Tốc độ tổng thể còn phụ thuộc thời gian GitHub Pages triển khai (thường 30–120 giây, ngoài tầm kiểm soát). Thiết kế "báo sớm + dò dày" giúp thiết bị khóa **ngay giây máy chủ sẵn sàng**, không chờ chu kỳ kiểm tra.
- Khóa phía trình duyệt là rào chắn trải nghiệm, không phải rào bảo mật (xem README_FORCE_UPDATE.md §7).
- Điện thoại **nằm ngang rất thấp (≈375 px) + tiêu đề cực dài**: vùng thông tin có thể cuộn (nút vẫn cố định, danh sách nội dung ở cột riêng).
- Kiểm thử Android là **giả lập Chromium** (Pixel 7, Galaxy S8, cảm ứng, DPR cao), chưa thử trên máy Android/iOS thật và chưa thử Safari/Firefox.
