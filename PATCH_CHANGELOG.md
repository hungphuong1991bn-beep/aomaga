# PATCH v84 — HIỆU ỨNG TRẠNG THÁI MÁY & SẢN XUẤT REALTIME (Live Status Effects)

## 1. Mục tiêu
Một bộ hiển thị trạng thái thống nhất (phong cách MES/SCADA) cho máy / lệnh / công đoạn / đơn hàng: nhìn vào là biết đơn nào, công đoạn nào, máy nào đang chạy hay tạm dừng, sản lượng và tiến độ. **Chỉ thay đổi hiển thị.** Không đổi logic nghiệp vụ, không đổi/ghi dữ liệu, không tạo dữ liệu mẫu; trạng thái luôn lấy từ `amgMachineCardState`, `amgComputeOpsLive`, `amgRunTiming`… (dữ liệu thật).

## 2. File MỚI
| File | Nội dung |
|---|---|
| `ui/livestatus.js` | Bộ trạng thái thống nhất `AMG_LIVE_STATUS` + CSS (tiền tố `.lv-`) + thành phần dùng chung: **MachineStatusIndicator, ProductionStatusBadge, LivePulseIndicator, ProductionProgressBar, MachineProductionCard, OrderRunningInfo** (+ LiveNumber, LiveRunClock, LiveStateSince, amgLiveEntriesOfRuns) |
| `docs/kiem-thu/accept84_live_status.js` | Bộ nghiệm thu mới (16 kiểm tra) |

## 3. File ĐÃ SỬA
| File | Thay đổi |
|---|---|
| `index.html`, `sw.js` | Nạp `ui/livestatus.js`; phiên bản `?v=84.0`; cache `mes-v84-0-live-status` |
| `domain/constants.js` | `MACHINE_STATUS` dùng màu thống nhất (chạy xanh lá · rảnh xám · bảo trì tím · sự cố đỏ); nhãn "Tạm nghỉ"→"Rảnh", "Hỏng/Dừng"→"Hỏng/Sự cố". Ảnh hưởng đồng bộ: Quản lý máy, Dừng máy, Báo cáo, Bảo trì |
| `ui/globalstyle.js` | Thêm nhóm màu `--idle` (xám), `--maint` (tím) cho bảng Điều hành/TV |
| `modules/plan/anneal_machines.js` | Thẻ nhiều đơn (Ủ nhiệt): badge, thanh tiến độ, đồng hồ dùng chung |
| `modules/plan/command_center.js` | `amgCcMeta` theo bộ màu chung; thẻ + dòng danh sách dùng indicator/thanh tiến độ chung |
| `modules/plan/plan.js` | Chip công đoạn (✓ hoàn thành · xanh lá đang chạy · vàng cam tạm dừng · xanh dương chờ · xám chưa phân máy); thẻ máy + TV cũ; `RunChips` |
| `modules/ops/opsboard.js` | Điều hành / TV Mode: thẻ máy, bảng đơn, KPI chuyển số, đồng hồ "đã dừng", chế độ nhẹ `lv-lite` cho TV |
| `modules/dashboard/overview.js` | KPI chuyển số; máy chờ = xanh dương; **khu vực mới "Theo dõi sản xuất trực tiếp"** |
| `modules/orders/ordersboard.js` | Tab Đơn hàng: trạng thái theo lệnh thật, hiện **máy + công đoạn đang phụ trách** |
| `modules/orders/completed.js` | Tab Hoàn thành: tách "đơn hoàn thành" (dấu tích) khỏi trạng thái **xuất thành phẩm** (chờ xuất / một phần / đủ / chờ kho nhận) |
| `modules/downtime/downtime_mes.js` | Phân biệt dừng **Sự cố / Bảo trì / Kế hoạch / Chờ-khác**; cờ "⚠ kéo dài" khi ≥ ngưỡng 60 phút |
| `modules/machines/machines.js` | Lịch sử chuyển trạng thái máy dùng indicator chung (đã có bắt đầu/kết thúc/thời lượng) |
| `docs/kiem-thu/*` | `check_assets`, `accept57`, `e2e12`, `e2e_ops52`, `e2e_orders52`, `chay_tat_ca.sh` cập nhật theo nhãn/phiên bản mới + thêm accept84 |

