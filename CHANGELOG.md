# v94 · Kế hoạch sản xuất: bố cục gọn, máy phụ trách trải ngang
- Máy phụ trách chuyển thành dải ngang dưới mỗi đơn (kèm số lượng máy, người vận hành, ca) nên dòng không còn bị kéo cao.
- Gộp Quy trình + Tiến độ, Ngày giao + Trạng thái; nút thao tác xếp 2 cột. Bảng hiển thị từ bề rộng 960px (trước 1330px).
- Không đổi dữ liệu, nghiệp vụ, quyền. Nâng `?v=94.0` và cache `mes-v94-plan-compact`.

# v82.1 · Quản trị: giao diện mới, tối ưu điện thoại
- Tài khoản & phân quyền: bỏ bảng (bị ép cột trên điện thoại làm tên rớt từng chữ), thay bằng danh sách thẻ có ảnh đại diện chữ cái, vai trò màu, nút sửa/xóa 42px; bộ lọc theo vai trò (Admin / Quản đốc / Tổ trưởng / Nhân viên / Đã khóa) kèm số lượng.
- Nhật ký: dạng thẻ trên điện thoại, lưới trên máy tính. Thẻ trạng thái 2×2 trên điện thoại. Thanh tab dính đầu trang, tự cuộn tới tab đang chọn.
- Biểu mẫu tài khoản: chọn vai trò bằng thẻ có mô tả, nút hiện/ẩn mật khẩu, ô nhập 16px (iOS không tự phóng to), nút Hủy/Lưu cùng hàng.
- Đơn đã xóa, Dữ liệu & đồng bộ: nút bấm rộng đủ ngón tay, bố cục dọc trên điện thoại.
- Không đổi nghiệp vụ, dữ liệu, quyền. Nâng `?v=82.1` và cache `mes-v82-1-admin-mobile-ui`.

# v81 · Nhiều máy / nhiều mã hàng: Kéo tinh · Kéo siêu tinh · Ủ nhiệt
- **Kéo tinh & Kéo siêu tinh — một mã hàng → nhiều máy chạy song song.** Hộp thoại "Phân máy" chọn nhiều máy cùng lúc, chia đều (`amgSplitEven`, tổng luôn khớp tuyệt đối) hoặc nhập tay từng máy; một giao dịch `amgFlowAssignMulti` tạo mỗi máy một lệnh `productionRuns` ID riêng (mã hàng/đơn KHÔNG phải khóa), không báo trùng mã, không tạo đơn mới. Bảng máy của công đoạn (`StageMachinesModal`): phân công · thực tế · còn lại theo KH máy · trạng thái · giờ bắt đầu/kết thúc · người vận hành · ô nhập sản lượng riêng từng máy; thêm máy, bỏ máy chưa chạy (hủy lệnh chưa có sản lượng), điều chỉnh sản lượng chưa thực hiện (`amgFlowUpdateRun`: lý do + lịch sử trước/sau + chống ghi đè theo phiên bản).
- **Sản lượng thực tế ĐƯỢC PHÉP vượt số lượng đặt hàng.** Bỏ trần cứng 150% (`AMG_OVER_HARD`) trong `amgValidateOutput`; vượt đơn chỉ là cảnh báo màu cam kèm số kg vượt (cần xác nhận, không chặn, không cắt, không đánh NG). Lượt ghi lưu `orderQtyAtEntry` + `overOrderAfter`. Công thức: thực tế = order.stages[công đoạn].done (nguồn duy nhất, không cộng lại từ lệnh → không nhân đôi); vượt đơn = MAX(0, thực tế − đặt); còn lại KH máy = MAX(0, phân công − thực tế). Vẫn giữ: số âm/không hợp lệ bị chặn; quy tắc công đoạn sau không vượt công đoạn trước >1%; kiểm soát bàn giao gối đầu (v75) — đây là ràng buộc giữa hai công đoạn, không phải theo số lượng đặt.
- **Ủ nhiệt — một máy · một mẻ · nhiều mã hàng.** Collection mới `annealBatches` (mỗi mẻ một tài liệu, `items[]` là các dòng mã hàng, mỗi dòng gắn đúng đơn gốc, sản lượng riêng). Tối đa 4 mã/mẻ (cấu hình riêng từng máy `maxBatchItems`); tải trọng `maxLoadKg` chỉ kiểm tra khi máy có cấu hình (cảnh báo + chặn xác nhận khi vượt) — không tự bịa tải trọng. Trạng thái mẻ: Bản nháp → Chờ xác nhận → Đang thực hiện → Hoàn thành / Đã hủy; trạng thái máy (khác trạng thái mẻ): Đang trống, Đã lập mẻ, Đang ủ, Chờ xử lý (quá giờ dự kiến), Hoàn thành, Đang bảo trì, Đang dừng. Chỉ đơn đủ điều kiện theo routing đã xác nhận (`amgStageAssignable`) và tính bằng kg được chọn; một đơn chỉ nằm trong một mẻ còn sống (`order.annealBatchIds`, xung đột giao dịch). Kết thúc mẻ ghi sản lượng thực tế riêng từng mã (cho phép vượt đơn/vượt kế hoạch, chỉ cảnh báo) vào `order.stages.u_nhiet`, `productionEntries` và `auditLog` cùng id xác định theo mẻ/dòng → báo cáo đọc đúng, bấm lại/hai thiết bị không cộng trùng. Tạm dừng/tiếp tục mẻ ghi vào sổ Theo dõi thời gian dừng máy. Mọi thao tác lưu người/thời gian/trước/sau/lý do (`history[]`); mẻ không xóa, chỉ hủy.
- **Tích hợp:** thẻ máy + Trung tâm điều hành + Màn hình TV hiển thị mẻ ủ (nhiều mã) trên MỘT máy; đơn đang trong mẻ chạy/chờ không hoàn thành được; máy đang ủ không nhận lệnh đơn lẻ (chặn cả ở tầng ghi); Báo cáo nâng cao có mục "Vượt đơn & theo máy"; chỉnh/hủy lượt ghi từ mẻ đồng bộ về dòng mẻ; sao lưu có `annealBatches`; luật Firestore mẫu có `annealBatches`; quyền: Nhân viên/Tổ trưởng lập-sửa-kết thúc mẻ, không xóa; chỉ Admin/Quản đốc cấu hình tải trọng.
- **Không đổi:** Gối đầu & bàn giao, QC, xác nhận hoàn thành đơn/xuất kho (không tự hoàn thành khi thực tế ≥ đặt), dữ liệu cũ (lệnh/đơn thiếu trường mới đọc bình thường).
- File mới: domain/multimachine.js, data/annealdata.js, modules/plan/multimachine_ui.js, docs/kiem-thu/accept81_multi_machine.js (21 test). Sửa: domain/flow.js, data/flowdata.js, core/policy.js, core/backup.js, modules/plan/plan.js, modules/app/appinner.js, modules/reports/reports_plus.js, index.html (?v=81.0), sw.js (cache mes-v81-multi-machine-multi-product), docs/firestore.rules, docs/kiem-thu/{check_assets,accept57,chay_tat_ca}.

