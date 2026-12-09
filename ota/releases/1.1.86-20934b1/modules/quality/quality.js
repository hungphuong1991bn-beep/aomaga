/* ===================== QC / SCRAP PAGE ===================== */
function ScrapAddModal({
  onClose,
  onSave,
  currentUser,
  orders,
  editRecord
}) {
  const isEdit = !!editRecord;
  const _stageList = STAGES.filter(s => amgInStageScope(amgTrustedUser(currentUser), s.key)); // Tổ trưởng chỉ chọn công đoạn của tổ mình
  const defaultStage = currentUser?.team && TEAM_STAGE_OPTIONS[currentUser.team]?.[0] || (_stageList[0] || STAGES[0]).key;
  const [form, setForm] = useState(() => editRecord ? {
    date: (editRecord.date || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
    stage: editRecord.stage || defaultStage,
    spec: editRecord.spec || "",
    customer: editRecord.customer || "",
    materialCode: editRecord.materialCode || "",
    qty: editRecord.qty != null ? String(editRecord.qty) : "",
    unit: editRecord.unit || "kg",
    reason: editRecord.reason || ""
  } : {
    date: new Date().toISOString().slice(0, 10),
    stage: defaultStage,
    spec: "",
    customer: "",
    materialCode: "",
    qty: "",
    unit: "kg",
    reason: ""
  });
  const [orderId, setOrderId] = useState("");
  const customers = useMemo(() => [...new Set(orders.map(o => o.customer).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [orders]);
  const specs = useMemo(() => [...new Set(orders.map(o => o.spec !== null && o.spec !== undefined ? String(o.spec) : "").filter(Boolean))].sort((a, b) => a.localeCompare(b)), [orders]);
  const materialCodes = useMemo(() => [...new Set(orders.map(o => o.materialCode).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [orders]);
  function pickOrder(id) {
    setOrderId(id);
    const o = orders.find(x => x.id === id);
    if (o) setForm(f => ({
      ...f,
      customer: o.customer || "",
      spec: o.spec !== null && o.spec !== undefined ? String(o.spec) : "",
      materialCode: o.materialCode || ""
    }));
  }
  function submit() {
    if (!form.qty || parseFloat(form.qty) <= 0) return;
    if (isEdit) {
      onSave({
        ...editRecord,
        ...form,
        qty: parseFloat(form.qty)
      });
    } else {
      onSave({
        ...form,
        id: uid("PL"),
        qty: parseFloat(form.qty),
        recordedBy: currentUser.username
      });
    }
    onClose();
  }
  return /*#__PURE__*/React.createElement(Modal, {
    title: isEdit ? "Sửa ghi nhận phế liệu" : "Ghi nhận phế liệu",
    onClose: onClose,
    width: 520
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Lấy nhanh từ đơn hàng có sẵn (tuỳ chọn)",
    hint: "Chọn để tự điền khách hàng, quy cách & mã liệu, hoặc bỏ qua để tự nhập tay."
  }, /*#__PURE__*/React.createElement("select", {
    className: "mes-input",
    value: orderId,
    onChange: e => pickOrder(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "— Tự nhập tay —"), orders.map(o => /*#__PURE__*/React.createElement("option", {
    key: o.id,
    value: o.id
  }, o.customer, " · ", o.spec)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Field, {
    label: "Ngày"
  }, /*#__PURE__*/React.createElement("input", {
    className: "mes-input",
    type: "date",
    value: form.date,
    onChange: e => setForm(f => ({
      ...f,
      date: e.target.value
    }))
  })), /*#__PURE__*/React.createElement(Field, {
    label: "Công đoạn"
  }, /*#__PURE__*/React.createElement("select", {
    className: "mes-input",
    value: form.stage,
    onChange: e => setForm(f => ({
      ...f,
      stage: e.target.value
    }))
  }, _stageList.map(s => /*#__PURE__*/React.createElement("option", {
    key: s.key,
    value: s.key
  }, s.label)))), /*#__PURE__*/React.createElement(Field, {
    label: "Khách hàng / Đơn hàng"
  }, /*#__PURE__*/React.createElement("input", {
    className: "mes-input",
    list: "mes-scrap-customers",
    value: form.customer,
    onChange: e => {
      setOrderId("");
      setForm(f => ({
        ...f,
        customer: e.target.value
      }));
    },
    placeholder: "Chọn hoặc nhập tên khách hàng"
  }), /*#__PURE__*/React.createElement("datalist", {
    id: "mes-scrap-customers"
  }, customers.map(c => /*#__PURE__*/React.createElement("option", {
    key: c,
    value: c
  })))), /*#__PURE__*/React.createElement(Field, {
    label: "Quy cách"
  }, /*#__PURE__*/React.createElement("input", {
    className: "mes-input",
    list: "mes-scrap-specs",
    value: form.spec,
    onChange: e => {
      setOrderId("");
      setForm(f => ({
        ...f,
        spec: e.target.value
      }));
    },
    placeholder: "Chọn hoặc nhập quy cách"
  }), /*#__PURE__*/React.createElement("datalist", {
    id: "mes-scrap-specs"
  }, specs.map(s => /*#__PURE__*/React.createElement("option", {
    key: s,
    value: s
  })))), /*#__PURE__*/React.createElement(Field, {
    label: "Mã liệu (A/B/C)"
  }, /*#__PURE__*/React.createElement("select", {
    className: "mes-input",
    value: form.materialCode,
    onChange: e => {
      setOrderId("");
      setForm(f => ({
        ...f,
        materialCode: e.target.value
      }));
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "— Chọn mã liệu —"), ["A", "B", "C"].map(m => /*#__PURE__*/React.createElement("option", {
    key: m,
    value: m
  }, m)))), /*#__PURE__*/React.createElement(Field, {
    label: "Khối lượng phế liệu"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("input", {
    className: "mes-input",
    type: "number",
    min: "0",
    step: "0.1",
    value: form.qty,
    onChange: e => setForm(f => ({
      ...f,
      qty: e.target.value
    }))
  }), /*#__PURE__*/React.createElement("select", {
    className: "mes-input",
    style: {
      width: 70
    },
    value: form.unit,
    onChange: e => setForm(f => ({
      ...f,
      unit: e.target.value
    }))
  }, /*#__PURE__*/React.createElement("option", {
    value: "kg"
  }, "kg"), /*#__PURE__*/React.createElement("option", {
    value: "m"
  }, "m"), /*#__PURE__*/React.createElement("option", {
    value: "cuộn"
  }, "cuộn"))))), /*#__PURE__*/React.createElement(Field, {
    label: "Nguyên nhân"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
      gap: 14,
      marginBottom: 8
    }
  }, [{
    label: "Lỗi Con Người",
    match: "con người",
    color: COLORS.blue
  }, {
    label: "Lỗi do máy",
    match: "máy",
    color: COLORS.orange
  }].map(col => /*#__PURE__*/React.createElement("div", {
    key: col.label
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: FZ(12),
      fontWeight: 700,
      color: col.color,
      textTransform: "uppercase",
      letterSpacing: ".03em",
      marginBottom: 6
    }
  }, col.label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 6
    }
  }, SCRAP_REASONS.filter(r => {
    const hasHuman = r.source.includes("con người");
    const hasMachine = r.source.includes("máy");
    if (!hasHuman && !hasMachine) return true; // nguyên nhân do vật liệu/quy trình -> hiện ở cả 2 cột
    return col.match === "con người" ? hasHuman : hasMachine;
  }).map(r => /*#__PURE__*/React.createElement("button", {
    key: r.name,
    type: "button",
    title: `${r.cause} (${r.source})`,
    onClick: () => setForm(f => ({
      ...f,
      reason: `${r.name} (${col.label}) — ${r.cause}`
    })),
    style: {
      fontSize: FZ(12),
      padding: "5px 10px",
      borderRadius: 999,
      cursor: "pointer",
      border: form.reason.startsWith(r.name) ? `1px solid ${COLORS.copper}` : `1px solid ${COLORS.borderLight}`,
      background: form.reason.startsWith(r.name) ? `${COLORS.copper}20` : COLORS.bgPanel2,
      color: form.reason.startsWith(r.name) ? COLORS.copperBright : COLORS.textDim,
      fontWeight: form.reason.startsWith(r.name) ? 700 : 500
    }
  }, r.name)))))), /*#__PURE__*/React.createElement("textarea", {
    className: "mes-input",
    rows: 2,
    value: form.reason,
    onChange: e => setForm(f => ({
      ...f,
      reason: e.target.value
    })),
    placeholder: "Chọn nhanh phía trên, hoặc gõ nguyên nhân khác tại đây..."
  })), /*#__PURE__*/React.createElement(Button, {
    variant: "primary",
    onClick: submit,
    style: {
      width: "100%",
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Save, {
    size: 14
  }), isEdit ? " Lưu thay đổi" : " Lưu ghi nhận"));
}
/* ---------- Tiện ích dùng chung của trang Chất lượng & phế liệu ---------- */
const qch = React.createElement;
const QC_PCT_WARN = 2; // % phế liệu: > 2% vàng
const QC_PCT_BAD = 5;  // % phế liệu: > 5% đỏ
const QC_PCT_BAR_MAX = 10; // thanh tỷ lệ đầy ở 10%
function qcPctColor(p) {
  return p === null || p === undefined ? COLORS.textFaint : p > QC_PCT_BAD ? COLORS.red : p > QC_PCT_WARN ? COLORS.amber : COLORS.green;
}
// Loại lỗi suy từ chuỗi nguyên nhân đã ghi ("... (Lỗi Con Người) — ..." / "... (Lỗi do máy) — ...")
function qcSourceOf(reason) {
  const r = reason || "";
  if (r.includes("Lỗi Con Người") || r.includes("Con Người")) return "human";
  if (r.includes("Lỗi do máy") || r.includes("do máy")) return "machine";
  return "";
}
function QcSeg({ tabs, active, onChange }) {
  return qch("div", { className: "qc-seg mes-no-print", role: "tablist" }, tabs.map(t => qch("button", {
    key: t.key,
    type: "button",
    role: "tab",
    "aria-selected": active === t.key,
    onClick: () => onChange(t.key)
  }, t.label, t.count != null && qch("span", { className: "qc-n" }, t.count))));
}
function QcFilterBar({ period, date, onPeriod, onDate, source, onSource, summary, onExport }) {
  return qch("div", { className: "qc-bar" }, qch("div", { className: "qc-filters" }, qch("select", {
    className: "mes-input",
    "aria-label": "Khoảng thời gian",
    value: period,
    onChange: e => onPeriod(e.target.value)
  }, qch("option", { value: "all" }, "Tất cả thời gian"), qch("option", { value: "day" }, "Theo ngày"), qch("option", { value: "month" }, "Theo tháng")), period === "day" && qch("input", {
    type: "date",
    className: "mes-input",
    "aria-label": "Chọn ngày",
    value: date,
    onChange: e => e.target.value && onDate(e.target.value)
  }), period === "month" && qch("input", {
    type: "month",
    className: "mes-input",
    "aria-label": "Chọn tháng",
    value: date.slice(0, 7),
    onChange: e => e.target.value && onDate(e.target.value + "-01")
  }), onSource && qch("select", {
    className: "mes-input",
    "aria-label": "Loại lỗi",
    value: source,
    onChange: e => onSource(e.target.value)
  }, qch("option", { value: "all" }, "Tất cả loại lỗi"), qch("option", { value: "human" }, "Do con người"), qch("option", { value: "machine" }, "Do máy"))), qch("div", { className: "qc-filters" }, summary && qch("span", { className: "qc-summary" }, summary), qch(Button, { size: "sm", onClick: onExport }, qch(Download, { size: 13 }), " Xuất Excel")));
}
function QCPage({
  scrap,
  isAdmin,
  currentUser,
  onAdd,
  onUpdate,
  onDelete,
  orders,
  auditLog
}) {
  const {
    askConfirm
  } = useDialog();
  const [showAdd, setShowAdd] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [exportPeriod, setExportPeriod] = useState("day");
  const [exportDate, setExportDate] = useState(() => new Date().toISOString().slice(0, 10));
  function getExportRange() {
    const ref = new Date(exportDate + "T00:00:00");
    let start, end, label;
    if (exportPeriod === "day") {
      start = new Date(ref);
      end = new Date(ref);
      label = `Ngày ${fmtDate(exportDate)}`;
    } else if (exportPeriod === "week") {
      const day = ref.getDay() || 7; // Chủ nhật=0 -> coi là ngày 7 trong tuần
      start = new Date(ref);
      start.setDate(ref.getDate() - day + 1); // Thứ 2 đầu tuần
      end = new Date(start);
      end.setDate(start.getDate() + 6); // Chủ nhật cuối tuần
      label = `Tuần ${fmtDate(start.toISOString().slice(0, 10))} - ${fmtDate(end.toISOString().slice(0, 10))}`;
    } else {
      start = new Date(ref.getFullYear(), ref.getMonth(), 1);
      end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
      label = `Tháng ${ref.getMonth() + 1}/${ref.getFullYear()}`;
    }
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return {
      start,
      end,
      label
    };
  }
  function handleExportScrapRate() {
    const {
      start,
      end,
      label
    } = getExportRange();
    const inRange = d => {
      const t = new Date(d).getTime();
      return !isNaN(t) && t >= start.getTime() && t <= end.getTime();
    };
    const prodByStage = {};
    (auditLog || []).forEach(a => {
      if (a.type === "production_entry" && a.date && typeof a.qty === "number" && inRange(a.date)) {
        prodByStage[a.stageKey] = (prodByStage[a.stageKey] || 0) + a.qty;
      }
    });
    const scrapByStageRange = {};
    scrap.forEach(s => {
      if (s.date && inRange(s.date)) {
        scrapByStageRange[s.stage] = (scrapByStageRange[s.stage] || 0) + (s.qty || 0);
      }
    });
    const rows = STAGES.map(s => {
      const production = prodByStage[s.key] || 0;
      const scrapQty = scrapByStageRange[s.key] || 0;
      const pct = production + scrapQty > 0 ? scrapQty / (production + scrapQty) * 100 : 0;
      return {
        "Công đoạn": s.label,
        "Sản lượng (kg)": production,
        "Phế liệu (kg)": scrapQty,
        "Tỷ lệ phế liệu (%)": Number(pct.toFixed(2))
      };
    });
    const totalProd = rows.reduce((a, r) => a + r["Sản lượng (kg)"], 0);
    const totalScrap = rows.reduce((a, r) => a + r["Phế liệu (kg)"], 0);
    rows.push({
      "Công đoạn": "TỔNG CỘNG",
      "Sản lượng (kg)": totalProd,
      "Phế liệu (kg)": totalScrap,
      "Tỷ lệ phế liệu (%)": Number((totalProd + totalScrap > 0 ? totalScrap / (totalProd + totalScrap) * 100 : 0).toFixed(2))
    });
    if (!window.XLSX) {
      alert("Không tải được thư viện xuất Excel. Vui lòng kiểm tra kết nối mạng và thử lại.");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{
      wch: 20
    }, {
      wch: 16
    }, {
      wch: 16
    }, {
      wch: 18
    }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ty le phe lieu");
    XLSX.writeFile(wb, `ty_le_phe_lieu_${exportPeriod}_${exportDate}.xlsx`);
  }
  const byStage = useMemo(() => {
    const m = {};
    STAGES.forEach(s => m[s.key] = 0);
    scrap.forEach(s => {
      m[s.stage] = (m[s.stage] || 0) + (s.qty || 0);
    });
    return STAGES.map(s => ({
      name: s.short,
      value: m[s.key] || 0
    }));
  }, [scrap]);
  const byStageDetailed = useMemo(() => {
    const scrapByStage = {};
    scrap.forEach(s => {
      scrapByStage[s.stage] = (scrapByStage[s.stage] || 0) + (s.qty || 0);
    });
    // Kéo trung: sản lượng thực tế = tổng mọi lượt nhập tại Kéo trung (kể cả phôi
    // không gắn khách hàng cụ thể) — lấy từ audit log, không chỉ cộng theo đơn hàng,
    // vì phôi không gắn đơn sẽ không nằm trong stages.keo_trung.done của order nào cả.
    const keoTrungTotal = (auditLog || []).filter(a => a.type === "production_entry" && a.stageKey === "keo_trung" && typeof a.qty === "number").reduce((a, e) => a + e.qty, 0);
    return STAGES.map(s => {
      const production = s.key === "keo_trung" ? keoTrungTotal : (orders || []).reduce((a, o) => a + (o.stages?.[s.key]?.done || 0), 0);
      const scrapQty = scrapByStage[s.key] || 0;
      const pct = production + scrapQty > 0 ? scrapQty / (production + scrapQty) * 100 : null;
      return {
        key: s.key,
        label: s.label,
        production,
        scrapQty,
        pct
      };
    });
  }, [scrap, orders, auditLog]);
  const total = scrap.reduce((a, s) => a + (s.qty || 0), 0);
  // % phế liệu tương đương trên tổng sản lượng — tính theo thời gian thực từ dữ liệu hiện có
  const totalProductionAllStages = byStageDetailed.reduce((a, r) => a + r.production, 0);
  const totalScrapPct = totalProductionAllStages + total > 0 ? total / (totalProductionAllStages + total) * 100 : null;
  const scrapPctColor = totalScrapPct === null ? COLORS.textFaint : totalScrapPct > 5 ? COLORS.red : totalScrapPct > 2 ? COLORS.amber : COLORS.green;
  // Phế liệu theo Mã NVL (A/B/C...) tổng hợp theo ngày — bảng chéo Ngày × Mã liệu
  const byMaterialAndDate = useMemo(() => {
    const materials = [...new Set(scrap.map(s => s.materialCode || "Khác"))].sort((a, b) => a.localeCompare(b));
    const dateMap = {};
    scrap.forEach(s => {
      const mat = s.materialCode || "Khác";
      const d = s.date || "—";
      if (!dateMap[d]) dateMap[d] = { total: 0 };
      dateMap[d][mat] = (dateMap[d][mat] || 0) + (s.qty || 0);
      dateMap[d].total += s.qty || 0;
    });
    const rows = Object.entries(dateMap).map(([date, vals]) => ({
      date,
      ...vals
    })).sort((a, b) => new Date(b.date) - new Date(a.date));
    const byMaterialTotals = {};
    materials.forEach(m => {
      byMaterialTotals[m] = scrap.filter(s => (s.materialCode || "Khác") === m).reduce((a, s) => a + (s.qty || 0), 0);
    });
    return {
      materials,
      rows,
      byMaterialTotals
    };
  }, [scrap]);
  const sorted = [...scrap].sort((a, b) => new Date(b.date) - new Date(a.date));
  const [scrapExportPeriod, setScrapExportPeriod] = useState("all");
  const [scrapExportDate, setScrapExportDate] = useState(() => new Date().toISOString().slice(0, 10));
  function scrapInSelectedRange(dateStr) {
    if (scrapExportPeriod === "all") return true;
    if (!dateStr) return false;
    if (scrapExportPeriod === "day") return dateStr.slice(0, 10) === scrapExportDate;
    if (scrapExportPeriod === "month") return dateStr.slice(0, 7) === scrapExportDate.slice(0, 7);
    return true;
  }
  const [scrapExportSource, setScrapExportSource] = useState("all");
  function scrapMatchesSource(reason) {
    if (scrapExportSource === "all") return true;
    return qcSourceOf(reason) === scrapExportSource;
  }
  function handleExportByMaterial() {
    if (!window.XLSX) {
      alert("Không tải được thư viện xuất Excel. Vui lòng kiểm tra kết nối mạng và thử lại.");
      return;
    }
    const filteredRows = byMaterialAndDate.rows.filter(r => scrapInSelectedRange(r.date));
    const rows = filteredRows.map(r => {
      const row = {
        "Ngày": fmtDate(r.date)
      };
      byMaterialAndDate.materials.forEach(m => {
        row[`Mã ${m} (kg)`] = r[m] || 0;
      });
      row["Tổng ngày (kg)"] = r.total;
      return row;
    });
    const totalRow = {
      "Ngày": "Tổng cộng"
    };
    byMaterialAndDate.materials.forEach(m => {
      totalRow[`Mã ${m} (kg)`] = filteredRows.reduce((a, r) => a + (r[m] || 0), 0);
    });
    totalRow["Tổng ngày (kg)"] = filteredRows.reduce((a, r) => a + r.total, 0);
    rows.push(totalRow);
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Phe lieu theo ma NVL");
    const suffix = scrapExportPeriod === "day" ? scrapExportDate : scrapExportPeriod === "month" ? scrapExportDate.slice(0, 7) : "tat_ca";
    XLSX.writeFile(wb, `phe_lieu_theo_ma_nvl_${suffix}.xlsx`);
  }
  function handleExportScrapList() {
    if (!window.XLSX) {
      alert("Không tải được thư viện xuất Excel. Vui lòng kiểm tra kết nối mạng và thử lại.");
      return;
    }
    const rows = sorted.filter(s => scrapInSelectedRange(s.date) && scrapMatchesSource(s.reason)).map(s => {
      const stageInfo = STAGES.find(x => x.key === s.stage);
      return {
        "Ngày": fmtDate(s.date),
        "Công đoạn": stageInfo ? stageInfo.label : s.stage,
        "Khách hàng": s.customer || "",
        "Quy cách": s.spec || "",
        "Mã liệu": s.materialCode || "",
        "Khối lượng (kg)": s.qty || 0,
        "Nguyên nhân": s.reason || "",
        "Người ghi": s.recordedBy || ""
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{
      wch: 12
    }, {
      wch: 14
    }, {
      wch: 20
    }, {
      wch: 14
    }, {
      wch: 10
    }, {
      wch: 14
    }, {
      wch: 45
    }, {
      wch: 14
    }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Danh sach phe lieu");
    const suffix = scrapExportPeriod === "day" ? scrapExportDate : scrapExportPeriod === "month" ? scrapExportDate.slice(0, 7) : "tat_ca";
    const sourceSuffix = scrapExportSource === "human" ? "_do_nguoi" : scrapExportSource === "machine" ? "_do_may" : "";
    XLSX.writeFile(wb, `danh_sach_phe_lieu_${suffix}${sourceSuffix}.xlsx`);
  }
  /* ---------- Số liệu cho thẻ KPI & bảng (tính từ dữ liệu thật, không dữ liệu giả) ---------- */
  const nowD = new Date();
  const monthKeyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const curMonth = monthKeyOf(nowD);
  const prevMonth = monthKeyOf(new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1));
  const monthQty = m => scrap.reduce((a, r) => String(r.date || "").slice(0, 7) === m ? a + (r.qty || 0) : a, 0);
  const curQty = monthQty(curMonth);
  const prevQty = monthQty(prevMonth);
  const monthDelta = prevQty > 0 ? (curQty - prevQty) / prevQty * 100 : null;
  const topStage = byStageDetailed.filter(r => r.scrapQty > 0).sort((a, b) => b.scrapQty - a.scrapQty)[0] || null;
  const matRows = byMaterialAndDate.rows.filter(r => scrapInSelectedRange(r.date));
  const matTotals = {};
  byMaterialAndDate.materials.forEach(m => {
    matTotals[m] = matRows.reduce((a, r) => a + (r[m] || 0), 0);
  });
  const matGrand = matRows.reduce((a, r) => a + r.total, 0);
  const logRows = sorted.filter(r => scrapInSelectedRange(r.date) && scrapMatchesSource(r.reason));
  const logTotal = logRows.reduce((a, r) => a + (r.qty || 0), 0);
  const stageProd = byStageDetailed.reduce((a, r) => a + r.production, 0);
  const stageScrap = byStageDetailed.reduce((a, r) => a + r.scrapQty, 0);
  const stagePct = stageProd + stageScrap > 0 ? stageScrap / (stageProd + stageScrap) * 100 : null;
  const [view, setView] = useState("stage");
  const periodLabel = scrapExportPeriod === "day" ? `Ngày ${fmtDate(scrapExportDate)}` : scrapExportPeriod === "month" ? `Tháng ${scrapExportDate.slice(5, 7)}/${scrapExportDate.slice(0, 4)}` : "Toàn bộ thời gian";
  const renderStageRow = (r, isSubtotal) => qch("tr", {
    key: r.key,
    className: isSubtotal ? "qc-row-sub" : undefined
  }, qch("td", { style: { fontWeight: isSubtotal ? 700 : 600, color: isSubtotal ? COLORS.copperBright : COLORS.text } }, r.label), qch("td", { className: "mes-mono r" }, fmtNum(r.production)), qch("td", {
    className: "mes-mono r",
    style: { color: r.scrapQty > 0 ? COLORS.red : COLORS.textFaint }
  }, fmtNum(r.scrapQty)), qch("td", null, r.pct === null ? qch("span", { style: { color: COLORS.textFaint } }, "—") : qch("div", { className: "qc-rate" }, qch(ProgressBar, {
    pct: Math.min(100, r.pct / QC_PCT_BAR_MAX * 100),
    color: qcPctColor(r.pct)
  }), qch("span", { className: "mes-mono qc-pct", style: { color: qcPctColor(r.pct) } }, r.pct.toFixed(2), "%"))));
  const stageRows = byStageDetailed.flatMap(r => {
    const row = renderStageRow(r, false);
    if (r.key !== "keo_sieu_tinh") return [row];
    // Dòng tổng hợp riêng cho 3 khâu Kéo trung + Kéo tinh + Kéo siêu tinh
    const keoStages = byStageDetailed.filter(x => ["keo_trung", "keo_tinh", "keo_sieu_tinh"].includes(x.key));
    const subProd = keoStages.reduce((a, x) => a + x.production, 0);
    const subScrap = keoStages.reduce((a, x) => a + x.scrapQty, 0);
    const subPct = subProd + subScrap > 0 ? subScrap / (subProd + subScrap) * 100 : null;
    return [row, renderStageRow({
      key: "subtotal-keo",
      label: "Tổng 3 khâu Kéo (Trung + Tinh + Siêu tinh)",
      production: subProd,
      scrapQty: subScrap,
      pct: subPct
    }, true)];
  });
  const tabs = [{ key: "stage", label: "Theo công đoạn" }, { key: "material", label: "Theo mã NVL", count: byMaterialAndDate.materials.length }, { key: "log", label: "Nhật ký ghi nhận", count: scrap.length }];
  const kpiSubMonth = monthDelta === null ? prevQty === 0 && curQty === 0 ? "Chưa có ghi nhận trong tháng" : "Tháng trước chưa có số liệu" : qch(React.Fragment, null, qch("b", { style: { color: monthDelta > 0 ? COLORS.red : COLORS.green, fontWeight: 700 } }, monthDelta > 0 ? "▲" : monthDelta < 0 ? "▼" : "■", " ", Math.abs(monthDelta).toFixed(0), "%"), " so với tháng trước");
  return qch("div", { className: "qc-page" }, qch(SectionHeading, {
    eyebrow: "Kiểm soát chất lượng",
    title: "Chất lượng & phế liệu",
    subtitle: "Theo dõi phế liệu, tỷ lệ phế liệu theo công đoạn và mã nguyên vật liệu",
    icon: Recycle,
    iconColor: COLORS.red,
    action: qch(Button, { variant: "primary", onClick: () => setShowAdd(true) }, qch(Plus, { size: 14 }), " Ghi nhận phế liệu")
  }), qch("div", { className: "dx-kpis", style: { marginBottom: 16 } }, qch(StatCard, {
    icon: Recycle,
    label: "Tổng phế liệu",
    value: `${fmtNum(total)} kg`,
    sub: `${scrap.length} lượt ghi nhận`,
    accent: COLORS.red
  }), qch(StatCard, {
    icon: Gauge,
    label: "Tỷ lệ phế liệu",
    value: totalScrapPct !== null ? totalScrapPct.toFixed(2) + "%" : "—",
    sub: "Phế liệu / (sản lượng + phế liệu)",
    accent: scrapPctColor
  }), qch(StatCard, {
    icon: CalendarDays,
    label: "Phế liệu tháng này",
    value: `${fmtNum(curQty)} kg`,
    sub: kpiSubMonth,
    accent: COLORS.blue
  }), qch(StatCard, {
    icon: AlertTriangle,
    label: "Công đoạn phế nhiều nhất",
    value: topStage ? topStage.label : "—",
    sub: topStage ? `${fmtNum(topStage.scrapQty)} kg${topStage.pct !== null ? " · " + topStage.pct.toFixed(2) + "%" : ""}` : "Chưa có ghi nhận",
    accent: COLORS.amber
  })), qch("section", { className: "mes-card dx-card" }, qch("div", { className: "qc-bar" }, qch(QcSeg, { tabs, active: view, onChange: setView }), view === "stage" && qch("div", { className: "qc-legend" }, qch("span", null, qch("i", { style: { background: COLORS.green } }), "≤ ", QC_PCT_WARN, "%"), qch("span", null, qch("i", { style: { background: COLORS.amber } }), QC_PCT_WARN, "–", QC_PCT_BAD, "%"), qch("span", null, qch("i", { style: { background: COLORS.red } }), "> ", QC_PCT_BAD, "%"))), view === "stage" && qch(React.Fragment, null, qch("div", { className: "qc-split" }, qch("div", { className: "qc-chart" }, qch("div", { className: "qc-sub" }, "Phế liệu theo công đoạn (kg)"), qch(ResponsiveContainer, { width: "100%", height: 250 }, qch(BarChart, { data: byStage, margin: { top: 6, right: 6, left: 0, bottom: 0 } }, qch(XAxis, {
    dataKey: "name",
    tick: { fill: COLORS.textFaint, fontSize: 12 },
    axisLine: { stroke: COLORS.border },
    tickLine: false
  }), qch(YAxis, {
    width: 42,
    tick: { fill: COLORS.textFaint, fontSize: 12 },
    axisLine: false,
    tickLine: false
  }), qch(Tooltip, {
    cursor: { fill: COLORS.bgPanel2 },
    formatter: v => [fmtNum(v) + " kg", "Phế liệu"],
    contentStyle: { background: COLORS.bgPanel, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 12 }
  }), qch(Bar, { dataKey: "value", fill: COLORS.red, radius: [4, 4, 0, 0], maxBarSize: 38 })))), qch("div", { className: "mes-scroll-x" }, qch("table", { className: "mes-table qc-table" }, qch("thead", null, qch("tr", null, qch("th", null, "Công đoạn"), qch("th", { className: "r" }, "Sản lượng (kg)"), qch("th", { className: "r" }, "Phế liệu (kg)"), qch("th", null, "Tỷ lệ phế liệu"))), qch("tbody", null, stageRows), qch("tfoot", null, qch("tr", null, qch("td", null, "Tổng cộng"), qch("td", { className: "mes-mono r" }, fmtNum(stageProd)), qch("td", { className: "mes-mono r", style: { color: COLORS.red } }, fmtNum(stageScrap)), qch("td", { className: "mes-mono", style: { color: qcPctColor(stagePct) } }, stagePct !== null ? stagePct.toFixed(2) + "%" : "—")))))), qch("div", { className: "qc-bar qc-bar--foot" }, qch("div", { className: "qc-filters" }, qch("span", { className: "qc-lbl" }, "Xuất báo cáo theo kỳ"), qch("select", {
    className: "mes-input",
    "aria-label": "Kỳ báo cáo",
    value: exportPeriod,
    onChange: e => setExportPeriod(e.target.value)
  }, qch("option", { value: "day" }, "Theo ngày"), qch("option", { value: "week" }, "Theo tuần"), qch("option", { value: "month" }, "Theo tháng")), qch("input", {
    type: "date",
    className: "mes-input",
    "aria-label": exportPeriod === "month" ? "Chọn tháng (ngày bất kỳ trong tháng)" : exportPeriod === "week" ? "Chọn ngày trong tuần" : "Chọn ngày",
    value: exportDate,
    onChange: e => e.target.value && setExportDate(e.target.value)
  }), qch("span", { className: "qc-summary" }, getExportRange().label)), qch(Button, { size: "sm", onClick: handleExportScrapRate }, qch(Download, { size: 13 }), " Xuất Excel tỷ lệ phế liệu"))), view === "material" && qch(React.Fragment, null, qch(QcFilterBar, {
    period: scrapExportPeriod,
    date: scrapExportDate,
    onPeriod: setScrapExportPeriod,
    onDate: setScrapExportDate,
    summary: `${periodLabel} · ${fmtNum(matGrand)} kg`,
    onExport: handleExportByMaterial
  }), byMaterialAndDate.materials.length === 0 ? qch(EmptyState, { icon: Recycle, title: "Chưa có dữ liệu theo mã NVL", hint: "Số liệu xuất hiện sau khi ghi nhận phế liệu có chọn mã liệu." }) : qch(React.Fragment, null, qch("div", { className: "qc-chips" }, byMaterialAndDate.materials.map(m => qch(Badge, { key: m, color: m === "Khác" ? COLORS.textFaint : COLORS.copper }, "Mã ", m, ": ", fmtNum(matTotals[m]), " kg"))), qch("div", { className: "mes-scroll-x" }, qch("table", { className: "mes-table qc-table" }, qch("thead", null, qch("tr", null, qch("th", null, "Ngày"), byMaterialAndDate.materials.map(m => qch("th", { key: m, className: "r" }, "Mã ", m, " (kg)")), qch("th", { className: "r" }, "Tổng ngày (kg)"))), qch("tbody", null, matRows.length === 0 ? qch("tr", null, qch("td", { colSpan: byMaterialAndDate.materials.length + 2, style: { textAlign: "center", color: COLORS.textFaint, padding: 24 } }, "Không có số liệu trong khoảng thời gian đã chọn")) : matRows.map(r => qch("tr", { key: r.date }, qch("td", { className: "mes-mono", style: { fontWeight: 600 } }, fmtDate(r.date)), byMaterialAndDate.materials.map(m => qch("td", {
    key: m,
    className: "mes-mono r",
    style: { color: r[m] ? COLORS.red : COLORS.textFaint }
  }, r[m] ? fmtNum(r[m]) : "—")), qch("td", { className: "mes-mono r", style: { fontWeight: 700, color: COLORS.copperBright } }, fmtNum(r.total))))), qch("tfoot", null, qch("tr", null, qch("td", null, "Tổng cộng"), byMaterialAndDate.materials.map(m => qch("td", { key: m, className: "mes-mono r" }, fmtNum(matTotals[m]))), qch("td", { className: "mes-mono r", style: { color: COLORS.copperBright } }, fmtNum(matGrand)))))))), view === "log" && qch(React.Fragment, null, qch(QcFilterBar, {
    period: scrapExportPeriod,
    date: scrapExportDate,
    onPeriod: setScrapExportPeriod,
    onDate: setScrapExportDate,
    source: scrapExportSource,
    onSource: setScrapExportSource,
    summary: `${logRows.length}/${scrap.length} lượt · ${fmtNum(logTotal)} kg`,
    onExport: handleExportScrapList
  }), scrap.length === 0 ? qch(EmptyState, {
    icon: FlaskConical,
    title: "Chưa có dữ liệu phế liệu",
    hint: "Ghi nhận lượt phế liệu đầu tiên để bắt đầu theo dõi.",
    action: qch(Button, { variant: "primary", onClick: () => setShowAdd(true) }, qch(Plus, { size: 14 }), " Ghi nhận phế liệu")
  }) : logRows.length === 0 ? qch(EmptyState, { icon: FlaskConical, title: "Không có ghi nhận phù hợp", hint: "Thử đổi khoảng thời gian hoặc loại lỗi." }) : qch("div", { className: "mes-scroll-x" }, qch("table", { className: "mes-table qc-table" }, qch("thead", null, qch("tr", null, qch("th", null, "Ngày"), qch("th", null, "Công đoạn"), qch("th", null, "Khách hàng"), qch("th", null, "Quy cách"), qch("th", null, "Mã liệu"), qch("th", { className: "r" }, "Khối lượng"), qch("th", null, "Nguyên nhân"), qch("th", null, "Người ghi"), (isAdmin || amgIsLeader(currentUser)) && qch("th", null))), qch("tbody", null, logRows.map(r => {
    const src = qcSourceOf(r.reason);
    return qch("tr", { key: r.id }, qch("td", { className: "mes-mono" }, fmtDate(r.date)), qch("td", null, STAGE_MAP[r.stage]?.label || r.stage), qch("td", { style: { fontWeight: 600 } }, r.customer || "—"), qch("td", { className: "mes-mono" }, r.spec || "—"), qch("td", { className: "mes-mono" }, r.materialCode || "—"), qch("td", { className: "mes-mono r", style: { color: COLORS.red, whiteSpace: "nowrap" } }, fmtNum(r.qty), " ", r.unit), qch("td", { style: { color: COLORS.textDim, minWidth: 200 } }, src && qch(Badge, { color: src === "human" ? COLORS.blue : COLORS.orange }, src === "human" ? "Con người" : "Máy"), src && " ", (src ? (r.reason || "").replace(/\s*\((?:Lỗi Con Người|Lỗi do máy)\)/, "") : r.reason) || "—"), qch("td", { style: { color: COLORS.textFaint, fontSize: FZ(12) } }, r.recordedBy), (isAdmin || amgIsLeader(currentUser)) && qch("td", null, qch("div", { style: { display: "flex", gap: 4, justifyContent: "flex-end" } }, qch(IconButton, { icon: Pencil, onClick: () => setEditingRecord(r), title: "Sửa" }), isAdmin && qch(IconButton, {
      icon: Trash2,
      danger: true,
      onClick: async () => {
        if (await askConfirm("Xóa ghi nhận phế liệu này?", { danger: true, confirmLabel: "Xóa" })) onDelete(r.id);
      },
      title: "Xóa"
    }))));
  })))))), showAdd && qch(ScrapAddModal, {
    currentUser: currentUser,
    orders: orders,
    onClose: () => setShowAdd(false),
    onSave: onAdd
  }), editingRecord && qch(ScrapAddModal, {
    currentUser: currentUser,
    orders: orders,
    editRecord: editingRecord,
    onClose: () => setEditingRecord(null),
    onSave: onUpdate
  }));
}
