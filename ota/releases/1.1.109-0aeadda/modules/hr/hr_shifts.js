/* ===================== NHÂN SỰ · GIAI ĐOẠN 4 (v62): DANH MỤC CA LÀM, GIỜ 24 GIỜ, CA QUA NGÀY, KIỂM TRA XUNG ĐỘT =====================
   Dữ liệu CHỈ THÊM, nằm trong tài liệu cũ schedule/_settings (không tạo collection mới → quyền, sao lưu, đồng bộ giữ nguyên):
     _settings = { ngay:{from,to}, dem:{from,to}, minPerGroup,            ← trường cũ, VẪN được ghi song song để bản cũ đọc được
                   shifts:{ [mã]: { code, name, kind, from, to, brk, std, active, color?, v, by, at } },
                   rotations:{ [id]: { id, name, steps:[{code|"off", days}], active } },
                   maxHours?, minRestHours?, weeklyOff?:[0..6] }
   - Mục lịch (schedule/{ngày}/{nhânviên}) giữ nguyên; từ nay khi lưu ca mới sẽ CHỤP LẠI start/end/brk (giờ ca tại thời điểm xếp),
     nên đổi mẫu ca sau này KHÔNG làm đổi lịch đã xếp. Mục cũ không có giờ riêng vẫn đọc theo danh mục (hành vi cũ).
   - Ca không bao giờ bị xóa, chỉ "Ngừng sử dụng" → lịch sử vẫn đọc được.
   - Giờ luôn là chuỗi 24 giờ HH:mm (00:00–23:59). Không lưu/hiển thị AM/PM. Ca có giờ kết thúc <= giờ bắt đầu là ca QUA NGÀY (kết thúc ngày hôm sau). */

const AMG_SHF_KINDS = {
  ngay: { label: "Ca ngày", color: "#2563EB", order: 1 },
  chieu: { label: "Ca chiều", color: "#D97706", order: 2 },
  dem: { label: "Ca đêm", color: "#7C3AED", order: 3 },
  khac: { label: "Ca khác", color: "#0F766E", order: 4 }
};
const AMG_SHF_BUILTIN = ["ngay", "chieu", "dem"];
const AMG_SHF_RESERVED = ["nghi_phep", "nghi_le", "off", "all", "none"];
const AMG_SHF_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const AMG_SHF_TEMPLATE_3 = { ngay: { from: "06:00", to: "14:00" }, chieu: { from: "14:00", to: "22:00" }, dem: { from: "22:00", to: "06:00" } };

/* ---------- Giờ 24 giờ ---------- */
function amgShfIsTime(t) { return AMG_SHF_TIME_RE.test(String(t || "")); }
function amgShfNormTime(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "").trim()); if (!m) return ""; const h = Number(m[1]), mi = Number(m[2]); return h > 23 || mi > 59 ? "" : String(h).padStart(2, "0") + ":" + m[2]; }
function amgShfMin(t) { return amgShfIsTime(t) ? Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5)) : NaN; }
function amgShfDayNum(key) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || "")); return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000) : NaN; }
function amgShfFmtHours(min) { return min === null || min === undefined || isNaN(min) ? "—" : (Math.round(min / 6) / 10) + " giờ"; }

/* Khoảng thời gian của một ca bắt đầu vào ngày `date`. Ca qua ngày (kết thúc <= bắt đầu): kết thúc vào NGÀY HÔM SAU.
   Trả null nếu giờ sai hoặc bắt đầu = kết thúc (không chấp nhận ca "0 giờ"). */
function amgShfSpan(date, from, to, brk) {
  const a = amgShfMin(from), b = amgShfMin(to), base = amgShfDayNum(date);
  if (isNaN(a) || isNaN(b) || isNaN(base) || a === b) return null;
  const crosses = b < a; const gross = crosses ? b + 1440 - a : b - a;
  const rest = Math.max(0, Math.min(gross, Number(brk) || 0));
  const startAbs = base * 1440 + a;
  return { date, from, to, crosses, endDate: crosses ? amgHrAddDays(date, 1) : date, gross, brk: rest, net: gross - rest, startAbs, endAbs: startAbs + gross };
}
function amgShfRangeText(from, to) { const a = amgShfMin(from), b = amgShfMin(to); return !amgShfIsTime(from) || !amgShfIsTime(to) ? "" : from + "–" + to + (b <= a ? " (+1)" : ""); }