## 4. Quy ước hiệu ứng
- Luôn có **màu + biểu tượng + chữ**. ĐANG CHẠY: chấm xanh lá có vòng sáng lan chậm + thanh tiến độ quét sáng nhẹ. TẠM DỪNG: vàng cam, chấm "thở" chậm, hiện thời gian đã dừng + lý do. CHỜ CHẠY: xanh dương, đồng hồ. RẢNH: xám, đứng yên. BẢO TRÌ: tím. SỰ CỐ: đỏ, vòng cảnh báo chậm.
- Mọi hiệu ứng lặp ≥ 1,8 giây/chu kỳ; chỉ `transform/opacity`. **Reduce Motion → tắt hết.** TV Mode thêm `lv-lite` (tắt quét sáng) để nhẹ CPU.
- Hiệu ứng "dữ liệu vừa đổi" (nháy số, đổi số 0,45 giây) **chỉ chạy khi giá trị thật sự thay đổi**, không chạy khi mở/vẽ lại.
- Sản lượng vượt kế hoạch hiển thị số thật (vd. 112%), thanh chỉ đầy 100% + nhãn "+12%". Không cắt dữ liệu.
- "Đủ công đoạn" chỉ có dấu tích, **không** dùng nhãn HOÀN THÀNH (tránh nhầm với hoàn thành đơn).

## 5. Nhãn đổi có chủ ý (nếu bạn có tài liệu/đào tạo cũ)
`MÁY TRỐNG / CHỜ LỆNH → RẢNH` · `ĐÃ PHÂN MÁY → CHỜ CHẠY` · `DỪNG MÁY / HỎNG → SỰ CỐ` · "Tạm nghỉ" → "Rảnh". Màu: chờ chạy vàng → xanh dương; rảnh vàng/xám nhạt → xám; bảo trì (xanh dương/đỏ) → tím.

## 6. Cơ sở dữ liệu
Không cần migration, không đổi rules, không thêm collection.

## 7. Kết quả kiểm thử (jsdom + RTDB giả lập, chạy trên bản đã sửa)
`verify-repo` 51/51 · `check_assets` 13/13 · `accept84` 16/16 · `accept`, `48`, `52`, `55`, `56`, `57`, `58`, `59`–`64`, `71`, `74`, `80`–`83`, `render` đạt · `e2e_admin63`, `e12`, `e48`, `bad`, `header52`, `orders52`, `completed52`, `roles52`, `v70` đạt.
Không đạt nhưng **giống hệt bản gốc trước khi sửa**: `e2e_ops52` P2 (KPI "Lệnh máy đang mở"), `accept75_pipeline` (14 lỗi) và `accept77_goi_dau_ui` (6 lỗi) do `amgHoReadLedger` đã gỡ từ v82, `accept78_force_update` (môi trường chạy thử).
**Chưa kiểm tra bằng trình duyệt thật / TV thật / điện thoại thật / nhiều thiết bị thật** (mới jsdom). Chưa đo CPU trên TV. Hãy xem thử desktop, tablet, điện thoại và TV Mode sau khi triển khai.

## 8. Phạm vi CHƯA làm trong patch này
- `MachineCard`, `CcTile`, `OpsTile` dùng chung các thành phần con (indicator, badge, thanh tiến độ, đồng hồ) nhưng **chưa gộp hẳn** vào một `MachineProductionCard` duy nhất; thẻ mới hiện dùng ở Tổng quan.
- `roleoverview.js` (tổng quan theo vai trò) chưa chỉnh.
- Tab Quản lý máy: chưa thêm giao diện mới; chỉ thống nhất màu/biểu tượng + lịch sử trạng thái hiện có.
- Chưa có cảnh báo riêng cho "máy rảnh quá lâu".