# v80 · Sửa phân quyền Tổ trưởng theo đúng Ma trận quyền
- **Lỗi:** tài khoản Tổ trưởng chỉ thấy 3 tab (Kế hoạch sản xuất, Chất lượng & phế liệu, Nhân sự) — ít hơn cả Nhân viên — dù Ma trận quyền cho Tổ trưởng xem hầu hết phân hệ.
- **Nguyên nhân:** `NAV_ITEMS[].roles` (domain/constants.js) chỉ có `leader` ở 3 mục; các mục còn lại không có `leader` nên menu ẩn hết.
- **Sửa:** thêm `leader` cho mọi mục trừ "Phân quyền & giám sát" và "Quản trị hệ thống" (chỉ Admin); `amgTabAllowed` (core/policy.js) nay tra theo Ma trận quyền (`AMG_TAB_MODULE` + `amgCan(...,"v",...)`); menu (ui/layout.js) cũng lọc theo `amgTabAllowed`. Quyền GHI không đổi (vẫn do ma trận + quy tắc ghi Tổ trưởng).
- Kiểm thử: `docs/kiem-thu/accept80_leader_tabs.js` (7). Nâng `?v=80.0`, cache `mes-v80-leader-permission-matrix`.

# v79 · Smart Force Update Enterprise
- **Nhanh hơn:** polling dự phòng 45s → 12s (20s khi đang nghe realtime, 60s khi tab ẩn); mỗi lần kiểm tra chỉ tải `version.json` (~0,6 KB) thay vì thêm `index.html` (~36 KB); URL metadata luôn mới (CDN/Service Worker không giữ bản cũ); kiểm tra ngay khi mở app, tab hiện lại, focus, có mạng lại, chuyển tab trong ứng dụng (gộp sự kiện dồn dập).
- **Realtime một kênh:** chỉ tab chính (Web Locks) giữ luồng Firebase; tab phụ nhận kết quả qua BroadcastChannel; tab chính đóng thì tab khác lên thay. Thêm **báo sớm** từ CI (`signal-realtime.js --stage early`): thiết bị đọc `buildId` trong tín hiệu, dò dày 3s/lần và chỉ khóa khi máy chủ đã phục vụ đủ tệp.
- **Nhiều tab:** chỉ một tab tải/cập nhật; tab khác báo "tab khác đang cập nhật" rồi tự nạp lại; không nạp lại khi Service Worker tiếp quản lần đầu; dọn timer/listener (`destroy`, `pagehide`), `AMG_FORCE.stats()`.
- **Popup Enterprise Update Center thiết kế lại:** header (logo, AOMAGA MES, BẢN CẬP NHẬT BẮT BUỘC), ĐÃ CÓ PHIÊN BẢN MỚI!, thẻ phiên bản hiện tại/mới + mã build + ngày, danh sách nội dung có biểu tượng và cuộn riêng, 5 giai đoạn tiến trình (không giả lập %), màn hình "Hoàn tất cập nhật", nút ≥ 44 px. Bố cục riêng cho điện thoại (320→430 px), nằm ngang (2 cột), tablet, laptop, desktop, TV 4K; safe-area 4 phía, `100dvh`, đơn vị `em`; không `transform:scale`/`position:absolute`/`break-all`.
- Kiểm thử: `docs/kiem-thu/accept78_force_update.js` (58) + `docs/kiem-thu/trinh-duyet/force_update/` (e2e1–e6: bố cục 13 kích thước × 5 trạng thái = 299 kiểm tra, ổn định/Android giả lập, đo tốc độ). Báo cáo và ảnh chụp: `docs/smart-force-update/`.

# v78 · Cập nhật BẮT BUỘC (Force Update) toàn hệ thống
- **Global Update Manager** duy nhất (`core/forceupdate.js`) cho mọi tab/vai trò/thiết bị (trình duyệt, PWA, Windows, Android, TV). Không có kiểm tra phiên bản riêng ở từng tab; `appinner.js` chỉ báo "đã đăng nhập" và "đang ở chế độ TV".
- Nguồn sự thật là **máy chủ đang triển khai**: đọc `version.json` (cache:'no-store', Service Worker không chen vào). Phiên bản đang chạy lấy từ chính URL script (`?v=<buildId>`) nên không bị đánh lừa khi cache trộn bản cũ/mới. Chỉ khóa khi bản mới đã **sẵn sàng phục vụ** (index.html trên máy chủ đã trỏ đúng buildId).
- Cửa sổ khóa toàn màn hình (DOM thuần): không có nút đóng/để sau, ESC/click ngoài/phím tắt/Tab đều bị chặn, phần còn lại `inert`; tự dựng lại nếu bị gỡ/ẩn bằng DevTools. F5/mở lại trình duyệt khóa lại ngay rồi xác minh với máy chủ. Nhiều tab cùng trình duyệt đồng bộ qua BroadcastChannel; tab khác kích hoạt SW mới thì tab đang khóa tự nạp lại.
- Kiểm tra: ngay khi đăng nhập, mỗi ~45 giây, khi tab hiện lại/online, và **tức thời** qua Firebase (CI ghi `amg/ota_control/release` sau khi bản đã phục vụ nhất quán).
- Cập nhật thật: lưu nháp ô đang nhập + chờ đẩy hết thay đổi chưa gửi → tải bản mới qua Service Worker (tiến trình thật) → **xác nhận đủ tệp trong cache `mes-<buildId>`** → kích hoạt → nạp lại → xác nhận buildId. Lỗi → giữ khóa, báo lỗi dễ hiểu, nút Thử lại / Tải lại ứng dụng (đường dự phòng cứng: gỡ SW + xóa cache mã `mes-*`). Không xóa localStorage/IndexedDB/dữ liệu nghiệp vụ. Ô đang nhập được khôi phục thận trọng sau cập nhật.
- TV/trình chiếu (không ai bấm) tự cập nhật sau 15 giây. Windows/Android: dùng lõi OTA có chữ ký (`AMG_OTA.applyForced`), chỉ đổi bản khi dữ liệu đã đẩy hết; Beta (staging) không bị ép về stable.
- **Phát hành**: `version.json` mở rộng (version, buildId, releaseDate, mandatory/releaseType, title, message, releaseNotes, minimumVersion) sinh từ `ota/release-policy.json` + ghi đè qua workflow_dispatch. Phân biệt `mandatory` / `normal` / `silent`; `minimumVersion` chặn bản quá cũ. Mặc định mọi bản chính thức là BẮT BUỘC. Rollback luôn bắt buộc. Mới: `scripts/ota/verify-root.js` (xác minh bản web đang phục vụ nhất quán) và `scripts/ota/signal-realtime.js`.
- Sửa lỗi nền tảng phát hiện khi kiểm thử trình duyệt thật: `native/ota-config.js` không có `?v=` bị bộ đệm HTTP (Pages max-age=600) giữ bản cũ → nay gắn `?v=<buildId>` và tiền nạp đúng URL; auto-apply ngầm của `core/ota.js` bị tắt khi có bản bắt buộc.
- File sửa: core/forceupdate.js (mới), core/ota.js, ui/layout.js, modules/app/appinner.js, modules/admin/updatecenter.js (bảng trạng thái + cột thiết bị), index.html (?v=78.0), sw.js (cache mes-v78-force-update-enterprise), scripts/lib/build-web.js, scripts/ota/{build-release,publish,verify-root,signal-realtime}.js, electron/{main,preload}.js, native/ota-android.js, ota/release-policy.json, .github/workflows/{ota-deploy,ota-rollback}.yml, scripts/verify-repo.js. Kiểm thử: docs/kiem-thu/accept78_force_update.js + docs/kiem-thu/trinh-duyet/force_update/ (Chromium thật).

