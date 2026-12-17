# AOMAGA MES v86 — Tự động chia sản lượng nhiều máy (Kéo tinh, Kéo siêu tinh)

Nền: mã nguồn v85 (trong `aomaga-main.zip`). Gói v86 riêng không có trong tệp gửi kèm, nên v86 được làm trực tiếp trên v85.

## Hướng dẫn cập nhật
1. ZIP giữ đúng cấu trúc của gói gốc (thư mục `aomaga-main/`). Giải nén, rồi chép nội dung thư mục `aomaga-main/` **đè lên thư mục gốc repo GitHub** (giữ nguyên đường dẫn từng tệp).
2. Chỉ có 8 tệp sửa + 2 tệp mới (xem bảng dưới). Không xóa tệp nào, không đổi dữ liệu cũ.
3. Commit + push như mọi bản cập nhật. Mã phiên bản `?v=86.0` và Service Worker `mes-v86-0-multi-machine-auto-split` đã được nâng nên trình duyệt tự nạp bản mới.
4. Không cần migrate dữ liệu, không đổi Security Rules, không đổi cấu trúc Firebase/Realtime Database (chỉ thêm trường tùy chọn, xem mục Dữ liệu).

| Tệp | Thay đổi |
|---|---|
| `domain/multimachine.js` | Hàm thuần: chia theo xu (số nguyên), đọc tổng kiểu VN, tính lại nhóm, chữ ký nhóm |
| `data/flowdata.js` | `amgFlowAssignMulti` (autoSplit), **mới** `amgFlowRebalanceGroup`, hook "Bỏ máy" trong `amgFlowCancelRun`, chặn sửa tay kế hoạch máy tự chia, cổng khóa `amgFlowGroupGate` |
| `modules/plan/multimachine_ui.js` | Hộp thoại phân máy viết lại: một ô tổng, từng máy chỉ đọc, chế độ "Thêm máy / đổi tổng" |
| `modules/plan/plan_modals.js` | Ghi chú tự chia lại ở hộp thoại Hủy lệnh |
| `index.html`, `sw.js` | Nâng phiên bản v86 |
| `docs/kiem-thu/accept86_auto_split.js` (mới) | 35 kiểm thử v86 |
| `docs/kiem-thu/chay_tat_ca.sh`, `check_assets.js` | Đưa test v86 vào bộ chạy; nhận mã v86 |
| `README_CAP_NHAT_V86.md` (mới) | Tệp này |

## Cách hoạt động
- Chỉ nhập **tổng sản lượng** một lần. Chọn máy → hệ thống tự chia đều ngay, không có nút "Chia đều".
- Thêm/bỏ máy hoặc sửa tổng → tự tính lại; tổng phân bổ luôn bằng đúng tổng nhập (tính bằng số nguyên 0,01 kg). Phần dư dồn vào các máy đầu theo mã máy tự nhiên: 3.850 kg / 6 máy = 4 × 641,67 + 2 × 641,66.
- Phân quyền giữ nguyên: Tổ trưởng phân máy, thêm máy, đổi tổng được; **bỏ máy = hủy lệnh nên vẫn cần quyền hủy lệnh** (Quản đốc/Admin), nút bỏ máy bị khóa với Tổ trưởng.
- Ô nhập hiểu `3850`, `3.850`, `3.850,5`, `3850,25`; chặn quá 2 chữ số thập phân hoặc tổng nhỏ hơn 0,01 × số máy.
- Công đoạn đã có máy: nút **"Thêm máy / đổi tổng sản lượng"** (cột Hiện tại → mới). Bỏ máy chỉ khi máy chưa có sản lượng; máy đã hoàn thành giữ nguyên kế hoạch, phần còn lại chia đều cho máy đang mở.
- Nút "Bỏ máy/Hủy lệnh" cũ vẫn dùng được: phần của máy bị bỏ tự chia lại cho máy còn lại.
- Kế hoạch từng máy của nhóm tự chia chỉ đọc (cả ở hộp thoại Điều chỉnh). Sửa người vận hành vẫn được.