## 9. Triển khai & cập nhật GitHub
```bash
cd /đường/dẫn/aomaga
unzip -o AOMAGA_MES_PATCH_LIVE_STATUS_EFFECTS.zip      # ghi đè trực tiếp lên source hiện tại
git status && git diff --stat
git add -A
git commit -m "v84: hiệu ứng trạng thái máy & sản xuất realtime (Live Status)"
git push origin main
```
Sau khi triển khai: mở ứng dụng 2 lần hoặc Ctrl+F5 để nạp bản `?v=84.0`. Hoàn tác: khôi phục bản v83 từ Git (`git revert`).

---

# PATCH v83 — Nhập liệu nguyên liệu: gỡ "Kho cũ (lô)" · thiết kế lại 4 khu vực · bổ sung XUẤT THÀNH PHẨM SANG KHO

## 1. Đã XÓA
- Mục **Kho cũ (lô)** trong tab *Nhập liệu nguyên liệu*: giao diện, nút "Nhập lô mới", bảng lô, bộ lọc, phiếu nhập/xuất lô, tổng hợp theo lô (`WarehousePage`, `lotRemaining`) và liên kết dẫn tới trang đó.
- **Không xóa dữ liệu**: collection `lots`, `stockMoves` vẫn nằm nguyên trong cơ sở dữ liệu và vẫn được sao lưu. Giữ lại có chủ ý: QA/QC (phiếu kiểm IQC, NG, Truy xuất) vẫn đọc `lots`; chi tiết đơn / báo cáo đơn hoàn thành vẫn hiển thị lịch sử "Vật tư xuất" cũ (chỉ đọc) để không mất lịch sử sản xuất.

## 2. Đã NÂNG CẤP
- Tab *Nhập liệu nguyên liệu* chia **4 khu vực**: (1) Tổng quan KPI + bộ lọc kỳ (ngày / tháng / khoảng ngày / tất cả) và đơn hàng; (2) Nhập nguyên liệu; (3) Xuất thành phẩm sang kho; (4) Lịch sử giao dịch. Màu: nhập = xanh dương, xuất = xanh lá.
- 6 KPI lấy từ dữ liệu thật: nguyên liệu đã nhập (kg), thành phẩm đã xuất (kg), số đơn đã nhập NL, số đơn đã xuất TP, số phiếu nhập, số phiếu xuất (không tính phiếu hủy).
- Danh mục nguyên liệu: Dây fi tròn 2.6 / 3.1 / 1.6, Nguyên liệu loại A, Nguyên liệu Osan, "Loại khác (tự nhập tên)". Mở rộng = thêm 1 dòng vào `AMG_TX_MATERIAL_TYPES` (domain/transfers.js) hoặc nhập tên ngay trên phiếu. Phiếu cũ (loai_a, osan, khac) hiển thị đúng.
- Bảng có sắp xếp (bấm tiêu đề cột), phân trang, chế độ thẻ trên điện thoại. Chi tiết đơn (tab Nguyên liệu) và đơn hoàn thành: tổng nhập theo loại, các lần nhập, các lần xuất thành phẩm. Excel/báo cáo in đơn hoàn thành có thêm mục xuất thành phẩm.