# v77 · Làm lại mục "Gối đầu & bàn giao" (Kế hoạch sản xuất)
- **Sửa lỗi chồng chữ tận gốc**: mỗi ô của hàng công đoạn dùng `grid-area: name|bar|n1…` nội tuyến, nhưng các tên vùng chỉ được khai báo trong `@media (max-width:900px)`. Trên máy tính lưới không có `grid-template-areas` nên cả 10 ô rơi vào một cột ngầm định → chữ và nút "Lập phiếu" đè lên nhau. Nay: MỘT lưới cột (`--pl-cols`) dùng chung cho dòng tiêu đề và mọi dòng; mỗi ô có lớp riêng `.pl-c-*`; không `position:absolute`, không `transform:scale`.
- Bảng ⇄ thẻ theo bề rộng thực của vùng nội dung (`@container`): ≥1100px bảng đầy đủ; 900–1099px bảng gọn cho laptop; <900px mỗi công đoạn là một thẻ (tên nổi bật, số liệu theo nhóm, nút thao tác riêng ở cuối). Vùng cuộn ngang riêng `.pl-scroll` chỉ là lưới an toàn.
- KPI thiết kế lại (icon, số lớn, tên, mô tả, màu theo trạng thái; bấm để lọc). Bộ lọc một hàng (mobile: thu vào nút "Bộ lọc"). Thêm nút Xóa lọc và Chú giải màu.
- Thẻ đơn: khách hàng, quy cách, khối lượng, ngày đặt, ngày giao (báo quá hạn), trạng thái đơn, số công đoạn đang chạy, Lịch sử gối đầu. Mã đơn nội bộ vẫn ẩn theo quy ước v54.
- Bảng công đoạn: Công đoạn·Máy | Đã nhận | Đã chạy | Đã chuyển | Chờ nhận | Còn tại máy | Tiến độ (thanh phân đoạn + %) | Trạng thái (huy hiệu có chữ) | Thao tác. Số căn phải, phân cách hàng nghìn.
- 9 trạng thái hiển thị suy ra từ số liệu có sẵn (`amgPipelineStageStatus` trong domain/pipeline.js): Chưa nhận, Chưa chạy, Chờ nhận, Đang sản xuất, Đã chuyển một phần, Đã chuyển đủ, Hoàn thành, Tạm dừng, Có sai lệch.
- Hộp thoại lập phiếu: thông tin đơn/công đoạn xuất–nhận, "Có thể bàn giao", nút Tối đa, khóa khi vượt, nút Hủy / Xác nhận bàn giao. Lịch sử phiếu: bảng đủ cột + chi tiết từng phiếu + nhật ký dạng dòng thời gian, nhãn "Có sai lệch NG".
- KHÔNG đổi: công thức sản lượng, sổ bàn giao `stageHandovers`, quy tắc kiểm soát bàn giao, cơ chế phiếu/xác nhận/lịch sử, phân quyền, cơ sở dữ liệu. Công đoạn trước và sau vẫn chạy đồng thời theo lượng đã bàn giao; phiếu không cộng vào sản lượng.
- File sửa: modules/plan/pipeline.js (viết lại giao diện), domain/pipeline.js (chỉ thêm hàm thuần cuối file), index.html (?v=77.0), sw.js (cache mes-v77-goi-dau-enterprise). Test: thêm accept77_goi_dau_ui.js (7), cập nhật check_assets.js/accept57.js (số phiên bản), script đo trình duyệt thật responsive/pipeline_lib.py, pipeline_sweep.py.

# v76 · Giao diện Enterprise & responsive toàn hệ thống
- Tổng quan thiết kế lại (banner logo/đồng bộ/làm mới, KPI, bảng công đoạn ⇄ thẻ, dashboard máy móc có biểu đồ, đơn hàng cần chú ý ⇄ thẻ) bằng container query.
- Design System chung trong ui/globalstyle.js; Sidebar tự thu gọn 861–1279px; bảng → thẻ có nhãn trên điện thoại; hộp thoại toàn màn hình trên điện thoại.
- Bộ kiểm thử trình duyệt thật: docs/kiem-thu/responsive/.


## Chưa phát hành — Sản xuất gối đầu, phiếu bàn giao BTP, vai trò Tổ trưởng, bỏ tab QA/QC (v75)
- Bỏ tab "Kiểm tra QA/QC & NG" khỏi menu/tìm kiếm/phân quyền; liên kết cũ tự chuyển sang "Chất lượng & phế liệu". Dữ liệu chất lượng/NG/kiểm tra giữ nguyên, không xóa.
- Kế hoạch sản xuất có màn hình thứ 3 "Gối đầu & bàn giao": thẻ theo đơn, thanh tiến độ từng công đoạn (đã chuyển/chờ nhận/chờ giao/còn tại máy), bộ lọc đơn-khách-công đoạn-máy-trạng thái, cảnh báo, phiếu bàn giao (Chờ bàn giao → Chờ xác nhận nhận → Đã xác nhận/Từ chối/Hủy), lịch sử từng đơn, chế độ TV, responsive.
- Sổ bàn giao mỗi đơn = 1 tài liệu `stageHandovers/{mã đơn}`; mọi thao tác là 1 lần ghi có điều kiện (casDoc, ETag) nên hai thiết bị không lệch/không cộng đôi; phiếu idempotent theo mã. Chỉ sản lượng ĐẠT được chuyển, không vượt khả dụng; sản lượng bàn giao chỉ là số suy ra, không cộng vào sản lượng công đoạn giao.
- Đơn mới mặc định `handoverMode:true` (công đoạn sau chỉ chạy tối đa lượng đã xác nhận nhận); đơn cũ giữ quy tắc cũ, Admin có thể bật/tắt từng đơn (có lý do, nhật ký).
- Vai trò mới Tổ trưởng (v75.1): thấy mọi tab trừ Quản trị hệ thống; thao tác MỌI công đoạn ở Kế hoạch sản xuất (không giới hạn tổ), ghi/sửa Chất lượng & phế liệu (không xóa), điểm danh – chấm công mọi nhân viên; các tab còn lại chỉ xem; kiểm tra ở giao diện, hàm nghiệp vụ và cổng ghi dữ liệu; vai trò lấy lại từ danh sách tài khoản thật (chống sửa role phía trình duyệt).
- v75.2: ma trận Tổ trưởng theo thiết kế (Điều hành/Máy móc/Nhập liệu VTSC; Nhân sự & Dừng máy VTCP; còn lại V), quyền chung mọi tổ (bỏ gán tổ/công đoạn), sửa nhân viên được nhưng không thêm/xóa (chỉ Admin), không xem lương.
- Giới hạn: xác thực là phía client (không có Firebase Auth/luật máy chủ) nên không thể ép quyền tuyệt đối ở máy chủ; cần luật RTDB/Auth nếu muốn.
- File mới: domain/pipeline.js, data/handoverdata.js, modules/plan/pipeline.js, docs/kiem-thu/accept75_pipeline.js (18 test). Nâng ?v=75.0, cache SW mes-v75.

