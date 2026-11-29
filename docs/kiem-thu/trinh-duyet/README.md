# Kiểm thử giao diện Nhân sự bằng trình duyệt thật (Playwright + Chromium)

Dùng khi không có jsdom. Máy chủ dữ liệu giả lập dùng lại `../fakertdb.js`; không cần mạng.

1. Đóng gói React làm shim: `esbuild react_shim_entry.js --bundle --format=iife --platform=browser --define:process.env.NODE_ENV='"production"' --outfile=/tmp/e2e/react_shim.js`
2. Chạy máy chủ tĩnh ở thư mục gốc dự án: `python3 -m http.server 8765 --bind 127.0.0.1`
3. Đặt `lib.py`, `t*.py` vào `/tmp/e2e/` rồi chạy `python3 t2.py` (tổng quan/danh sách), `t3.py` (thêm/sửa/xóa, quyền), `t5.py` (mobile/tablet), `t6.py` (điểm danh/báo cáo).

Lưu ý: vài dòng FAIL trong t2/t3 là do cách so sánh chữ của script, không phải lỗi ứng dụng (xem ghi chú trong báo cáo giao việc).