/* ---------- Danh mục ca ---------- */
function amgShfBuiltin(settings) {
  const s = settings || {};
  const d = (typeof AMG_CONFIG !== "undefined" && AMG_CONFIG.shifts && AMG_CONFIG.shifts.ngay) || { from: "06:00", to: "18:00" };
  const ng = s.ngay && amgShfIsTime(s.ngay.from) && amgShfIsTime(s.ngay.to) ? s.ngay : { from: d.from, to: d.to };
  const de = s.dem && amgShfIsTime(s.dem.from) && amgShfIsTime(s.dem.to) ? s.dem : { from: ng.to, to: ng.from };
  return {
    ngay: { code: "ngay", name: "Ca ngày", kind: "ngay", from: ng.from, to: ng.to, brk: 0, active: true },
    chieu: { code: "chieu", name: "Ca chiều", kind: "chieu", from: AMG_SHF_TEMPLATE_3.chieu.from, to: AMG_SHF_TEMPLATE_3.chieu.to, brk: 0, active: false },
    dem: { code: "dem", name: "Ca đêm", kind: "dem", from: de.from, to: de.to, brk: 0, active: true }
  };
}
function amgShfCatalog(settings) {
  const own = (settings && settings.shifts) || {}; const base = amgShfBuiltin(settings); const out = {};
  AMG_SHF_BUILTIN.forEach(c => { out[c] = Object.assign({}, base[c], own[c] || {}); });
  Object.keys(own).forEach(c => { if (!out[c]) out[c] = Object.assign({ code: c, name: c, kind: "khac", brk: 0, active: true }, own[c]); });
  return Object.keys(out).map(c => {
    const x = out[c]; const k = AMG_SHF_KINDS[x.kind] ? x.kind : "khac";
    return Object.assign({}, x, { code: c, kind: k, active: x.active !== false, brk: Number(x.brk) || 0, color: x.color || AMG_SHF_KINDS[k].color, short: x.short || amgShfCap(String(x.name || c).replace(/^Ca\s+/i, "")) });
  }).sort((a, b) => (AMG_SHF_KINDS[a.kind].order - AMG_SHF_KINDS[b.kind].order) || (amgShfMin(a.from) - amgShfMin(b.from)) || (a.code < b.code ? -1 : 1));
}
function amgShfActive(settings) { return amgShfCatalog(settings).filter(c => c.active); }
function amgShfFind(settings, code) { return amgShfCatalog(settings).find(c => c.code === code) || null; }
// Đưa danh mục vào AMG_SC_TYPES (đối tượng dùng chung toàn module nhân sự) — chỉ thêm/cập nhật, không xóa mã nào
function amgShfSyncTypes(settings) {
  if (typeof AMG_SC_TYPES === "undefined") return;
  amgShfCatalog(settings).forEach(c => { AMG_SC_TYPES[c.code] = { label: c.name, short: c.short, color: c.color, work: true, kind: c.kind, code: c.code, active: c.active }; });
}
// Các lựa chọn hiển thị trong ô chọn ca: ca đang dùng + nghỉ phép/lễ (+ ca hiện tại của mục dù đã ngừng dùng)
function amgShfPickable(settings, keepCode) {
  const list = amgShfCatalog(settings).filter(c => c.active || c.code === keepCode).map(c => c.code);
  return list.concat(["nghi_phep", "nghi_le"]);
}
function amgShfSlug(v) { return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20); }
function amgShfCap(t) { t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); }
function amgShfCodeLabel(c) { return String(c || "").toUpperCase(); }

// Bản chụp giờ ca tại thời điểm xếp lịch (để đổi danh mục sau này không làm đổi lịch đã xếp)
function amgShfPatch(code, settings, ov) {
  const t = AMG_SC_TYPES[code]; if (!t || !t.work) return { shift: code };
  const c = amgShfFind(settings, code); const o = ov || {};
  const start = o.start && o.end ? o.start : (c ? c.from : ""); const end = o.start && o.end ? o.end : (c ? c.to : "");
  return { shift: code, start, end, brk: o.brk !== undefined && o.brk !== "" ? Number(o.brk) || 0 : (c ? c.brk : 0) };
}

/* ---------- Kiểm tra xung đột khi phân ca ----------
   Trả về danh sách vấn đề { key, level: "block" | "conflict" | "warn", msg }.
   block = dữ liệu sai, không thể lưu (kể cả ngoại lệ). conflict/warn = cho phép quản lý có quyền xác nhận ngoại lệ.
   Không bao giờ tự ghi đè: nếu ngày đó đã có mục lịch → key "exists". */