## Chưa phát hành — Nhập liệu & Xuất TP thay "Kho & nguyên liệu" (v74)
- Tab "Kho & nguyên liệu" đổi thành "Nhập liệu & Xuất TP" gồm 5 mục: Nhập liệu · Xuất thành phẩm · Lịch sử luân chuyển · Tổng hợp & đối chiếu · Kho cũ (lô). Dữ liệu kho cũ (lots, stockMoves) giữ nguyên, không bị sửa/xóa/di chuyển.
- Thêm 2 collection (phân hệ "kho", đồng bộ realtime, có trong luật Firestore): productionMaterialReceipts (NL-YYYYMMDD-001) và productionFinishedTransfers (TP-YYYYMMDD-001). Mã = id tài liệu, sinh trong giao dịch, không trùng kể cả lập đồng thời.
- Ghi dữ liệu qua amgFlowTx: khóa phiên bản, xác nhận/hủy là chuyển trạng thái có điều kiện (bấm 2 lần chỉ tính 1 lần), nhật ký thao tác (record_create/update/confirm/issue/cancel/delete), phiếu đã xác nhận chỉ Admin/Quản đốc sửa/hủy, phiếu đã xác nhận không xóa được.
- Sản lượng bàn giao là SỐ TỔNG HỢP SUY RA từ phiếu đã xác nhận; không ghi vào order.stages / finishedDone (đã do lượt ghi sản lượng cập nhật) nên không thể cộng trùng. Cảnh báo (phải đồng ý) khi bàn giao vượt sản lượng đã ghi tại công đoạn.
- Tích hợp: chi tiết đơn + đơn hoàn thành có tab "Bàn giao TP & nguyên liệu" (kèm Excel/in báo cáo); Báo cáo nâng cao có mục "Nhập liệu & Xuất TP"; Điều hành có thẻ "Bàn giao thành phẩm hôm nay".
- File mới: domain/transfers.js, data/transferdata.js, modules/records/pages_transfer.js, docs/kiem-thu/accept74_transfers.js (27 test). Sửa: core/collections.js, domain/constants.js, modules/app/appinner.js, modules/admin/permissions.js, modules/orders/{completed,orderdetail}.js, modules/reports/reports_plus.js, modules/records/pages_ops_maint.js, index.html, sw.js (mes-v74-nhap-lieu-xuat-tp), docs/firestore.rules, check_assets.js (A4 cho phép v74).

## Chưa phát hành — Theo dõi thời gian dừng máy: bảng sự kiện là trung tâm (v73)
- Chỉ đổi giao diện/bố cục tab Theo dõi thời gian dừng máy; giữ nguyên nguồn dữ liệu (Kế hoạch + Thẻ máy cũ), cách dựng sự kiện realtime, tính tổng/trừ trùng, ngưỡng cảnh báo, OEE/Availability/MTTR/MTBF, xuất Excel/PDF, phân quyền và chi tiết/lịch sử/sửa/hủy/xóa. Không đổi cấu trúc Firebase.
- Đầu trang gọn: tiêu đề + trạng thái đồng bộ + Làm mới + Chế độ TV; thanh lọc 1 hàng (Khoảng thời gian · Máy · Nguyên nhân · Ca · Tìm kiếm · Xóa lọc · Bộ lọc nâng cao · Làm mới); loại dừng/đơn hàng/nguồn/bản ghi đã hủy-xóa nằm trong "Bộ lọc nâng cao" (đóng/mở).
- 4 KPI nhỏ (~50px): Tổng số lần dừng · Tổng thời gian dừng · Số máy đang dừng · Máy dừng cao nhất. Nguyên nhân phổ biến và thời gian TB chuyển vào "Phân tích & thống kê".
- Bảng sự kiện ngay sau KPI: đủ 12 cột, tiêu đề cố định, vùng cuộn riêng, dòng xen kẽ + hover, phân trang (25/50/100/200), trạng thái có màu (đỏ đang dừng · xanh đã kết thúc · vàng chưa đóng · xám đã hủy/xóa), thanh "ĐANG DỪNG" nhỏ ở đầu bảng, nút "Cảnh báo (n)" mở/thu gọn danh sách cảnh báo; bấm dòng (hoặc Enter) mở chi tiết.
- Khi vùng nội dung hẹp (<860px) bảng chuyển thành danh sách thẻ sự kiện (1–2 cột), không cuộn ngang. Chế độ TV nay hiện cả bảng sự kiện (tối đa 200 dòng).
- Biểu đồ, Top 5, OEE/MTTR/MTBF vào khối "Phân tích & thống kê"; xuất Excel/PDF vào khối "Báo cáo & xuất dữ liệu" — cả hai đóng mặc định.
- Test: cập nhật accept55, accept71 (D1–D12 theo bố cục mới). Nâng ?v=73.0 và cache Service Worker mes-v73-dung-may-bang-su-kien.

## Chưa phát hành — Sửa chồng chữ trên điện thoại ở Tổng quan (v72)
- Tổng quan → "Tiến độ sản xuất theo công đoạn": trên màn hình hẹp, mỗi hàng bị ép còn 48px (do `flex:1 1 0` dùng để cân chiều cao hai thẻ trên desktop) trong khi nội dung dạng thẻ cao hơn nên chữ đè lên nhau. Nay hàng cao theo nội dung; trên điện thoại hiển thị 3 cột số liệu (Đơn hàng · Máy chạy · Máy chờ / Kế hoạch · Thực tế · Còn lại).
- Tổng quan → "Đơn hàng cần chú ý": quy tắc dạng thẻ bị quy tắc nền ghi đè (đặt sai thứ tự) nên điện thoại vẫn dùng lưới 9 cột và hiện cả hàng tiêu đề; nay đặt sau quy tắc nền, hàng chuyển sang dạng thẻ 2 cột.
- Nâng ?v=72.0 và cache Service Worker mes-v72-mobile-chong-chu.

