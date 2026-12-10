/* ===================== BỘ DỮ LIỆU MỚI (v45, chỉ thêm, không đổi bộ cũ) =====================
   col → { mod: phân hệ trong ma trận quyền, prefix: tiền tố mã bản ghi, label: tên tiếng Việt } */
const AMG_COLLECTIONS = {
  lots:        { mod: "kho",      prefix: "LOT", label: "Lô nguyên liệu" },
  stockMoves:  { mod: "kho",      prefix: "PNX", label: "Phiếu nhập/xuất kho" },
  inspections: { mod: "qc",       prefix: "KT",  label: "Phiếu kiểm tra chất lượng" },
  ncr:         { mod: "qc",       prefix: "NG",  label: "Phiếu NG" },
  machineProfiles: { mod: "may",  prefix: "HM",  label: "Hồ sơ máy" },
  checklists:  { mod: "may",      prefix: "CL",  label: "Checklist đầu ca" },
  maintenance: { mod: "dung",     prefix: "BT",  label: "Phiếu bảo trì / sửa chữa" },
  plans:       { mod: "dieuhanh", prefix: "KH",  label: "Kế hoạch sản xuất" },
  training:    { mod: "nhansu",   prefix: "DT",  label: "Đào tạo / đánh giá kỹ năng" },
  overtime:    { mod: "nhansu",   prefix: "TC",  label: "Tăng ca" },
  // v74 — Nhập liệu nguyên liệu: luồng MỚI, tách hẳn khỏi lots/stockMoves (giữ nguyên dữ liệu kho cũ). v82 đã gỡ Bàn giao ca và Xuất/bàn giao thành phẩm.
  productionMaterialReceipts:  { mod: "kho", prefix: "NL", label: "Phiếu nhập liệu nguyên liệu" },
  // v83 — Xuất thành phẩm sang kho: phiếu xuất (mỗi lần xuất một phiếu) + sổ cái theo đơn (khóa giao dịch chống xuất vượt). Tách hẳn productionFinishedTransfers cũ (v74, đã gỡ ở v82, dữ liệu cũ giữ nguyên).
  productionFinishedExports:   { mod: "kho", prefix: "XTP", label: "Phiếu xuất thành phẩm sang kho" },
  productionFinishedLedger:    { mod: "kho", prefix: "XL", label: "Sổ cái xuất thành phẩm theo đơn" }
};
