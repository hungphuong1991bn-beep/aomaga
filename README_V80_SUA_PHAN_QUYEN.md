# AOMAGA MES v80 — Sửa phân quyền Tổ trưởng theo Ma trận quyền

Gói chỉ chứa file đã sửa/thêm, giữ nguyên cấu trúc thư mục. Giải nén, **chép đè** vào thư mục gốc dự án rồi:
`git add -A && git commit -m "v80: Tổ trưởng theo đúng Ma trận quyền" && git push`
Sau khi deploy, mở app → bảng cập nhật bắt buộc sẽ tự hiện (bản 80.0).

## File sửa
| File | Nội dung |
|---|---|
| `domain/constants.js` | NAV_ITEMS: thêm `leader` cho mọi tab trừ Phân quyền & Quản trị hệ thống |
| `core/policy.js` | `AMG_TAB_MODULE` + `amgTabAllowed` tra theo Ma trận quyền (bỏ giới hạn 3 tab) |
| `ui/layout.js` | Menu lọc thêm theo `amgTabAllowed` |
| `index.html`, `sw.js` | Nâng `?v=80.0`, cache `mes-v80-leader-permission-matrix` |
| `CHANGELOG.md`, `docs/HUONG_DAN_NGUOI_DUNG_THEO_VAI_TRO.md` | Ghi chú |
| `docs/kiem-thu/check_assets.js`, `chay_tat_ca.sh` | Cập nhật số phiên bản, thêm accept80 |
## File mới
`docs/kiem-thu/accept80_leader_tabs.js` (7 test), `README_V80_SUA_PHAN_QUYEN.md`