## Chưa phát hành — Thanh thông báo cập nhật toàn app, Theo dõi dừng máy gọn, Sidebar navy đậm, thông tin tác giả ở Tổng quan (v71)
- Thông báo cập nhật: thanh "AOMAGA MES – ĐÃ CÓ PHIÊN BẢN MỚI!" đặt giữa Global Header và nội dung, hiện ở mọi tab (thay thanh nổi cũ ở dưới màn hình; màn hình đăng nhập vẫn dùng thanh cũ). Chỉ là lớp giao diện trên `core/ota.js` sẵn có (không có hệ thống OTA thứ hai). Hiện phiên bản hiện tại/mới, nội dung Release Notes thật (bỏ ghi chú chung chung), trạng thái Đang tải (kèm % thật) / Đã tải – chờ cập nhật / Chờ cập nhật (đang làm dở); nút Cập nhật ngay · Để sau · Xem chi tiết (nội dung + lịch sử phiên bản từ máy chủ phát hành).
- "Để sau" được nhớ theo đúng bản phát hành (không hiện lại khi tải lại trang); báo lại khi có bản mới hơn hoặc sau 4 giờ. Cập nhật vẫn chỉ chạy khi an toàn (không còn thay đổi chưa gửi, không mở hộp thoại, không gõ dở) và giữ phiên đăng nhập.
- Tiến trình thật: Service Worker (Web) gửi số tệp đã tải; Electron/Android chuyển sự kiện tải tới giao diện. Web kiểm tra phiên bản ngay sau khi khởi động.
- Theo dõi thời gian dừng máy: bộ lọc gọn một khối (thời gian · máy · nguyên nhân · ca · Làm mới; các bộ lọc phụ trong "Bộ lọc khác"); 5 thẻ KPI đều nhau (tổng thời gian, số lần, máy cao nhất, nguyên nhân phổ biến nhất, thời gian TB); 4 biểu đồ lưới 2×2 cao 220px (Top 8 ở biểu đồ máy/nguyên nhân), 1 cột khi hẹp hơn 1024px; trạng thái không dữ liệu rõ ràng. Giữ nguyên bảng sự kiện, Top 5, OEE, xuất báo cáo, Chế độ TV.
- Sidebar: nền navy #092D63 → #082858, vạch phân cách #244A7D, tiêu đề nhóm #AFC5E5, icon #DCE8F8, mục Active #315D96 + vạch trái, hover xanh sáng nhẹ. Không đổi tên/thứ tự menu, phân quyền, thu gọn.
- Tổng quan: dưới lời chào có "Phát triển phần mềm: Vũ Thái Hùng" và "AOMAGA MES | Phiên bản: vX" lấy tự động từ AMG_OTA/AMG_BUILD (kèm ngày phát hành/Build khi có, nhãn khi có bản mới).
- Nâng ?v=71.0 và cache Service Worker mes-v72-mobile-chong-chu; thêm bài test `accept71_update_downtime.js`.

## Chưa phát hành — Kế hoạch có STT/Quy cách/Nguyên liệu/Ưu tiên, ghi chú cập nhật rõ nghĩa, Tổng quan cân đối, nhớ tên khách hàng (v70)
- Kế hoạch sản xuất → Kế hoạch & phân công: bảng thêm cột STT (đánh số liên tục qua các trang), Quy cách (chuyển từ dòng dưới tên khách hàng sang cột riêng), Nguyên liệu và Mức ưu tiên (luôn hiện nhãn, kể cả "Bình thường"). Bảng 12 cột, chuyển sang dạng thẻ khi vùng nội dung hẹp hơn 1380px (thẻ cũng đủ các trường mới).
- Quản trị hệ thống → Cập nhật → Nội dung thay đổi: trước đây lấy nguyên tiêu đề commit nên chỉ hiện "Add files via upload". Nay `scripts/ota/gen-notes.js` giữ tiêu đề commit rõ nghĩa; nếu là tiêu đề mặc định của GitHub thì mô tả theo chức năng/tệp thật sự đổi (vd "Cập nhật Kế hoạch sản xuất, Tổng quan (3 tệp)"); nếu mọi commit đều chung chung thì thêm dòng đầu từ tiêu đề mục mới nhất của CHANGELOG. Giao diện gắn nhãn Mới/Cải tiến/Sửa lỗi, bỏ trùng, và hiển thị thân thiện với bản cũ chỉ có "Add files via upload". Lịch sử phát hành hiện tối đa 4 ghi chú mỗi bản. `ota-deploy.yml` dùng script mới.
- Tổng quan: hai thẻ "Tiến độ sản xuất theo công đoạn" và "Điều hành máy móc" cao bằng nhau; hàng công đoạn giãn đều. Thẻ máy móc thêm dải tổng hợp (Tổng máy · Đang chạy · Chờ lệnh · Dừng/bảo trì · Tỷ lệ hoạt động), 10 nhóm máy xếp lưới 2 cột đều nhau kèm vòng tỷ lệ.
- Đơn hàng & BOM → Thêm đơn hàng: ô Khách hàng tự gợi ý từ các đơn đã có và danh sách ghi nhớ trên thiết bị (vẫn còn dù đơn đã xóa); gõ không dấu vẫn tìm được, hỗ trợ phím ↑ ↓ Enter Esc; gõ trùng tên đã lưu thì dùng đúng cách viết đã lưu (không sinh "Hòa An"/"HÒA AN"); tên mới được ghi nhớ khi lưu đơn.
- Nâng ?v=70.0 và cache Service Worker mes-v70-nang-cap-giao-dien.

## Chưa phát hành — Trung tâm cập nhật mới, Tổng quan gọn, chấm đồng bộ realtime, sửa bố cục (v69)
- Tab "Tổng & nhập liệu/Tổng quan sản xuất" hiển thị là "Tổng quan" (sidebar, tiêu đề, header); giữ nguyên key `dashboard`, route, quyền.
- Tổng quan: bỏ cụm "vai trò · ca · phạm vi" và huy hiệu đồng bộ trùng với Header; không còn khoảng trống.
- Global Header (một bản duy nhất): chấm Online xanh nhấp nháy nhẹ + vòng sáng lan tỏa; Đang đồng bộ/kết nối = vòng quay; Mất kết nối/Lỗi = đỏ, đứng yên; thông báo khi mất/nối lại; tôn trọng prefers-reduced-motion. Trạng thái lấy từ luồng Firebase thật (SSE + keep-alive `lastAlive`), chỉ "Online" khi đã nhận dữ liệu từ máy chủ; không dùng setInterval giả lập.
- Trung tâm cập nhật thiết kế lại (logo AOMAGA, thẻ phiên bản, kết nối, tiến trình theo bước thật, nội dung thay đổi, kênh Stable/Beta, báo thiết bị, quay lại bản trước, thiết bị, lịch sử, thông tin & bản quyền); thao tác ảnh hưởng hệ thống đều có xác nhận.
- Sửa lỗi: danh sách thiết bị luôn trống (ota_devices ghi dạng thô nhưng đọc qua lớp {d}) → thêm `AMG_OTA.listDevices()` đọc REST; nút "Báo mọi thiết bị" trước đây báo nhầm "mới nhất".
- Sửa bảng công đoạn Tổng quan bị chữ chồng (cuộn ngang trong thẻ); ô ma trận quyền không ngắt giữa "VTSXCP".
- Nâng ?v=69.0 và cache Service Worker mes-v69-tong-quan.

