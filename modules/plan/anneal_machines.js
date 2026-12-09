/* ===================== Ủ NHIỆT — MỘT MÁY · NHIỀU ĐƠN HÀNG ĐỘC LẬP (v82) =====================
   Thay thế hoàn toàn "Mẻ ủ nhiệt" (v81). Mỗi đơn hàng trên máy là MỘT lệnh sản xuất (productionRuns) có ID, trạng thái, thời gian bắt đầu/kết thúc,
   sản lượng kế hoạch/thực tế và lịch sử riêng. Hoàn thành / tạm dừng / ghi sản lượng một đơn KHÔNG ảnh hưởng các đơn khác của máy.
   Nghiệp vụ nằm ở domain/flow.js + domain/multimachine.js + data/flowdata.js; file này chỉ hiển thị và gọi các hàm đó.
   Thành phần:
     1) AnnealRunLines          : danh sách đơn đang xử lý của một máy (dùng trong thẻ máy, Trung tâm điều hành, TV).
     2) AnnealMachinesScreen    : màn hình quản lý — từng máy là một thẻ, bên trong là danh sách nhiều đơn hàng.
     3) AnnLegacyBanner         : (chỉ Admin) chuyển dữ liệu "mẻ ủ" cũ sang bản ghi phân công theo máy — an toàn, chạy lại không tạo trùng. */

const AMG_ANN_UI_CSS = `
.an-wrap{display:flex;flex-direction:column;gap:12px}
.an-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.an-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.an-chips{display:flex;gap:6px;flex-wrap:wrap}
.an-chip{padding:6px 12px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer;border:2px solid var(--an-bd,#3334);background:transparent;color:inherit}
.an-chip[aria-pressed="true"]{border-color:var(--an-c,#C8101A);background:var(--an-cbg,#C8101A18)}
.an-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,540px),1fr));gap:14px;align-items:start}
.an-card{border-radius:14px;overflow:hidden;border:2px solid var(--an-c,#888);background:var(--an-bg,transparent);min-width:0}
.an-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 14px;background:var(--an-c,#888);color:#fff}
.an-head-id{font-size:20px;font-weight:800;line-height:1.1}
.an-sum{display:flex;gap:14px;flex-wrap:wrap;padding:8px 14px;font-size:12.5px;border-bottom:1px solid var(--an-bd,#3334)}
.an-run{display:flex;flex-direction:column;gap:6px;padding:10px 14px;border-bottom:1px solid var(--an-bd,#3334);border-left:5px solid var(--an-rc,#888);min-width:0}
.an-run-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap}
.an-run-name{font-weight:800;font-size:14.5px;min-width:0;overflow-wrap:anywhere}
.an-run-meta{font-size:12px;opacity:.75;display:flex;gap:4px 12px;flex-wrap:wrap}
.an-bar{height:9px;border-radius:6px;background:var(--an-track,#0002);overflow:hidden}
.an-bar>i{display:block;height:100%;border-radius:6px}
.an-qty{display:flex;gap:6px 16px;flex-wrap:wrap;font-variant-numeric:tabular-nums;font-size:13px}
.an-act{display:flex;gap:6px;flex-wrap:wrap}
.an-empty{padding:18px 14px;text-align:center;font-weight:800;letter-spacing:.03em;opacity:.55}
.an-foot{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px}
.an-done{padding:6px 14px 10px}
.an-done-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;padding:5px 0;border-bottom:1px dashed var(--an-bd,#3334)}
.an-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding:5px 8px;border-radius:8px;border-left:4px solid var(--an-rc,#888)}
@media (max-width:520px){.an-head-id{font-size:17px}.an-run{padding:9px 10px}.an-foot{padding:8px 10px}}
`;
function amgAnnEnsureCss() {
  try { if (typeof document !== "undefined" && !document.getElementById("amg-an-css")) { const s = document.createElement("style"); s.id = "amg-an-css"; s.textContent = AMG_ANN_UI_CSS; document.head.appendChild(s); } } catch (e) {}
}
function amgAnnStatusInfo(status) {
  const g = AMG_ANN_RUN_GROUPS.find(x => x.key === status) || AMG_ANN_RUN_GROUPS[2];
  return { key: g.key, label: g.label, color: COLORS[g.color] || "#888" };
}
const amgAnnCode = o => (o && String(o.orderCode || "").trim() ? "[" + String(o.orderCode).trim() + "] " : "");