function amgShfCheck({ s, date, patch, days, attendance, settings, ignoreSame }) {
  const issues = []; const set = settings || {}; const T = AMG_SC_TYPES;
  const add = (key, level, msg) => issues.push({ key, level, msg });
  if (!patch || !T[patch.shift]) { add("invalid", "block", "Ca không tồn tại trong danh mục"); return issues; }
  const work = !!T[patch.shift].work; const cur = days && days[date] && days[date][s.id];
  if (cur && !ignoreSame) add("exists", "conflict", `Đã có lịch ngày ${amgFmtDate(date)}: ${T[cur.shift] ? T[cur.shift].label : cur.shift}`);
  if (!work) return issues;
  const sp = amgShfSpan(date, patch.start, patch.end, patch.brk);
  if (!amgShfIsTime(patch.start) || !amgShfIsTime(patch.end)) { add("invalid", "block", "Giờ phải theo định dạng 24 giờ HH:mm (ví dụ 06:00, 18:00, 22:00)"); return issues; }
  if (!sp) { add("invalid", "block", "Giờ bắt đầu và giờ kết thúc không được trùng nhau"); return issues; }
  if ((Number(patch.brk) || 0) >= sp.gross) { add("invalid", "block", "Thời gian nghỉ giữa ca phải nhỏ hơn thời lượng ca"); return issues; }
  const maxH = Number(set.maxHours) || 0;
  if (maxH > 0 && sp.net > maxH * 60) add("maxhours", "warn", `Ca dài ${amgShfFmtHours(sp.net)} (đã trừ nghỉ), vượt giới hạn ${maxH} giờ/ca đã cấu hình`);
  const minRest = Number(set.minRestHours) || 0;
  [-1, 0, 1].forEach(off => {
    if (off === 0 && !ignoreSame) { /* mục cùng ngày đã được báo ở "exists" */ }
    const d2 = amgHrAddDays(date, off); const e = days && days[d2] && days[d2][s.id];
    if (!e || off === 0 || !T[e.shift] || !T[e.shift].work) return;
    const h = amgScShow(e, set); if (!h) return; const o = amgShfSpan(d2, h.start, h.end, h.brk); if (!o) return;
    if (o.startAbs < sp.endAbs && sp.startAbs < o.endAbs) add("overlap", "conflict", `Trùng giờ với ca ${T[e.shift].label} ngày ${amgFmtDate(d2)} (${amgShfRangeText(h.start, h.end)})`);
    else if (minRest > 0) { const gap = off < 0 ? (sp.startAbs - o.endAbs) : (o.startAbs - sp.endAbs); if (gap >= 0 && gap < minRest * 60) add("rest", "warn", `Nghỉ giữa hai ca chỉ ${amgShfFmtHours(gap)} (tối thiểu ${minRest} giờ) so với ca ngày ${amgFmtDate(d2)}`); }
  });
  const dow = new Date(date + "T00:00:00").getDay();
  if (Array.isArray(set.weeklyOff) && set.weeklyOff.indexOf(dow) > -1) add("dayoff", "warn", `Ngày nghỉ hằng tuần theo quy định (${["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"][dow]})`);
  const f = attendance && attendance[date] && attendance[date][s.id];
  if (f && f.nghiPhep) add("leave", "conflict", "Nhân viên đã được ghi nghỉ phép ngày này");
  if (!s.team) add("noteam", "warn", "Nhân viên chưa thuộc tổ / bộ phận nào");
  return issues;
}

/* Lập kế hoạch cho nhiều người × nhiều ngày TRƯỚC khi ghi (xem trước). Không ghi gì.
   patchFor(s, index, date) → patch hoặc null (bỏ qua ô này, ví dụ ngày nghỉ trong mẫu luân phiên). */
function amgShfPlan({ targets, dates, patchFor, days, attendance, settings, replace, allowExceptions }) {
  const items = []; const c = { add: 0, replace: 0, skipExists: 0, skipConflict: 0, blocked: 0, warn: 0, total: 0 };
  targets.forEach(s => dates.forEach((d, i) => {
    const patch = patchFor(s, i, d); if (!patch) return;
    const issues = amgShfCheck({ s, date: d, patch, days, attendance, settings });
    const exists = issues.some(x => x.key === "exists"); const block = issues.some(x => x.level === "block");
    const other = issues.filter(x => x.key !== "exists");
    let action = "add";
    if (block) action = "blocked";
    else if (exists && !replace) action = "skipExists";
    else if (other.some(x => x.level !== "block") && !allowExceptions) action = "skipConflict";
    else if (exists) action = "replace";
    c.total++;
    if (action === "add") c.add++; else if (action === "replace") c.replace++; else if (action === "skipExists") c.skipExists++; else if (action === "skipConflict") c.skipConflict++; else c.blocked++;
    if (other.length) c.warn++;
    items.push({ s, date: d, patch, issues, action, exception: other.length > 0 && (action === "add" || action === "replace") });
  }));
  return { items, counts: c };
}

/* Mẫu luân phiên: steps [{code|"off", days}] lặp vòng; groups = số nhóm lệch pha (nhóm i lệch i*chu_kỳ/groups ngày) */
function amgShfRotationCode(rot, dayIndex, groupIndex, groups) {
  const steps = (rot && rot.steps) || []; const total = steps.reduce((n, x) => n + (Number(x.days) || 0), 0); if (!total) return null;
  const shift = Math.round((groupIndex || 0) * total / Math.max(1, groups || 1));
  let i = (((dayIndex + shift) % total) + total) % total;
  for (let k = 0; k < steps.length; k++) { const n = Number(steps[k].days) || 0; if (i < n) return steps[k].code; i -= n; }
  return null;
}