## Chưa phát hành — Số phiên bản tự động mỗi lần đẩy code (CI/CD)
- Mỗi lần đẩy code lên `main` có ngay phiên bản mới: số = MAJOR.MINOR (từ `package.json`) + PATCH là số commit của nhánh (vd 1.1.413 → 1.1.414). Không cần sửa số tay hay tạo tag.
- Mới: `scripts/compute-version.js` — dùng chung cho OTA, build EXE và APK. `versionCode` Android = MAJOR·10.000.000 + MINOR·100.000 + PATCH.
- `ota-deploy.yml` (đẩy `main`) dựng bản OTA đúng số tự động → máy đã cài EXE/APK tự nhận bản mới, không cài lại.
- `release.yml` chạy tay (Run workflow) build EXE + APK đúng phiên bản mới nhất của nhánh; tích "Tạo GitHub Release" để đăng lên trang Releases. Tag `vX.Y.Z` thủ công vẫn dùng được.
- `build-release.js` thêm `--version`; `release-notes.js` lấy tiêu đề commit khi không có mục CHANGELOG; `verify-repo.js` thêm kiểm tra V2.

## Chưa phát hành — Sửa cột Trạng thái tràn/bị che bởi Thao tác ở bảng Kế hoạch (v68)
- Nguyên nhân: tổng độ rộng tối thiểu các cột (≈1228px) lớn hơn ngưỡng chuyển sang dạng bảng (1180px) nên lưới tràn, chip trạng thái (không xuống dòng) bị cột Thao tác đè lên.
- Giảm độ rộng tối thiểu từng cột (co giãn theo tỷ lệ), nâng ngưỡng dạng bảng lên 1200px; chip trạng thái dài như "Chờ công đoạn tiếp theo" tự xuống dòng gọn trong cột, chấm tròn căn đầu dòng; nút Thao tác gọn hơn, tiêu đề cột Thao tác căn giữa.
- Nâng ?v=68.0 và cache Service Worker mes-v68-ke-hoach.

## Chưa phát hành — Điều hành sản xuất & Chế độ TV kiểu MES công nghiệp (v67)
- Tab "Điều hành sản xuất" thiết kế lại theo giao diện navy: tiêu đề (AOMAGA MES + phiên bản, đồng hồ thời gian thực, ca hiện tại, trạng thái đồng bộ Firebase, nút bật/tắt Chế độ TV); 5 KPI tính từ dữ liệu thật (tổng máy, đang chạy, chờ lệnh, dừng/bảo trì, đơn đang sản xuất).
- Máy tự gom nhóm theo danh mục loại máy thật, mỗi nhóm có tiêu đề + số máy; mỗi máy là một thẻ độc lập (mã, tên, trạng thái, đơn/khách/quy cách, công đoạn, số lượng, % tiến độ, người vận hành, thời gian chạy; CHỜ LỆNH / BẢO TRÌ / DỪNG MÁY). Lệnh đang chạy tách riêng với lệnh kế tiếp; thao tác trong menu ⋮ của thẻ.
- Bảng "Đơn đang sản xuất" (khách hàng, sản phẩm, quy cách, công đoạn, máy thực hiện, số lượng, tiến độ, thời gian chạy, trạng thái) và khu "Cảnh báo điều hành" (máy dừng, bảo trì, đơn quá hạn, chưa phân máy, máy nhàn rỗi) sắp theo mức ưu tiên/thời gian; không có cảnh báo giả.
- Chế độ TV: co giãn theo độ phân giải (1366×768 → 4K), tự chia trang và xoay nhóm 10 giây có chỉ báo, phím ←/→/Space/Esc, "Bản đồ máy" hiển thị toàn bộ máy cùng lúc; không thanh cuộn ngang. Không ghi dữ liệu mẫu lên Firebase.
- domain/opslive.js bổ sung groups/watch/runsView (cộng thêm, `alerts` cũ giữ nguyên). Nâng ?v=67.0 và cache SW mes-v67-dieu-hanh; cập nhật e2e_ops52, e2e_roles52, check_assets, accept57.

## Chưa phát hành — Bảng Đơn hàng & BOM gọn và cao cấp hơn (v66)
- Bỏ 2 cột "Công đoạn hiện tại" và "Máy đang SX" khỏi bảng/thẻ đơn hàng (thông tin này đã có trong chi tiết đơn; Xuất Excel vẫn giữ 2 cột). Bảng còn 13 cột nên chuyển sang dạng bảng sớm hơn (từ vùng nội dung ≥ 1290px) thay vì 1440px.
- Cột Thao tác thu gọn thành nút ⋮ (menu nổi: Xem chi tiết / Sửa đơn / Xóa đơn; tự lật lên khi hết chỗ, đóng bằng Esc/bấm ra ngoài/cuộn). Ở chế độ "Chọn nhiều" cột này thành nút tròn ✓ chọn đơn.
- Thang chữ riêng cho bảng: tiêu đề cột nhỏ-hoa 10.5px, chữ chính 13–14px, số liệu tabular, chữ phụ 11–12px; thanh tiến độ mảnh 5px; chip/nhãn gọn; dòng hover có viền nhấn. Mọi cỡ chữ vẫn theo --amg-fs.
- Thành phần dùng chung mới: KebabMenu (ui/grid.js), MoreVerticalIcon/CheckCircleIcon (ui/icons_extra.js). Nâng ?v=66.0 và cache Service Worker mes-v66-don-hang; cập nhật test e2e_orders52, e2e_admin63, check_assets.

## Chưa phát hành — Chất lượng & phế liệu gọn hơn, bỏ 2 tab (v65)
- Giao diện mới tab "Chất lượng & phế liệu": 4 thẻ KPI (tổng phế liệu, tỷ lệ, tháng này so với tháng trước, công đoạn phế nhiều nhất); một thẻ chính 3 chế độ xem (Theo công đoạn / Theo mã NVL / Nhật ký ghi nhận); thanh lọc và nút xuất Excel thống nhất. Bộ lọc ngày/tháng/loại lỗi nay lọc cả bảng trên màn hình. Logic tính và xuất Excel giữ nguyên.
- Bỏ tab "Chứng nhận ISO - UL" và "Hồ sơ & tài liệu": xóa trang, dữ liệu đọc/ghi chứng chỉ, phân hệ phân quyền "tailieu", mục tìm kiếm, cảnh báo hết hạn tài liệu, icon thừa, `certificates` trong sao lưu. Dữ liệu cũ trên Firebase KHÔNG bị xóa.
- Đổi tên modules/records/pages_hr_docs.js thành pages_hr_training.js; xóa modules/documents/documents.js. Field hiển thị được `hint`.
- Nâng ?v=65.0 và cache Service Worker mes-v65-chat-luong; cập nhật các test liên quan.

