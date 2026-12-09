# AOMAGA MES v82.1 — Nâng cấp tab Quản trị (giao diện hiện đại + tối ưu điện thoại)

## Nguyên nhân lỗi trong ảnh
Trên điện thoại, CSS chung đặt `min-width:0` cho mọi phần tử trong vùng nội dung. Bảng 5 cột bị ép hẹp nên "Họ và tên" xuống dòng từng chữ, cột "Tổ" bị cắt. Đã bỏ bảng, dùng danh sách thẻ.

## File SỬA
| File | Nội dung |
|---|---|
| `modules/admin/admin.js` | Danh sách tài khoản dạng thẻ + bộ lọc vai trò; nhật ký dạng thẻ/lưới; tự cuộn tab đang chọn |
| `modules/admin/accounts.js` | Khung "Tài khoản tổ cũ" dùng class thay style nội tuyến (co giãn tốt trên điện thoại) |
| `modules/admin/userform.js` | Chọn vai trò bằng thẻ, hiện/ẩn mật khẩu, nút Hủy/Lưu |
| `ui/globalstyle.js` | Khối CSS mới "v82.1 · QUẢN TRỊ" (cuối cụm `.ad-*`) |
| `index.html`, `sw.js` | `?v=82.1`, cache `mes-v82-1-admin-mobile-ui` |
| `docs/kiem-thu/check_assets.js`, `accept57.js` | Cập nhật số phiên bản 82.1 |
| `CHANGELOG.md` | Mục v82.1 |

## File MỚI
`README_V82_1_QUAN_TRI_MOBILE.md` (tệp này). Không có file cần xóa.

## Cập nhật lên GitHub
1. Giải nén ZIP, chép đè vào thư mục gốc dự án.
2. `git add -A && git commit -m "v82.1: Quản trị giao diện mới, tối ưu mobile" && git push`
3. Mở app, Ctrl+F5 (hoặc mở 2 lần) để Service Worker nạp cache mới.

## Đã kiểm tra
`check_assets` 13/13 · `accept57` 23/23 · `roles` 10/10 · `accept80` 7/7 · `e2e_admin63` 12/12 (đủ 4 thẻ + 5 tab, giữ nguyên selector cũ).
Chụp thật bằng Chromium ở khổ 412×915 và 1280×900: không tràn ngang, không bị rớt chữ.
