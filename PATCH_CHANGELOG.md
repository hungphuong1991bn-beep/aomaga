# PATCH_CHANGELOG — v93.0 Xác nhận hoàn thành công đoạn sau khi chạy tiếp

## Nguyên nhân
Cờ hoàn thành công đoạn (`stageComplete`) chỉ ghi được từ ô tích trong hộp thoại "Kết thúc lượt chạy", tức là phải còn lệnh đang mở.
Nếu lượt chạy đã kết thúc mà không tích ô này, công đoạn đủ sản lượng vẫn kẹt ở "Chờ xác nhận hoàn thành công đoạn" và không có nút nào để xác nhận.
Phần cộng dồn sản lượng (`order.stages[công đoạn].done`) vẫn đúng.

## Đã sửa
- `domain/flow.js`: thêm `amgStageConfirmState` — đủ sản lượng cộng dồn (dung sai 99,5% như quy tắc hiện có), không còn lệnh mở, chưa xác nhận, đơn chưa hoàn thành.
- `data/flowdata.js`: thêm `amgFlowConfirmStage` — ghi thời gian, người xác nhận, sản lượng lúc xác nhận; nhật ký `stage_complete`; chống hai thiết bị ghi trùng. Không đụng lệnh, máy, sản lượng.
- `modules/plan/plan_modals.js`: hộp thoại xác nhận.
- `modules/plan/plan.js`, `multimachine_ui.js`: nút "Xác nhận hoàn thành công đoạn" ở dòng kế hoạch, chi tiết đơn, bảng máy.
- `index.html`, `sw.js`: phiên bản 93.0 để thiết bị tải mã mới.

## Quyền
Giống ô "Hoàn thành công đoạn" cũ (quyền kế hoạch/điều hành). "HOÀN THÀNH ĐƠN" vẫn chỉ Admin/Quản đốc.
Màn hình Điều hành/TV không có nút mới; hiển thị theo cùng dữ liệu đơn.

## Kiểm thử (jsdom + Realtime Database giả lập, chưa chạy trên Firebase/thiết bị thật)
- `accept93_confirm_stage.js`: 8/8, chạy lặp 3 lần. Gồm đủ 6 tình huống yêu cầu, quyền Nhân viên và Tổ trưởng.
- Hồi quy: đạt, trừ `accept78_force_update`, `ota_core`, `ota_android` (lỗi như trên source gốc do thiếu môi trường build) và `e2e_ops52` mục P2 (chập chờn, xảy ra cả trên source gốc).

## Đơn đang kẹt
Không cần sửa dữ liệu: cập nhật xong, vào Kế hoạch sản xuất → bấm "Xác nhận hoàn thành công đoạn".

---

# PATCH_CHANGELOG — v92.0 Kết thúc lượt chạy ≠ hoàn thành đơn · Phân máy lại đơn đang dở

**Nguyên tắc:** KẾT THÚC LƯỢT CHẠY KHÔNG ĐỒNG NGHĨA VỚI HOÀN THÀNH CÔNG ĐOẠN/ĐƠN. Đơn còn sản lượng luôn phân máy lại được. Không đổi cấu trúc dữ liệu cũ (chỉ thêm trường tùy chọn), không cần migration, không phải xóa dữ liệu.

## 1. Nguyên nhân lỗi (đã xác định trên source)
1. **Nguyên nhân gốc – tầng dữ liệu (`domain/multimachine.js`)**: với Kéo tinh/Kéo siêu tinh, khi một lệnh kết thúc, nhóm máy coi **kế hoạch cũ** của lệnh (vd 16.500 kg) là phần "cố định đã hoàn thành" dù máy mới chạy 9.499,3 kg. Hộp thoại phân máy chuyển sang chế độ "Thêm máy / đổi tổng", tổng mặc định = 16.500 nhưng phần cố định cũng = 16.500 → **không còn kg nào để chia** → báo "không đủ", không phân máy lại được. Tổng "đã phân công / còn lại theo kế hoạch máy" cũng bị lệch.
2. **Giao diện dễ gây hiểu nhầm (`FinishRunModal`)**: ô "Hoàn thành công đoạn" nằm ngay hộp thoại Kết thúc; nếu tích (hoặc tích do muốn "xong việc") công đoạn bị đóng (`stageComplete`) → `amgStageAssignable` trả `stage_done` → nút Phân máy bị khóa. Không có cách mở lại công đoạn bị đóng nhầm.
3. Công đoạn đã kết thúc lượt chạy chỉ hiện "Chưa phân máy", không thể hiện đã chạy bao nhiêu / còn bao nhiêu; thông báo máy bận không nêu đơn nào đang giữ máy.