/* ---------- Ô nhập giờ 24 giờ (KHÔNG dùng <input type="time"> vì nó hiện AM/PM theo cài đặt máy) ---------- */
const AMG_SHF_HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const AMG_SHF_MINS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
function AmgTime24({ value, onChange, label, optional }) {
  const ok = amgShfIsTime(value); const h = ok ? value.slice(0, 2) : ""; const m = ok ? value.slice(3, 5) : "";
  const cls = "mes-input amg-t24";
  return rkh("span", { className: "amg-t24-wrap", role: "group", "aria-label": label || "Giờ (24 giờ)" },
    rkh("select", { className: cls, "aria-label": (label || "Giờ") + " — giờ", value: h, onChange: e => onChange(e.target.value === "" ? "" : e.target.value + ":" + (m || "00")) },
      rkh("option", { value: "" }, optional ? "—" : "HH"), AMG_SHF_HOURS.map(x => rkh("option", { key: x, value: x }, x))),
    rkh("b", { "aria-hidden": true }, ":"),
    rkh("select", { className: cls, "aria-label": (label || "Giờ") + " — phút", value: m, onChange: e => onChange(e.target.value === "" ? "" : (h || "00") + ":" + e.target.value) },
      rkh("option", { value: "" }, optional ? "—" : "mm"), AMG_SHF_MINS.map(x => rkh("option", { key: x, value: x }, x))));
}
(function amgShfInjectStyle() {
  if (typeof document === "undefined" || document.getElementById("amg-shf-style")) return;
  const st = document.createElement("style"); st.id = "amg-shf-style";
  st.textContent = `
.amg-t24-wrap{display:inline-flex;align-items:center;gap:4px;}
.amg-t24{width:auto;min-width:64px;padding-left:8px;padding-right:8px;font-variant-numeric:tabular-nums;}
.shf-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--c-border);border-radius:999px;padding:4px 10px;font-size:var(--fs-xs);background:var(--c-panel);color:var(--c-dim);cursor:pointer;font-family:inherit;}
.shf-chip[aria-pressed="true"]{background:var(--c-navy);color:#fff;border-color:var(--c-navy);}
.shf-issues{border:1px solid var(--c-border);border-left:4px solid var(--sc-c,#B45309);border-radius:var(--r-md);background:var(--c-inset);padding:8px 12px;margin:8px 0;font-size:var(--fs-xs);}
.shf-issues ul{margin:4px 0 0;padding-left:18px;}
.shf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px;}
@media (max-width:640px){.amg-t24{min-width:58px;}}
`;
  document.head.appendChild(st);
})();

/* ---------- Hộp hiển thị vấn đề + xác nhận ngoại lệ ---------- */
function ShfIssues({ issues, canException, exc, setExc, reason, setReason }) {
  const list = issues || []; if (!list.length) return null;
  const block = list.some(x => x.level === "block");
  return rkh("div", { className: "shf-issues", style: { "--sc-c": block ? "#B91C1C" : "#B45309" }, role: "alert" },
    rkh("strong", null, block ? "Không thể lưu — cần sửa:" : "Cần kiểm tra trước khi lưu:"),
    rkh("ul", null, list.map((x, i) => rkh("li", { key: i }, x.msg))),
    !block && (canException ?
      rkh("div", { style: { marginTop: 8 } },
        rkh("label", { style: { display: "flex", gap: 8, alignItems: "center", fontWeight: 600 } }, rkh("input", { type: "checkbox", checked: !!exc, onChange: e => setExc(e.target.checked) }), "Tôi xác nhận đây là trường hợp ngoại lệ"),
        exc && rkh("input", { className: "mes-input", style: { marginTop: 6, width: "100%" }, maxLength: 120, placeholder: "Lý do ngoại lệ (bắt buộc, tối đa 120 ký tự)", "aria-label": "Lý do ngoại lệ", value: reason, onChange: e => setReason(e.target.value) })) :
      rkh("div", { style: { marginTop: 6, fontWeight: 600 } }, "Cần người có quyền phê duyệt Nhân sự (Admin / Quản đốc) xác nhận ngoại lệ.")));
}

