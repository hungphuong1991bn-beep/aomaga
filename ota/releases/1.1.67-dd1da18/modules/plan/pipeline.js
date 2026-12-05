/* ===================== SẢN XUẤT GỐI ĐẦU & BÀN GIAO BÁN THÀNH PHẨM — GIAO DIỆN (v75) =====================
   Màn hình thứ ba của Kế hoạch sản xuất. Số liệu lấy từ domain/pipeline.js (suy ra, không cộng thêm vào sản lượng đã sản xuất);
   thao tác ghi qua data/handoverdata.js (ghi có điều kiện lên sổ bàn giao của từng đơn). */

const AMG_PL_CSS = `
.pl-wrap{--pl-gap:12px}
.pl-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.pl-kpi{border:1px solid var(--pl-border,#2a2f3a);border-radius:12px;padding:10px 14px;background:var(--pl-card,rgba(255,255,255,.03))}
.pl-kpi b{display:block;font-size:22px;line-height:1.2}
.pl-kpi span{font-size:12px;opacity:.75}
.pl-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:14px}
.pl-card{border:1px solid var(--pl-border,#2a2f3a);border-radius:14px;padding:14px;margin-bottom:14px;background:var(--pl-card,rgba(255,255,255,.03))}
.pl-head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin-bottom:10px}
.pl-stage{display:grid;grid-template-columns:minmax(120px,1.1fr) minmax(160px,2fr) repeat(5,minmax(64px,.7fr)) minmax(120px,1fr);gap:8px;align-items:center;padding:9px 0;border-top:1px solid var(--pl-border,#2a2f3a)}
.pl-stage.pl-th{border-top:0;font-size:11px;text-transform:uppercase;letter-spacing:.04em;opacity:.65;padding:2px 0 6px}
.pl-num{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.pl-bar{display:flex;height:14px;border-radius:7px;overflow:hidden;background:rgba(127,127,127,.22)}
.pl-bar i{display:block;height:100%}
.pl-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;margin:2px 0 10px;opacity:.85}
.pl-legend s{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;text-decoration:none;vertical-align:-1px}
.pl-chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
.pl-warn{font-size:12px;margin-top:4px}
.pl-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.pl-m{display:none}
.pl-slips{width:100%;border-collapse:collapse;font-size:13px}
.pl-slips th,.pl-slips td{padding:8px 6px;border-top:1px solid var(--pl-border,#2a2f3a);text-align:left;vertical-align:top}
.pl-slips th{font-size:11px;text-transform:uppercase;opacity:.65;border-top:0}
.pl-tv{position:fixed;inset:0;z-index:5000;overflow:auto;padding:28px 36px;background:var(--pl-tvbg,#0b0f14);color:var(--pl-tvfg,#f2f4f7)}
.pl-tv .pl-stage{grid-template-columns:200px 1fr repeat(5,110px);font-size:22px}
.pl-tv .pl-bar{height:26px;border-radius:13px}
.pl-tv .pl-th{font-size:14px}
.pl-tv h2{font-size:34px;margin:0 0 6px}
@media (max-width:900px){
  .pl-stage{grid-template-columns:1fr 1fr 1fr;grid-template-areas:"name name st" "bar bar bar" "n1 n2 n3" "n4 n5 act"}
  .pl-stage.pl-th{display:none}
  .pl-m{display:block;font-size:10px;text-transform:uppercase;opacity:.6;text-align:left;font-weight:600}
  .pl-num{text-align:left}
  .pl-stage .pl-acts{grid-column:1/-1;justify-content:flex-start}
  .pl-slips thead{display:none}
  .pl-slips tr{display:block;border-top:1px solid var(--pl-border,#2a2f3a);padding:8px 0}
  .pl-slips td{display:block;border:0;padding:2px 0}
  .pl-tv{padding:16px}
  .pl-tv .pl-stage{grid-template-columns:1fr 1fr;font-size:18px}
}
`;
(function amgPlInjectCss() {
  try { if (typeof document !== "undefined" && !document.getElementById("amg-pl-css")) { const st = document.createElement("style"); st.id = "amg-pl-css"; st.textContent = AMG_PL_CSS; document.head.appendChild(st); } } catch (e) {}
})();

