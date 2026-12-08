/* ===================== GIAO DIỆN NHIỀU MÁY / NHIỀU MÃ HÀNG (v81) =====================
   1) MultiAssignModal   : một đơn/mã hàng → nhiều máy Kéo tinh / Kéo siêu tinh (chọn nhiều máy, chia đều hoặc nhập tay từng máy).
   2) StageMachinesModal : bảng các máy của MỘT công đoạn của đơn — phân công / thực tế / còn lại theo kế hoạch máy / vượt đơn; ô nhập sản lượng riêng từng máy.
   3) AdjustRunModal     : điều chỉnh sản lượng chưa thực hiện của máy (có lý do + lịch sử).
   4) AnnealScreen       : Ủ nhiệt — một máy, một mẻ, nhiều mã hàng (lập mẻ, thêm/xóa mã, bắt đầu, tạm dừng, kết thúc, lịch sử).
   Nghiệp vụ nằm ở domain/multimachine.js, data/flowdata.js (amgFlowAssignMulti) và data/annealdata.js; file này chỉ hiển thị + gọi hàm đó.
   Bố cục: bảng ở màn rộng, tự chuyển thành thẻ (mỗi ô có nhãn) khi hẹp — không dùng position:absolute/transform:scale. */

const AMG_MM_CSS = `
.mm-wrap{display:flex;flex-direction:column;gap:12px}
.mm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.mm-kpi{padding:10px 12px;border-radius:10px;border:1px solid var(--mm-bd,#3334);border-left:5px solid var(--mm-c,#888);background:var(--mm-bg,transparent);min-width:0}
.mm-kpi-l{font-size:12px;font-weight:700;opacity:.75;text-transform:uppercase;letter-spacing:.03em}
.mm-kpi-v{font-size:24px;font-weight:800;line-height:1.15;word-break:break-word}
.mm-kpi-s{font-size:12px;opacity:.7}
.mm-hdr,.mm-row{display:grid;grid-template-columns:var(--mm-cols);gap:8px;align-items:center;padding:8px 10px}
.mm-hdr{font-size:12px;font-weight:800;text-transform:uppercase;opacity:.7;border-bottom:2px solid var(--mm-bd,#3334)}
.mm-row{border-bottom:1px solid var(--mm-bd,#3334);border-left:4px solid var(--mm-c,transparent)}
.mm-c{min-width:0;overflow-wrap:anywhere}
.mm-num{text-align:right;font-variant-numeric:tabular-nums}
.mm-in{width:100%;min-width:0;box-sizing:border-box}
.mm-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.mm-over{color:#E8870E;font-weight:800}
.mm-grid-m{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}
.mm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:12px}
@media (max-width:820px){
  .mm-hdr{display:none}
  .mm-row{grid-template-columns:1fr 1fr;border:1px solid var(--mm-bd,#3334);border-left:5px solid var(--mm-c,#888);border-radius:10px;margin-bottom:8px}
  .mm-row .mm-c[data-l]::before{content:attr(data-l);display:block;font-size:11px;font-weight:700;opacity:.65;text-transform:uppercase}
  .mm-row .mm-c.mm-full{grid-column:1 / -1}
  .mm-num{text-align:left}
  .mm-act{justify-content:flex-start}
}
@media (max-width:480px){ .mm-row{grid-template-columns:1fr} }
`;
function amgMmEnsureCss() {
  try { if (typeof document !== "undefined" && !document.getElementById("amg-mm-css")) { const s = document.createElement("style"); s.id = "amg-mm-css"; s.textContent = AMG_MM_CSS; document.head.appendChild(s); } } catch (e) {}
}
function MmKpi({ label, value, sub, color, warn }) {
  const c = warn ? COLORS.orange : color || COLORS.blue;
  return rkh("div", { className: "mm-kpi", "data-kpi": label, style: { "--mm-c": c, "--mm-bd": COLORS.border, "--mm-bg": warn ? `${c}14` : COLORS.bgPanel } },
    rkh("div", { className: "mm-kpi-l", style: { color: COLORS.textDim } }, label),
    rkh("div", { className: "mm-kpi-v mes-mono", style: { color: warn ? c : COLORS.text } }, value),
    sub && rkh("div", { className: "mm-kpi-s", style: { color: COLORS.textFaint } }, sub));
}
const amgMmNum = v => (v === "" || v === null || v === undefined ? NaN : typeof v === "number" ? v : amgParseQty(v));
const amgMmDtLocal = iso => { if (!iso) return ""; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const amgMmDtIso = v => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };

/* ---------- Dải tổng hợp 4 loại sản lượng của một công đoạn ---------- */
function MmSummaryStrip({ sum, unit }) {
  const u = unit || "kg";
  return rkh("div", { className: "mm-kpis", "data-testid": "mm-summary" },
    MmKpi({ label: "Sản lượng đặt hàng", value: sum.ordered === null ? "—" : `${fmtNum(sum.ordered)} ${u}`, color: COLORS.blue }),
    MmKpi({ label: "Sản lượng phân công", value: `${fmtNum(sum.assigned)} ${u}`, sub: sum.machineCount ? `${sum.machineCount} máy` : "", color: COLORS.violet }),
    MmKpi({ label: "Sản lượng thực tế", value: `${fmtNum(sum.actual)} ${u}`, sub: "tổng các máy (không cộng trùng)", color: COLORS.green }),
    MmKpi({ label: "Còn lại theo kế hoạch máy", value: `${fmtNum(sum.remainPlan)} ${u}`, color: COLORS.textDim }),
    sum.over > 0 ? MmKpi({ label: "Vượt đơn hàng", value: `+${fmtNum(sum.over)} ${u}`, sub: "cảnh báo — vẫn lưu đầy đủ", warn: true }) : null);
}