## Dữ liệu và những gì giữ nguyên
- Mỗi máy vẫn một `productionRun` ID riêng; ID, trạng thái, người vận hành, ca, sản lượng thực tế, lịch sử của máy cũ không đổi (chỉ kế hoạch + một dòng lịch sử điều chỉnh `auto:true`).
- Trường mới, tùy chọn, chỉ trên lệnh mới/đã tính lại: `splitMode:"even"`, `groupTotal`, `groupSize`; bộ đếm khóa nhóm nằm ở tài liệu riêng `meta/splitgate_<mã đơn>__<công đoạn>` (không ghi vào tài liệu đơn, nên Tổ trưởng vẫn dùng được). Lệnh/đơn cũ không bị ghi lại cho tới khi người dùng chủ động "Thêm máy / đổi tổng".
- Không tự hoàn thành đơn, không cộng trùng sản lượng, Ủ nhiệt không đổi, phân quyền không đổi, cơ chế đồng bộ chung không đổi.
- Hai thiết bị cùng sửa một nhóm: dùng ghi có điều kiện (ETag) sẵn có của lớp dữ liệu trên tài liệu khóa riêng nói trên; một bên thắng, bên kia nhận thông báo "làm mới trang rồi thực hiện lại". Nếu không có mạng/ETag thì giữ hành vi cũ (như các thao tác phân máy trước đây).

## Sửa lỗi sau bàn giao lần 1
Tổ trưởng bấm "Xác nhận phân N máy" bị báo "Tổ trưởng: không được sửa thông tin/quy trình đơn hàng (…, splitRev)". Nguyên nhân: cổng khóa hai thiết bị ghi trường `splitRev` vào tài liệu đơn, bị cổng phân quyền chặn. Đã chuyển bộ đếm sang tài liệu `meta` riêng; thêm test H1 (vai Tổ trưởng) — test này fail trên bản trước và đạt trên bản này.

## Kết quả kiểm thử
Chạy bằng `docs/kiem-thu` (jsdom + RTDB giả lập `fakertdb.js`):
- `accept86_auto_split.js`: **35/35 đạt** (chạy lặp nhiều lần ổn định). Gồm 1 mã / 2, 6, 10, 20 máy; thêm máy; bỏ máy; đổi tổng; phần dư (30.000 ca ngẫu nhiên); ghi sản lượng riêng từng máy; hai thiết bị cùng thao tác; đồng bộ sang thiết bị thứ hai; dữ liệu cũ nguyên vẹn từng byte; Ủ nhiệt; giao diện thật (chọn máy, gõ tổng, bấm xác nhận).
- Bộ test cũ: 50 bộ đạt, không hồi quy (kể cả accept81/82/83/84/85). `accept78`, `ota_core`, `ota_android` cần `npm ci` mới chạy; đã chạy lại sau `npm ci`: 58/58, 45/45, 14/14 đạt. `verify-repo.js`: 51/51.
- Bố cục thật trên Chromium ở 360, 768, 1366 px: không tràn ngang.

## Chưa kiểm thử / lưu ý
- **Chưa kiểm thử trên Firebase / Realtime Database thật.** Mọi kiểm thử đồng bộ và hai thiết bị chạy trên bộ giả lập. Nên thử thủ công hai thiết bị trên môi trường thật trước khi dùng sản xuất.
- Chưa thử trên thiết bị thật (điện thoại/tablet); mới kiểm bố cục bằng Chromium.
- Một số màn hình khác (danh sách kế hoạch, TV) vẫn hiển thị số theo định dạng cũ 1 chữ số thập phân (641,67 hiện 641,7). Số lưu trữ đúng; chỉ khác cách hiển thị. Không sửa vì ngoài phạm vi.
- Nhóm máy được phân tay từ trước (v81): chỉ chia lại đều khi người dùng chủ động mở "Thêm máy / đổi tổng" và xác nhận (có cảnh báo trên màn hình).