const AMG_PL_STATE = {
  running: { label: "Đang chạy", color: () => COLORS.green },
  paused: { label: "Tạm dừng", color: () => COLORS.amber },
  assigned: { label: "Đã phân máy", color: () => COLORS.blue },
  complete: { label: "Hoàn thành", color: () => COLORS.textDim },
  unassigned: { label: "Chưa phân máy", color: () => COLORS.textFaint }
};
function amgPlColor(name) { return { amber: COLORS.amber, blue: COLORS.blue, green: COLORS.green, red: COLORS.red, faint: COLORS.textFaint }[name] || COLORS.textDim; }
function amgPlChip(text, color) { return rkh("span", { className: "pl-chip", style: { color, background: color + "22", border: `1px solid ${color}55` } }, text); }
const amgPlFmt = n => (n === null || n === undefined ? "—" : fmtNum(n));
function amgPlWhen(iso) { try { return iso ? new Date(iso).toLocaleString("vi-VN", { hour12: false, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"; } catch (e) { return "—"; } }
function amgPlLocalInput(iso) { const d = iso ? new Date(iso) : new Date(); const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }

// Quyền hiển thị nút (cùng quy tắc với tầng ghi: ma trận + phạm vi công đoạn của Tổ trưởng)
function amgPlCan(letter, stageKey) {
  const u = amgTrustedUser(window.__AMG_USER);
  if (!u || u.__disabled) return false;
  if (!amgInStageScope(u, stageKey)) return false;
  return amgIsPower(u) || amgCan(u, letter, "dieuhanh");
}
function amgPlSlipActions(sl) {
  const u = amgTrustedUser(window.__AMG_USER), power = amgIsPower(u), acts = [];
  if (sl.status === "cho_ban_giao" && amgPlCan("s", sl.fromStage)) acts.push("release");
  if (sl.status === "cho_xn" && amgPlCan("c", sl.toStage)) acts.push("confirm", "reject");
  if ((sl.status === "cho_ban_giao" || sl.status === "cho_xn") && amgPlCan("s", sl.fromStage)) acts.push("edit", "cancel");
  if (sl.status === "da_xn" && power) acts.push("edit", "cancel");
  return acts;
}
const AMG_PL_ACT = { release: "Giao", confirm: "Xác nhận nhận", reject: "Từ chối", edit: "Sửa", cancel: "Hủy phiếu" };

/* ---------- Hộp thoại lý do (từ chối / hủy) ---------- */
function PlReasonModal({ title, label, confirmText, onClose, onSubmit }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() { if (busy) return; setBusy(true); setError(""); try { await onSubmit(reason.trim()); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); } }
  return rkh(Modal, { title, onClose, width: 480 },
    rkh(AmgFieldBox, { label }, rkh("input", { className: "mes-input", "data-testid": "pl-reason", value: reason, onChange: e => setReason(e.target.value), placeholder: "Nhập lý do (bắt buộc)", style: amgInputStyle, autoFocus: true })),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng"), rkh(Button, { variant: "primary", disabled: busy || reason.trim().length < 3, onClick: go, "data-testid": "pl-reason-ok" }, busy ? "Đang lưu..." : confirmText)));
}

/* ---------- Lập / sửa phiếu ---------- */
function PlHandoverForm({ order, ledger, runs, machines, stageKey, slip, onClose, onDone }) {
  const editing = !!slip;
  const stages = amgPipelineStages(order, ledger, runs);
  const st = stages.find(s => s.key === stageKey);
  const key = useState(() => amgHoNewId())[0];
  const u = amgTrustedUser(window.__AMG_USER);
  const avail0 = amgHoAvailableFor(order, ledger, runs, stageKey, slip && slip.id);
  const fromMs = amgMachinesForStage(machines, stageKey), toMs = st && st.next ? amgMachinesForStage(machines, st.next) : [];
  const openMachine = st && st.openRuns[0] ? st.openRuns[0].machineId : "";
  const [f, setF] = useState(() => ({
    kgOk: editing ? String(slip.kgOk) : "", kgNg: editing ? String(slip.kgNg || "") : "", fromMachineId: editing ? slip.fromMachineId : openMachine, toMachineId: editing ? slip.toMachineId : "",
    giver: editing ? slip.giver : (u && (u.fullName || u.username)) || "", receiver: editing ? slip.receiver : "", note: editing ? slip.note : "",
    handoverAt: amgPlLocalInput(editing ? slip.handoverAt : null), release: true, reason: ""
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const v = amgHoValidateInput({ fromStage: stageKey, kgOk: f.kgOk, kgNg: f.kgNg }, order, stages);
  const over = !v.errors.kgOk && !v.errors.kgNg && v.total > avail0 + AMG_HO_EPS;
  const needReason = editing && slip.status === "da_xn";
  const blocked = Object.keys(v.errors).length > 0 || over || (needReason && f.reason.trim().length < 3);
  async function submit() {
    if (busy || blocked) return; setBusy(true); setError("");
    try {
      const at = f.handoverAt ? new Date(f.handoverAt).toISOString() : undefined;
      if (editing) { await amgHoEdit(order.id, slip.id, { kgOk: f.kgOk, kgNg: f.kgNg || 0, fromMachineId: f.fromMachineId, toMachineId: f.toMachineId, giver: f.giver, receiver: f.receiver, note: f.note, handoverAt: at }, { reason: f.reason, expectedVersion: slip.version }); onDone("Đã cập nhật phiếu " + slip.id); }
      else { const r = await amgHoCreate({ clientKey: key, orderId: order.id, fromStage: stageKey, kgOk: f.kgOk, kgNg: f.kgNg || 0, fromMachineId: f.fromMachineId, toMachineId: f.toMachineId, giver: f.giver, receiver: f.receiver, note: f.note, handoverAt: at, release: f.release }); onDone(r.duplicate ? "Phiếu đã được ghi nhận trước đó" : "Đã lập phiếu " + r.slip.id); }
      onClose();
    } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  const sel = (k, list, empty) => rkh("select", { className: "mes-input", style: amgInputStyle, value: f[k], onChange: e => set(k, e.target.value) }, rkh("option", { value: "" }, empty), list.map(m => rkh("option", { key: m.id, value: m.id }, amgMachineLabel(m))));
  const num = (k, ph, tid) => rkh("input", { className: "mes-input", inputMode: "decimal", "data-testid": tid, value: f[k], onChange: e => set(k, e.target.value), placeholder: ph, style: amgInputStyle });
  return rkh(Modal, { title: (editing ? "Sửa phiếu " + slip.id : "Phiếu gối đầu") + ` · ${amgStageLabel(stageKey)} → ${st && st.next ? amgStageLabel(st.next) : "—"}`, onClose, width: 600 },
    rkh("div", { style: { fontSize: FZ(13), marginBottom: 10, color: COLORS.textDim } }, `Đơn ${amgOrderLabel(order)} · ${order.spec || ""}`),
    rkh("div", { className: "pl-kpis", style: { gridTemplateColumns: "repeat(3,1fr)" } },
      rkh("div", { className: "pl-kpi" }, rkh("b", null, amgPlFmt(st ? st.produced : 0)), rkh("span", null, "Đã chạy tại máy")),
      rkh("div", { className: "pl-kpi" }, rkh("b", { style: { color: over ? COLORS.red : COLORS.green }, "data-testid": "pl-avail" }, amgPlFmt(Math.max(0, avail0))), rkh("span", null, "Đạt còn khả dụng để chuyển")),
      rkh("div", { className: "pl-kpi" }, rkh("b", null, amgPlFmt(Math.max(0, amgHoR2(avail0 - v.total)))), rkh("span", null, "Còn lại sau phiếu này"))),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 } },
      rkh(AmgFieldBox, { label: "Sản lượng ĐẠT bàn giao (" + amgOrderUnit(order) + ")", error: v.errors.kgOk }, num("kgOk", "0", "pl-kgok")),
      rkh(AmgFieldBox, { label: "Sản lượng NG phát hiện khi giao", error: v.errors.kgNg }, num("kgNg", "0", "pl-kgng")),
      rkh(AmgFieldBox, { label: "Máy giao" }, sel("fromMachineId", fromMs, "— Không chọn —")),
      rkh(AmgFieldBox, { label: "Máy nhận (nếu có)" }, sel("toMachineId", toMs, "— Chưa xác định —")),
      rkh(AmgFieldBox, { label: "Người giao" }, rkh("input", { className: "mes-input", value: f.giver, onChange: e => set("giver", e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Người nhận (dự kiến)" }, rkh("input", { className: "mes-input", value: f.receiver, onChange: e => set("receiver", e.target.value), placeholder: "Người xác nhận sẽ được ghi khi nhận", style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Ngày giờ bàn giao" }, rkh("input", { className: "mes-input", type: "datetime-local", value: f.handoverAt, onChange: e => set("handoverAt", e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Ghi chú" }, rkh("input", { className: "mes-input", value: f.note, onChange: e => set("note", e.target.value), style: amgInputStyle }))),
    over && rkh(AmgNotice, { tone: "err" }, `Không được bàn giao vượt sản lượng đạt còn khả dụng (${Math.max(0, avail0)}).`),
    needReason && rkh(AmgFieldBox, { label: "Lý do sửa phiếu đã xác nhận (bắt buộc, có nhật ký)" }, rkh("input", { className: "mes-input", "data-testid": "pl-edit-reason", value: f.reason, onChange: e => set("reason", e.target.value), style: amgInputStyle })),
    !editing && rkh("label", { style: { display: "flex", gap: 8, alignItems: "center", fontSize: FZ(13), margin: "6px 0 10px", cursor: "pointer" } }, rkh("input", { type: "checkbox", checked: f.release, onChange: e => set("release", e.target.checked) }), "Bàn giao ngay — gửi cho công đoạn nhận xác nhận (bỏ tích = lưu ở trạng thái Chờ bàn giao)"),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng"), rkh(Button, { variant: "primary", disabled: busy || blocked, onClick: submit, "data-testid": "pl-submit" }, busy ? "Đang lưu..." : editing ? "Lưu thay đổi" : f.release ? "Lập & bàn giao" : "Lưu chờ bàn giao")));
}

/* ---------- Danh sách phiếu + thao tác (dùng chung cho chi tiết đơn và tab Phiếu bàn giao) ---------- */
function PlSlipTable({ slips, orders, onAct, showOrder }) {
  const [open, setOpen] = useState(null);
  if (!slips.length) return rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, padding: "10px 0" } }, "Chưa có phiếu bàn giao nào.");
  return rkh("table", { className: "pl-slips", "data-testid": "pl-slips" },
    rkh("thead", null, rkh("tr", null, ["Phiếu", showOrder ? "Đơn / Khách hàng" : null, "Công đoạn", "Đạt / NG (kg)", "Thời điểm · Người giao → nhận", "Trạng thái", ""].filter(x => x !== null).map((h, i) => rkh("th", { key: i }, h)))),
    rkh("tbody", null, slips.map(sl => {
      const m = amgHoStatusMeta(sl.status), acts = amgPlSlipActions(sl), ord = (orders || []).find(o => o.id === sl.orderId);
      return rkh(React.Fragment, { key: sl.id },
        rkh("tr", { "data-slip": sl.id, "data-status": sl.status },
          rkh("td", null, rkh("b", null, "#" + (sl.seq || "?")), rkh("div", { style: { fontSize: 11, opacity: .65 } }, sl.id)),
          showOrder && rkh("td", null, ord ? amgOrderLabel(ord) : (sl.customer || sl.orderId), rkh("div", { style: { fontSize: 11, opacity: .65 } }, sl.spec || "")),
          rkh("td", null, `${amgStageLabel(sl.fromStage)} → ${amgStageLabel(sl.toStage)}`, rkh("div", { style: { fontSize: 11, opacity: .65 } }, [sl.fromMachineId, sl.toMachineId].filter(Boolean).join(" → "))),
          rkh("td", null, rkh("b", null, fmtNum(sl.kgOk)), sl.kgNg ? rkh("span", { style: { color: COLORS.red } }, " / " + fmtNum(sl.kgNg)) : null),
          rkh("td", null, amgPlWhen(sl.handoverAt), rkh("div", { style: { fontSize: 11, opacity: .75 } }, `${sl.giver || "—"} → ${sl.receiver || "—"}`), sl.note ? rkh("div", { style: { fontSize: 11, opacity: .75 } }, "📝 " + sl.note) : null,
            (sl.rejectReason || sl.cancelReason) ? rkh("div", { style: { fontSize: 11, color: COLORS.red } }, "Lý do: " + (sl.rejectReason || sl.cancelReason)) : null),
          rkh("td", null, amgPlChip(m.label, amgPlColor(m.color))),
          rkh("td", null, rkh("div", { className: "pl-acts" },
            acts.map(a => rkh(Button, { key: a, "data-act": a, variant: a === "confirm" || a === "release" ? "primary" : undefined, onClick: () => onAct(a, sl) }, AMG_PL_ACT[a])),
            rkh(Button, { onClick: () => setOpen(open === sl.id ? null : sl.id), "data-act": "history" }, open === sl.id ? "Ẩn nhật ký" : "Nhật ký")))),
        open === sl.id && rkh("tr", null, rkh("td", { colSpan: showOrder ? 7 : 6 }, rkh("div", { style: { fontSize: 12, padding: "4px 0 8px" } }, (sl.history || []).slice().reverse().map((h, i) => rkh("div", { key: i }, `${amgPlWhen(h.at)} · ${h.by || "—"} · ${h.detail}`))))));
    })));
}

/* ---------- Hành động trên phiếu (xử lý chung) ---------- */
function usePlActions(orders, runs, machines, ledgerOf, notify) {
  const { showAlert } = useDialog();
  const [dlg, setDlg] = useState(null);
  async function guard(fn, ok) { try { const r = await fn(); notify(r && r.duplicate ? "Thao tác đã được ghi nhận trước đó" : ok); } catch (e) { await showAlert(e.message || String(e), { title: e.code === "version-conflict" ? "Phiếu đã thay đổi" : "Không thực hiện được" }); } }
  function onAct(a, sl) {
    const order = orders.find(o => o.id === sl.orderId);
    if (a === "release") return guard(() => amgHoTransition(sl.orderId, sl.id, "cho_xn", { expectedVersion: sl.version }), "Đã giao phiếu, chờ công đoạn nhận xác nhận");
    if (a === "confirm") return guard(() => amgHoTransition(sl.orderId, sl.id, "da_xn", { expectedVersion: sl.version }), `Đã xác nhận nhận ${fmtNum(sl.kgOk)} kg`);
    if (a === "reject") return setDlg({ kind: "reject", sl });
    if (a === "cancel") return setDlg({ kind: "cancel", sl });
    if (a === "edit" && order) return setDlg({ kind: "edit", sl, order });
  }
  const view = dlg && rkh(React.Fragment, null,
    dlg.kind === "reject" && rkh(PlReasonModal, { title: "Từ chối nhận · " + dlg.sl.id, label: "Lý do từ chối nhận (bắt buộc)", confirmText: "Từ chối nhận", onClose: () => setDlg(null), onSubmit: async why => { const r = await amgHoTransition(dlg.sl.orderId, dlg.sl.id, "tu_choi", { reason: why, expectedVersion: dlg.sl.version }); notify("Đã từ chối nhận phiếu " + dlg.sl.id); return r; } }),
    dlg.kind === "cancel" && rkh(PlReasonModal, { title: "Hủy phiếu · " + dlg.sl.id, label: dlg.sl.status === "da_xn" ? "Lý do hủy phiếu ĐÃ XÁC NHẬN (bắt buộc, có nhật ký)" : "Lý do hủy phiếu (bắt buộc)", confirmText: "Hủy phiếu", onClose: () => setDlg(null), onSubmit: async why => { const r = await amgHoTransition(dlg.sl.orderId, dlg.sl.id, "huy", { reason: why, expectedVersion: dlg.sl.version }); notify("Đã hủy phiếu " + dlg.sl.id); return r; } }),
    dlg.kind === "edit" && rkh(PlHandoverForm, { order: dlg.order, ledger: ledgerOf(dlg.order.id), runs, machines, stageKey: dlg.sl.fromStage, slip: dlg.sl, onClose: () => setDlg(null), onDone: notify }));
  return { onAct, view };
}

/* ---------- Chi tiết gối đầu của một đơn ---------- */
function PlOrderDetail({ order, ledger, runs, machines, orders, onClose, notify, ledgerOf }) {
  const { showAlert } = useDialog();
  const stages = amgPipelineStages(order, ledger, runs);
  const slips = amgHoSlips(ledger).slice().sort((a, b) => (b.seq || 0) - (a.seq || 0));
  const { onAct, view } = usePlActions(orders, runs, machines, ledgerOf, notify);
  const [modeDlg, setModeDlg] = useState(false);
  const mode = amgHoMode(order, ledger);
  const power = amgIsPower(amgTrustedUser(window.__AMG_USER));
  return rkh(Modal, { title: `Lịch sử gối đầu · ${amgOrderLabel(order)}`, onClose, width: 980 },
    rkh("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10 } },
      amgPlChip(mode ? "Kiểm soát bàn giao: BẬT" : "Kiểm soát bàn giao: TẮT (đơn cũ)", mode ? COLORS.green : COLORS.textFaint),
      rkh("span", { style: { fontSize: FZ(12), color: COLORS.textDim } }, mode ? "Công đoạn sau chỉ chạy tối đa lượng đã xác nhận nhận." : "Chạy theo quy tắc cũ (không vượt sản lượng công đoạn trước)."),
      power && rkh(Button, { onClick: () => setModeDlg(true), "data-testid": "pl-mode" }, mode ? "Tắt kiểm soát" : "Bật kiểm soát")),
    rkh("div", { className: "pl-stage pl-th" }, ["Công đoạn", "Tiến độ", "Đã nhận", "Đã chạy", "Đã chuyển", "Chờ nhận/giao", "NG", ""].map((h, i) => rkh("div", { key: i, className: i > 1 && i < 7 ? "pl-num" : "" }, h))),
    stages.map(st => rkh("div", { key: st.key, className: "pl-stage" },
      rkh("b", null, st.label), rkh(PlBar, { st }),
      rkh("div", { className: "pl-num" }, amgPlFmt(st.received)), rkh("div", { className: "pl-num" }, amgPlFmt(st.produced)), rkh("div", { className: "pl-num" }, amgPlFmt(st.outConfirmed)),
      rkh("div", { className: "pl-num" }, amgPlFmt(amgHoR2(st.outPending + st.outWaiting))), rkh("div", { className: "pl-num" }, amgPlFmt(amgHoR2(st.ngMachine + st.ngSlip))), rkh("div", null))),
    rkh("div", { style: { fontWeight: 800, margin: "14px 0 6px" } }, `Phiếu bàn giao (${slips.length})`),
    rkh(PlSlipTable, { slips, orders, onAct }),
    view,
    modeDlg && rkh(PlReasonModal, { title: (mode ? "Tắt" : "Bật") + " kiểm soát bàn giao", label: mode ? "Lý do tắt (bắt buộc)" : "Lý do bật (bắt buộc)", confirmText: mode ? "Tắt kiểm soát" : "Bật kiểm soát", onClose: () => setModeDlg(false), onSubmit: async why => { await amgHoSetMode(order.id, !mode, why); notify((mode ? "Đã tắt" : "Đã bật") + " kiểm soát bàn giao"); } }));
}

/* ---------- Thanh tiến độ phân đoạn ---------- */
function PlBar({ st }) {
  const T = st.target || Math.max(st.produced, st.inputBase || 0, 1);
  const w = n => Math.max(0, Math.min(100, (n / T) * 100)) + "%";
  const atStage = Math.max(0, amgHoR2(st.produced - st.outConfirmed - st.outWaiting - st.outPending - st.ngSlip));
  return rkh("div", { title: `Đã chuyển ${st.outConfirmed} · chờ nhận ${st.outWaiting} · chờ giao ${st.outPending} · còn tại công đoạn ${atStage} / ${amgPlFmt(T)}` },
    rkh("div", { className: "pl-bar" },
      rkh("i", { style: { width: w(st.outConfirmed), background: COLORS.green } }),
      rkh("i", { style: { width: w(st.outWaiting), background: COLORS.blue } }),
      rkh("i", { style: { width: w(st.outPending), background: COLORS.amber } }),
      rkh("i", { style: { width: w(atStage), background: COLORS.copper } })),
    rkh("div", { style: { fontSize: 11, opacity: .7, marginTop: 2 } }, `${amgPlFmt(st.produced)} / ${amgPlFmt(T)}`));
}

/* ---------- Hàng một công đoạn của một đơn ---------- */
function PlStageRow({ order, st, onHandover, onConfirmIn, tv }) {
  const sm = AMG_PL_STATE[st.state] || AMG_PL_STATE.unassigned;
  const canH = !!st.next && st.available > AMG_HO_EPS && amgPlCan("t", st.key) && order.status !== "completed";
  const canC = st.inWaiting > AMG_HO_EPS && amgPlCan("c", st.key);
  const lbl = t => rkh("span", { className: "pl-m" }, t);
  return rkh("div", { className: "pl-stage", "data-stage": st.key, "data-order": order.id },
    rkh("div", { style: { gridArea: "name" } }, rkh("b", null, st.label), rkh("div", { style: { fontSize: 11, opacity: .65 } }, st.machines.length ? "Máy " + st.machines.join(", ") : "Chưa có máy")),
    rkh("div", { style: { gridArea: "bar" } }, rkh(PlBar, { st })),
    rkh("div", { className: "pl-num", style: { gridArea: "n1" } }, lbl("Đã nhận"), amgPlFmt(st.received)),
    rkh("div", { className: "pl-num", style: { gridArea: "n2" } }, lbl("Đã chạy"), amgPlFmt(st.produced)),
    rkh("div", { className: "pl-num", style: { gridArea: "n3" } }, lbl("Đã chuyển"), amgPlFmt(st.outConfirmed)),
    rkh("div", { className: "pl-num", style: { gridArea: "n4" } }, lbl("Chờ nhận"), amgPlFmt(amgHoR2(st.outWaiting + st.outPending))),
    rkh("div", { className: "pl-num", style: { gridArea: "n5" } }, lbl("Còn lại tại máy"), amgPlFmt(st.remainToRun)),
    rkh("div", { style: { gridArea: "st" } }, amgPlChip(sm.label, sm.color()),
      st.warnings.map(wn => rkh("div", { key: wn.code, className: "pl-warn", "data-warn": wn.code, style: { color: wn.level === "err" ? COLORS.red : wn.level === "warn" ? COLORS.amber : COLORS.blue } }, (wn.level === "info" ? "ℹ " : "⚠ ") + wn.text))),
    !tv && rkh("div", { className: "pl-acts", style: { gridArea: "act" } },
      canH && rkh(Button, { onClick: () => onHandover(st.key), "data-act": "handover", "data-stage": st.key }, "Lập phiếu (" + amgPlFmt(st.available) + ")"),
      canC && rkh(Button, { variant: "primary", onClick: () => onConfirmIn(st), "data-act": "confirm-in", "data-stage": st.key }, "Nhận (" + amgPlFmt(st.inWaiting) + ")")));
}

/* ---------- Màn hình TV ---------- */
function PlTV({ cards, onClose }) {
  useEffect(() => { const h = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  return rkh("div", { className: "pl-tv", "data-testid": "pl-tv" },
    rkh("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, rkh("h2", null, "Sản xuất gối đầu"), rkh(Button, { onClick: onClose }, "Thoát (Esc)")),
    cards.length === 0 && rkh("div", { style: { fontSize: 24, opacity: .7 } }, "Không có đơn đang chạy gối đầu."),
    cards.map(c => rkh("div", { key: c.order.id, style: { marginBottom: 26 } },
      rkh("div", { style: { fontSize: 26, fontWeight: 800, marginBottom: 6 } }, `${amgOrderLabel(c.order)} · ${amgPlFmt(c.order.quantity)} ${amgOrderUnit(c.order)}`),
      c.stages.map(st => rkh(PlStageRow, { key: st.key, order: c.order, st, tv: true })))));
}

/* ---------- Màn hình chính ---------- */
function PipelineScreen({ orders, machines, runs, handovers, currentUser }) {
  const [view, setView] = useState("orders");
  const [f, setF] = useState({ q: "", customer: "", stage: "", machine: "", status: "" });
  const [dlg, setDlg] = useState(null);
  const [tv, setTv] = useState(false);
  const [msg, setMsg] = useState(null);
  const timer = React.useRef(null);
  const notify = m => { if (timer.current) clearTimeout(timer.current); setMsg(m); timer.current = setTimeout(() => setMsg(null), 6000); };
  const { showAlert } = useDialog();
  const ledgerOf = id => (handovers || []).find(l => l.orderId === id || l.id === id) || null;
  const { onAct, view: actView } = usePlActions(orders, runs, machines, ledgerOf, notify);
  const cards = useMemo(() => orders.filter(o => amgIsActiveOrder(o) && amgIsFlowOrder(o)).map(o => ({ order: o, ledger: ledgerOf(o.id), stages: amgPipelineStages(o, ledgerOf(o.id), runs) })), [orders, runs, handovers]);
  const customers = useMemo(() => [...new Set(cards.map(c => c.order.customer).filter(Boolean))].sort(), [cards]);
  const routeStages = useMemo(() => { const s = []; cards.forEach(c => c.stages.forEach(st => { if (s.indexOf(st.key) < 0) s.push(st.key); })); return s; }, [cards]);
  const q = amgSearchNorm(f.q);
  const match = (c, st) => {
    if (f.stage && st.key !== f.stage) return false;
    if (f.machine && st.machines.indexOf(f.machine) < 0) return false;
    if (f.status) {
      if (f.status === "warn" ? !st.warnings.some(w => w.level !== "info") : f.status === "waiting" ? st.inWaiting + st.inPending <= AMG_HO_EPS : st.state !== f.status) return false;
    }
    return true;
  };
  const shown = cards.map(c => ({ c, stages: c.stages.filter(st => match(c, st)) })).filter(x => x.stages.length > 0 &&
    (!f.customer || x.c.order.customer === f.customer) && (!q || amgSearchNorm([x.c.order.customer, x.c.order.spec, x.c.order.id, amgOrderLabel(x.c.order)].join(" ")).includes(q)));
  const running = cards.reduce((n, c) => n + c.stages.filter(st => st.state === "running").length, 0);
  const parallelOrders = cards.filter(c => c.stages.filter(st => st.state === "running").length >= 2).length;
  const waiting = cards.reduce((n, c) => n + c.stages.reduce((m, st) => m + (st.inWaiting > AMG_HO_EPS ? 1 : 0), 0), 0);
  const warns = cards.reduce((n, c) => n + c.stages.reduce((m, st) => m + st.warnings.filter(w => w.level !== "info").length, 0), 0);
  const slips = useMemo(() => amgHoFlatten(handovers), [handovers]);
  const [sf, setSf] = useState({ status: "", q: "" });
  const slipRows = slips.filter(s => (!sf.status || s.status === sf.status) && (!sf.q || amgSearchNorm([s.id, s.customer, s.spec, s.giver, s.receiver, s.fromMachineId, s.toMachineId].join(" ")).includes(amgSearchNorm(sf.q))));
  const input = { className: "mes-input", style: amgInputStyle };
  const setFv = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const confirmIn = async st => {
    // xác nhận nhanh các phiếu đang chờ công đoạn này nhận
    const mine = amgHoFlatten(handovers).filter(s => s.status === "cho_xn" && s.toStage === st.key && s.orderId === (dlg && dlg.orderId || s.orderId));
    setView("slips"); setSf({ status: "cho_xn", q: "" });
  };
  const detailCard = dlg && dlg.kind === "detail" ? cards.find(c => c.order.id === dlg.orderId) : null;
  const formCard = dlg && dlg.kind === "form" ? cards.find(c => c.order.id === dlg.orderId) : null;
  return rkh("div", { className: "pl-wrap", "data-testid": "pipeline" },
    msg && rkh("div", { className: "mes-fade-in", style: { position: "fixed", top: 70, right: 24, zIndex: 4000, maxWidth: 420, padding: "12px 16px", borderRadius: 10, fontSize: FZ(14), fontWeight: 600, color: "#fff", background: COLORS.green, boxShadow: "0 6px 20px rgba(0,0,0,.3)" } }, msg),
    rkh("div", { className: "pl-kpis" },
      [[cards.length, "Đơn đang gối đầu"], [running, "Công đoạn đang chạy"], [parallelOrders, "Đơn chạy ≥ 2 công đoạn cùng lúc"], [waiting, "Công đoạn có phiếu chờ nhận"], [warns, "Cảnh báo"]].map(([n, l]) => rkh("div", { key: l, className: "pl-kpi" }, rkh("b", null, n), rkh("span", null, l)))),
    rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 } },
      [["orders", "Tiến độ theo đơn"], ["slips", `Phiếu bàn giao (${slips.length})`]].map(([k, l]) => rkh(Button, { key: k, variant: view === k ? "primary" : undefined, onClick: () => setView(k), "data-testid": "pl-view-" + k }, l)),
      rkh("div", { style: { flex: 1 } }), rkh(Button, { onClick: () => setTv(true), "data-testid": "pl-tv-btn" }, "📺 Chế độ TV")),
    view === "orders" && rkh(React.Fragment, null,
      rkh("div", { className: "pl-filters" },
        rkh("input", Object.assign({ placeholder: "Tìm đơn / khách hàng / quy cách", value: f.q, onChange: e => setFv("q", e.target.value), "data-testid": "pl-q" }, input)),
        rkh("select", Object.assign({ value: f.customer, onChange: e => setFv("customer", e.target.value), "data-testid": "pl-customer" }, input), rkh("option", { value: "" }, "Mọi khách hàng"), customers.map(c => rkh("option", { key: c, value: c }, c))),
        rkh("select", Object.assign({ value: f.stage, onChange: e => setFv("stage", e.target.value), "data-testid": "pl-stage" }, input), rkh("option", { value: "" }, "Mọi công đoạn"), routeStages.map(k => rkh("option", { key: k, value: k }, amgStageLabel(k)))),
        rkh("select", Object.assign({ value: f.machine, onChange: e => setFv("machine", e.target.value), "data-testid": "pl-machine" }, input), rkh("option", { value: "" }, "Mọi máy"), machines.filter(m => amgMachineStage(m)).map(m => rkh("option", { key: m.id, value: m.id }, amgMachineLabel(m)))),
        rkh("select", Object.assign({ value: f.status, onChange: e => setFv("status", e.target.value), "data-testid": "pl-status" }, input), rkh("option", { value: "" }, "Mọi trạng thái"), rkh("option", { value: "running" }, "Đang chạy"), rkh("option", { value: "paused" }, "Tạm dừng"), rkh("option", { value: "assigned" }, "Đã phân máy"), rkh("option", { value: "unassigned" }, "Chưa phân máy"), rkh("option", { value: "complete" }, "Hoàn thành"), rkh("option", { value: "waiting" }, "Có phiếu chờ nhận"), rkh("option", { value: "warn" }, "Có cảnh báo"))),
      rkh("div", { className: "pl-legend" }, [[COLORS.green, "Đã chuyển & được nhận"], [COLORS.blue, "Đang chờ nhận"], [COLORS.amber, "Chờ bàn giao"], [COLORS.copper, "Còn tại công đoạn"]].map(([c, t]) => rkh("span", { key: t }, rkh("s", { style: { background: c } }), t))),
      shown.length === 0 && rkh("div", { style: { padding: 24, textAlign: "center", color: COLORS.textDim } }, cards.length === 0 ? "Chưa có đơn nào đã xác nhận quy trình đang sản xuất." : "Không có đơn/công đoạn phù hợp bộ lọc."),
      shown.map(({ c, stages }) => rkh("div", { key: c.order.id, className: "pl-card", "data-order-card": c.order.id },
        rkh("div", { className: "pl-head" },
          rkh("div", null, rkh("div", { style: { fontWeight: 800, fontSize: FZ(16) } }, `${amgOrderLabel(c.order)} — ${amgPlFmt(c.order.quantity)} ${amgOrderUnit(c.order).toUpperCase()}`), rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim } }, [c.order.spec, c.order.dueDate ? "Giao " + c.order.dueDate : ""].filter(Boolean).join(" · "))),
          rkh("div", { style: { display: "flex", gap: 8, alignItems: "center" } }, amgPlChip(c.stages[0] && c.stages[0].mode ? "Kiểm soát bàn giao" : "Đơn cũ", c.stages[0] && c.stages[0].mode ? COLORS.green : COLORS.textFaint), rkh(Button, { onClick: () => setDlg({ kind: "detail", orderId: c.order.id }), "data-act": "detail" }, "Lịch sử gối đầu"))),
        rkh("div", { className: "pl-stage pl-th" }, ["Công đoạn", "Tiến độ", "Đã nhận", "Đã chạy", "Đã chuyển", "Chờ nhận", "Còn lại tại máy", "Trạng thái"].map((h, i) => rkh("div", { key: i, className: i > 1 && i < 7 ? "pl-num" : "" }, h))),
        stages.map(st => rkh(PlStageRow, { key: st.key, order: c.order, st, onHandover: key => setDlg({ kind: "form", orderId: c.order.id, stageKey: key }), onConfirmIn: confirmIn }))))),
    view === "slips" && rkh(React.Fragment, null,
      rkh("div", { className: "pl-filters" },
        rkh("input", Object.assign({ placeholder: "Tìm mã phiếu / khách hàng / người giao…", value: sf.q, onChange: e => setSf(x => Object.assign({}, x, { q: e.target.value })) }, input)),
        rkh("select", Object.assign({ value: sf.status, onChange: e => setSf(x => Object.assign({}, x, { status: e.target.value })), "data-testid": "pl-slip-status" }, input), rkh("option", { value: "" }, "Mọi trạng thái"), Object.keys(AMG_HO_STATUS).map(k => rkh("option", { key: k, value: k }, AMG_HO_STATUS[k].label)))),
      rkh("div", { className: "pl-card" }, rkh(PlSlipTable, { slips: slipRows, orders, onAct, showOrder: true }))),
    dlg && dlg.kind === "form" && formCard && rkh(PlHandoverForm, { order: formCard.order, ledger: formCard.ledger, runs, machines, stageKey: dlg.stageKey, onClose: () => setDlg(null), onDone: notify }),
    dlg && dlg.kind === "detail" && detailCard && rkh(PlOrderDetail, { order: detailCard.order, ledger: detailCard.ledger, runs, machines, orders, onClose: () => setDlg(null), notify, ledgerOf }),
    actView,
    tv && rkh(PlTV, { cards: cards.filter(c => c.stages.some(st => st.state === "running" || st.state === "paused" || st.state === "assigned")), onClose: () => setTv(false) }));
}