## Chưa phát hành — khởi động nhanh + tự làm mới khi không thao tác (v64)
- Sửa lỗi kẹt ở màn hình "Khởi động quá lâu": thư viện React/ReactDOM/PropTypes/Recharts/xlsx không còn tải từ cdn.jsdelivr.net bằng thẻ script đồng bộ mà host cùng site trong vendor/ (đúng phiên bản đã ghim), nạp bằng defer; xlsx (880 KB) nạp async vì chỉ dùng khi xuất Excel.
- Service Worker: tệp có ?v= dùng cache trước (mở lần thứ hai gần như không cần mạng); trang chính mạng trước nhưng chờ tối đa 3,5 giây rồi dùng bản đã lưu; không tải trùng toàn bộ mã khi cài.
- Tự phục hồi khi khởi động kẹt: 12 giây hiện nút "Tải lại ngay"; 20 giây tự dọn Service Worker + cache mã (không đụng dữ liệu nghiệp vụ) rồi tải lại, tối đa 1 lần mỗi phiên.
- Mới: core/autorefresh.js — không thao tác 5 phút (đổi bằng localStorage amg_idle_reload_min, 0 = tắt) → đếm ngược 8 giây (hủy bằng bất kỳ thao tác nào) → tải lại để lấy dữ liệu + mã mới nhất. Chỉ khi an toàn (không còn thay đổi chưa gửi, không hộp thoại, không gõ dở), có mạng, tab đang hiển thị; giữ đăng nhập + tab đang xem; có bản mới tải sẵn thì áp dụng luôn.
- Tệp: index.html, sw.js, core/autorefresh.js (mới), core/ota.js (lộ prepareHandoff), vendor/ (mới), scripts/lib/build-web.js, scripts/verify-repo.js, docs/kiem-thu/check_assets.js, accept64_autorefresh.js (mới), docs/NANG_CAP_V64_KHOI_DONG_NHANH_TU_LAM_MOI.md.

## Chưa phát hành — Nhân sự giai đoạn 4 (v62): danh mục ca, giờ 24 giờ, kiểm tra xung đột
- Mới: tab "Quản lý ca làm" (thêm/sửa/ngừng sử dụng ca, nghỉ giữa ca, công chuẩn, mẫu 3 ca 06:00–14:00 / 14:00–22:00 / 22:00–06:00, mẫu luân phiên, quy định giới hạn giờ/nghỉ tối thiểu/ngày nghỉ hằng tuần); ca chiều và ca tùy chỉnh.
- Giờ luôn 24 giờ HH:mm (ô chọn giờ riêng, không còn ô giờ của trình duyệt); ca qua ngày hiển thị "(+1)", tính đúng thời lượng.
- Phân ca: có bước XEM TRƯỚC (thêm/bỏ qua/xung đột), KHÔNG ghi đè lịch đã có, kiểm tra trùng giờ liền kề/nghỉ phép/giới hạn giờ, ngoại lệ có lý do (Admin/Quản đốc); chọn nhiều người, chọn thứ trong tuần, mẫu luân phiên; sao chép ngày trước/tuần trước/tổ sang tổ; danh sách Chưa xếp ca / Nghỉ phép / Đổi ca; tuần dạng thẻ trên điện thoại.
- Mục lịch mới chụp giờ ca lúc xếp (start/end/brk) nên đổi danh mục không đổi lịch cũ. Dữ liệu chỉ THÊM trong schedule/_settings; trường cũ ngay/dem vẫn được ghi song song.
- Tệp: modules/hr/hr_shifts.js (mới), hr_schedule.js, hr_people.js, hr_attendance.js, index.html, sw.js, docs/kiem-thu/accept62_hr_shifts.js.

## Chưa phát hành — đăng nhập một lần, đồng bộ dự phòng
- Phiên đăng nhập bền (mã phiên, không lưu mật khẩu), thu hồi phiên, chu kỳ 30s/60s, đồng bộ khi quay lại, báo thay đổi từ thiết bị khác trong biểu mẫu, nạp lại SW chỉ khi an toàn. Xem docs/NANG_CAP_V61_DANG_NHAP_MOT_LAN_DONG_BO.md.

## Chưa phát hành — chống đơn đã xóa sống lại
- Dấu xóa (tombstone) trên máy chủ, chặn ghi cũ lúc gửi hàng đợi, xác nhận xóa từ máy chủ, cờ khởi tạo bền, khôi phục Admin có kiểm soát. Xem docs/NANG_CAP_V60_CHONG_DON_XOA_SONG_LAI.md.

# Nhật ký thay đổi AOMAGA MES

Quy ước: mỗi phiên bản là một mục `## [X.Y.Z] - YYYY-MM-DD` với các phần **Chức năng mới / Thay đổi / Lỗi đã sửa**.
Khi phát hành: thêm mục mới lên đầu, rồi tạo tag `vX.Y.Z` (xem docs/deployment/04-phat-hanh-phien-ban-moi.md).

## [1.1.0] - Chưa phát hành (nâng cấp Web v57)
### Chức năng mới
- **Cập nhật từ xa (OTA) — cài EXE/APK một lần**: push `main` → tự kiểm thử → ký số → đăng lên HTTPS (staging → stable) → thiết bị tự nhận giao diện/chức năng mới khi an toàn dữ liệu; tự quay lại khi bản mới lỗi; quay lại toàn đội bằng workflow `ota-rollback`; Trung tâm cập nhật trong Quản trị; giữ phiên đăng nhập qua lần đổi phiên bản. Xem docs/deployment/08-cap-nhat-tu-xa-ota.md.
- Tổng quan thành Trung tâm điều hành sản xuất: lời chào theo tên đăng nhập, 10 KPI, tiến độ theo công đoạn, điều hành theo nhóm máy, đơn hàng cần chú ý, biểu đồ hiệu suất (ngày/tuần/tháng/khoảng ngày), cảnh báo và hoạt động gần đây — xem docs/NANG_CAP_V57_TONG_QUAN_TRUNG_TAM_DIEU_HANH.md.
### Nhân sự — giai đoạn 1 (v58)
- Mới: tab "Tổng quan nhân sự" (12 KPI tính từ dữ liệu thật, lọc ngày/tháng/năm, tổ, ca, nhấn KPI xem danh sách), danh sách nhân viên (bảng/thẻ, tìm không dấu, lọc, sắp xếp, tùy chỉnh cột, phân trang, xuất Excel theo bộ lọc), hồ sơ chi tiết dạng drawer (Cá nhân, Công việc, Chấm công, Đào tạo, Lịch sử), biểu mẫu thêm/sửa có kiểm tra dữ liệu và xác nhận trước khi lưu.
- Dữ liệu: chỉ THÊM trường tùy chọn cho nhân viên (phone, email, gender, birthDate, address, position, joinDate, contractType, managerId, avatar); không đổi field/collection/mã cũ.
- Quyền: thông tin cá nhân chỉ hiện cho tài khoản được sửa Nhân sự; tab Lịch sử chỉ cho người có quyền sửa.
- Tệp: modules/hr/hr_people.js (mới), hr.js (gỡ StaffPage cũ), appinner.js (truyền extra/auditLog/currentUser), index.html, sw.js (cache v58), docs/kiem-thu/check_assets.js.