## 2. Cách xử lý
**Nghiệp vụ / dữ liệu**
- `domain/multimachine.js`: thêm `amgRunCommittedQty(run)` — lượt **kết thúc sớm** chỉ chốt phần **đã chạy**; lượt chạy đủ/vượt giữ kế hoạch (như cũ). Dùng cho `amgGroupTotal`, `amgGroupRebalancePlan` (phần cố định), `amgStageOutputSummary` (đã phân công/còn lại), `amgGroupSignature` (thiết bị đọc dữ liệu cũ bị báo xung đột thay vì chốt sai). `plannedQuantity` gốc **không bị sửa** → lịch sử nguyên vẹn.
- `domain/flow.js`: `amgStageInfo` thêm `resumable`, `resumeRemain`, `endedRunCount`, `lastEndedRun`; `amgResumeLabel()` tạo nhãn *"Đã kết thúc lượt chạy – Còn 7.000,7 kg – Có thể phân máy tiếp"*; `amgPlanBucket` thêm `resumable` (giữ nguyên các bucket/KPI/bộ lọc hiện có); `amgMachineAssignable` báo rõ **máy đang bận đơn nào** (`busy:true`).
- `data/flowdata.js`: `amgFlowFinishRun` ghi thêm `endedEarly`, `plannedAtClose`, `producedAtClose`, `stageCompletedAtClose`; trả `resumable`, `stageRemain`; nhật ký ghi rõ "công đoạn CHƯA hoàn thành, còn X, có thể phân máy tiếp". Vẫn lưu thời gian bắt đầu/kết thúc, người vận hành, ca, người kết thúc. Bấm nhiều lần/hai thiết bị → `duplicate`, không đổi gì (kể cả không thể tự hoàn thành công đoạn ở lần bấm sau).
- `data/flowdata.js`: **mới** `amgFlowReopenStage` — mở lại công đoạn đã lỡ đóng khi còn thiếu (chỉ Admin/Quản đốc, bắt buộc lý do ≥5 ký tự, ghi `stageReopenHistory` + nhật ký `stage_reopen`, không đụng lệnh/sản lượng, bấm lại không ghi thêm, đơn đã completed phải dùng "Mở lại đơn"). Dùng để **cứu các đơn đã bị đóng nhầm từ trước**.
- `modules/orders/ordersboard.js`: thêm `stageReopenHistory` vào danh sách trường được bảo vệ khi sửa đơn.
- `domain/pipeline.js` (gối đầu, hiện chưa nạp trong index.html): thêm trạng thái `ket_thuc_luot` để không hiện nhầm "Chưa chạy".

**Giao diện**
- `plan_modals.js`: hộp thoại **"Kết thúc lượt chạy"** giải thích rõ (đơn CHƯA hoàn thành, còn X kg, phân máy tiếp được); cảnh báo đỏ nếu tích "Hoàn thành công đoạn" khi chưa đủ số lượng; nút "Kết thúc lượt chạy & giải phóng máy"; thông báo sau khi kết thúc nêu số còn lại. Hộp thoại phân máy thường có ghi chú "sản lượng được CỘNG DỒN". Thêm `ReopenStageModal`.
- `plan.js`: dòng kế hoạch hiện *"Đã kết thúc lượt chạy – Còn … – Có thể phân máy tiếp"* (nút **Phân máy** vẫn hiện, không hiện nhầm "Hoàn thành công đoạn"); chi tiết đơn: nhãn "Đang tạm dừng / Chờ phân máy tiếp / Hoàn thành công đoạn", nút **Mở lại công đoạn** (quản lý) cho công đoạn bị đóng thiếu; hướng dẫn cập nhật.
- `multimachine_ui.js`: chế độ **"Phân máy tiếp (chạy tiếp)"**: tổng đề xuất = đã chạy (cố định, đúng kg thực tế) + còn lại → máy mới nhận đúng phần còn lại (vd 7.000,7); chọn lại máy vừa kết thúc nếu đang trống; bảng máy ghi "kết thúc sớm: chạy x/y".