## 3. Chức năng MỚI — Xuất thành phẩm sang kho
- **Thành phẩm đủ điều kiện xuất** = sản lượng thực tế của **công đoạn cuối** trong quy trình của đơn. Không lấy nguyên liệu đầu vào hay bán thành phẩm. Không tự tạo phiếu.
- Phiếu `XTP-YYYYMMDD-NNN` (mã tự sinh, không dùng lại mã phiếu hủy). Một đơn xuất **nhiều lần**; tổng hoàn thành / đã xuất / còn chờ xuất tự tính; trạng thái đơn: *Chờ xuất → Đã xuất một phần → Đã xuất đủ*. Trạng thái bàn giao của phiếu: *Chờ kho nhận → Đã bàn giao* (kho xác nhận) hoặc *Đã hủy*.
- Chặn xuất vượt số còn lại (kiểm tra lại trong giao dịch với sản lượng mới nhất) — đã thử 5 thiết bị cùng xuất: chỉ đúng số phiếu vừa đủ được ghi. Chống trùng phiếu (khóa `clientKey` mỗi lần mở biểu mẫu).
- Điều chỉnh (bắt buộc lý do, lưu lịch sử trên phiếu + nhật ký) và hủy (bắt buộc lý do, giữ phiếu để truy vết). Phiếu đã bàn giao chỉ Admin/Quản đốc sửa/hủy. **Không có xóa cứng** nên xóa phiếu không thể làm lệch tổng hợp. Có hộp xác nhận trước khi lập/điều chỉnh/xác nhận/hủy.
- Không đổi sản lượng công đoạn, không đổi dữ liệu đơn hàng, không dựng lại quản lý kho.

## 4. File MỚI
| File | Nội dung |
|---|---|
| `domain/finishedexports.js` | Nghiệp vụ thuần: thành phẩm đủ điều kiện, trạng thái, mã phiếu, kiểm tra, tổng hợp |
| `data/finishedexportdata.js` | Ghi dữ liệu trong giao dịch: lập / điều chỉnh / xác nhận nhận / hủy, sổ cái theo đơn |
| `modules/records/pages_fgexport.js` | Giao diện: khu vực 3 (bảng, biểu mẫu, chi tiết đơn) và khu vực 4 (lịch sử) |
| `docs/kiem-thu/accept83_xuat_thanh_pham.js` | Bộ nghiệm thu mới (16 kiểm tra) |
| `PATCH_CHANGELOG.md` | Tài liệu này (nội dung patch v82 cũ ở cuối) |

## 5. File ĐÃ SỬA
| File | Thay đổi |
|---|---|
| `modules/records/pages_transfer.js` | Gỡ Kho cũ (lô); trang 4 khu vực + KPI/bộ lọc kỳ; bảng sắp xếp; form nhập có danh mục mới; truy xuất theo đơn có phần xuất TP |
| `modules/records/pages_kho_qc.js` | Xóa `WarehousePage`, `lotRemaining` (giữ phần QA/QC) |
| `domain/transfers.js`, `data/transferdata.js` | Danh mục nguyên liệu mới, `AMG_TX_MATERIALNAME`, trường `materialName` |
| `core/collections.js` | Đăng ký `productionFinishedExports`, `productionFinishedLedger` |
| `core/backup.js` | Sao lưu thêm `productionMaterialReceipts`, `productionFinishedExports`, `productionFinishedLedger` |
| `docs/firestore.rules` | Cho phép 2 collection mới (cần dán lại rules lên Firebase nếu bạn dùng Firestore) |
| `modules/orders/orderdetail.js`, `modules/orders/completed.js` | Hiển thị / xuất Excel / in phiếu xuất thành phẩm của đơn |
| `index.html`, `sw.js` | Thêm 3 script mới; `?v=83.0`; cache `mes-v83-0-nhap-lieu-xuat-tp` |
| `docs/kiem-thu/accept74_transfers.js`, `accept57.js`, `check_assets.js`, `chay_tat_ca.sh` | Cập nhật theo bố cục/phiên bản mới, thêm accept83 |

## 6. Thay đổi cơ sở dữ liệu
Không cần migration. Collection mới tự tạo khi dùng lần đầu: `productionFinishedExports` (phiếu xuất), `productionFinishedLedger` (sổ cái theo đơn, id = id đơn, dùng làm khóa giao dịch). `productionFinishedTransfers` (v74 cũ) không dùng lại, dữ liệu cũ nguyên vẹn. Nếu dùng Firestore: cập nhật `docs/firestore.rules`.