/* ===================== QUẢN LÝ CA LÀM (tab mới) ===================== */
function ShfEditModal({ initial, catalog, onClose, onSave }) {
  const isNew = !initial; const base = initial || { code: "", name: "", kind: "khac", from: "08:00", to: "17:00", brk: 60, std: "", active: true };
  const [v, setV] = useState({ code: base.code, name: base.name, kind: base.kind, from: base.from, to: base.to, brk: String(base.brk || 0), std: base.std ? String(base.std) : "" });
  const [err, setErr] = useState(""); const set = (k, x) => setV(p => Object.assign({}, p, { [k]: x }));
  const sp = amgShfSpan("2000-01-03", v.from, v.to, Number(v.brk) || 0);
  const submit = () => {
    const code = isNew ? amgShfSlug(v.code) : base.code;
    if (!code || code.length < 2) return setErr("Mã ca cần ít nhất 2 ký tự chữ/số (ví dụ CA1, SANG)");
    if (isNew && (AMG_SHF_RESERVED.indexOf(code) > -1 || catalog.some(c => c.code === code))) return setErr("Mã ca đã tồn tại hoặc là mã hệ thống");
    if (!String(v.name).trim()) return setErr("Nhập tên ca"); if (String(v.name).length > 40) return setErr("Tên ca tối đa 40 ký tự");
    if (!amgShfIsTime(v.from) || !amgShfIsTime(v.to)) return setErr("Giờ bắt đầu / kết thúc phải theo định dạng 24 giờ HH:mm");
    if (!sp) return setErr("Giờ bắt đầu và giờ kết thúc không được trùng nhau");
    if (!/^\d{1,3}$/.test(String(v.brk)) || Number(v.brk) >= sp.gross) return setErr("Thời gian nghỉ giữa ca (phút) phải là số nhỏ hơn thời lượng ca");
    if (v.std && (!/^\d+(\.\d+)?$/.test(v.std) || Number(v.std) > 24)) return setErr("Công chuẩn (giờ) phải là số từ 0 đến 24");
    onSave({ code, name: String(v.name).trim(), kind: v.kind, from: v.from, to: v.to, brk: Number(v.brk) || 0, std: v.std ? Number(v.std) : "", active: base.active !== false }, base.v || 0).then(() => onClose()).catch(e => setErr((e && e.message) || "Không lưu được"));
  };
  return rkh(Modal, { title: isNew ? "Thêm ca làm" : `Sửa ca — ${base.name}`, onClose, width: 480 },
    rkh("div", { className: "hr-form" },
      rkh(Field, { label: "Mã ca" }, rkh("input", { className: "mes-input", value: isNew ? v.code : amgShfCodeLabel(base.code), disabled: !isNew, maxLength: 20, onChange: e => set("code", e.target.value), placeholder: "VD: CA1" })),
      rkh(Field, { label: "Tên ca" }, rkh("input", { className: "mes-input", value: v.name, maxLength: 40, onChange: e => set("name", e.target.value) }))),
    rkh(Field, { label: "Loại ca (để thống kê ca ngày / chiều / đêm)" }, rkh("select", { className: "mes-input", value: v.kind, onChange: e => set("kind", e.target.value) }, Object.keys(AMG_SHF_KINDS).map(k => rkh("option", { key: k, value: k }, AMG_SHF_KINDS[k].label)))),
    rkh("div", { className: "hr-form" },
      rkh(Field, { label: "Giờ bắt đầu (24 giờ)" }, rkh(AmgTime24, { value: v.from, onChange: x => set("from", x), label: "Giờ bắt đầu" })),
      rkh(Field, { label: "Giờ kết thúc (24 giờ)" }, rkh(AmgTime24, { value: v.to, onChange: x => set("to", x), label: "Giờ kết thúc" }))),
    rkh("div", { className: "hr-form" },
      rkh(Field, { label: "Nghỉ giữa ca (phút)" }, rkh("input", { className: "mes-input", inputMode: "numeric", value: v.brk, onChange: e => set("brk", e.target.value) })),
      rkh(Field, { label: "Công chuẩn (giờ, tùy chọn)" }, rkh("input", { className: "mes-input", inputMode: "decimal", value: v.std, onChange: e => set("std", e.target.value) }))),
    rkh("div", { className: "at-banner", role: "status" }, sp ? `${amgShfRangeText(v.from, v.to)} · thời lượng ${amgShfFmtHours(sp.gross)}, thực làm ${amgShfFmtHours(sp.net)}` + (sp.crosses ? " · ca qua ngày: kết thúc vào ngày hôm sau" : "") : "Nhập giờ bắt đầu và kết thúc để xem thời lượng"),
    err && rkh("div", { className: "hr-err", role: "alert" }, err),
    rkh(Button, { variant: "primary", onClick: submit, style: { width: "100%", justifyContent: "center" } }, isNew ? "Thêm ca" : "Lưu thay đổi"),
    !isNew && rkh("div", { className: "hr-sub", style: { whiteSpace: "normal", marginTop: 8 } }, "Thay đổi chỉ áp dụng cho lịch được xếp MỚI. Lịch đã xếp giữ nguyên giờ đã chụp."));
}

