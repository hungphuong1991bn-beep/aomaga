/* Thẻ sao lưu trong trang Quản trị (v45) */
function BackupCard() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function run() {
    setBusy(true); setMsg("");
    try {
      const m = await amgDownloadBackup();
      const total = Object.values(m.counts).reduce((a, b) => a + b, 0);
      setMsg(`Đã xuất ${total} bản ghi (${Object.entries(m.counts).map(([k, v]) => k + ": " + v).join(", ")}).`);
    } catch (e) {
      setMsg("Không xuất được: " + (e && e.message ? e.message : e));
    } finally { setBusy(false); }
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "mes-card",
    style: { padding: 16, marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }
  }, /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim, maxWidth: 560 } },
    /*#__PURE__*/React.createElement("b", { style: { color: COLORS.text } }, "Sao lưu dữ liệu. "),
    "Tải về một tệp JSON chứa toàn bộ đơn hàng, máy móc, nhân sự, phế liệu, chấm công, nhật ký, chứng nhận và tài khoản (không kèm mật khẩu). Nên làm trước mỗi lần nâng cấp.",
    msg ? /*#__PURE__*/React.createElement("div", { style: { marginTop: 6, color: COLORS.green } }, msg) : null),
  /*#__PURE__*/React.createElement(Button, { onClick: run, disabled: busy }, /*#__PURE__*/React.createElement(Download, { size: 14 }), busy ? " Đang xuất..." : " Tải tệp sao lưu"));
}

/* v60 — Thẻ "Đơn đã xóa" (chỉ Admin): xem dấu xóa (ai/lúc nào/lý do/trạng thái máy chủ) và KHÔI PHỤC CÓ KIỂM SOÁT.
   Bắt buộc nhập lý do + qua hộp xác nhận; hệ thống ghi lịch sử khôi phục (tombstoneLog) và nhật ký Audit. */
function DeletedOrdersCard() {
  const dlg = useDialog();
  const [items, setItems] = useState([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const un = amgSnapDedup(window.__db.collection(FS.tombstones), s => setItems(s.docs.map(d => d.data()).filter(t => t && t.status === "deleted" && t.col === "orders").sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))), () => {});
    return () => un && un();
  }, []);
  async function restore(t) {
    if (reason.trim().length < 3) { setMsg("Nhập lý do khôi phục (≥ 3 ký tự) trước."); return; }
    const label = (t.snapshot && (t.snapshot.customer + " · " + (t.snapshot.spec || ""))) || t.id;
    const ok = await dlg.askConfirm(`Khôi phục đơn "${label}" đã bị ${t.deletedBy || "?"} xóa lúc ${t.deletedAt || "?"}?\nLý do khôi phục: ${reason.trim()}\nThao tác được ghi vào lịch sử khôi phục và nhật ký Audit.`, { title: "Khôi phục đơn đã xóa", confirmLabel: "Khôi phục", danger: true });
    if (!ok) return;
    setBusy(t.id); setMsg("");
    try { await window.__db.restoreDeleted(FS.orders, t.id, { reason: reason.trim(), confirmed: true }); setMsg("Đã khôi phục đơn " + label + "."); setReason(""); }
    catch (e) { setMsg("Không khôi phục được: " + (e && e.message ? e.message : e)); }
    finally { setBusy(""); }
  }
  return /*#__PURE__*/React.createElement("div", { className: "mes-card", style: { padding: 16, marginBottom: 24 } },
    /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim, marginBottom: 10 } },
      /*#__PURE__*/React.createElement("b", { style: { color: COLORS.text } }, "Đơn đã xóa (dấu xóa trên máy chủ). "),
      "Đơn đã xóa không tự quay lại từ F5, hàng đợi cũ hay thiết bị khác. Chỉ Admin khôi phục được, có lý do và nhật ký."),
    /*#__PURE__*/React.createElement("input", { className: "mes-input", value: reason, placeholder: "Lý do khôi phục (bắt buộc)", onChange: e => setReason(e.target.value), style: { width: "100%", marginBottom: 10 } }),
    msg ? /*#__PURE__*/React.createElement("div", { style: { marginBottom: 8, fontSize: FZ(13), color: COLORS.green } }, msg) : null,
    items.length === 0 ? /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có đơn nào bị xóa.") :
      items.slice(0, 50).map(t => /*#__PURE__*/React.createElement("div", { key: t.id, style: { display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", padding: "6px 0", borderTop: "1px solid " + COLORS.border, fontSize: FZ(13) } },
        /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, (t.snapshot && t.snapshot.customer) || t.id), " · ", (t.snapshot && t.snapshot.spec) || "", /*#__PURE__*/React.createElement("div", { style: { color: COLORS.textDim } }, "Xóa bởi ", t.deletedBy || "?", " lúc ", t.deletedAt || "?", t.reason ? " — " + t.reason : "", t.serverConfirmedAt ? " · máy chủ đã xác nhận" : "")),
        /*#__PURE__*/React.createElement(Button, { onClick: () => restore(t), disabled: !!busy }, busy === t.id ? "Đang khôi phục..." : "Khôi phục"))));
}