## 7. Kết quả kiểm thử (chạy trên bản đã sửa)
`verify-repo` 51/51 · `accept83` 16/16 · `accept74` 16/16 · `check_assets` 13/13 · `render` 16/16 · toàn bộ `accept*`, `e2e*`, `roles`, `ota_client`, `ota_app` đạt.
Không đạt nhưng **giống hệt bản gốc trước khi sửa**: `e2e_ops52` (KPI "Lệnh máy đang mở", 1 lỗi), `accept78_force_update`, `ota_core`, `ota_android` (lỗi môi trường chạy thử, không do patch).
**Chưa kiểm tra bằng trình duyệt thật / thiết bị thật / nhiều máy thật** (mới dùng jsdom + CSDL giả lập): hãy xem thử giao diện desktop, tablet, điện thoại và thử 2 máy cùng xuất sau khi triển khai.

## 8. Triển khai & cập nhật GitHub
```bash
cd /đường/dẫn/aomaga                       # thư mục source hiện tại
unzip -o AOMAGA_MES_PATCH_NHAP_LIEU_XUAT_THANH_PHAM.zip   # cho phép ghi đè
git status && git diff --stat               # kiểm tra các file thay đổi
git add -A
git commit -m "v83: gỡ Kho cũ (lô), thiết kế lại Nhập liệu nguyên liệu, thêm Xuất thành phẩm sang kho"
git push origin main
```
Sau khi triển khai: mở ứng dụng 2 lần hoặc Ctrl+F5 để nạp bản `?v=83.0`.

---
# (Lịch sử) PATCH v82 trước đó
# PATCH v82 — Kế hoạch sản xuất: Ủ nhiệt một máy chạy nhiều đơn hàng · gỡ Gối đầu / Mẻ ủ cũ / Bàn giao

## 1. Tóm tắt nghiệp vụ
**Ủ nhiệt:** một máy → nhiều bản ghi phân công (`productionRuns`, mỗi đơn một lệnh, ID riêng) → nhiều đơn độc lập.
- Mỗi đơn có trạng thái, giờ bắt đầu/kết thúc, sản lượng kế hoạch/thực tế, tạm dừng và lịch sử RIÊNG. Hoàn thành / tạm dừng / ghi sản lượng một đơn không đụng tới đơn khác trên máy.
- Danh sách lệnh mở của máy nằm ở `machines/{id}.openRunIds`, đọc + ghi trong cùng một giao dịch → hai thiết bị cùng thêm đơn vào một máy không ghi đè/mất nhau. Cùng đơn + cùng máy + cùng công đoạn bị chặn trùng (idempotent).
- Hoàn thành công đoạn Ủ nhiệt của một đơn KHÔNG tự hoàn thành đơn hàng (tab Hoàn thành giữ nguyên quy tắc).
- Các công đoạn khác (Kéo trung/tinh/siêu tinh, Mạ thiếc…) giữ nguyên "một máy – một lệnh mở".

**Đã gỡ hoàn toàn:** (1) Gối đầu & bàn giao (tab Kế hoạch sản xuất), (2) Mẻ ủ nhiệt cũ (v81), (3) Bàn giao ca (tab Điều hành), (4) Phiếu xuất / bàn giao thành phẩm (tab Kho "Nhập liệu & Xuất TP" → nay chỉ còn "Nhập liệu nguyên liệu" + "Kho cũ (lô)"), cùng các tab/mục/báo cáo/đối chiếu liên quan ở Đơn hàng, Hoàn thành, Báo cáo, Điều hành.
**Giữ lại:** công đoạn Ủ nhiệt trong quy trình; Nhập liệu nguyên liệu; Kho cũ (lô).

