# AOMAGA MES v77 — Gối đầu & bàn giao (Enterprise)

Gói này chỉ chứa các file đã sửa/thêm, giữ nguyên cấu trúc thư mục dự án (không có node_modules, .git).

## Cách cập nhật lên GitHub
1. Giải nén ZIP, **chép đè** vào thư mục gốc dự án (các thư mục `modules/`, `domain/`, `docs/` được gộp vào, không xóa file khác).
2. `git add -A && git commit -m "v77: làm lại Gối đầu & bàn giao"` rồi `git push`.
3. Mở ứng dụng, bấm Ctrl+F5 (hoặc mở 2 lần) để Service Worker tải cache mới `mes-v77-goi-dau-enterprise`.

## File sửa
| File | Nội dung |
|---|---|
| `modules/plan/pipeline.js` | Viết lại toàn bộ giao diện mục Gối đầu & bàn giao |
| `domain/pipeline.js` | Chỉ **thêm** cuối file: trạng thái hiển thị, tiến độ, tổng hợp KPI (hàm thuần) |
| `index.html`, `sw.js` | Nâng `?v=77.0` và tên cache |
| `CHANGELOG.md` | Mục v77 |
| `docs/kiem-thu/check_assets.js`, `accept57.js`, `chay_tat_ca.sh` | Cập nhật số phiên bản, thêm accept77 vào bộ chạy chung |

## File mới
`docs/kiem-thu/accept77_goi_dau_ui.js` (7 test) · `docs/kiem-thu/responsive/pipeline_lib.py`, `pipeline_sweep.py` (đo trình duyệt thật) · `docs/anh-chup-v77/*.png`

## Nguyên nhân lỗi chồng chữ
`PlStageRow` gán `grid-area: name|bar|n1…` bằng style nội tuyến cho từng ô, trong khi tên vùng chỉ có trong `@media (max-width:900px)`. Trên desktop không có `grid-template-areas` nên mọi ô rơi vào cùng một cột ngầm định và đè lên nhau. Đã thay bằng một lưới cột duy nhất dùng chung cho tiêu đề và các dòng.

## Kiểm thử
```
mkdir -p ~/amg-test && cd ~/amg-test && npm init -y && npm i jsdom@22 react@18.2.0 react-dom@18.2.0 xlsx@0.18.5
cd <dự án>/docs/kiem-thu && NM=~/amg-test/node_modules node accept77_goi_dau_ui.js
```
Đo giao diện thật: `cd docs/kiem-thu/responsive && python3 pipeline_sweep.py` (cần Playwright + Chromium).

Ghi chú: `ota_core.js`/`ota_android.js` cần `npm ci` trong dự án; `e2e_ops52.js` mục P2 lỗi sẵn có từ trước (cũng lỗi trên bản gốc), không liên quan thay đổi này.