/* ---------- 1) Danh sách đơn của một máy (chỉ đọc) ---------- */
function AnnealRunLines({ runs, orders, tv, dark }) {
  const list = amgSortOpenRuns(runs || []);
  const txt = tv || dark ? "#F1F6FF" : COLORS.text, dim = tv || dark ? "#8EA3C2" : COLORS.textFaint;
  return rkh("div", { className: "an-lines", "data-testid": "anneal-lines", style: { display: "flex", flexDirection: "column", gap: tv ? 6 : 4, minWidth: 0 } },
    list.map(r => {
      const oi = amgRunOrderInfo(r, orders), st = amgAnnStatusInfo(r.productionStatus), unit = r.unit || "kg";
      const planned = Number(r.plannedQuantity) || 0, produced = Number(r.producedQuantity) || 0, pct = amgRunProgressPct(r);
      return rkh("div", { key: r.id, className: "an-line", "data-run": r.id, "data-status": r.productionStatus, "data-order": r.orderId, style: { "--an-rc": st.color, background: tv || dark ? "#0B1A30" : COLORS.bgInset } },
        rkh("div", { style: { minWidth: 0, overflowWrap: "anywhere", fontWeight: 800, fontSize: tv ? 20 : 13, color: txt, lineHeight: 1.25 } }, amgAnnCode(oi.order) + (oi.customer || "—"), rkh("span", { style: { fontWeight: 600, color: dim } }, " · " + (oi.spec || "—"))),
        rkh("span", { style: { fontSize: tv ? 15 : 11, fontWeight: 800, padding: "1px 9px", borderRadius: 999, color: st.color, border: `1px solid ${st.color}`, background: `${st.color}22`, whiteSpace: "nowrap", alignSelf: "start" } }, st.label),
        rkh("div", { className: "mes-mono", style: { gridColumn: "1 / -1", fontSize: tv ? 17 : 12, color: dim, display: "flex", alignItems: "center", gap: 8 } },
          rkh("span", { style: { flexShrink: 0 } }, `${fmtNum(produced)} / ${fmtNum(planned)} ${unit}${pct === null ? "" : " · " + Math.round(pct) + "%"}`),
          rkh("div", { className: "an-bar", style: { flex: 1, minWidth: 30, "--an-track": tv || dark ? "#1B3358" : COLORS.border } }, rkh("i", { style: { width: Math.min(100, pct || 0) + "%", background: st.color } }))));
    }));
}