## 2. Dữ liệu & chuyển đổi
- KHÔNG xóa dữ liệu nào trong cơ sở dữ liệu. Các collection cũ `annealBatches`, `stageHandovers`, `handovers`, `productionFinishedTransfers` vẫn nằm nguyên (không còn hiển thị; vẫn được sao lưu — `core/backup.js`; luật Firestore giữ nguyên).
- Trường mới: `machines/{id}.openRunIds` (mảng ID lệnh mở của máy Ủ nhiệt). Không cần migration bắt buộc; lệnh Ủ nhiệt tạo trước v82 tự được thêm vào danh sách khi bắt đầu/đồng bộ.
- **Chuyển mẻ ủ cũ (tùy chọn, chỉ Admin):** màn *Kế hoạch sản xuất → Giám sát máy móc* (Admin) hiện nút "Chuyển dữ liệu cũ" nếu còn mẻ cũ. Mẻ chờ/đang chạy/hoàn thành → lệnh theo máy (ID `RUN-ANN-{mẻ}-{dòng}`, chạy lại không trùng); mẻ nháp/đã hủy không chuyển; tài liệu mẻ cũ chỉ được đánh dấu `migratedToRuns`.
- Không cần thay đổi `firestore.rules`.

## 3. File MỚI
| File | Nội dung |
|---|---|
| `modules/plan/anneal_machines.js` | Danh sách nhiều đơn của một máy Ủ nhiệt NGAY TRONG thẻ máy ở "Giám sát máy móc" (không có tab riêng): mỗi đơn một dòng với trạng thái, sản lượng, thanh tiến độ và nút Bắt đầu / Ghi sản lượng / Tạm dừng / Tiếp tục / Điều chỉnh / Hoàn thành đơn / Bỏ đơn / Lịch sử; `AnnealRunLines` (chỉ đọc) dùng cho TV |
| `data/annealmigrate.js` | Quét + chuyển mẻ ủ cũ sang lệnh theo máy (Admin) |
| `docs/kiem-thu/accept82_anneal_multi_order.js` | Bộ nghiệm thu mới (16 nhóm kiểm tra) |
| `PATCH_CHANGELOG.md`, `XOA_FILE_CU.sh` | Tài liệu patch + lệnh xóa file cũ |

## 4. File ĐÃ SỬA
| File | Thay đổi |
|---|---|
| `domain/flow.js` | `AMG_MULTI_RUN_STAGES`, `amgIsMultiRunStage`; máy Ủ nhiệt nhận nhiều lệnh; trạng thái thẻ máy; kiểm tra dữ liệu (không báo xung đột oan, chỉ báo cùng đơn trùng); bỏ chặn theo mẻ cũ |
| `data/flowdata.js` | `amgMachineClaim` / `amgMachineRelease` (giữ chỗ máy trong giao dịch); phân/bắt đầu/kết thúc/hủy/xóa đơn/đồng bộ khóa máy cho máy nhiều đơn; bỏ mẻ cũ + kiểm soát bàn giao khỏi `useFlowData` |
| `domain/multimachine.js` | Bỏ phần mẻ; thêm `amgAnnealMachineRuns/Totals`, `amgRunProgressPct`, `amgAnnealEligibleOrders` |
| `domain/opslive.js` | Thẻ máy có `multi` + `openRuns` (đủ mọi đơn) |
| `modules/plan/plan.js` | Bỏ tab "Mẻ ủ nhiệt" và "Gối đầu & bàn giao" (không thêm tab mới); thẻ máy hiển thị nhiều đơn |
| `modules/plan/plan_modals.js` | Thêm đơn vào máy (ẩn đơn đã có), cảnh báo song song, thông báo hoàn thành/bỏ đơn theo máy nhiều đơn |
| `modules/plan/multimachine_ui.js` | Bỏ giao diện mẻ ủ cũ (giữ Kéo tinh/siêu tinh nhiều máy) |
| `modules/plan/command_center.js` | Thẻ/hàng máy Ủ nhiệt (Giám sát máy móc) liệt kê mọi đơn kèm nút thao tác từng đơn, tìm kiếm theo từng đơn |
| `modules/ops/opsboard.js` | TV Mode: thẻ máy ủ cao theo số đơn, lưới xếp theo cột, không mất/trùng đơn, tự co theo màn hình |
| `modules/app/appinner.js` | Bỏ dữ liệu mẻ/bàn giao; đổi nhãn tab kho |
| `core/policy.js` | `openRunIds` cho Tổ trưởng; collection cũ chỉ-đọc (trừ Admin/Quản đốc) |
| `core/collections.js`, `core/backup.js` | Bỏ đăng ký `handovers` / `productionFinishedTransfers`; vẫn sao lưu dữ liệu cũ |
| `domain/transfers.js`, `data/transferdata.js`, `modules/records/pages_transfer.js` | Chỉ còn Nhập liệu nguyên liệu (bỏ phiếu xuất/bàn giao TP, đối chiếu, lịch sử, tổng hợp) |
| `modules/records/pages_ops_maint.js` | Bỏ tab Bàn giao ca và thẻ "Bàn giao thành phẩm hôm nay" |
| `modules/orders/completed.js`, `modules/orders/orderdetail.js`, `modules/orders/ordersboard.js`, `modules/reports/reports_plus.js` | Bỏ mục/ sheet / tab bàn giao TP; tab "Nguyên liệu"; báo cáo chỉ nhập liệu |
| `domain/constants.js`, `modules/admin/permissions.js` | Đổi nhãn "Nhập liệu nguyên liệu" |
| `index.html`, `sw.js` | Bỏ 4 script cũ, thêm 2 script mới, `?v=82.0`, cache `mes-v82-anneal-multi-order` |
| `docs/kiem-thu/*` | `accept74` (chỉ nhập liệu), `accept81` (bỏ phần ủ cũ), `accept57`, `check_assets`, `e2e48` (Ủ nhiệt qua màn mới), `chay_tat_ca.sh` |