/* ===================== 1) PHÂN MỘT MÃ HÀNG CHO NHIỀU MÁY ===================== */
function MultiAssignModal({ order, stageKey, orders, machines, runs, staff, onClose, onDone }) {
  amgMmEnsureCss();
  const keys = useRef({});
  const keyOf = id => (keys.current[id] = keys.current[id] || amgNewKey("RUN"));
  const unit = amgOrderUnit(order), info = amgStageInfo(order, runs, stageKey);
  const sum = amgStageOutputSummary(order, runs, stageKey, null);
  const stageMachines = useMemo(() => amgMachinesForStage(machines, stageKey), [machines, stageKey]);
  const types = amgStageMachineTypes(stageKey);
  const defTotal = info.remain === null ? 0 : Math.max(0, amgMmR2(info.remain - info.plannedOpen));
  const [sel, setSel] = useState([]);               // [{ machineId, qty, operator }]
  const [total, setTotal] = useState(defTotal ? String(defTotal) : "");
  const [shift, setShift] = useState(amgCurrentShift().label);
  const [operator, setOperator] = useState("");
  const [note, setNote] = useState("");
  const [startNow, setStartNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const has = id => sel.some(s => s.machineId === id);
  const toggle = id => setSel(cur => (cur.some(s => s.machineId === id) ? cur.filter(s => s.machineId !== id) : cur.concat([{ machineId: id, qty: "", operator: "" }])));
  const setRow = (id, patch) => setSel(cur => cur.map(s => (s.machineId === id ? Object.assign({}, s, patch) : s)));
  const splitEven = () => { const t = amgMmNum(total); if (!Number.isFinite(t) || t <= 0 || !sel.length) return; const parts = amgSplitEven(t, sel.length); setSel(cur => cur.map((s, i) => Object.assign({}, s, { qty: String(parts[i]) }))); };
  const selectAllFree = () => setSel(stageMachines.filter(m => amgMachineAssignable(m, stageKey, runs).ok).map(m => ({ machineId: m.id, qty: "", operator: "" })));
  const sumQty = amgMmR2(sel.reduce((s, r) => s + (Number.isFinite(amgMmNum(r.qty)) ? amgMmNum(r.qty) : 0), 0));
  const problems = [];
  const stCk = amgStageAssignable(order, stageKey); if (!stCk.ok) problems.push(stCk.reason);
  if (!sel.length) problems.push("Chọn ít nhất một máy");
  sel.forEach(r => {
    const q = amgMmNum(r.qty);
    if (!Number.isFinite(q) || q <= 0) problems.push(`Máy ${r.machineId}: nhập sản lượng phân công lớn hơn 0`);
    if (!(r.operator || operator).trim()) problems.push(`Máy ${r.machineId}: nhập người vận hành`);
  });
  const warns = [];
  if (sel.length && info.remain !== null && sumQty > 0) {
    const need = Math.max(0, info.remain - info.plannedOpen);
    if (sumQty > need + 1e-9) warns.push(`Tổng phân công thêm ${fmtNum(sumQty)} ${unit} lớn hơn phần còn lại chưa phân (${fmtNum(need)} ${unit}). Vẫn được phép — sản lượng thực tế có thể vượt đơn hàng.`);
    else if (sumQty < need - 1e-9) warns.push(`Mới phân ${fmtNum(sumQty)} / ${fmtNum(need)} ${unit} phần còn lại — còn ${fmtNum(amgMmR2(need - sumQty))} ${unit} chưa giao máy nào.`);
  }
  async function submit() {
    if (busy || problems.length) return;
    setBusy(true); setError("");
    try {
      const res = await amgFlowAssignMulti({ orderId: order.id, stageKey, shift, team: amgTeamOfStage(stageKey), note, startNow, operator, splitGroup: amgNewKey("SG"),
        items: sel.map(r => ({ runId: keyOf(r.machineId), machineId: r.machineId, plannedQuantity: r.qty, operator: r.operator || operator, knownMachineRunIds: amgOpenRunsOfMachine(runs, r.machineId).map(x => x.id) })) });
      onDone(res.duplicate ? "Các lệnh này đã được ghi nhận trước đó" : `Đã phân ${amgOrderLabel(order)} cho ${res.runs.length} máy (${res.runs.map(r => r.machineId).join(", ")})${startNow ? " và bắt đầu chạy" : ""}`);
      onClose();
    } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  const stageColor = amgStageColor(stageKey);
  return rkh(Modal, { title: `Phân nhiều máy · ${amgStageLabel(stageKey)} · ${amgOrderLabel(order)}`, onClose, width: 900 },
    rkh("div", { className: "mm-wrap" },
      amgSummaryRows(order, [["Quy trình", amgOrderRoute(order).map(amgStageLabel).join(" → ")], ["Ngày giao", order.deliveryDate ? amgFmtDate(order.deliveryDate) : "—"]]),
      rkh(MmSummaryStrip, { sum, unit }),
      rkh(AmgNotice, { tone: "info" }, "Một mã hàng có thể chạy song song trên nhiều máy. Mỗi máy là một lệnh riêng (ID riêng), không tạo đơn mới. Sản lượng thực tế từng máy được phép vượt kế hoạch và vượt đơn hàng — hệ thống chỉ cảnh báo."),
      rkh(AmgFieldBox, { label: `Chọn máy — nhóm ${amgStageLabel(stageKey)} (${stageMachines.length} máy) · đã chọn ${sel.length}`, hint: "Bấm để chọn/bỏ chọn. Máy hỏng, bảo trì hoặc đang giữ lệnh khác bị khóa." },
        rkh("div", { style: { display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" } }, rkh(Button, { size: "sm", onClick: selectAllFree }, "Chọn mọi máy đang trống"), rkh(Button, { size: "sm", variant: "ghost", onClick: () => setSel([]) }, "Bỏ chọn hết")),
        rkh("div", { style: { maxHeight: 240, overflowY: "auto", padding: 10, border: `1px solid ${COLORS.border}`, borderRadius: 10, background: COLORS.bgInset } },
          types.map(t => { const list = stageMachines.filter(m => m.typeKey === t.key); if (!list.length) return null;
            return rkh("div", { key: t.key, style: { marginBottom: 10 } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 800, color: t.color, marginBottom: 6 } }, `${t.label} (${t.prefix}) · ${list.length} máy`),
              rkh("div", { className: "mm-grid-m" }, list.map(m => { const ck = amgMachineAssignable(m, stageKey, runs), on = has(m.id); const c = !ck.ok ? (m.status === "broken" ? COLORS.red : m.status === "maintenance" ? COLORS.violet : COLORS.amber) : t.color;
                return rkh("button", { key: m.id, type: "button", "data-machine": m.id, disabled: !ck.ok, title: ck.ok ? `${m.id} — sẵn sàng` : ck.reason, "aria-pressed": on, onClick: () => toggle(m.id), style: { padding: "7px 4px", borderRadius: 8, fontSize: FZ(12), fontWeight: 700, fontFamily: FONT_MONO, cursor: ck.ok ? "pointer" : "not-allowed", border: `2px solid ${on ? c : `${c}55`}`, background: on ? c : `${c}12`, color: on ? "#fff" : ck.ok ? COLORS.text : COLORS.textFaint, opacity: ck.ok ? 1 : 0.6, textDecoration: ck.ok ? "none" : "line-through" } }, (on ? "✓ " : "") + m.id); })));
          }))),
      sel.length > 0 && rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden" } },
        rkh("div", { style: { display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", padding: 10, borderBottom: `1px solid ${COLORS.border}` } },
          rkh("div", { style: { flex: "1 1 180px" } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 4 } }, `Tổng cần phân (${unit})`), rkh("input", { className: "mes-input mm-in", "data-testid": "mm-total", inputMode: "decimal", value: total, onChange: e => setTotal(e.target.value), placeholder: "VD 10000" })),
          rkh(Button, { variant: "primary", "data-testid": "mm-split", onClick: splitEven, disabled: !sel.length }, `Chia đều cho ${sel.length} máy`),
          defTotal > 0 && rkh(Button, { size: "sm", variant: "ghost", onClick: () => setTotal(String(defTotal)) }, `Dùng phần còn lại (${fmtNum(defTotal)})`)),
        rkh("div", { style: { "--mm-cols": "minmax(70px,.6fr) minmax(110px,1fr) minmax(140px,1.4fr) 50px", "--mm-bd": COLORS.border } },
          rkh("div", { className: "mm-hdr" }, rkh("div", null, "Máy"), rkh("div", { className: "mm-num" }, `Phân công (${unit})`), rkh("div", null, "Người vận hành"), rkh("div", null, "")),
          sel.map(r => rkh("div", { key: r.machineId, className: "mm-row", "data-row": r.machineId, style: { "--mm-c": stageColor } },
            rkh("div", { className: "mm-c mes-mono", "data-l": "Máy", style: { fontWeight: 800 } }, r.machineId),
            rkh("div", { className: "mm-c", "data-l": `Phân công (${unit})` }, rkh("input", { className: "mes-input mm-in mm-num", "data-qty": r.machineId, inputMode: "decimal", value: r.qty, onChange: e => setRow(r.machineId, { qty: e.target.value }), placeholder: "0" })),
            rkh("div", { className: "mm-c", "data-l": "Người vận hành" }, rkh("input", { className: "mes-input mm-in", list: "amg-operators-mm", value: r.operator, onChange: e => setRow(r.machineId, { operator: e.target.value }), placeholder: operator || "Dùng người vận hành chung" })),
            rkh("div", { className: "mm-c" }, rkh(Button, { size: "sm", variant: "ghost", title: "Bỏ máy này", onClick: () => toggle(r.machineId) }, "✕")))),
          rkh("div", { className: "mm-row", style: { fontWeight: 800 } }, rkh("div", { className: "mm-c" }, "Tổng"), rkh("div", { className: "mm-c mm-num mes-mono", "data-testid": "mm-sum" }, `${fmtNum(sumQty)} ${unit}`), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""))),
        rkh("datalist", { id: "amg-operators-mm" }, amgOperatorOptions(staff, stageKey).map(n => rkh("option", { key: n, value: n })))),
      rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "0 12px" } },
        rkh(AmgFieldBox, { label: "Ca" }, rkh("select", { className: "mes-input", value: shift, onChange: e => setShift(e.target.value) }, rkh("option", null, "Ca Ngày"), rkh("option", null, "Ca Đêm"))),
        rkh(AmgFieldBox, { label: "Người vận hành chung (cho máy chưa nhập riêng)" }, rkh("input", { className: "mes-input", list: "amg-operators-mm", value: operator, onChange: e => setOperator(e.target.value), style: amgInputStyle })),
        rkh(AmgFieldBox, { label: "Ghi chú" }, rkh("input", { className: "mes-input", value: note, onChange: e => setNote(e.target.value), style: amgInputStyle }))),
      rkh("label", { style: { display: "flex", alignItems: "center", gap: 8, fontSize: FZ(13), cursor: "pointer" } }, rkh("input", { type: "checkbox", checked: startNow, onChange: e => setStartNow(e.target.checked), style: { width: 17, height: 17, accentColor: stageColor } }), "Bắt đầu chạy ngay tất cả các máy đã chọn"),
      warns.map((w, i) => rkh(AmgNotice, { key: "w" + i, tone: "warn" }, "⚠ " + w)),
      sel.length > 0 && problems.length > 0 && rkh(AmgNotice, { tone: "err" }, "Chưa thể xác nhận:\n• " + problems.join("\n• ")),
      error && rkh(AmgNotice, { tone: "err" }, error),
      rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"),
        rkh(Button, { variant: "primary", "data-testid": "mm-submit", disabled: busy || problems.length > 0, onClick: submit }, busy ? "Đang lưu..." : `Xác nhận phân ${sel.length || ""} máy`))));
}