### Nhân sự — giai đoạn 2 (v58): Điểm danh – Chấm công
- Mới: màn "Điểm danh trong ngày" (9 KPI nhấn để lọc, chọn ngày/tổ/ca, tìm kiếm, phân trang, thẻ cảm ứng trên điện thoại, điền nhanh Ca Ngày/Ca Đêm có xác nhận), chi tiết giờ vào/ra + ghi chú, "Báo cáo chấm công" theo ngày/tuần/tháng, theo nhân viên/tổ/ca, xuất Excel theo bộ lọc.
- Dữ liệu: giữ nguyên attendance/{ngày}/{staffId}; chỉ thêm 3 trường tùy chọn note, timeIn, timeOut. Mỗi nhân viên đúng một mục/ngày nên không trùng bản ghi.
- Ghi dữ liệu: đọc-sửa-ghi có điều kiện (ETag) nên hai người điểm danh hai tổ cùng ngày không ghi đè nhau; mọi thay đổi ghi nhật ký (attendance_update). Không đổi cách tính công.
- Lỗi đã sửa (ở giao diện điểm danh mới): ngày mặc định không còn lấy theo giờ UTC (trước 7h sáng hiện nhầm hôm qua); khoảng tuần/tháng không còn lệch 1 ngày ở múi giờ +7. Mã cũ AttendanceSection vẫn còn trong hr.js (dự phòng).
- Tệp: modules/hr/hr_attendance.js (mới), hr_people.js, appinner.js (handleAttendanceMutate), index.html, sw.js.

### Nhân sự — giai đoạn 3 (v58): Nâng cấp Điểm danh – Chấm công và Lịch làm việc
- Điểm danh trong ngày (thiết kế lại): 10 thẻ KPI (tổng nhân viên kèm số người có ca theo lịch, đã/chưa điểm danh, chờ xác nhận, có mặt, đi muộn, về sớm, nghỉ phép, nghỉ không phép, đang tăng ca); bảng STT – Mã NV – Họ tên – Phòng ban/Tổ – Bộ phận – Ca làm – Giờ vào – Giờ ra – Tổng thời gian – Trạng thái – Ghi chú; lọc theo ngày, phòng ban/tổ, bộ phận, ca, tìm kiếm; chuyển nhanh Tất cả / Chưa điểm danh / Đã điểm danh / Chờ xác nhận; điểm danh nhanh bằng 1 chạm, hộp chi tiết sửa trạng thái + giờ + ghi chú; nút “Điền theo lịch làm việc”; xuất Excel theo bộ lọc.
- Trạng thái suy ra từ các cờ đã có, không thêm quy tắc tính công: “Chưa điểm danh” = chưa có cờ/giờ/ghi chú; “Chờ xác nhận” = đã có giờ hoặc ghi chú nhưng chưa chọn trạng thái.
- Báo cáo chấm công: thêm cột Chờ xác nhận, nhóm theo Bộ phận; đổi tên cột theo yêu cầu (Ngày công, Số lần đi muộn/về sớm).
- Lịch làm việc (mới, tab “Lịch làm việc”): chế độ Ngày / Tuần / Tháng; màu + chữ + chú giải (Ca ngày, Ca đêm, Nghỉ phép, Nghỉ lễ, Đổi ca, Tăng ca); phân công theo người / cả tổ / danh sách đang lọc theo khoảng ngày; đổi ca giữa hai người; bố trí nghỉ; sao chép lịch tuần trước; xác nhận lịch; xem lịch từng người; bấm vào ca xem/sửa chi tiết; xuất Excel; có xác nhận trước mọi thay đổi ảnh hưởng lịch.
- Cảnh báo (chỉ khi đủ dữ liệu): chưa xếp ca, mâu thuẫn với điểm danh/tăng ca, thiếu nhân lực (chỉ khi đã cài mức tối thiểu), lịch chưa xác nhận, thay đổi chưa thông báo, tăng ca chưa duyệt.
- Dữ liệu: collection mới `schedule/{ngày}` (+ `schedule/_settings`), chỉ thêm; attendance/staff/overtime giữ nguyên. Ghi có điều kiện (ETag) + nhật ký `schedule_update`; quyền: Admin/Quản đốc hoặc người có quyền sửa Nhân sự; đã thêm vào sao lưu.
- Tệp: modules/hr/hr_schedule.js (mới), hr_attendance.js, hr_people.js, appinner.js (mutateDayDoc dùng chung), core/policy.js, core/runtime.js, core/backup.js, index.html, sw.js (cache gd3).

### Đồng bộ đa thiết bị an toàn dữ liệu (v59)
- Ghi theo từng trường + so sánh 3 chiều khi gửi: hai người sửa hai trường khác nhau không còn ghi đè nhau (kể cả khi offline); cùng một trường → báo xung đột, KHÔNG ghi đè âm thầm; mỗi xung đột có dòng nhật ký `sync_conflict`.
- Hàng đợi offline có mã/người/thiết bị/thời điểm; thao tác máy chủ từ chối (400) được GIỮ LẠI (xem/gửi lại/bỏ) thay vì bị bỏ mất; thêm độ lệch ngẫu nhiên khi thử lại.
- `amgSafeUpdate` dùng ghi có điều kiện (ETag) thay vì "đọc rồi ghi tuần tự" (trước đây có thể mất cập nhật khi hai thiết bị cùng sửa).
- Sửa đơn: chỉ ghi các trường người dùng thực sự sửa; báo xung đột nếu người khác cũng đổi trường đó từ lúc mở biểu mẫu.
- Không còn tự gieo đơn hàng/nhân sự/phế liệu MẪU vào máy chủ dùng chung; khởi tạo (danh mục máy, tài khoản admin đầu tiên) chỉ khi đã xác nhận từ máy chủ và thiết bị chưa có bản lưu.
- Chỉ báo đồng bộ ở header bấm được: chi tiết hàng đợi, xung đột, thao tác bị từ chối, "Đồng bộ lại ngay"; thêm trạng thái "Cần kiểm tra n xung đột".
- Dữ liệu: chỉ THÊM trường dấu vết `v`, `by`, `dev` cạnh `d`/`t`. Tệp: xem docs/NANG_CAP_V59_DONG_BO_AN_TOAN.md (gồm giới hạn còn tồn tại và hướng dẫn kiểm tra thực tế).

### Thay đổi
- Tổng quan chỉ xem/tổng hợp: gỡ 4 khu nhập liệu trùng (dữ liệu và chức năng nhập ở tab nghiệp vụ giữ nguyên).
### Lỗi đã sửa
- (không có)

## [1.0.0] - 2026-11-27
### Chức năng mới
- Ứng dụng Windows 10/11 64-bit (bộ cài AOMAGA-MES-Setup-x64.exe): cửa sổ riêng, màn hình khởi động, chọn thư mục cài, shortcut Desktop/Start Menu, tự kiểm tra cập nhật từ GitHub Releases (chỉ cài khi người dùng đóng ứng dụng hoặc chủ động chọn).
- Ứng dụng Android (APK, gói vn.aomaga.mes): tải/xuất Excel và sao lưu qua hộp thoại Chia sẻ/Lưu, nút Quay lại đóng hộp thoại rồi thu nhỏ ứng dụng.
- Tự động build và phát hành bằng GitHub Actions khi tạo tag.
- Trung tâm điều hành sản xuất (tab Kế hoạch sản xuất → Giám sát máy móc) — xem docs/NANG_CAP_V56_TRUNG_TAM_DIEU_HANH.md.
### Thay đổi
- Bản Windows/Android đóng gói sẵn thư viện React/Recharts/xlsx (không phụ thuộc CDN lúc khởi động). Bản Web/GitHub Pages không đổi.
### Lỗi đã sửa
- (không có)