## 5. File ĐÃ XÓA (xem `XOA_FILE_CU.sh`)
`data/annealdata.js` · `data/handoverdata.js` · `domain/pipeline.js` · `modules/plan/pipeline.js` · `docs/kiem-thu/accept75_pipeline.js` · `docs/kiem-thu/accept77_goi_dau_ui.js` · `docs/kiem-thu/responsive/pipeline_lib.py` · `docs/kiem-thu/responsive/pipeline_sweep.py`

## 6. Kết quả kiểm thử (chạy trên bản đã sửa)
`verify-repo` 51/51 · `accept82` 16/16 (2 đơn, ≥3 đơn, thêm đơn khi đang chạy, hoàn thành một đơn, sản lượng riêng, 2 thiết bị đồng thời, tải lại, TV, giao diện, chuyển dữ liệu, quyền, đã gỡ) · `e2e48` 43/43 (Ủ nhiệt → hoàn thành đơn qua giao diện) · các bộ `accept*`, `e2e*`, `ota*`, `render`, `roles` đều đạt.
Ngoại lệ: `e2e_ops52` P2 (KPI "Lệnh máy đang mở") lỗi y hệt ở bản gốc trước khi sửa — không do patch này.
**Chưa kiểm tra bằng trình duyệt thật** (mới dùng jsdom): hãy xem thử TV Mode, điện thoại, máy tính bảng sau khi triển khai.

## 7. Cập nhật lên GitHub
```bash
cd /đường/dẫn/aomaga            # thư mục source hiện tại
unzip -o AOMAGA_MES_PATCH_KE_HOACH_SAN_XUAT.zip      # cho phép ghi đè
bash XOA_FILE_CU.sh                                  # xóa 8 file cũ (ZIP không xóa được file)
git status                                           # kiểm tra: chỉ các file nêu ở mục 3-5
node scripts/verify-repo.js                          # (cần npm ci) kiểm tra cấu trúc
git add -A
git commit -m "v82: Ủ nhiệt một máy nhiều đơn; gỡ Gối đầu, Mẻ ủ cũ, Bàn giao"
git push
```
Sau khi deploy: vào *Kế hoạch sản xuất → Giám sát máy móc* bằng tài khoản Admin; nếu thấy thông báo "Còn N mẻ ủ nhiệt cũ", bấm "Chuyển dữ liệu cũ". Người dùng đang mở app sẽ nhận bản mới theo cơ chế cập nhật sẵn có.