/* ===================== 3) ĐIỀU CHỈNH SẢN LƯỢNG CHƯA THỰC HIỆN CỦA MÁY ===================== */
function AdjustRunModal({ run, onClose, onDone }) {
  const [planned, setPlanned] = useState(String(run.plannedQuantity || ""));
  const [operator, setOperator] = useState(run.operator || "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = amgMmNum(planned);
  const changed = Number(planned) !== Number(run.plannedQuantity) || operator.trim() !== (run.operator || "");
  async function go() {
    if (busy) return; setBusy(true); setError("");
    try { await amgFlowUpdateRun(run.id, { plannedQuantity: planned, operator, reason, expectedVersion: run.version || 0 }); onDone(`Đã điều chỉnh lệnh máy ${run.machineId}`); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  const hist = (run.adjustments || []).slice().reverse();
  return rkh(Modal, { title: `Điều chỉnh · máy ${run.machineId}`, onClose, width: 560 },
    rkh(AmgNotice, { tone: "info" }, `Đã chạy thực tế ${fmtNum(run.producedQuantity || 0)} ${run.unit || "kg"} — số đã ghi nhận KHÔNG bị thay đổi. Chỉ điều chỉnh phần kế hoạch/người vận hành; mọi thay đổi được lưu lịch sử.`),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "0 12px" } },
      rkh(AmgFieldBox, { label: `Sản lượng phân công (${run.unit || "kg"})` }, rkh("input", { className: "mes-input", "data-testid": "adj-qty", inputMode: "decimal", value: planned, onChange: e => setPlanned(e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Người vận hành" }, rkh("input", { className: "mes-input", value: operator, onChange: e => setOperator(e.target.value), style: amgInputStyle }))),
    rkh(AmgFieldBox, { label: "Lý do điều chỉnh", wide: true }, rkh("input", { className: "mes-input", "data-testid": "adj-reason", value: reason, onChange: e => setReason(e.target.value), placeholder: "VD: chuyển bớt sản lượng sang máy khác", style: amgInputStyle })),
    hist.length > 0 && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginBottom: 10 } }, rkh("b", null, "Lịch sử điều chỉnh:"), hist.slice(0, 6).map((h, i) => rkh("div", { key: i, className: "mes-mono" }, `${amgFmtDateTime(h.at)} · ${h.by} · ${(h.changes || []).map(c => `${c.field}: ${c.before} → ${c.after}`).join("; ")}${h.reason ? " · " + h.reason : ""}`))),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", disabled: busy || !changed || !Number.isFinite(q) || q <= 0, onClick: go }, busy ? "Đang lưu..." : "Lưu điều chỉnh")));
}

/* ===================== 2) BẢNG MÁY CỦA MỘT CÔNG ĐOẠN (phân công · thực tế · vượt) ===================== */
const AMG_MM_COLS = "minmax(70px,.7fr) minmax(88px,.9fr) minmax(88px,.9fr) minmax(88px,.9fr) minmax(104px,1fr) minmax(120px,1.1fr) minmax(130px,1.2fr) minmax(190px,1.6fr)";
function MmRunRow({ run, order, can, act, openModal, machines }) {
  const { askConfirm } = useDialog();
  const keyRef = useRef(amgNewKey("OUT"));
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const sm = amgRunStatusMeta(run.productionStatus), open = amgIsOpenRun(run);
  const unit = run.unit || amgOrderUnit(order);
  const planned = Number(run.plannedQuantity) || 0, produced = Number(run.producedQuantity) || 0;
  const machine = (machines || []).find(m => m.id === run.machineId);
  const q = amgMmNum(qty);
  const v = qty === "" ? { errors: [], warnings: [] } : amgValidateOutput({ order, run, machine, qty: q, orderId: run.orderId, machineId: run.machineId, stageKey: run.stageKey });
  const overPlan = amgRunOverPlan(run);
  const t = amgRunTiming(run, Date.now(), order);
  async function save(confirmed) {
    if (busy || v.errors.length || qty === "") return;
    setBusy(true); setErr("");
    try {
      const res = await amgFlowRecordOutput({ clientKey: keyRef.current, runId: run.id, orderId: run.orderId, machineId: run.machineId, stageKey: run.stageKey, qty: q, note, confirmWarnings: !!confirmed });
      act(async () => res, res.duplicate ? "Lượt ghi này đã được lưu trước đó — không ghi trùng" : `Máy ${run.machineId}: đã ghi ${fmtNum(q)} ${unit}${res.warnings && res.warnings.length ? " (vượt đơn hàng — đã lưu đầy đủ)" : ""}`);
      keyRef.current = amgNewKey("OUT"); setQty(""); setNote(""); setBusy(false);
    } catch (e) {
      if (e.code === "needs-confirm") { setBusy(false); if (await askConfirm(e.message + "\n\nSố thực tế vẫn được lưu đầy đủ, không bị cắt. Ghi nhận số lượng này?", { title: "Sản lượng vượt đơn hàng", confirmLabel: "Ghi nhận" })) save(true); return; }
      setErr(e.message || String(e)); setBusy(false);
    }
  }
  return rkh("div", { className: "mm-row", "data-run": run.id, "data-machine": run.machineId, style: { "--mm-c": sm.color } },
    rkh("div", { className: "mm-c", "data-l": "Máy" }, rkh("div", { className: "mes-mono", style: { fontWeight: 800, fontSize: FZ(15) } }, run.machineId), rkh("div", { className: "mes-mono", style: { fontSize: FZ(11), color: COLORS.textFaint } }, run.id.slice(-8))),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Phân công" }, `${fmtNum(planned)} ${unit}`),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế", "data-testid": "mm-actual", style: { fontWeight: 800, fontSize: FZ(16), color: overPlan > 0 ? COLORS.orange : COLORS.text } }, `${fmtNum(produced)} ${unit}`, overPlan > 0 && rkh("div", { className: "mm-over", style: { fontSize: FZ(11) } }, `vượt KH +${fmtNum(overPlan)}`)),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Còn lại (KH máy)" }, `${fmtNum(amgRunRemainPlan(run))} ${unit}`),
    rkh("div", { className: "mm-c", "data-l": "Trạng thái" }, rkh(Badge, { color: sm.color }, sm.label), rkh("div", { style: { fontSize: FZ(11), color: COLORS.textFaint, marginTop: 3 } }, run.startedAt ? `Bắt đầu ${amgFmtDateTime(run.startedAt)}` : "Chưa bắt đầu", run.endedAt ? ` · KT ${amgFmtDateTime(run.endedAt)}` : "")),
    rkh("div", { className: "mm-c", "data-l": "Người vận hành" }, run.operator || "—", rkh("div", { style: { fontSize: FZ(11), color: COLORS.textFaint } }, `${run.shift || "—"}${t.ratePerHour ? " · " + fmtNum(t.ratePerHour) + " " + unit + "/giờ" : ""}`)),
    rkh("div", { className: "mm-c mm-full", "data-l": "Ghi sản lượng thực tế" }, open && run.productionStatus === "running" && can.output ? rkh("div", null,
      rkh("div", { style: { display: "flex", gap: 6 } }, rkh("input", { className: "mes-input mm-in mm-num", "data-testid": "mm-out-" + run.machineId, inputMode: "decimal", placeholder: `+ ${unit} lượt này`, value: qty, onChange: e => setQty(e.target.value), onKeyDown: e => { if (e.key === "Enter") save(false); } }),
        rkh(Button, { size: "sm", variant: "primary", "data-testid": "mm-save-" + run.machineId, disabled: busy || qty === "" || v.errors.length > 0, onClick: () => save(false) }, busy ? "..." : "Ghi")),
      rkh("input", { className: "mes-input mm-in", style: { marginTop: 4, fontSize: FZ(12) }, placeholder: "Ghi chú (lý do nếu vượt)", value: note, onChange: e => setNote(e.target.value) }),
      v.errors.length > 0 && rkh("div", { style: { color: COLORS.red, fontSize: FZ(12), marginTop: 3 } }, v.errors.join("; ")),
      v.warnings.length > 0 && rkh("div", { className: "mm-over", style: { fontSize: FZ(12), marginTop: 3 } }, "⚠ " + v.warnings.join(" ")),
      err && rkh("div", { style: { color: COLORS.red, fontSize: FZ(12), marginTop: 3 } }, err)) :
      rkh("span", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, open ? (run.productionStatus === "assigned" ? "Bấm Bắt đầu để ghi sản lượng" : "Đang tạm dừng") : "Lệnh đã kết thúc")),
    rkh("div", { className: "mm-c mm-full mm-act" },
      open && can.plan && run.productionStatus === "assigned" && rkh(Button, { size: "sm", variant: "primary", onClick: () => openModal({ kind: "start", runId: run.id }) }, "Bắt đầu"),
      open && can.plan && run.productionStatus === "running" && rkh(Button, { size: "sm", onClick: () => openModal({ kind: "pause", runId: run.id }) }, "Tạm dừng"),
      open && can.plan && run.productionStatus === "paused" && rkh(Button, { size: "sm", onClick: () => act(() => amgFlowResume(run.id), `Đã tiếp tục chạy máy ${run.machineId}`) }, "Tiếp tục"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "mm-adjust-" + run.machineId, onClick: () => openModal({ kind: "adjust-run", runId: run.id }) }, "Điều chỉnh"),
      open && can.plan && rkh(Button, { size: "sm", onClick: () => openModal({ kind: "finish", runId: run.id }) }, "Kết thúc"),
      open && can.plan && produced === 0 && rkh(Button, { size: "sm", variant: "danger", "data-testid": "mm-drop-" + run.machineId, title: "Bỏ máy chưa sản xuất khỏi kế hoạch", onClick: () => openModal({ kind: "cancel", runId: run.id }) }, "Bỏ máy"),
      rkh(Button, { size: "sm", variant: "ghost", onClick: () => openModal({ kind: "rundetail", runId: run.id }) }, "Lịch sử")));
}
function StageMachinesModal({ order, stageKey, runs, machines, can, act, openModal, onClose }) {
  amgMmEnsureCss();
  const unit = amgOrderUnit(order);
  const sum = amgStageOutputSummary(order, runs, stageKey, null);
  const list = amgSortRunsDesc(sum.runs).sort((a, b) => ((amgIsOpenRun(b) ? 1 : 0) - (amgIsOpenRun(a) ? 1 : 0)) || amgNaturalCmp(a.machineId, b.machineId));
  const sc = amgStageColor(stageKey);
  return rkh(Modal, { title: `Máy chạy ${amgStageLabel(stageKey)} · ${amgOrderLabel(order)}`, onClose, width: 1180 },
    rkh("div", { className: "mm-wrap" },
      rkh(MmSummaryStrip, { sum, unit }),
      sum.over > 0 && rkh(AmgNotice, { tone: "warn" }, `⚠ Sản lượng thực tế (${fmtNum(sum.actual)} ${unit}) vượt sản lượng đặt hàng (${fmtNum(sum.ordered)} ${unit}) ${fmtNum(sum.over)} ${unit}. Hệ thống vẫn lưu đúng số thực tế; việc xác nhận hoàn thành/xuất kho vẫn theo quy trình hiện tại.`),
      sum.unlinked > 0.005 && rkh(AmgNotice, { tone: "info" }, `Có ${fmtNum(sum.unlinked)} ${unit} được ghi trực tiếp vào đơn (không qua lệnh máy) — tính trong "Thực tế" của công đoạn nhưng không thuộc máy nào ở bảng dưới.`),
      can.plan && rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, rkh(Button, { variant: "primary", "data-testid": "mm-add-machines", onClick: () => openModal({ kind: "assign-multi", orderId: order.id, stageKey }) }, "+ Thêm máy / phân thêm sản lượng")),
      list.length === 0 ? rkh(EmptyState, { title: "Chưa có máy nào được phân cho công đoạn này" }) :
        rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden", "--mm-cols": AMG_MM_COLS, "--mm-bd": COLORS.border } },
          rkh("div", { className: "mm-hdr" }, ["Máy", "Phân công", "Thực tế", "Còn lại (KH máy)", "Trạng thái", "Người vận hành", "Ghi sản lượng", "Thao tác"].map((h, i) => rkh("div", { key: h, className: i > 0 && i < 4 ? "mm-num" : "" }, h))),
          list.map(r => rkh(MmRunRow, { key: r.id, run: r, order, can, act, openModal, machines })),
          rkh("div", { className: "mm-row", style: { fontWeight: 800, "--mm-c": sc } }, rkh("div", { className: "mm-c" }, `Tổng ${list.filter(r => r.productionStatus !== "cancelled").length} máy`),
            rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Phân công" }, `${fmtNum(sum.assigned)} ${unit}`), rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế" }, `${fmtNum(sum.actual)} ${unit}`), rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Còn lại" }, `${fmtNum(sum.remainPlan)} ${unit}`),
            rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""))),
      rkh("div", { style: { display: "flex", justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng"))));
}

/* ===================== 4) Ủ NHIỆT — MỘT MÁY · MỘT MẺ · NHIỀU MÃ HÀNG ===================== */
const AMG_ANN_COLS = "42px minmax(90px,.9fr) minmax(130px,1.2fr) minmax(130px,1.3fr) minmax(100px,1fr) minmax(100px,1fr) minmax(90px,.8fr) minmax(110px,.9fr)";
function amgAnnOrderLine(o) { return `${fmtNum(o.quantity)} kg${o.deliveryDate ? " · giao " + amgFmtDate(o.deliveryDate) : ""}`; }

/* Thân thẻ máy Ủ nhiệt (dùng trong thẻ máy, Trung tâm điều hành và màn hình TV) */
function AnnealMachineBody({ batch, tv }) {
  const tot = amgAnnTotals(batch), sm = amgAnnStatusMeta(batch.status);
  const txt = tv ? "#F1F6FF" : COLORS.text, dim = tv ? "#8EA3C2" : COLORS.textFaint;
  return rkh("div", { "data-testid": "anneal-body", style: { display: "flex", flexDirection: "column", gap: tv ? 10 : 7 } },
    rkh("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" } },
      rkh("div", { className: "mes-mono", style: { fontSize: tv ? 26 : 15, fontWeight: 800, color: txt } }, batch.code || batch.id), rkh("span", { style: { fontSize: tv ? 16 : 11.5, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: `${sm.color}30`, color: tv ? "#fff" : sm.color, border: `1px solid ${sm.color}` } }, sm.label)),
    rkh("div", { style: { fontSize: tv ? 18 : 12.5, color: dim } }, `${tot.count} mã hàng · tổng mẻ ${fmtNum(tot.planned)} kg${tot.actual !== null ? " · thực tế " + fmtNum(tot.actual) + " kg" : ""}`),
    (batch.items || []).map(it => rkh("div", { key: it.itemId, style: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: tv ? 20 : 13, color: txt, borderBottom: `1px dashed ${tv ? "#2A4268" : COLORS.border}`, paddingBottom: 2 } },
      rkh("span", { style: { minWidth: 0, overflowWrap: "anywhere" } }, `${it.spec || "—"} · ${it.customer || "—"}`), rkh("span", { className: "mes-mono", style: { fontWeight: 800, flexShrink: 0, color: it.overOrder > 0 ? COLORS.orange : txt } }, `${fmtNum(it.actualQty !== null && it.actualQty !== undefined ? it.actualQty : it.plannedQty)} kg`))),
    rkh("div", { style: { fontSize: tv ? 16 : 11.5, color: dim } }, `${batch.operator ? "Phụ trách: " + batch.operator + " · " : ""}${batch.startedAt ? "Bắt đầu " + amgFmtDateTime(batch.startedAt) : batch.plannedStart ? "Dự kiến " + amgFmtDateTime(batch.plannedStart) : "Chưa có giờ"}${batch.plannedEnd ? " → " + amgFmtDateTime(batch.plannedEnd) : ""}`));
}