function ShfRotationModal({ initial, catalog, onClose, onSave }) {
  const [name, setName] = useState(initial ? initial.name : ""); const [steps, setSteps] = useState(initial ? initial.steps.map(x => Object.assign({}, x)) : [{ code: (catalog[0] || {}).code || "ngay", days: 6 }, { code: "off", days: 1 }]);
  const [err, setErr] = useState(""); const opts = catalog.filter(c => c.active).map(c => [c.code, c.name]).concat([["off", "Nghỉ (không xếp ca)"]]);
  const upd = (i, k, x) => setSteps(p => p.map((s, j) => j === i ? Object.assign({}, s, { [k]: x }) : s));
  const submit = () => {
    if (!name.trim()) return setErr("Nhập tên mẫu luân phiên");
    if (!steps.length || steps.some(s => !/^\d+$/.test(String(s.days)) || Number(s.days) < 1 || Number(s.days) > 60)) return setErr("Mỗi bước phải kéo dài từ 1 đến 60 ngày");
    onSave({ id: initial ? initial.id : "rot_" + Date.now().toString(36), name: name.trim(), steps: steps.map(s => ({ code: s.code, days: Number(s.days) })), active: true }).then(() => onClose()).catch(e => setErr((e && e.message) || "Không lưu được"));
  };
  return rkh(Modal, { title: initial ? "Sửa mẫu luân phiên" : "Thêm mẫu luân phiên", onClose, width: 500 },
    rkh(Field, { label: "Tên mẫu" }, rkh("input", { className: "mes-input", value: name, maxLength: 40, onChange: e => setName(e.target.value), placeholder: "VD: 6 ngày ca ngày – 1 ngày nghỉ" })),
    rkh("div", { className: "hr-sub", style: { whiteSpace: "normal", marginBottom: 8 } }, "Các bước lặp vòng theo thứ tự. Bước “Nghỉ” không tạo mục lịch."),
    steps.map((s, i) => rkh("div", { key: i, style: { display: "flex", gap: 8, alignItems: "center", marginBottom: 8, flexWrap: "wrap" } },
      rkh("select", { className: "mes-input", "aria-label": "Ca ở bước " + (i + 1), value: s.code, onChange: e => upd(i, "code", e.target.value), style: { flex: "1 1 160px" } }, opts.map(o => rkh("option", { key: o[0], value: o[0] }, o[1]))),
      rkh("input", { className: "mes-input", "aria-label": "Số ngày ở bước " + (i + 1), inputMode: "numeric", value: s.days, onChange: e => upd(i, "days", e.target.value), style: { width: 70 } }), rkh("span", { className: "hr-sub" }, "ngày"),
      steps.length > 1 && rkh(Button, { onClick: () => setSteps(p => p.filter((_, j) => j !== i)) }, "Bỏ"))),
    rkh(Button, { onClick: () => setSteps(p => p.concat([{ code: (catalog[0] || {}).code || "ngay", days: 1 }])) }, "+ Thêm bước"),
    err && rkh("div", { className: "hr-err", role: "alert", style: { marginTop: 8 } }, err),
    rkh(Button, { variant: "primary", onClick: submit, style: { width: "100%", justifyContent: "center", marginTop: 12 } }, "Lưu mẫu"));
}

