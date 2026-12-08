# Báo cáo tốc độ phát hiện phiên bản — Smart Force Update (v79)

Đo bằng Chromium thật với server tĩnh mô phỏng GitHub Pages (`Cache-Control: max-age=600`), "phát hành" = đổi nguyên tử thư mục phục vụ sang bản mới; thời gian = từ lúc máy chủ chuyển bản đến lúc popup khóa hiện ra. Chạy lại: `python docs/kiem-thu/trinh-duyet/force_update/e5_toc_do_phat_hien.py` (kết quả ghi `speed_report.json`). Máy chủ chạy cục bộ nên độ trễ mạng gần 0; trên Internet cộng thêm RTT (thường < 0,3 giây).

## 1. Thời gian phát hiện

| Tình huống | Đo được | v78 (theo cấu hình cũ) |
|---|---|---|
| **Realtime** (Firebase đẩy tín hiệu) | **0,83 giây** (3 lần: 832–838 ms) | tối đa ~2,8 giây trễ ngẫu nhiên + chỉ khi tín hiệu tới đúng lúc máy chủ đã sẵn sàng |
| **Báo sớm** (tín hiệu tới trước khi máy chủ phục vụ xong) → khóa sau khi máy chủ sẵn sàng | **1,8–2,8 giây** (dò dày 3 giây/lần; thiết bị **chưa khóa** trong lúc máy chủ chưa sẵn sàng — đã kiểm chứng) | không có |
| **Polling dự phòng** (không realtime) | 3,8–12,9 giây (4 mẫu, gồm 2 mẫu "xấu nhất"); giới hạn lý thuyết ≈ 13,2 giây | 45 giây ±3 (tối đa ~48 giây) |
| **Mất mạng → có mạng lại** | **0,22 giây** | chờ chu kỳ tiếp theo (≤ 48 giây) |
| **Tab/cửa sổ hiện lại** | **0,15 giây** (142–168 ms) | chờ chu kỳ / ≥ 4 giây |
| **Chuyển tab trong ứng dụng** | **0,12 giây** (98–140 ms) | không kiểm tra |
| **Tải metadata** (1 lần kiểm tra) | trung bình **11–24 ms** (cục bộ) | cộng thêm tải `index.html` mỗi lần |

## 2. Nguyên nhân chậm trong bản cũ và cách xử lý

1. **Polling 45 giây** → 12 giây (±10% để không đồng loạt), thưa 60 giây khi tab ẩn, có realtime thì 20 giây chỉ để dự phòng (phòng khi CI không ghi được tín hiệu).
2. **Mỗi lần poll tải thêm `index.html`** (≈ 36 KB) → nay chỉ tải `version.json` (≈ 0,6 KB); `index.html` chỉ tải khi thấy bản khác và chưa xác nhận.
3. **Tín hiệu CI đến muộn** (sau verify-live + verify-root, mỗi bước dò 15 giây/lần) → thêm **báo sớm** ngay sau khi đẩy; thiết bị đọc `buildId` trong tín hiệu và dò 3 giây/lần cho tới khi máy chủ phục vụ đúng bản đó rồi khóa ngay (tín hiệu "sẵn sàng" sau cùng vẫn được gửi).
4. **Mỗi tab một luồng Firebase** → một luồng cho cả trình duyệt (Web Locks); tab chính đóng thì tab khác nhận quyền chỉ trong ~0,1 giây.
5. **Khoảng chờ ngẫu nhiên 0,3–2,8 giây sau tín hiệu** → 0,06–0,6 giây.
6. **Bộ đệm biên/CDN**: URL kiểm tra luôn mới mỗi yêu cầu (không thể trả metadata cũ), Service Worker bỏ qua.
7. **Phần không nằm trong tầm kiểm soát:** thời gian GitHub Pages triển khai (thường 30–120 giây) — thiết kế "báo sớm + dò dày" giúp khóa ngay giây Pages sẵn sàng.

## 3. Chi phí mạng khi nhàn rỗi (62 giây, polling 12 giây, không realtime)

| | v79 | v78 (ước tính) |
|---|---|---|
| Yêu cầu / phút | 5,8 | ~2,7 (2 tệp mỗi 45 giây) |
| Dung lượng / phút | **3,3 KB** (version.json 612 byte) | ~49 KB (version.json + index.html 36 KB mỗi 45 giây) |

→ kiểm tra **thường xuyên gấp ~4 lần nhưng tốn ít hơn ~15 lần dung lượng**. Có realtime: chu kỳ dự phòng 20 giây → ~1,8 KB/phút.

## 4. Độ ổn định và tài nguyên

| Chỉ tiêu | Kết quả |
|---|---|
| Kết nối realtime cho 3 tab cùng trình duyệt | **1** (mở thêm 2 tab: 0 kết nối mới) |
| Bàn giao khi tab chính đóng | tab khác mở lại đúng **1** kênh, ~0,1 giây |
| 8 lệnh kiểm tra dồn dập | gộp còn **2** lần tải version.json |
| Sau 24 lần kiểm tra liên tục (chu kỳ 250 ms) | timer 1→2 (không tăng theo số lần), **listener 7→7**, bộ nhớ JS **22,0→22,0 MB** |
| Mất mạng khi kiểm tra | không khóa nhầm, ghi lỗi, tự kiểm tra ngay khi có mạng (1,4 giây trong bài đo) |
| Dọn tài nguyên | `pagehide` đóng kênh + hủy hẹn giờ; `destroy()` gỡ mọi listener; mỗi tên hẹn giờ chỉ một bộ đếm (không nhân đôi interval) |

Quan sát trong DevTools: `AMG_FORCE.stats()`.

## 5. Giới hạn
Thiết bị đã đóng hẳn trình duyệt không nhận sự kiện tức thời (không có push nền) — ứng dụng kiểm tra ngay khi mở. Số liệu đo trên máy chủ cục bộ; môi trường thật sẽ cộng RTT và thời gian Pages.
