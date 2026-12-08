# Danh sách file sửa đổi và thêm mới (so với source bạn gửi: aomaga-main.zip)

Gồm **toàn bộ** thay đổi của hai đợt nâng cấp (v78 Force Update + v79 Smart Force Update), nên chỉ cần chép đè đúng một bộ tệp này.

| Loại | Đường dẫn | Nội dung |
|---|---|---|
| SỬA | `.github/workflows/ota-deploy.yml` | Thêm đầu vào loại bản; bước BÁO SỚM; xác minh bản đang phục vụ; tín hiệu realtime sau cùng |
| SỬA | `.github/workflows/ota-rollback.yml` | Rollback luôn bắt buộc + xác minh + tín hiệu realtime |
| SỬA | `CHANGELOG.md` | Ghi chú v78 và v79 |
| MỚI | `README_FORCE_UPDATE.md` | Hướng dẫn phát hành/rollback/kiểm tra thiết bị (v78) |
| MỚI | `README_SMART_FORCE_UPDATE.md` | Tài liệu nâng cấp v79 (tệp này mô tả thay đổi) |
| MỚI | `core/forceupdate.js` | Global Update Manager: engine mới (polling 12s, chỉ tải version.json, URL luôn mới, tab chính + BroadcastChannel, báo sớm/dò dày, gộp kiểm tra, dọn timer/listener) và popup Enterprise Update Center thiết kế lại |
| SỬA | `core/ota.js` | OTA cũ: nhường quyền đổi bản bắt buộc cho cửa sổ khóa; chờ Update Manager trả lời trước khi tự áp dụng ngầm; heartbeat báo trạng thái khóa |
| SỬA | `electron/main.js` | applyForced cho bản Windows |
| SỬA | `electron/preload.js` | Cầu nối applyForced |
| SỬA | `index.html` | Nạp core/forceupdate.js; không để OTA/SW tự reload khi đang cập nhật bắt buộc; ?v=79.0 |
| SỬA | `modules/admin/updatecenter.js` | Khối trạng thái "Cập nhật bắt buộc" + nhãn khóa/lỗi theo thiết bị trong Trung tâm cập nhật |
| SỬA | `modules/app/appinner.js` | Gọi Update Manager khi đăng nhập, khi vào chế độ TV và khi chuyển tab trong ứng dụng |
| SỬA | `native/ota-android.js` | applyForced cho Android |
| MỚI | `ota/release-policy.json` | Chính sách phát hành mặc định (bắt buộc); lời nhắn mặc định theo yêu cầu mới |
| SỬA | `package.json` | Script ota:verify-root, ota:signal |
| SỬA | `scripts/lib/build-web.js` | Sinh version.json mở rộng, kiểm tra chính sách; gắn ?v=<buildId> cho cả script native |
| SỬA | `scripts/ota/build-release.js` | Tham số/biến môi trường loại bản, bản tối thiểu, tiêu đề, thông báo |
| SỬA | `scripts/ota/publish.js` | Ghi version.json gốc cùng commit với tệp ứng dụng; rollback luôn bắt buộc |
| MỚI | `scripts/ota/signal-realtime.js` | Phát tín hiệu realtime Firebase; thêm --stage early|ready |
| MỚI | `scripts/ota/verify-root.js` | Xác minh máy chủ đang phục vụ nhất quán (version.json + index.html + sw.js + mọi tệp tiền nạp) |
| SỬA | `scripts/verify-repo.js` | Cổng CI: thêm kiểm tra FU1–FU5 |
| SỬA | `sw.js` | Cache mes-v79; version.json và yêu cầu ?_fu= đi thẳng ra mạng; tiền nạp forceupdate.js |
| SỬA | `ui/layout.js` | Ẩn thanh cập nhật cũ (có "Để sau") khi có bản bắt buộc |
| SỬA | `docs/kiem-thu/accept57.js` | Theo quy ước ?v=79.0 |
| SỬA | `docs/kiem-thu/accept61_session_sync.js` | Cho phép forceupdate.js xóa cache mã mes-* (kiểm tra bảo vệ dữ liệu) |
| MỚI | `docs/kiem-thu/accept78_force_update.js` | 58 kiểm tra tự động (logic khóa, tốc độ, chi phí mạng, màn hình hoàn tất, ràng buộc CSS, build, workflow, Trung tâm cập nhật) |
| SỬA | `docs/kiem-thu/chay_tat_ca.sh` | Đăng ký accept78 |
| SỬA | `docs/kiem-thu/check_assets.js` | Theo quy ước phiên bản v79 |
| SỬA | `docs/kiem-thu/trinh-duyet/README.md` | Hướng dẫn chạy bộ kiểm thử Chromium thật |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e2e1_khoa_va_cap_nhat.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e2e2_nhieu_tab_thiet_bi.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e2e3_loi_rollback_nhap_realtime.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e4_bo_cuc_nhieu_man_hinh.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e5_toc_do_phat_hien.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/e6_on_dinh_nhieu_tab_android.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/lib.py` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/run.sh` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/server.js` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/kiem-thu/trinh-duyet/force_update/setup.sh` | Kịch bản kiểm thử trình duyệt thật (Chromium) |
| MỚI | `docs/version.sample.json` | Mẫu version.json do build sinh ra |

| MỚI | `docs/smart-force-update/BAO_CAO_KIEM_THU.md` | Báo cáo kiểm thử, đối chiếu 16 mục bắt buộc |
| MỚI | `docs/smart-force-update/BAO_CAO_TOC_DO.md` | Báo cáo tốc độ phát hiện phiên bản (số đo thật) |
| MỚI | `docs/smart-force-update/DANH_SACH_FILE_SUA.md` | Danh sách này |
| MỚI | `docs/smart-force-update/HUONG_DAN_GITHUB.md` | Hướng dẫn cập nhật lên GitHub |

Tổng: **44** tệp mã/tài liệu + **25 ảnh chụp** trong `docs/smart-force-update/screenshots/` (có thể bỏ qua khi tải lên GitHub). Không có `node_modules`, `.git`.