/* ---------- 2) Một đơn hàng trên máy ---------- */
function AnnRunItem({ run, orders, can, openModal, act, down }) {
  const oi = amgRunOrderInfo(run, orders), o = oi.order, st = amgAnnStatusInfo(run.productionStatus);
  const open = amgIsOpenRun(run), unit = run.unit || "kg";
  const planned = Number(run.plannedQuantity) || 0, produced = Number(run.producedQuantity) || 0, pct = amgRunProgressPct(run);
  const live = run.productionStatus === "running" || run.productionStatus === "paused";
  const now = amgUseNow(live), tm = run.startedAt ? amgRunTiming(run, now, o) : null;
  const over = amgRunOverPlan(run);
  return rkh("div", { className: "an-run", "data-run": run.id, "data-status": run.productionStatus, "data-order": run.orderId, style: { "--an-rc": st.color, "--an-bd": COLORS.border } },
    rkh("div", { className: "an-run-top" },
      rkh("div", { className: "an-run-name" }, amgAnnCode(o) + (oi.customer || "—"), rkh("span", { style: { fontWeight: 600, color: COLORS.textDim } }, " · " + (oi.spec || "—"))),
      rkh(Badge, { color: st.color }, st.label)),
    rkh("div", { className: "an-run-meta" },
      oi.materialCode && rkh("span", null, "Nguyên liệu " + oi.materialCode),
      o && typeof o.quantity === "number" && rkh("span", null, `SL đặt hàng ${fmtNum(o.quantity)} ${amgOrderUnit(o)}`),
      o && o.deliveryDate && rkh("span", null, "Giao " + amgFmtDate(o.deliveryDate)),
      !oi.found && rkh("span", { style: { color: COLORS.red, fontWeight: 700 } }, "Đơn gốc không còn tồn tại")),
    rkh("div", { className: "an-qty" },
      rkh("span", null, "Kế hoạch ", rkh("b", { className: "mes-mono" }, `${fmtNum(planned)} ${unit}`)),
      rkh("span", null, "Thực tế ", rkh("b", { className: "mes-mono", "data-testid": "an-actual", style: { color: over > 0 ? COLORS.orange : COLORS.text } }, `${fmtNum(produced)} ${unit}`)),
      rkh("span", null, "Còn lại ", rkh("b", { className: "mes-mono" }, `${fmtNum(amgRunRemainPlan(run))} ${unit}`)),
      over > 0 && rkh("span", { style: { color: COLORS.orange, fontWeight: 800 } }, `vượt KH +${fmtNum(over)}`)),
    rkh("div", { className: "an-bar", style: { "--an-track": COLORS.border } }, rkh("i", { style: { width: Math.min(100, pct || 0) + "%", background: st.color } })),
    rkh("div", { className: "an-run-meta" },
      rkh("span", null, run.startedAt ? "Bắt đầu " + amgFmtDateTime(run.startedAt) : "Chưa bắt đầu"),
      run.endedAt && rkh("span", null, "Hoàn thành " + amgFmtDateTime(run.endedAt)),
      rkh("span", null, (run.operator || "—") + " · " + (run.shift || "—")),
      tm && live && rkh("span", { className: "mes-mono", style: { fontWeight: 700 } }, "⏱ " + amgClock(tm.netMs)),
      run.productionStatus === "paused" && (run.pauses || []).slice(-1)[0] && rkh("span", { style: { color: COLORS.amber, fontWeight: 700 } }, "Tạm dừng: " + ((run.pauses || []).slice(-1)[0].reason || ""))),
    rkh("div", { className: "an-act mes-no-print" },
      open && can.plan && !down && run.productionStatus === "assigned" && rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-start-" + run.id, onClick: () => openModal({ kind: "start", runId: run.id }) }, "Bắt đầu"),
      open && can.output && !down && run.productionStatus === "running" && rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-output-" + run.id, onClick: () => openModal({ kind: "output", runId: run.id }) }, "Ghi sản lượng"),
      open && can.plan && run.productionStatus === "running" && rkh(Button, { size: "sm", "data-testid": "an-pause-" + run.id, onClick: () => openModal({ kind: "pause", runId: run.id }) }, "Tạm dừng"),
      open && can.plan && !down && run.productionStatus === "paused" && rkh(Button, { size: "sm", "data-testid": "an-resume-" + run.id, onClick: () => act(() => amgFlowResume(run.id), `Đã tiếp tục chạy đơn ${amgOrderLabelById(run.orderId)} trên máy ${run.machineId}`) }, "Tiếp tục"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "an-adjust-" + run.id, onClick: () => openModal({ kind: "adjust-run", runId: run.id }) }, "Điều chỉnh"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "an-finish-" + run.id, onClick: () => openModal({ kind: "finish", runId: run.id }) }, "Hoàn thành đơn"),
      open && can.plan && produced === 0 && rkh(Button, { size: "sm", variant: "danger", "data-testid": "an-drop-" + run.id, title: "Bỏ đơn chưa sản xuất khỏi máy", onClick: () => openModal({ kind: "cancel", runId: run.id }) }, "Bỏ đơn"),
      rkh(Button, { size: "sm", variant: "ghost", "data-testid": "an-history-" + run.id, onClick: () => openModal({ kind: "rundetail", runId: run.id }) }, "Lịch sử")));
}