function AnnCreateModal({ machine, staff, onClose, onDone }) {
  const keyRef = useRef(amgNewKey("ANN"));
  const [start, setStart] = useState(amgMmDtLocal(new Date().toISOString()));
  const [end, setEnd] = useState("");
  const [operator, setOperator] = useState("");
  const [shift, setShift] = useState(amgCurrentShift().label);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function go() {
    if (busy) return; setBusy(true); setError("");
    try { const r = await amgAnnCreate({ batchId: keyRef.current, machineId: machine.id, plannedStart: amgMmDtIso(start), plannedEnd: amgMmDtIso(end), operator, shift, note }); onDone(`Đã lập mẻ ${r.batch.code} trên máy ${machine.id}`, r.batch.id); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  return rkh(Modal, { title: `Lập mẻ ủ · máy ${machine.id}`, onClose, width: 560 },
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: "0 12px" } },
      rkh(AmgFieldBox, { label: "Giờ bắt đầu dự kiến" }, rkh("input", { className: "mes-input", type: "datetime-local", value: start, onChange: e => setStart(e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Giờ kết thúc dự kiến" }, rkh("input", { className: "mes-input", type: "datetime-local", value: end, onChange: e => setEnd(e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Người phụ trách" }, rkh("input", { className: "mes-input", list: "amg-ann-ops", value: operator, onChange: e => setOperator(e.target.value), style: amgInputStyle }), rkh("datalist", { id: "amg-ann-ops" }, amgOperatorOptions(staff, AMG_ANN_STAGE).map(n => rkh("option", { key: n, value: n })))),
      rkh(AmgFieldBox, { label: "Ca" }, rkh("select", { className: "mes-input", value: shift, onChange: e => setShift(e.target.value) }, rkh("option", null, "Ca Ngày"), rkh("option", null, "Ca Đêm")))),
    rkh(AmgFieldBox, { label: "Ghi chú", wide: true }, rkh("input", { className: "mes-input", value: note, onChange: e => setNote(e.target.value), style: amgInputStyle })),
    rkh(AmgNotice, { tone: "info" }, `Mẻ mới ở trạng thái Bản nháp. Máy ${machine.id} nhận tối đa ${amgAnnMaxItems(machine)} mã hàng/mẻ${amgAnnMaxLoad(machine) !== null ? ", tải trọng " + fmtNum(amgAnnMaxLoad(machine)) + " kg" : " (chưa cấu hình tải trọng)"}.`),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", "data-testid": "ann-create-go", disabled: busy, onClick: go }, busy ? "Đang lưu..." : "Lập mẻ")));
}
function AnnConfigModal({ machine, onClose, onDone }) {
  const [items, setItems] = useState(machine.maxBatchItems == null ? "" : String(machine.maxBatchItems));
  const [load, setLoad] = useState(machine.maxLoadKg == null ? "" : String(machine.maxLoadKg));
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function go() { if (busy) return; setBusy(true); setError(""); try { await amgAnnSetMachineConfig(machine.id, { maxBatchItems: items, maxLoadKg: load }); onDone(`Đã lưu cấu hình máy ${machine.id}`); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); } }
  return rkh(Modal, { title: `Cấu hình mẻ ủ · máy ${machine.id}`, onClose, width: 480 },
    rkh(AmgNotice, { tone: "info" }, `Để trống = dùng mặc định (${AMG_ANN_DEFAULT_MAX_ITEMS} mã/mẻ) và KHÔNG giới hạn tải trọng. Chỉ nhập tải trọng khi đã có số liệu kỹ thuật của máy — hệ thống không tự đặt tải trọng.`),
    rkh(AmgFieldBox, { label: "Số mã hàng tối đa mỗi mẻ" }, rkh("input", { className: "mes-input", "data-testid": "cfg-items", inputMode: "numeric", value: items, onChange: e => setItems(e.target.value), placeholder: String(AMG_ANN_DEFAULT_MAX_ITEMS), style: amgInputStyle })),
    rkh(AmgFieldBox, { label: "Tải trọng tối đa mỗi mẻ (kg)" }, rkh("input", { className: "mes-input", "data-testid": "cfg-load", inputMode: "decimal", value: load, onChange: e => setLoad(e.target.value), placeholder: "Không giới hạn", style: amgInputStyle })),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", disabled: busy, onClick: go }, busy ? "Đang lưu..." : "Lưu cấu hình")));
}
function AnnFinishModal({ batch, orders, onClose, onDone }) {
  const { askConfirm } = useDialog();
  const [rows, setRows] = useState(() => (batch.items || []).map(it => ({ itemId: it.itemId, actualQty: "", ng: "", note: "" })));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const orderMap = {}; (orders || []).forEach(o => { orderMap[o.id] = o; });
  const touched = rows.some(r => r.actualQty !== "");
  const v = amgAnnValidateFinish(batch, rows, orderMap);
  const setRow = (id, patch) => setRows(cur => cur.map(r => (r.itemId === id ? Object.assign({}, r, patch) : r)));
  const totalActual = amgMmR2(rows.reduce((s, r) => s + (Number.isFinite(amgMmNum(r.actualQty)) ? amgMmNum(r.actualQty) : 0), 0));
  async function go(confirmed) {
    if (busy || v.errors.length) return; setBusy(true); setError("");
    try { const r = await amgAnnFinish({ batchId: batch.id, results: rows, confirmWarnings: !!confirmed, note, expectedVersion: batch.version || 0 }); onDone(r.duplicate ? "Mẻ đã được kết thúc trước đó — không ghi trùng" : `Đã kết thúc mẻ ${batch.code}: thực tế ${fmtNum(amgAnnTotals(r.batch).actual)} kg`); onClose(); }
    catch (e) {
      if (e.code === "needs-confirm") { setBusy(false); if (await askConfirm(e.message + "\n\nSố thực tế của từng mã vẫn được lưu đầy đủ, không bị cắt. Kết thúc mẻ và ghi nhận?", { title: "Sản lượng vượt đơn hàng / kế hoạch", confirmLabel: "Kết thúc mẻ" })) go(true); return; }
      setError(e.message || String(e)); setBusy(false);
    }
  }
  return rkh(Modal, { title: `Kết thúc mẻ ${batch.code} · máy ${batch.machineId}`, onClose, width: 920 },
    rkh("div", { className: "mm-wrap" },
      rkh(AmgNotice, { tone: "info" }, "Nhập sản lượng THỰC TẾ riêng từng mã hàng. Số thực tế được phép lớn hơn kế hoạch và lớn hơn số lượng đặt hàng. Nhập 0 nếu mã không ra sản phẩm."),
      rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden", "--mm-cols": "42px minmax(120px,1.2fr) minmax(130px,1.2fr) minmax(90px,.8fr) minmax(120px,1fr) minmax(90px,.7fr) minmax(130px,1fr)", "--mm-bd": COLORS.border } },
        rkh("div", { className: "mm-hdr" }, ["STT", "Mã hàng", "Khách hàng", "Kế hoạch", "Thực tế (kg)", "NG (kg)", "Ghi chú"].map((h, i) => rkh("div", { key: h, className: i === 3 ? "mm-num" : "" }, h))),
        batch.items.map((it, i) => { const r = rows.find(x => x.itemId === it.itemId) || {}; const row = v.rows.find(x => x.item.itemId === it.itemId); const over = row && row.over > 0;
          return rkh("div", { key: it.itemId, className: "mm-row", "data-item": it.itemId, style: { "--mm-c": over ? COLORS.orange : COLORS.green } },
            rkh("div", { className: "mm-c mes-mono", "data-l": "STT" }, i + 1), rkh("div", { className: "mm-c", "data-l": "Mã hàng", style: { fontWeight: 800 } }, it.spec || "—"), rkh("div", { className: "mm-c", "data-l": "Khách hàng" }, it.customer || "—"),
            rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Kế hoạch" }, `${fmtNum(it.plannedQty)} kg`),
            rkh("div", { className: "mm-c", "data-l": "Thực tế (kg)" }, rkh("input", { className: "mes-input mm-in mm-num", "data-testid": "fin-actual-" + i, inputMode: "decimal", value: r.actualQty, onChange: e => setRow(it.itemId, { actualQty: e.target.value }), placeholder: String(it.plannedQty) }), over && rkh("div", { className: "mm-over", style: { fontSize: FZ(11) } }, `vượt đơn +${fmtNum(row.over)} kg`)),
            rkh("div", { className: "mm-c", "data-l": "NG (kg)" }, rkh("input", { className: "mes-input mm-in mm-num", inputMode: "decimal", value: r.ng, onChange: e => setRow(it.itemId, { ng: e.target.value }), placeholder: "0" })),
            rkh("div", { className: "mm-c", "data-l": "Ghi chú" }, rkh("input", { className: "mes-input mm-in", value: r.note, onChange: e => setRow(it.itemId, { note: e.target.value }), placeholder: over ? "Lý do vượt" : "" }))); }),
        rkh("div", { className: "mm-row", style: { fontWeight: 800 } }, rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, "Tổng mẻ"), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c mm-num mes-mono" }, `${fmtNum(amgAnnTotals(batch).planned)} kg`), rkh("div", { className: "mm-c mm-num mes-mono", "data-testid": "fin-total" }, `${fmtNum(totalActual)} kg`), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""))),
      rkh(AmgFieldBox, { label: "Ghi chú kết thúc mẻ", wide: true }, rkh("input", { className: "mes-input", value: note, onChange: e => setNote(e.target.value), style: amgInputStyle })),
      touched && v.errors.length > 0 && rkh(AmgNotice, { tone: "err" }, v.errors.join("\n")),
      v.warnings.length > 0 && rkh(AmgNotice, { tone: "warn" }, "⚠ " + v.warnings.join("\n⚠ ")),
      error && rkh(AmgNotice, { tone: "err" }, error),
      rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", "data-testid": "ann-finish-go", disabled: busy || v.errors.length > 0, onClick: () => go(false) }, busy ? "Đang lưu..." : "Kết thúc mẻ & ghi sản lượng"))));
}
function AnnBatchModal({ batch, machine, orders, batches, staff, can, act, onClose, openSub }) {
  amgMmEnsureCss();
  const [tab, setTab] = useState("items");
  const [q, setQ] = useState(""), [pickId, setPickId] = useState(""), [pickQty, setPickQty] = useState("");
  const [edit, setEdit] = useState({});            // itemId -> giá trị đang sửa
  const [reason, setReason] = useState("");
  const keyRef = useRef(amgNewKey("IT"));
  const editable = batch.status === "draft" || batch.status === "pending";
  const tot = amgAnnTotals(batch), sm = amgAnnStatusMeta(batch.status);
  const cap = amgAnnCapacityCheck(machine, batch.items);
  const elig = useMemo(() => amgAnnEligibleOrders(orders, batches, batch), [orders, batches, batch]);
  const t = q.trim().toLowerCase();
  const pool = elig.eligible.filter(o => !t || [o.spec, o.customer, o.materialCode].some(x => String(x || "").toLowerCase().includes(t)));
  const full = batch.items.length >= cap.maxItems;
  const paused = (batch.pauses || []).some(p => !p.cancelled && !p.resumedAt);
  const orderById = {}; (orders || []).forEach(o => { orderById[o.id] = o; });
  const ver = batch.version || 0;
  const doAdd = () => act(async () => { const r = await amgAnnAddItem({ batchId: batch.id, orderId: pickId, plannedQty: pickQty, itemKey: keyRef.current, expectedVersion: ver }); keyRef.current = amgNewKey("IT"); setPickId(""); setPickQty(""); return r; }, "Đã thêm mã hàng vào mẻ");
  const st = (label, value, strong) => rkh("div", { key: label, style: { minWidth: 0 } }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, fontWeight: 600 } }, label), rkh("div", { style: { fontSize: FZ(14), fontWeight: strong ? 800 : 700, wordBreak: "break-word" } }, value));
  const header = rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, padding: 12, borderRadius: 10, background: COLORS.bgInset, border: `1px solid ${COLORS.border}` } },
    st("Tên máy", batch.machineId, true), st("Mã mẻ", batch.code || batch.id, true), st("Ngày ủ", amgFmtDate((batch.startedAt || batch.plannedStart || batch.createdAt || "").slice(0, 10))),
    st("Giờ bắt đầu", batch.startedAt ? amgFmtDateTime(batch.startedAt) : batch.plannedStart ? "Dự kiến " + amgFmtDateTime(batch.plannedStart) : "—"), st("Giờ dự kiến kết thúc", batch.plannedEnd ? amgFmtDateTime(batch.plannedEnd) : "—"),
    st("Người phụ trách", batch.operator || "—"), st("Trạng thái mẻ", rkh(Badge, { color: sm.color }, sm.label + (paused ? " · tạm dừng" : ""))), st("Số mã hàng", `${tot.count} / ${cap.maxItems}`, true), st("Tổng sản lượng mẻ", `${fmtNum(tot.planned)} kg${cap.maxLoad !== null ? " / " + fmtNum(cap.maxLoad) + " kg" : ""}`, true),
    tot.actual !== null && st("Thực tế (tổng)", `${fmtNum(tot.actual)} kg`, true));
  const itemRow = (it, i) => {
    const o = orderById[it.orderId]; const ed = edit[it.itemId];
    const over = Number(it.overOrder) || 0;
    return rkh("div", { key: it.itemId, className: "mm-row", "data-item": it.itemId, style: { "--mm-c": over > 0 ? COLORS.orange : COLORS.blue } },
      rkh("div", { className: "mm-c mes-mono", "data-l": "STT" }, i + 1),
      rkh("div", { className: "mm-c", "data-l": "Mã hàng", style: { fontWeight: 800 } }, it.spec || "—", rkh("div", { style: { fontSize: FZ(11), color: COLORS.textFaint } }, it.materialCode ? "NL " + it.materialCode : "")),
      rkh("div", { className: "mm-c", "data-l": "Đơn hàng" }, o ? amgAnnOrderLine(o) : (it.orderQty !== null && it.orderQty !== undefined ? fmtNum(it.orderQty) + " kg" : "Đơn không còn")),
      rkh("div", { className: "mm-c", "data-l": "Khách hàng" }, it.customer || "—"),
      rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Sản lượng KH", style: { fontWeight: 800 } }, editable && can.plan && ed !== undefined ?
        rkh("div", { style: { display: "flex", gap: 4 } }, rkh("input", { className: "mes-input mm-in mm-num", "data-testid": "ann-edit-" + i, value: ed, inputMode: "decimal", onChange: e => setEdit(c => Object.assign({}, c, { [it.itemId]: e.target.value })) }),
          rkh(Button, { size: "sm", variant: "primary", onClick: () => act(async () => { const r = await amgAnnUpdateItem({ batchId: batch.id, itemId: it.itemId, plannedQty: ed, expectedVersion: ver, reason }); setEdit(c => { const n = Object.assign({}, c); delete n[it.itemId]; return n; }); return r; }, "Đã sửa sản lượng") }, "Lưu")) : `${fmtNum(it.plannedQty)} kg`),
      rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế" }, it.actualQty !== null && it.actualQty !== undefined ? rkh("span", { style: { fontWeight: 800, color: over > 0 ? COLORS.orange : COLORS.text } }, `${fmtNum(it.actualQty)} kg`, over > 0 && rkh("div", { className: "mm-over", style: { fontSize: FZ(11) } }, `vượt đơn +${fmtNum(over)}`)) : "—"),
      rkh("div", { className: "mm-c mm-act mm-full" }, editable && can.plan && rkh(Button, { size: "sm", onClick: () => setEdit(c => Object.assign({}, c, { [it.itemId]: String(it.plannedQty) })) }, "Sửa"),
        editable && can.plan && rkh(Button, { size: "sm", variant: "danger", "data-testid": "ann-remove-" + i, onClick: () => act(() => amgAnnRemoveItem({ batchId: batch.id, itemId: it.itemId, expectedVersion: ver, reason }), "Đã bỏ mã khỏi mẻ") }, "Xóa")));
  };
  const hist = (batch.history || []).slice().reverse();
  return rkh(Modal, { title: `Mẻ ủ ${batch.code || batch.id} · máy ${batch.machineId}`, onClose, width: 1100 },
    rkh("div", { className: "mm-wrap" }, header,
      cap.hardErrors.length > 0 && rkh(AmgNotice, { tone: "err" }, "⛔ " + cap.hardErrors.join("\n⛔ ") + (batch.status === "running" ? "" : "\nKhông thể xác nhận bắt đầu mẻ cho tới khi xử lý.")),
      cap.warnings.filter(w => cap.maxLoad !== null || batch.status === "draft").length > 0 && cap.hardErrors.length === 0 && rkh(AmgNotice, { tone: "warn" }, "⚠ " + cap.warnings.join("\n⚠ ")),
      rkh("div", { style: { display: "flex", gap: 8 } }, [["items", `Mã hàng trong mẻ (${tot.count})`], ["history", `Lịch sử (${hist.length})`]].map(([k, l]) => rkh("button", { key: k, "data-testid": "ann-tab-" + k, onClick: () => setTab(k), className: "mes-btn", style: { padding: "7px 14px", borderRadius: 8, cursor: "pointer", fontWeight: 700, border: `2px solid ${tab === k ? COLORS.copper : COLORS.border}`, background: tab === k ? `${COLORS.copper}22` : COLORS.bgPanel2, color: COLORS.text } }, l))),
      tab === "items" && rkh("div", { className: "mm-wrap" },
        batch.items.length === 0 ? rkh(EmptyState, { title: "Mẻ chưa có mã hàng", hint: editable ? "Chọn đơn bên dưới và nhập sản lượng để thêm." : "" }) :
          rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden", "--mm-cols": AMG_ANN_COLS.split(" ").slice(0, 7).join(" "), "--mm-bd": COLORS.border } },
            rkh("div", { className: "mm-hdr" }, ["STT", "Mã hàng", "Đơn hàng", "Khách hàng", "Sản lượng", "Thực tế", ""].map((h, i) => rkh("div", { key: i, className: i === 4 || i === 5 ? "mm-num" : "" }, h))),
            batch.items.map(itemRow),
            rkh("div", { className: "mm-row", style: { fontWeight: 800 } }, rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, "Tổng mẻ"), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c mm-num mes-mono", "data-testid": "ann-total" }, `${fmtNum(tot.planned)} kg`), rkh("div", { className: "mm-c mm-num mes-mono" }, tot.actual !== null ? `${fmtNum(tot.actual)} kg` : "—"), rkh("div", { className: "mm-c" }, ""))),
        editable && can.plan && rkh("div", { className: "mes-card", style: { padding: 12 } },
          rkh("div", { style: { fontWeight: 800, marginBottom: 8 } }, "+ Thêm mã hàng vào mẻ"),
          full ? rkh(AmgNotice, { tone: "warn" }, `Mẻ đã đủ ${cap.maxItems} mã — máy ${batch.machineId} không nhận thêm. Xóa một mã nếu cần đổi.`) :
            rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10, alignItems: "end" } },
              rkh(AmgFieldBox, { label: "Tìm mã hàng / khách hàng" }, rkh("input", { className: "mes-input", "data-testid": "ann-search", value: q, onChange: e => setQ(e.target.value), placeholder: "VD 0.245", style: amgInputStyle })),
              rkh(AmgFieldBox, { label: `Chọn đơn hàng (${pool.length} đủ điều kiện)` }, rkh("select", { className: "mes-input", "data-testid": "ann-pick", value: pickId, onChange: e => setPickId(e.target.value) }, rkh("option", { value: "" }, "— Chọn đơn —"), pool.map(o => rkh("option", { key: o.id, value: o.id }, `${o.spec || ""} · ${o.customer || ""} · ${fmtNum(o.quantity)} kg`)))),
              rkh(AmgFieldBox, { label: "Sản lượng (kg)" }, rkh("input", { className: "mes-input", "data-testid": "ann-pickqty", inputMode: "decimal", value: pickQty, onChange: e => setPickQty(e.target.value), style: amgInputStyle })),
              rkh(AmgFieldBox, { label: " " }, rkh(Button, { variant: "primary", "data-testid": "ann-add", disabled: !pickId || !(amgMmNum(pickQty) > 0), onClick: doAdd }, "Thêm vào mẻ"))),
          elig.blocked.length > 0 && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, `${elig.blocked.length} đơn chưa chọn được: ` + elig.blocked.slice(0, 3).map(b => `${b.order.spec} (${b.reason})`).join("; ") + (elig.blocked.length > 3 ? "…" : "")),
          rkh(AmgFieldBox, { label: "Lý do thay đổi (ghi vào lịch sử, không bắt buộc)" }, rkh("input", { className: "mes-input", value: reason, onChange: e => setReason(e.target.value), style: amgInputStyle })))),
      tab === "history" && rkh("div", { style: { display: "flex", flexDirection: "column", gap: 4 } }, hist.length === 0 ? rkh(EmptyState, { title: "Chưa có lịch sử" }) : hist.map((h, i) => rkh("div", { key: i, className: "mes-mono", style: { fontSize: FZ(12), padding: "6px 8px", borderRadius: 6, background: COLORS.bgInset } }, `${amgFmtDateTime(h.at)} · ${h.by || "—"} · ${h.action}${h.before !== null && h.before !== undefined ? " · trước: " + h.before : ""}${h.after !== null && h.after !== undefined ? " · sau: " + h.after : ""}${h.reason ? " · " + h.reason : ""}${h.results ? " · " + h.results : ""}`))),
      rkh("div", { className: "mm-act mes-no-print", style: { justifyContent: "flex-end", marginTop: 4 } },
        batch.status === "draft" && can.plan && rkh(Button, { "data-testid": "ann-submit", disabled: batch.items.length === 0 || cap.hardErrors.length > 0, onClick: () => act(() => amgAnnSubmit({ batchId: batch.id, expectedVersion: ver }), "Mẻ chuyển sang Chờ xác nhận") }, "Gửi xác nhận"),
        batch.status === "pending" && can.plan && rkh(Button, { onClick: () => act(() => amgAnnBackToDraft({ batchId: batch.id, expectedVersion: ver }), "Mẻ quay về Bản nháp") }, "Về bản nháp"),
        editable && can.plan && rkh(Button, { variant: "primary", "data-testid": "ann-start", disabled: batch.items.length === 0 || cap.hardErrors.length > 0 || !(batch.operator || "").trim(), title: !(batch.operator || "").trim() ? "Nhập người phụ trách ở bước lập mẻ" : "", onClick: () => act(() => amgAnnStart({ batchId: batch.id, expectedVersion: ver }), `Đã bắt đầu mẻ ${batch.code}`) }, "Xác nhận bắt đầu mẻ"),
        batch.status === "running" && can.plan && !paused && rkh(Button, { onClick: () => openSub({ kind: "ann-pause", id: batch.id }) }, "Tạm dừng"),
        batch.status === "running" && can.plan && paused && rkh(Button, { onClick: () => act(() => amgAnnResume({ batchId: batch.id, expectedVersion: ver }), "Đã tiếp tục mẻ") }, "Tiếp tục"),
        batch.status === "running" && can.plan && rkh(Button, { variant: "primary", "data-testid": "ann-finish", onClick: () => openSub({ kind: "ann-finish", id: batch.id }) }, "Kết thúc mẻ"),
        (batch.status === "draft" || batch.status === "pending" || batch.status === "running") && can.cancel && rkh(Button, { variant: "danger", "data-testid": "ann-cancel", onClick: () => openSub({ kind: "ann-cancel", id: batch.id }) }, "Hủy mẻ"),
        rkh(Button, { onClick: onClose }, "Đóng"))));
}
function AnnReasonModal({ title, label, confirmLabel, minLen, onClose, onSubmit }) {
  const [v, setV] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function go() { if (busy) return; setBusy(true); setError(""); try { await onSubmit(v); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); } }
  return rkh(Modal, { title, onClose, width: 480 }, rkh(AmgFieldBox, { label }, rkh("input", { className: "mes-input", "data-testid": "ann-reason", value: v, onChange: e => setV(e.target.value), style: amgInputStyle })), error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng"), rkh(Button, { variant: "primary", "data-testid": "ann-reason-go", disabled: busy || v.trim().length < (minLen || 3), onClick: go }, busy ? "Đang lưu..." : confirmLabel)));
}