**Phiên bản/cache**: `index.html` `?v=92.0`, `sw.js` cache `mes-v92-0-resume-production` (bắt buộc để thiết bị tải mã mới); `check_assets.js` cập nhật theo.

## 3. Quyền hạn
Không đổi quyền hiện có. Kết thúc lượt chạy/phân máy giữ quyền "plan" như cũ. Mở lại công đoạn dùng quyền "manager" (Admin, Quản đốc) — chức năng mới, bắt buộc lý do.

## 4. Kiểm thử
**Mới – `docs/kiem-thu/accept92_resume_production.js` (16 pass / 0 fail, chạy lặp 3 lần ổn định)** trên RTDB giả lập, hai thiết bị:
| Tình huống | Kết quả |
|---|---|
| 1. 16.500 kg đã chạy 9.499,3 → Kết thúc | giữ 9.499,3; máy trống; đơn/công đoạn chưa hoàn thành; còn 7.000,7; nhãn đúng; kế hoạch gốc không đổi |
| 2. KTI-03 vừa kết thúc → nhận đơn khác | đạt |
| 3. KTI-03 bận → chọn máy khác | báo rõ máy bận + đơn; máy khác nhận đúng 7.000,7 (không phân lại 16.500) |
| 4. Nhiều lượt, nhiều máy | 9.499,3+2.000,5+1.200,2 = 12.700,0 khớp order = tổng lệnh = sổ ghi, không nhân đôi/mất |
| 5. Hoàn thành thật / đơn completed | không phân máy; mở lại công đoạn: chỉ Admin/Quản đốc, bắt buộc lý do, có nhật ký |
| 6. Bấm nhiều lần / 2 thiết bị | chỉ 1 lần kết thúc, 1 dòng nhật ký, chỉ 1 lệnh được tạo, tổng không đổi |
| Ủ nhiệt 1 máy nhiều đơn · chia đều 3.850/6 máy | không bị ảnh hưởng |
| Giao diện (render thật) | nhãn, nút Phân máy, modal chạy tiếp, nút Mở lại công đoạn theo quyền |

**Hồi quy:** `chay_tat_ca.sh` — toàn bộ đạt, trừ:
- `accept78_force_update`, `ota_core`, `ota_android`: lỗi **môi trường** (thiếu thư viện build `npm ci`) — lỗi y hệt trên source gốc (đã đối chiếu).
- `e2e_ops52` (P2 KPI): **chập chờn** — lúc đạt lúc không, xảy ra cả trên source gốc.
- `accept86` C7: cập nhật kỳ vọng — test cũ mã hóa đúng hành vi lỗi (lượt kết thúc sớm vẫn chiếm cả kế hoạch cũ); nay phần cố định = sản lượng đã chạy.
- Kiểm tra cú pháp toàn bộ `.js`: 0 lỗi. `accept75_pipeline` lỗi sẵn từ bản gốc (module gối đầu không nạp trong index.html), không thuộc bộ chạy chính.

## 5. Lưu ý vận hành
- Đơn **đã bị đóng công đoạn nhầm trước khi vá** (ví dụ FOUSINE nếu đã tích hoàn thành): vào Kế hoạch → Chi tiết đơn → công đoạn → **Mở lại công đoạn** (Admin/Quản đốc, ghi lý do) rồi bấm Phân máy. Dữ liệu cũ không cần xóa/migration.
- Hệ thống vẫn cho phép sản lượng vượt đơn (chính sách v81) nên không chặn cứng Phân máy khi đã đủ kg; chỉ hiện nhãn "Đã đủ sản lượng – Chờ xác nhận hoàn thành công đoạn".
- Sau khi deploy, người dùng tải lại trang một lần để nhận cache v92.