/* ---------- 3) Thẻ một máy ủ nhiệt ---------- */
function AnnMachineCard({ machine, runs, orders, can, openModal, act, filter }) {
  const [showDone, setShowDone] = useState(false);
  const state = amgMachineCardState(machine, runs), meta = amgCardStatusMeta(state);
  const g = amgAnnealMachineRuns(runs, machine.id, 20), tot = amgAnnealMachineTotals(runs, machine.id);
  const down = machine.status === "broken" || machine.status === "maintenance";
  const keep = r => filter(r);
  const openList = g.open.filter(keep), doneList = g.completed.filter(keep);
  return rkh("div", { className: "an-card", "data-machine": machine.id, "data-state": state, "data-testid": "an-card-" + machine.id, style: { "--an-c": meta.color, "--an-bd": COLORS.border, "--an-bg": COLORS.bgPanel } },
    rkh("div", { className: "an-head" },
      rkh("div", null, rkh("div", { className: "an-head-id mes-mono" }, machine.id), rkh("div", { style: { fontSize: 12, opacity: 0.92 } }, machine.typeLabel || "Máy ủ nhiệt")),
      rkh("div", { className: state === "running" ? "pulse-dot" : undefined, style: { fontWeight: 800, fontSize: 13, letterSpacing: ".03em" } }, meta.label)),
    rkh("div", { className: "an-sum", style: { color: COLORS.textDim } },
      rkh("span", null, rkh("b", { "data-testid": "an-open-count" }, tot.openCount), " đơn đang xử lý"),
      rkh("span", { style: { color: COLORS.green } }, rkh("b", null, tot.runningCount), " đang chạy"),
      tot.pausedCount > 0 && rkh("span", { style: { color: COLORS.amber } }, rkh("b", null, tot.pausedCount), " tạm dừng"),
      rkh("span", { style: { color: COLORS.blue } }, rkh("b", null, tot.waitingCount), " chờ xử lý"),
      rkh("span", { className: "mes-mono" }, `KH ${fmtNum(tot.planned)} kg · TT ${fmtNum(tot.produced)} kg`)),
    down && rkh("div", { style: { margin: "8px 14px 0", padding: 9, borderRadius: 8, background: meta.color, color: "#fff", fontWeight: 800, fontSize: 13, textAlign: "center" } }, machine.status === "broken" ? "⛔ MÁY HỎNG — KHÔNG NHẬN ĐƠN MỚI" : "🔧 ĐANG BẢO TRÌ — KHÔNG NHẬN ĐƠN MỚI"),
    openList.length === 0
      ? rkh("div", { className: "an-empty" }, g.open.length === 0 ? "MÁY TRỐNG — CHƯA CÓ ĐƠN" : "Không có đơn khớp bộ lọc")
      : openList.map(r => rkh(AnnRunItem, { key: r.id, run: r, orders, can, openModal, act, down })),
    rkh("div", { className: "an-foot mes-no-print" },
      can.plan && !down && rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-add-" + machine.id, onClick: () => openModal({ kind: "assign", machineId: machine.id, stageKey: AMG_ANNEAL_STAGE }) }, "+ Thêm đơn vào máy"),
      rkh(Button, { size: "sm", variant: "ghost", onClick: () => openModal({ kind: "history", machineId: machine.id }) }, "Lịch sử phân công"),
      g.completedTotal > 0 && rkh(Button, { size: "sm", variant: "ghost", "data-testid": "an-toggle-done-" + machine.id, onClick: () => setShowDone(v => !v) }, `${showDone ? "Ẩn" : "Xem"} đã hoàn thành (${g.completedTotal})`),
      can.editMachines && rkh(Button, { size: "sm", variant: "ghost", onClick: () => openModal({ kind: "status", machineId: machine.id }) }, "Trạng thái máy")),
    showDone && rkh("div", { className: "an-done", "data-testid": "an-done-" + machine.id },
      doneList.length === 0 ? rkh("div", { style: { fontSize: 12, color: COLORS.textFaint } }, "Không có đơn hoàn thành khớp bộ lọc") : doneList.map(r => {
        const oi = amgRunOrderInfo(r, orders);
        return rkh("div", { key: r.id, className: "an-done-row", "data-run": r.id },
          rkh("span", { style: { fontWeight: 700 } }, amgAnnCode(oi.order) + (oi.customer || "—") + " · " + (oi.spec || "—")),
          rkh("span", { className: "mes-mono" }, `${fmtNum(r.producedQuantity || 0)} / ${fmtNum(r.plannedQuantity || 0)} ${r.unit || "kg"}`),
          rkh("span", { style: { color: COLORS.textFaint } }, (r.endedAt ? amgFmtDateTime(r.endedAt) : "—")),
          rkh(Button, { size: "sm", variant: "ghost", onClick: () => openModal({ kind: "rundetail", runId: r.id }) }, "Chi tiết"));
      })));
}