/* Thêm một đơn vào mẻ ủ từ nút "Phân máy" của Kế hoạch: chọn máy Ủ nhiệt → mẻ nháp có sẵn hoặc mẻ mới → sản lượng */
function AnnAddOrderModal({ order, machines, batches, onClose, onDone }) {
  const ms = amgMachinesForStage(machines, AMG_ANN_STAGE);
  const [machineId, setMachineId] = useState("");
  const [qty, setQty] = useState(String(Math.max(0, amgStageInfo(order, [], AMG_ANN_STAGE).remain || 0) || ""));
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const m = ms.find(x => x.id === machineId);
  const editable = m ? amgAnnBatchesOf(batches, m.id).filter(b => b.status === "draft" || b.status === "pending").sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))[0] : null;
  const ck = amgAnnOrderEligibility(order);
  async function go() {
    if (busy) return; setBusy(true); setError("");
    try {
      let b = editable;
      if (!b) { const r = await amgAnnCreate({ machineId, plannedStart: new Date().toISOString(), operator: "", shift: amgCurrentShift().label }); b = r.batch; }
      await amgAnnAddItem({ batchId: b.id, orderId: order.id, plannedQty: qty });
      onDone(`Đã thêm ${order.spec || ""} vào mẻ ${b.code} (máy ${machineId})`, b.id); onClose();
    } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  return rkh(Modal, { title: `Ủ nhiệt · ${amgOrderLabel(order)}`, onClose, width: 600 },
    amgSummaryRows(order, [["Công đoạn", "Ủ nhiệt (một máy – nhiều mã/mẻ)"]]),
    !ck.ok && rkh(AmgNotice, { tone: "err" }, ck.reason),
    rkh(AmgFieldBox, { label: "Chọn máy Ủ nhiệt", hint: "Một máy ủ nhận nhiều mã hàng trong cùng một mẻ — không cần phân mỗi mã một máy." },
      rkh("div", { className: "mm-grid-m" }, ms.map(x => { const bad = x.status === "broken" || x.status === "maintenance"; const on = machineId === x.id; const st = amgAnnMachineStateMeta(amgAnnMachineState(x, batches));
        return rkh("button", { key: x.id, type: "button", "data-machine": x.id, disabled: bad, title: bad ? "Máy hỏng/bảo trì" : st.label, onClick: () => setMachineId(x.id), style: { padding: "7px 4px", borderRadius: 8, fontSize: FZ(12), fontWeight: 700, fontFamily: FONT_MONO, cursor: bad ? "not-allowed" : "pointer", border: `2px solid ${on ? st.color : `${st.color}66`}`, background: on ? st.color : `${st.color}14`, color: on ? "#fff" : COLORS.text, opacity: bad ? 0.5 : 1 } }, x.id); }))),
    m && rkh(AmgNotice, { tone: "info" }, editable ? `Sẽ thêm vào mẻ ${editable.code} (${editable.items.length}/${amgAnnMaxItems(m)} mã, ${fmtNum(amgAnnTotals(editable).planned)} kg).` : `Máy ${m.id} chưa có mẻ nháp — sẽ lập mẻ mới.`),
    rkh(AmgFieldBox, { label: "Sản lượng của mã này trong mẻ (kg)" }, rkh("input", { className: "mes-input", "data-testid": "ann-add-qty", inputMode: "decimal", value: qty, onChange: e => setQty(e.target.value), style: amgInputStyle })),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", "data-testid": "ann-add-go", disabled: busy || !ck.ok || !machineId || !(amgMmNum(qty) > 0), onClick: go }, busy ? "Đang lưu..." : "Thêm vào mẻ")));
}

/* ---------- Màn hình "Mẻ ủ nhiệt" ---------- */
function AnnealScreen({ orders, machines, batches, staff, can, notify, showAlert, focusBatchId, currentUser }) {
  amgMmEnsureCss();
  const [modal, setModal] = useState(focusBatchId ? { kind: "batch", id: focusBatchId } : null);
  const [fStatus, setFStatus] = useState("all"), [fMachine, setFMachine] = useState("all");
  const ms = useMemo(() => amgMachinesForStage(machines, AMG_ANN_STAGE), [machines]);
  const nowMs = Date.now();
  const counts = { annealing: 0, planned: 0, done: 0, idle: 0 }; let kgIn = 0;
  const states = {}; ms.forEach(m => { const s = amgAnnMachineState(m, batches, nowMs); states[m.id] = s; counts[s] = (counts[s] || 0) + 1; });
  (batches || []).forEach(b => { if (b.status === "running") kgIn += amgAnnTotals(b).planned; });
  const act = async (fn, okMsg) => { try { const r = await fn(); notify(r && (r.duplicate || r.unchanged) ? "Thao tác đã được ghi nhận trước đó" : okMsg); return r; } catch (e) { await showAlert(e.message || String(e), { title: "Không thực hiện được" }); } };
  const bt = modal && modal.id ? (batches || []).find(b => b.id === modal.id) : null;
  const mac = modal && modal.machineId ? ms.find(m => m.id === modal.machineId) : (bt ? ms.find(m => m.id === bt.machineId) : null);
  const list = (batches || []).map(amgAnnNorm).filter(b => (fStatus === "all" || b.status === fStatus) && (fMachine === "all" || b.machineId === fMachine)).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const sel = { className: "mes-input", style: { width: "auto", minWidth: 140 } };
  return rkh("div", { className: "mm-wrap", "data-testid": "anneal-screen" },
    rkh(GuideBox, { steps: ["Ủ nhiệt: MỘT máy ủ nhận 3–4 mã hàng khác nhau trong CÙNG MỘT MẺ. Mỗi mã có sản lượng riêng và vẫn gắn đúng đơn hàng gốc.", "Quy trình: Lập mẻ (Bản nháp) → thêm mã hàng + sản lượng → Gửi xác nhận → Xác nhận bắt đầu mẻ → Kết thúc mẻ và nhập sản lượng THỰC TẾ từng mã.", "Sản lượng thực tế từng mã được phép lớn hơn kế hoạch và lớn hơn số lượng đặt hàng — hệ thống chỉ cảnh báo màu cam và lưu đầy đủ.", "Số mã tối đa/mẻ mặc định 4 (cấu hình riêng từng máy); tải trọng chỉ kiểm tra khi máy đã được cấu hình tải trọng."] }),
    rkh("div", { className: "mm-kpis" }, MmKpi({ label: "Máy ủ", value: ms.length, color: COLORS.blue }), MmKpi({ label: "Đang ủ", value: counts.annealing || 0, sub: `${fmtNum(kgIn)} kg trong lò`, color: COLORS.green }), MmKpi({ label: "Đã lập mẻ", value: counts.planned || 0, color: COLORS.amber }), MmKpi({ label: "Hoàn thành hôm nay", value: counts.done || 0, color: COLORS.violet }), MmKpi({ label: "Đang trống", value: counts.idle || 0, color: COLORS.textFaint })),
    ms.length === 0 ? rkh(EmptyState, { title: "Danh mục chưa có máy Ủ nhiệt" }) :
      rkh("div", { className: "mm-cards" }, ms.map(m => {
        const s = states[m.id], meta = amgAnnMachineStateMeta(s), open = amgAnnOpenBatchOf(batches, m.id);
        return rkh("div", { key: m.id, className: "mes-card", "data-machine": m.id, "data-state": s, style: { padding: 0, overflow: "hidden", border: `2px solid ${meta.color}` } },
          rkh("div", { style: { background: meta.color, color: "#fff", padding: "7px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" } }, rkh("div", { className: "mes-mono", style: { fontSize: 20, fontWeight: 800 } }, m.id), rkh("div", { style: { fontWeight: 800, fontSize: 12.5 } }, meta.label)),
          rkh("div", { style: { padding: 14, display: "flex", flexDirection: "column", gap: 8 } },
            open ? rkh(AnnealMachineBody, { batch: open }) : rkh("div", { style: { textAlign: "center", padding: "12px 0", fontWeight: 800, color: COLORS.textFaint } }, "MÁY TRỐNG — CHƯA CÓ MẺ"),
            rkh("div", { style: { fontSize: FZ(11.5), color: COLORS.textFaint } }, `Tối đa ${amgAnnMaxItems(m)} mã/mẻ · tải trọng ${amgAnnMaxLoad(m) !== null ? fmtNum(amgAnnMaxLoad(m)) + " kg" : "chưa cấu hình"}`),
            rkh("div", { className: "mm-act", style: { justifyContent: "flex-start" } },
              open && rkh(Button, { size: "sm", variant: "primary", "data-testid": "ann-open-" + m.id, onClick: () => setModal({ kind: "batch", id: open.id }) }, "Mở mẻ"),
              can.plan && m.status !== "broken" && m.status !== "maintenance" && rkh(Button, { size: "sm", "data-testid": "ann-new-" + m.id, onClick: () => setModal({ kind: "create", machineId: m.id }) }, "+ Lập mẻ mới"),
              can.editMachines && rkh(Button, { size: "sm", variant: "ghost", "data-testid": "ann-cfg-" + m.id, onClick: () => setModal({ kind: "config", machineId: m.id }) }, "Cấu hình"))));
      })),
    rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden", "--mm-cols": "minmax(130px,1.2fr) minmax(70px,.7fr) minmax(110px,1fr) minmax(70px,.6fr) minmax(100px,.9fr) minmax(130px,1.1fr) 90px", "--mm-bd": COLORS.border } },
      rkh("div", { className: "amg-toolbar", style: { padding: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } }, rkh("b", null, "Lịch sử mẻ ủ"),
        rkh("select", Object.assign({ value: fMachine, onChange: e => setFMachine(e.target.value) }, sel), rkh("option", { value: "all" }, "Mọi máy"), ms.map(m => rkh("option", { key: m.id, value: m.id }, m.id))),
        rkh("select", Object.assign({ value: fStatus, onChange: e => setFStatus(e.target.value) }, sel), rkh("option", { value: "all" }, "Mọi trạng thái"), Object.keys(AMG_ANN_STATUS).map(k => rkh("option", { key: k, value: k }, amgAnnStatusMeta(k).label))), rkh("span", { style: { marginLeft: "auto", fontSize: FZ(12), color: COLORS.textDim } }, `${list.length} mẻ`)),
      list.length === 0 ? rkh(EmptyState, { title: "Chưa có mẻ nào" }) : rkh("div", null,
        rkh("div", { className: "mm-hdr" }, ["Mã mẻ", "Máy", "Thời gian", "Số mã", "Tổng kế hoạch", "Thực tế", ""].map((h, i) => rkh("div", { key: i, className: i === 4 || i === 5 ? "mm-num" : "" }, h))),
        list.slice(0, 60).map(b => { const tt = amgAnnTotals(b), sm = amgAnnStatusMeta(b.status), over = b.items.some(i => Number(i.overOrder) > 0);
          return rkh("div", { key: b.id, className: "mm-row", "data-batch": b.id, style: { "--mm-c": sm.color } },
            rkh("div", { className: "mm-c mes-mono", "data-l": "Mã mẻ", style: { fontWeight: 800 } }, b.code || b.id, rkh("div", null, rkh(Badge, { color: sm.color }, sm.label))),
            rkh("div", { className: "mm-c mes-mono", "data-l": "Máy" }, b.machineId), rkh("div", { className: "mm-c", "data-l": "Thời gian", style: { fontSize: FZ(12) } }, amgFmtDateTime(b.startedAt || b.plannedStart || b.createdAt), b.endedAt ? " → " + amgFmtDateTime(b.endedAt) : ""),
            rkh("div", { className: "mm-c", "data-l": "Số mã" }, tt.count), rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Kế hoạch" }, `${fmtNum(tt.planned)} kg`),
            rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế", style: { color: over ? COLORS.orange : COLORS.text, fontWeight: over ? 800 : 400 } }, tt.actual !== null ? `${fmtNum(tt.actual)} kg` : "—", over && rkh("div", { className: "mm-over", style: { fontSize: FZ(11) } }, "có mã vượt đơn")),
            rkh("div", { className: "mm-c mm-act" }, rkh(Button, { size: "sm", onClick: () => setModal({ kind: "batch", id: b.id }) }, "Mở"))); }))),
    modal && modal.kind === "create" && mac && rkh(AnnCreateModal, { machine: mac, staff, onClose: () => setModal(null), onDone: (m, id) => { notify(m); setTimeout(() => setModal({ kind: "batch", id }), 60); } }),
    modal && modal.kind === "config" && mac && rkh(AnnConfigModal, { machine: mac, onClose: () => setModal(null), onDone: m => notify(m) }),
    modal && (modal.kind === "batch" || modal.kind === "ann-pause" || modal.kind === "ann-finish" || modal.kind === "ann-cancel") && bt && mac && rkh(AnnBatchModal, { batch: amgAnnNorm(bt), machine: mac, orders, batches, staff, can, act, onClose: () => setModal(null), openSub: m => setModal(Object.assign({ back: bt.id }, m)) }),
    modal && modal.kind === "ann-pause" && bt && rkh(AnnReasonModal, { title: `Tạm dừng mẻ ${bt.code}`, label: "Lý do tạm dừng", confirmLabel: "Tạm dừng mẻ", onClose: () => setModal({ kind: "batch", id: bt.id }), onSubmit: v => amgAnnPause({ batchId: bt.id, reason: v, expectedVersion: bt.version || 0 }).then(() => notify("Đã tạm dừng mẻ")) }),
    modal && modal.kind === "ann-cancel" && bt && rkh(AnnReasonModal, { title: `Hủy mẻ ${bt.code}`, label: "Lý do hủy mẻ", confirmLabel: "Hủy mẻ", onClose: () => setModal({ kind: "batch", id: bt.id }), onSubmit: v => amgAnnCancel({ batchId: bt.id, reason: v, expectedVersion: bt.version || 0 }).then(() => { notify("Đã hủy mẻ"); }) }),
    modal && modal.kind === "ann-finish" && bt && rkh(AnnFinishModal, { batch: amgAnnNorm(bt), orders, onClose: () => setModal({ kind: "batch", id: bt.id }), onDone: m => { notify(m); } }));
}