function HrShiftCatalog({ sched, currentUser, onMutate }) {
  const { askConfirm, showAlert } = useDialog(); const settings = sched.settings || {}; const days = sched.days || {};
  const canConfig = typeof amgIsPower === "function" && amgIsPower(currentUser);
  const catalog = useMemo(() => amgShfCatalog(settings), [settings]);
  const rotations = useMemo(() => Object.keys(settings.rotations || {}).map(k => settings.rotations[k]).filter(Boolean), [settings]);
  const [modal, setModal] = useState(null);
  const who = (currentUser && (currentUser.fullName || currentUser.username)) || "";
  const usage = useMemo(() => { const u = {}; Object.keys(days).forEach(d => Object.keys(days[d] || {}).forEach(sid => { const e = days[d][sid]; if (e && e.shift) u[e.shift] = (u[e.shift] || 0) + 1; })); return u; }, [days]);
  const run = async fn => { try { await fn(); } catch (e) { if (e && e.message !== "Đã hủy") await showAlert((e && e.message) || "Không lưu được. Vui lòng thử lại."); throw e; } };
  const mirror = (out, sh) => { if (sh.code === "ngay") out.ngay = { from: sh.from, to: sh.to }; if (sh.code === "dem") out.dem = { from: sh.from, to: sh.to }; return out; };
  // Ghi từng ca vào _settings.shifts — GỘP vào dữ liệu hiện có và kiểm tra phiên bản, nên hai quản trị viên sửa hai ca khác nhau không ghi đè nhau
  const saveShift = (sh, baseV) => onMutate("_settings", cur => {
    const shifts = Object.assign({}, cur.shifts || {}); const prev = shifts[sh.code];
    if (prev && (prev.v || 0) !== (baseV || 0)) throw new Error("Ca này vừa được người khác sửa. Hãy đóng hộp thoại rồi mở lại để xem bản mới.");
    shifts[sh.code] = amgScClean(Object.assign({}, prev || {}, sh, { v: ((prev && prev.v) || 0) + 1, by: who, at: new Date().toISOString() }));
    return mirror(Object.assign({}, cur, { shifts }), sh);
  }, `Danh mục ca: ${sh.name} ${sh.from}–${sh.to}`);
  const toggle = async c => {
    if (c.active && !(await askConfirm(`Ngừng sử dụng “${c.name}”?\nLịch đã xếp (${usage[c.code] || 0} lượt) vẫn giữ nguyên và xem được; chỉ không chọn được cho lịch mới.`, { confirmLabel: "Ngừng sử dụng" }))) return;
    try { await run(() => saveShift(Object.assign({}, c, { active: !c.active }), c.v || 0)); } catch (e) { /* đã báo */ }
  };
  const applyTemplate = async () => {
    if (!(await askConfirm("Áp dụng mẫu 3 ca:\n• Ca ngày 06:00–14:00\n• Ca chiều 14:00–22:00\n• Ca đêm 22:00–06:00 (kết thúc ngày hôm sau)\nChỉ áp dụng cho lịch được xếp MỚI; lịch đã xếp giữ nguyên giờ cũ. Tiếp tục?", { confirmLabel: "Áp dụng mẫu" }))) return;
    try { await run(() => onMutate("_settings", cur => { const shifts = Object.assign({}, cur.shifts || {}); let out = cur; const now = new Date().toISOString();
      AMG_SHF_BUILTIN.forEach(code => { const base = amgShfFind(Object.assign({}, cur, { shifts }), code) || {}; shifts[code] = amgScClean(Object.assign({}, shifts[code] || {}, { code, name: base.name, kind: code, from: AMG_SHF_TEMPLATE_3[code].from, to: AMG_SHF_TEMPLATE_3[code].to, brk: base.brk || 0, active: true, v: ((shifts[code] && shifts[code].v) || 0) + 1, by: who, at: now })); out = mirror(Object.assign({}, out, { shifts }), shifts[code]); });
      return out; }, "Áp dụng mẫu 3 ca 06:00–14:00 / 14:00–22:00 / 22:00–06:00")); } catch (e) { /* đã báo */ }
  };
  const saveRot = r => run(() => onMutate("_settings", cur => { const rotations = Object.assign({}, cur.rotations || {}); rotations[r.id] = r; return Object.assign({}, cur, { rotations }); }, `Mẫu luân phiên: ${r.name}`));
  const [rules, setRules] = useState(null);
  const rv = rules || { maxHours: settings.maxHours ? String(settings.maxHours) : "", minRest: settings.minRestHours ? String(settings.minRestHours) : "", min: settings.minPerGroup ? String(settings.minPerGroup) : "", off: Array.isArray(settings.weeklyOff) ? settings.weeklyOff : [] };
  const setRule = (k, x) => setRules(Object.assign({}, rv, { [k]: x }));
  const saveRules = async () => {
    const num = (x, lim) => x === "" || (/^\d+(\.\d+)?$/.test(x) && Number(x) > 0 && Number(x) <= lim);
    if (!num(rv.maxHours, 24) || !num(rv.minRest, 24)) return showAlert("Giới hạn giờ làm và giờ nghỉ tối thiểu phải là số từ 1 đến 24 (hoặc để trống để tắt cảnh báo).");
    if (rv.min !== "" && (!/^\d+$/.test(rv.min) || Number(rv.min) > 500)) return showAlert("Nhân lực tối thiểu phải là số nguyên từ 1 đến 500 (hoặc để trống).");
    try { await run(() => onMutate("_settings", cur => amgScClean(Object.assign({}, cur, { maxHours: rv.maxHours ? Number(rv.maxHours) : null, minRestHours: rv.minRest ? Number(rv.minRest) : null, minPerGroup: rv.min ? Number(rv.min) : null, weeklyOff: rv.off.length ? rv.off : null })), "Quy định ca làm")); setRules(null); await showAlert("Đã lưu quy định."); } catch (e) { /* đã báo */ }
  };
  const dn = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  return rkh("div", null,
    !canConfig && rkh("div", { className: "at-banner", role: "status" }, "Tài khoản của bạn chỉ có quyền xem danh mục ca. Chỉ Admin / Quản đốc được thêm, sửa hoặc ngừng sử dụng ca."),
    rkh("div", { className: "hr-bar mes-no-print" },
      canConfig && rkh(Button, { variant: "primary", onClick: () => setModal({ type: "shift" }) }, rkh(Plus, { size: 14 }), " Thêm ca"),
      canConfig && rkh(Button, { onClick: applyTemplate }, "Áp dụng mẫu 3 ca 06:00–14:00 / 14:00–22:00 / 22:00–06:00"),
      rkh("span", { className: "hr-sub" }, "Giờ hiển thị 24 giờ (HH:mm). Ca qua ngày ghi “(+1)”.")),
    !sched.ready && rkh("div", { className: "at-banner", role: "status" }, "Đang tải danh mục ca…"),
    rkh("div", { className: "mes-card", style: { overflow: "hidden", marginBottom: 16 } }, rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table" },
      rkh("thead", null, rkh("tr", null, ["Mã ca", "Tên ca", "Loại", "Giờ làm", "Nghỉ giữa ca", "Thực làm", "Công chuẩn", "Lịch đã xếp", "Trạng thái", ""].map(h => rkh("th", { key: h || "act" }, h)))),
      rkh("tbody", null, catalog.map(c => { const sp = amgShfSpan("2000-01-03", c.from, c.to, c.brk); return rkh("tr", { key: c.code, style: { opacity: c.active ? 1 : 0.6 } },
        rkh("td", null, rkh("b", { className: "mes-mono" }, amgShfCodeLabel(c.code))), rkh("td", null, c.name), rkh("td", null, rkh(Badge, { color: c.color }, AMG_SHF_KINDS[c.kind].label)),
        rkh("td", { className: "mes-mono", style: { whiteSpace: "nowrap" } }, amgShfRangeText(c.from, c.to)), rkh("td", null, c.brk ? c.brk + " phút" : "—"), rkh("td", null, sp ? amgShfFmtHours(sp.net) : "—"),
        rkh("td", null, c.std ? c.std + " giờ" : "—"), rkh("td", null, usage[c.code] || 0), rkh("td", null, rkh(Badge, { color: c.active ? "#15803D" : "#6B7280" }, c.active ? "Đang dùng" : "Ngừng sử dụng")),
        rkh("td", { style: { whiteSpace: "nowrap" } }, canConfig && rkh("div", { style: { display: "flex", gap: 6 } }, rkh(Button, { onClick: () => setModal({ type: "shift", c }) }, "Sửa"), rkh(Button, { onClick: () => toggle(c) }, c.active ? "Ngừng" : "Dùng lại")))); }))))),
    rkh("div", { className: "mes-card", style: { padding: 14, marginBottom: 16 } },
      rkh("div", { style: { fontWeight: 700, marginBottom: 8 } }, "Quy định kiểm tra khi phân ca"),
      rkh("div", { className: "hr-form" },
        rkh(Field, { label: "Giờ làm tối đa mỗi ca (giờ, trống = không kiểm tra)" }, rkh("input", { className: "mes-input", inputMode: "decimal", disabled: !canConfig, value: rv.maxHours, onChange: e => setRule("maxHours", e.target.value) })),
        rkh(Field, { label: "Nghỉ tối thiểu giữa hai ca (giờ, trống = không kiểm tra)" }, rkh("input", { className: "mes-input", inputMode: "decimal", disabled: !canConfig, value: rv.minRest, onChange: e => setRule("minRest", e.target.value) })),
        rkh(Field, { label: "Nhân lực tối thiểu mỗi tổ mỗi ca (trống = tắt)" }, rkh("input", { className: "mes-input", inputMode: "numeric", disabled: !canConfig, value: rv.min, onChange: e => setRule("min", e.target.value) }))),
      rkh("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 } }, rkh("span", { className: "hr-sub" }, "Ngày nghỉ hằng tuần:"), dn.map((n, i) => rkh("button", { key: n, type: "button", className: "shf-chip", "aria-pressed": rv.off.indexOf(i) > -1, disabled: !canConfig, onClick: () => setRule("off", rv.off.indexOf(i) > -1 ? rv.off.filter(x => x !== i) : rv.off.concat([i])) }, n))),
      canConfig && rkh(Button, { variant: "primary", onClick: saveRules }, "Lưu quy định")),
    rkh("div", { className: "mes-card", style: { padding: 14 } },
      rkh("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 } }, rkh("div", { style: { fontWeight: 700 } }, "Mẫu lịch luân phiên"), canConfig && rkh(Button, { onClick: () => setModal({ type: "rot" }) }, rkh(Plus, { size: 14 }), " Thêm mẫu")),
      rotations.length === 0 ? rkh("div", { className: "hr-sub", style: { whiteSpace: "normal" } }, "Chưa có mẫu luân phiên. Ví dụ: 6 ngày ca ngày – 1 ngày nghỉ, hoặc 7 ngày ca ngày – 7 ngày ca đêm. Dùng mẫu khi “Phân công ca”.") :
      rotations.map(r => rkh("div", { key: r.id, style: { display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderTop: `1px solid ${COLORS.border}`, flexWrap: "wrap" } },
        rkh("div", null, rkh("b", null, r.name), rkh("div", { className: "hr-sub", style: { whiteSpace: "normal" } }, r.steps.map(x => `${x.days} ngày ${x.code === "off" ? "nghỉ" : (AMG_SC_TYPES[x.code] ? AMG_SC_TYPES[x.code].label : x.code)}`).join(" → "))),
        canConfig && rkh(Button, { onClick: () => setModal({ type: "rot", r }) }, "Sửa")))),
    modal && modal.type === "shift" && rkh(ShfEditModal, { initial: modal.c || null, catalog, onClose: () => setModal(null), onSave: (sh, v) => run(() => saveShift(sh, v)) }),
    modal && modal.type === "rot" && rkh(ShfRotationModal, { initial: modal.r || null, catalog, onClose: () => setModal(null), onSave: saveRot }));
}