/* ---------- 4) Chuyển dữ liệu mẻ ủ cũ (chỉ Admin) ---------- */
function AnnLegacyBanner({ currentUser, onDone }) {
  const { askConfirm, showAlert } = useDialog();
  const [scan, setScan] = useState(null);
  const [busy, setBusy] = useState(false);
  const isRoot = amgFlowCan(currentUser, "force_delete");
  useEffect(() => { let off = false; if (isRoot && typeof amgAnnLegacyScan === "function") amgAnnLegacyScan().then(r => { if (!off) setScan(r); }).catch(() => {}); return () => { off = true; }; }, [isRoot]);
  if (!isRoot || !scan || scan.pending === 0) return null;
  async function go() {
    if (busy) return;
    if (!await askConfirm(`Chuyển ${scan.pending} mẻ ủ cũ (${scan.items} dòng đơn) sang bản ghi phân công theo máy?\n\n• Dữ liệu mẻ cũ được GIỮ NGUYÊN (chỉ đánh dấu đã chuyển).\n• Mẻ đang chờ/đang chạy → các đơn tương ứng trên máy; mẻ đã hoàn thành → lịch sử đơn đã hoàn thành.\n• Chạy lại không tạo trùng.`, { title: "Chuyển dữ liệu mẻ ủ cũ", confirmLabel: "Chuyển dữ liệu" })) return;
    setBusy(true);
    try { const r = await amgAnnLegacyMigrate(); setScan({ pending: 0, items: 0 }); if (onDone) onDone(`Đã chuyển ${r.migratedBatches} mẻ → ${r.createdRuns} đơn trên máy` + (r.skippedRuns ? ` (${r.skippedRuns} đơn đã có sẵn, bỏ qua)` : "")); }
    catch (e) { await showAlert(e.message || String(e), { title: "Không chuyển được dữ liệu" }); }
    finally { setBusy(false); }
  }
  return rkh(AmgNotice, { tone: "warn" },
    rkh("div", { style: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" } },
      rkh("span", null, `Còn ${scan.pending} mẻ ủ nhiệt cũ (v81) chưa chuyển sang cách quản lý mới "một máy – nhiều đơn hàng". Dữ liệu cũ không bị xóa.`),
      rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-migrate", disabled: busy, onClick: go }, busy ? "Đang chuyển..." : "Chuyển dữ liệu cũ")));
}

/* ---------- 5) Màn hình quản lý máy ủ nhiệt ---------- */
const AMG_ANN_FILTERS = [{ key: "all", label: "Tất cả" }, { key: "running", label: "Đang chạy" }, { key: "assigned", label: "Chờ xử lý" }, { key: "paused", label: "Tạm dừng" }, { key: "completed", label: "Đã hoàn thành" }];
function AnnealMachinesScreen({ orders, machines, runs, can, openModal, act, notify, currentUser, initialQ }) {
  amgAnnEnsureCss();
  const [q, setQ] = useState(initialQ || "");
  const [f, setF] = useState("all");
  const list = useMemo(() => amgMachinesForStage(machines, AMG_ANNEAL_STAGE), [machines]);
  const nq = amgSearchNorm(q);
  const orderMap = useMemo(() => { const m = {}; (orders || []).forEach(o => { m[o.id] = o; }); return m; }, [orders]);
  const runMatch = r => {
    if (f !== "all" && r.productionStatus !== f) return false;
    if (!nq) return true;
    const oi = amgRunOrderInfo(r, orders), o = orderMap[r.orderId];
    return amgSearchNorm([r.machineId, oi.customer, oi.spec, oi.materialCode, o && o.orderCode, r.operator].join(" ")).indexOf(nq) > -1;
  };
  const machineMatch = m => (!nq && f === "all") || amgSearchNorm(m.id).indexOf(nq) > -1 && f === "all" || amgAnnealMachineRuns(runs, m.id, 20).open.concat(amgAnnealMachineRuns(runs, m.id, 20).completed).some(runMatch);
  const shown = list.filter(machineMatch);
  const all = list.map(m => amgAnnealMachineTotals(runs, m.id));
  const sum = k => Math.round(all.reduce((s, t) => s + t[k], 0) * 100) / 100;
  const kpi = (label, value, color, sub) => rkh("div", { key: label, className: "mm-kpi", style: { "--mm-c": color, "--mm-bd": COLORS.border, "--mm-bg": COLORS.bgPanel } },
    rkh("div", { className: "mm-kpi-l", style: { color: COLORS.textDim } }, label), rkh("div", { className: "mm-kpi-v mes-mono", style: { color: COLORS.text } }, value), sub && rkh("div", { className: "mm-kpi-s", style: { color: COLORS.textFaint } }, sub));
  amgMmEnsureCss();
  return rkh("div", { className: "an-wrap", "data-testid": "anneal-screen" },
    rkh(AmgNotice, { tone: "info" }, "Một máy ủ nhiệt có thể chạy NHIỀU đơn hàng cùng lúc. Mỗi đơn là một dòng độc lập: có trạng thái, thời gian bắt đầu/kết thúc, sản lượng kế hoạch và thực tế riêng — hoàn thành hay tạm dừng một đơn không ảnh hưởng các đơn còn lại của máy."),
    rkh(AnnLegacyBanner, { currentUser, onDone: m => notify && notify(m) }),
    rkh("div", { className: "mm-kpis" },
      kpi("Máy ủ nhiệt", list.length, COLORS.blue, `${all.filter(t => t.openCount > 0).length} máy đang có đơn`),
      kpi("Đơn đang chạy", all.reduce((s, t) => s + t.runningCount, 0), COLORS.green),
      kpi("Chờ xử lý / tạm dừng", all.reduce((s, t) => s + t.waitingCount + t.pausedCount, 0), COLORS.amber),
      kpi("Kế hoạch đơn mở", `${fmtNum(sum("planned"))} kg`, COLORS.violet),
      kpi("Thực tế đơn mở", `${fmtNum(sum("produced"))} kg`, COLORS.copper)),
    rkh("div", { className: "an-tools mes-no-print" },
      rkh("input", { className: "mes-input", "data-testid": "an-search", placeholder: "Tìm máy, khách hàng, quy cách, mã đơn...", value: q, onChange: e => setQ(e.target.value), style: { maxWidth: 360, flex: "1 1 220px" } }),
      rkh("div", { className: "an-chips", role: "group", "aria-label": "Lọc theo trạng thái đơn", style: { "--an-bd": COLORS.border, "--an-c": COLORS.copper, "--an-cbg": `${COLORS.copper}16` } },
        AMG_ANN_FILTERS.map(x => rkh("button", { key: x.key, type: "button", className: "an-chip", "data-testid": "an-filter-" + x.key, "aria-pressed": f === x.key, onClick: () => setF(x.key), style: { color: f === x.key ? COLORS.copper : COLORS.textDim } }, x.label)))),
    list.length === 0 ? rkh(EmptyState, { title: "Chưa có máy ủ nhiệt trong danh mục máy" }) :
      shown.length === 0 ? rkh(EmptyState, { title: "Không có máy/đơn nào khớp bộ lọc" }) :
        rkh("div", { className: "an-grid" }, shown.map(m => rkh(AnnMachineCard, { key: m.id, machine: m, runs, orders, can, openModal, act, filter: runMatch }))));
}
