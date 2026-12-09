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