## File đã sửa / thêm
`data/flowdata.js`, `domain/flow.js`, `domain/multimachine.js`, `domain/pipeline.js`, `modules/plan/plan.js`, `modules/plan/plan_modals.js`, `modules/plan/multimachine_ui.js`, `modules/orders/ordersboard.js`, `index.html`, `sw.js`, `docs/kiem-thu/check_assets.js`, `docs/kiem-thu/accept86_auto_split.js`, `docs/kiem-thu/chay_tat_ca.sh`, **mới** `docs/kiem-thu/accept92_resume_production.js`, `PATCH_CHANGELOG.md`.

---
(Lịch sử các phiên bản trước)

# PATCH_CHANGELOG — v85.0 Enterprise Premium UI

Chỉ thay đổi HIỂN THỊ. Không đổi logic nghiệp vụ, dữ liệu, database, phân quyền, realtime, OTA/Force Update.

## v85.1 — Premium Polish (bổ sung)
- Sidebar rộng 268px: hiển thị đủ tên tab dài (vd. "Theo dõi thời gian dừng máy"), vạch nhấn mục đang chọn, tự nén khoảng cách khi màn thấp ≤900px nên hiện đủ các nhóm.
- Card/bảng: bóng 2 lớp, tiêu đề cột nhỏ gọn, hàng xen kẽ, hover xanh nhạt; thanh cuộn mảnh; focus bàn phím thống nhất.
- Thẻ KPI tab Dừng máy đồng bộ chuẩn (nhãn 1 dòng, 2 cột trên tablet/mobile).
- Tab con: trên mobile cuộn ngang một hàng thay vì xuống 3 hàng; thẻ thống kê Quản trị không cắt chữ trên mobile.

## v85.2 — Bảng → thẻ trên điện thoại
- `amgTableCards()` (ui/premium.js) tự gắn `data-label` từ tiêu đề cột; ≤560px mọi `.mes-table` ≥4 cột hiển thị dạng thẻ 2 cột có nhãn (Chất lượng, Báo cáo nâng cao, Phân quyền, danh sách nhân sự…). Chỉ thêm thuộc tính hiển thị, không đổi dữ liệu/sự kiện.

## File mới
- `ui/premium.js` — Design System hợp nhất: token chữ/màu trạng thái/khoảng cách, CSS chống xuống dòng vụn, Reduce Motion, `LoadingSkeleton`, `amgToast`.
- `docs/kiem-thu/accept85_premium_ui.js` — 15 kiểm thử nghiệm thu lớp giao diện mới.

## File đã sửa
- `ui/globalstyle.js` — nhúng `amgPremiumCss()` làm lớp cuối cùng trong cùng thẻ `<style>`.
- `ui/components.js` — `SectionHeading` thành PageHeader chuẩn (`pm-pagehead`).
- `ui/recordkit.js` — GuideBox gọn hơn; toast phản hồi khi xuất Excel.
- `modules/plan/plan.js` — `amgKpiTile` (nhãn 1 dòng, số + ghi chú cùng hàng, tooltip); lưới KPI; khoảng ngày gom nhóm.
- `modules/orders/ordersboard.js` — KPI gọn, bộ lọc sắp xếp + ngày gộp một hàng, khoảng ngày gom nhóm.
- `modules/dashboard/overview.js`, `dashboard.js` — tooltip đầy đủ cho KPI.
- `index.html`, `sw.js` — nạp `premium.js`, nâng phiên bản v85.0, cache `mes-v85-0-enterprise-premium`.
- `docs/kiem-thu/check_assets.js`, `chay_tat_ca.sh` — cập nhật phiên bản, thêm test v85.

## Thành phần dùng chung đã nâng cấp
Sidebar (mục 1 dòng, logo gọn), Global Header (cao 56px, không chồng lấn ở 320px), PageHeader, KPI (`.amg-kpi`, `.dx-kpi`, `.ov-km`), FilterPanel/SearchBar, Badge/Button (không tách dòng), Skeleton, Toast, Modal (hiệu ứng mượt).

## Breakpoint
≤560 (mobile) · ≤860 (tablet dọc/menu) · ≤1100 (laptop nhỏ) · ≥2200 (TV/2K+). Cỡ chữ theo `--amg-fs`.

## Kiểm thử
- Trình duyệt thật: 16 tab × 11 độ phân giải (320→2560) = 176 màn, 0 lỗi tràn ngang/chồng lấn/lỗi JS; TV Mode 1366/1920/3840 đạt.
- Xuống dòng ngắn (dò tự động): giảm ~38% ở 1366px, ~27% ở 390px.
- Jsdom: 37/40 bộ đạt; 3 bộ (ota_core, ota_android, accept78_force_update) lỗi y hệt trên source gốc do môi trường.

## Cập nhật GitHub
Giải nén PATCH ZIP đè lên thư mục dự án (giữ nguyên đường dẫn), sau đó:
```
git status
git add .
git commit -m "Upgrade AOMAGA MES Enterprise Premium UI"
git push origin main
```
Nếu dùng nhánh khác, thay `main` bằng tên nhánh (`git branch --show-current`). Sau khi deploy, người dùng cần tải lại trang một lần để Service Worker nhận cache v85.

## v88 — Tổng quan & tự tải lại
- Tự tải lại / cập nhật phiên bản: sau khi tải lại luôn về tab **Tổng quan** (không còn giữ tab cũ). Phiên đăng nhập vẫn được giữ.
- Tổng quan: bỏ thẻ "Theo dõi sản xuất trực tiếp".
- "Đơn hàng cần chú ý" cao bằng cột "Hoạt động gần đây" + "Cảnh báo & việc cần xử lý" (màn ≥1500px); danh sách tự cuộn trong thẻ, tiêu đề bảng dính trên.
- Giao diện mới: tab lọc có huy hiệu số lượng, vạch màu trạng thái từng dòng, tiêu đề thẻ có biểu tượng nền, hàng cảnh báo/hoạt động thoáng hơn.

## v89 — Tổ trưởng sửa/hủy sản lượng ở Kế hoạch SX
- Chi tiết lệnh (tab Kế hoạch SX → Lịch sử ghi sản lượng): mỗi lượt có nút **Sửa** (đổi số lượng đúng) và **Hủy** (ghi nhầm/ghi trùng/quá sản lượng). Admin, Quản đốc và Tổ trưởng dùng được; Nhân viên thì không.
- Tổ trưởng bắt buộc ghi lý do; lịch sử sửa + lý do được lưu và vào nhật ký. Sản lượng của lệnh và của công đoạn trong đơn tự điều chỉnh theo chênh lệch (một giao dịch).
- Cổng ghi (core/policy.js): Tổ trưởng chỉ đổi được số lượng/trạng thái hủy của lượt, không đổi đơn/máy/công đoạn/người ghi; lượt đã hủy bị khóa; không xóa hẳn lượt. Đơn đã hoàn thành vẫn phải mở lại trước khi sửa.

## v90 — Sửa sản lượng ghi nhầm: đơn giản hơn
- Hộp thoại "Sửa sản lượng đã ghi" gọn: chọn **Sửa số lượng / Xóa lượt**, chọn lý do bằng một chạm (Nhập nhầm số · Ghi trùng lượt · Quá sản lượng · Nhập nhầm máy/đơn), Enter để lưu.
- Xem trước ngay: số lệnh sau khi sửa so với kế hoạch và mức thay đổi; nút "Giảm về đúng kế hoạch" khi lệnh đang vượt.
- Nút **Sửa** có ngay trong hộp thoại "Ghi sản lượng" (các lượt ghi gần nhất) và trong Chi tiết lệnh; Chi tiết lệnh cảnh báo khi lệnh vượt kế hoạch.
- Lý do bắt buộc với Tổ trưởng; Admin/Quản đốc không bắt buộc.

## v91 — Chống treo ở "Đang tải phiên bản mới"
- sw.js: tải bản mới chỉ 6 tệp song song (trước đây cả trăm yêu cầu cùng lúc làm máy yếu/mạng chập chờn/proxy bị nghẽn), mỗi tệp tối đa 30 giây và tự thử lại 3 lần; tệp lỗi bị bỏ qua, đợt cài đặt luôn kết thúc. Bộ kiểm tra đủ tệp của forceupdate.js vẫn chặn áp dụng nếu thiếu.
- Thêm test accept91_sw_install.js.
