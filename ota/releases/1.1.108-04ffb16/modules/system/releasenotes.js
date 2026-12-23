/* Ghi chú phát hành: dữ liệu ở bộ "appReleases" (mã tài liệu = số phiên bản). Không can thiệp OTA/FORCE UPDATE. */
const rlH = React.createElement;
const RL_CATS = [["new","✨ Chức năng mới","green"],["improve","⬆ Cải tiến","blue"],["fix","🛠 Sửa lỗi","amber"],["ui","🎨 Giao diện","violet"],["perf","⚡ Hiệu năng","blue"],["security","🔒 Bảo mật & phân quyền","copper"],["sync","🔄 Đồng bộ dữ liệu","green"],["process","📋 Quy trình vận hành","amber"]];
const RL_LEVEL = { major: "Cập nhật lớn", normal: "Thông thường", urgent: "Khẩn cấp" };
const rlVer = v => { const m = String(v || "").trim().replace(/^v/i, ""); if (!/^\d+(\.\d+){0,2}$/.test(m)) return ""; const p = m.split(".").map(Number); while (p.length < 3) p.push(0); return p.join("."); };
const rlCmp = (a, b) => { const x = a.id.split("."), y = b.id.split("."); for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return y[i] - x[i]; return 0; };
const rlStore = { list: [], err: "", subs: new Set(), un: null };
function rlWatch() {
  if (rlStore.un || !window.__db) return;
  const emit = () => rlStore.subs.forEach(f => f());
  rlStore.un = window.__db.collection("appReleases").onSnapshot(s => { rlStore.list = s.docs.map(d => Object.assign({}, d.data(), { id: d.id })).sort(rlCmp); rlStore.err = ""; emit(); },
    e => { rlStore.err = "Không đọc được ghi chú phát hành: " + e.message; rlStore.un = null; emit(); });
}
window.AMG_RELEASES = { get(v) { rlWatch(); const id = rlVer(v); return rlStore.list.find(r => r.id === id && r.status === "published") || null; } };
function useReleases() { const [, set] = useState(0); useEffect(() => { const f = () => set(n => n + 1); rlStore.subs.add(f); rlWatch(); f(); return () => rlStore.subs.delete(f); }, []); return rlStore.list; }
function rlProblems(r) {
  const out = [];
  if (!rlVer(r.version)) out.push("Số phiên bản (ví dụ 93.0 hoặc 2.5.0)");
  if (!String(r.title || "").trim()) out.push("Tên bản cập nhật");
  if (!r.items.length || r.items.some(i => !i.feature.trim() || !i.change.trim())) out.push("Ít nhất một thay đổi; mỗi mục phải có Chức năng và Nội dung thay đổi");
  if (r.items.some(i => /^(cải thiện hiệu năng( hệ thống)?|sửa (một số )?lỗi|nâng cấp giao diện|tối ưu trải nghiệm( người dùng)?)\.?$/i.test(i.change.trim()))) out.push("Thay câu chung chung bằng nội dung cụ thể");
  return out;
}
function ReleaseBody({ rel }) {
  return rlH("div", { className: "rl-body" },
    rlH("h3", null, "v" + rel.id + " · " + rel.title),
    rlH("small", null, [rel.date, RL_LEVEL[rel.level], rel.publishedBy && "Phát hành: " + rel.publishedBy].filter(Boolean).join(" · ")),
    rel.intro ? rlH("p", null, rel.intro) : null,
    RL_CATS.map(([k, label, c]) => { const its = rel.items.filter(i => i.cat === k); return its.length ? rlH("section", { key: k, style: { borderLeft: "3px solid " + COLORS[c] } },
      rlH("h4", { style: { color: COLORS[c] } }, label),
      its.map((i, n) => rlH("article", { key: n },
        rlH("b", null, i.feature, i.important ? rlH("em", null, "Quan trọng") : null),
        rlH("ul", null, i.change.split("\n").filter(Boolean).map((t, j) => rlH("li", { key: j }, t))),
        [["Trước đây", i.before], ["Lợi ích", i.benefit], ["Cách thao tác", i.guide]].map(([l, t]) => t ? rlH("p", { key: l }, rlH("strong", null, l + ": "), t) : null)))) : null; }));
}
function ReleaseHistoryList() {
  const list = useReleases().filter(r => r.status === "published");
  const [open, setOpen] = useState("");
  if (rlStore.err) return rlH("p", { role: "alert" }, rlStore.err);
  if (!list.length) return rlH("p", null, "Chưa có phiên bản nào được phát hành ghi chú.");
  return rlH("div", { className: "rl-hist" }, list.map(r => rlH("div", { key: r.id },
    rlH("button", { type: "button", "aria-expanded": open === r.id, onClick: () => setOpen(open === r.id ? "" : r.id) },
      rlH("b", null, "v" + r.id + " · " + r.title), rlH("small", null, r.date + " · " + RL_CATS.map(c => { const n = r.items.filter(i => i.cat === c[0]).length; return n ? n + " " + c[1].slice(c[1].indexOf(" ") + 1).toLowerCase() : ""; }).filter(Boolean).join(", "))),
    open === r.id ? rlH(ReleaseBody, { rel: r }) : null)));
}
/* Cửa sổ "Có gì mới" (một lần cho mỗi phiên bản trên mỗi thiết bị) và lịch sử. */
function ReleaseHost() {
  useReleases();
  const [hist, setHist] = useState(false);
  const [, setSeen] = useState(0);
  useEffect(() => { const f = () => setHist(true); window.addEventListener("amg-releases-open", f); return () => window.removeEventListener("amg-releases-open", f); }, []);
  const ver = window.AMG_OTA ? window.AMG_OTA.info().version : (typeof AMG_CONFIG !== "undefined" ? AMG_CONFIG.version : "");
  const rel = window.AMG_RELEASES.get(ver);
  let seen = ""; try { seen = localStorage.getItem("amg-rl-seen") || ""; } catch (e) { /* bỏ qua */ }
  const news = rel && seen !== rel.id && !document.fullscreenElement;
  const close = () => { if (news) { try { localStorage.setItem("amg-rl-seen", rel.id); } catch (e) { /* bỏ qua */ } setSeen(n => n + 1); } setHist(false); };
  if (!hist && !news) return null;
  return rlH(Modal, { title: hist ? "Lịch sử phiên bản" : "Phiên bản mới đã cài đặt", onClose: close, width: 720 },
    rlH(AmgBrandLogo, { height: 32 }),
    rlH("div", { className: "rl-scroll" }, hist ? rlH(ReleaseHistoryList) : rlH(ReleaseBody, { rel })),
    rlH(Button, { onClick: close }, hist ? "Đóng" : "Đã hiểu"));
}
const rlBlank = () => ({ version: "", title: "", date: new Date().toISOString().slice(0, 10), level: "normal", intro: "", items: [] });
const rlItem = () => ({ cat: "new", feature: "", change: "", before: "", benefit: "", guide: "", important: false });
function ReleaseEditor() {
  const list = useReleases();
  const me = window.__AMG_USER || {}, who = me.fullName || me.username || "";
  const [f, setF] = useState(null), [msg, setMsg] = useState(""), [preview, setPreview] = useState(false), [ask, setAsk] = useState(""), [busy, setBusy] = useState(false);
  if (me.role !== "admin") return rlH("section", { className: "mes-card rl-ed" }, rlH("h3", null, "Lịch sử phiên bản"), rlH(ReleaseHistoryList));
  const set = (k, v) => { setF(x => Object.assign({}, x, { [k]: v })); setAsk(""); };
  const setItem = (n, k, v) => set("items", f.items.map((i, j) => j === n ? Object.assign({}, i, { [k]: v }) : i));
  const move = (n, d) => { const a = f.items.slice(); if (!a[n + d]) return; [a[n], a[n + d]] = [a[n + d], a[n]]; set("items", a); };
  const field = (label, val, on, type) => rlH("label", null, label, rlH(type === "area" ? "textarea" : "input", { type: type === "area" ? undefined : type || "text", value: val, rows: type === "area" ? 3 : undefined, onChange: e => on(e.target.value) }));
  const select = (val, opts, on, label) => rlH("select", { value: val, "aria-label": label, onChange: e => on(e.target.value) }, opts.map(o => rlH("option", { key: o[0], value: o[0] }, o[1])));
  const save = publish => {
    const id = rlVer(f.version), bad = publish ? rlProblems(f) : (id ? [] : ["Số phiên bản hợp lệ"]);
    if (bad.length) return setMsg("Cần bổ sung: " + bad.join("; "));
    if (publish && ask !== "publish") return setAsk("publish");
    setBusy(true);
    const col = window.__db.collection("appReleases"), ref = col.doc(id), now = new Date().toISOString();
    ref.get().then(s => {
      const cur = s.exists ? s.data() : null;
      if (cur && cur.status === "published") throw new Error("Phiên bản v" + id + " đã phát hành, không được ghi đè.");
      if (cur && f.id !== id) throw new Error("Đã có bản nháp v" + id + ". Hãy mở bản nháp đó để sửa.");
      const doc = Object.assign({}, f, { id, version: id, status: publish ? "published" : "draft", createdBy: f.createdBy || who, createdAt: f.createdAt || now, updatedAt: now },
        publish ? { publishedBy: who, publishedAt: now } : {});
      return ref.set(doc).then(() => (f.id && f.id !== id ? col.doc(f.id).delete() : null)).then(() => { setF(publish ? null : doc); setPreview(false); setAsk(""); setMsg(publish ? "Đã phát hành v" + id : "Đã lưu nháp v" + id); });
    }).catch(e => setMsg("Không lưu được: " + e.message)).then(() => setBusy(false));
  };
  const remove = () => ask !== "delete" ? setAsk("delete") : window.__db.collection("appReleases").doc(f.id).delete().then(() => { setF(null); setAsk(""); setMsg("Đã xóa bản nháp"); }).catch(e => setMsg(e.message));
  const btn = (text, onClick, variant) => rlH(Button, { onClick, variant, disabled: busy }, text);
  return rlH("section", { className: "mes-card rl-ed" },
    rlH("h3", null, "Nội dung phát hành phiên bản"),
    msg ? rlH("p", { role: "status" }, msg) : null,
    !f ? rlH(React.Fragment, null,
      btn("Tạo phiên bản mới", () => { setF(rlBlank()); setMsg(""); }),
      list.filter(r => r.status === "draft").map(r => rlH("div", { key: r.id }, btn("Sửa nháp v" + r.id + " " + r.title, () => { setF(r); setMsg(""); }, "ghost"))),
      rlH("h4", null, "Đã phát hành"), rlH(ReleaseHistoryList))
    : rlH(React.Fragment, null,
      rlH("div", { className: "rl-grid" }, field("Số phiên bản", f.version, v => set("version", v)), field("Tên bản cập nhật", f.title, v => set("title", v)), field("Ngày phát hành", f.date, v => set("date", v), "date"),
        rlH("label", null, "Mức độ", select(f.level, Object.entries(RL_LEVEL), v => set("level", v), "Mức độ"))),
      field("Giới thiệu ngắn (với bản bắt buộc: nêu lý do)", f.intro, v => set("intro", v), "area"),
      f.items.map((i, n) => rlH("fieldset", { key: n },
        rlH("legend", null, "Thay đổi " + (n + 1)),
        rlH("div", { className: "rl-grid" }, field("Chức năng / tab", i.feature, v => setItem(n, "feature", v)), rlH("label", null, "Nhóm", select(i.cat, RL_CATS, v => setItem(n, "cat", v), "Nhóm"))),
        field("Đã thay đổi cụ thể (mỗi dòng một ý)", i.change, v => setItem(n, "change", v), "area"),
        field("Trước đây (nếu cần)", i.before, v => setItem(n, "before", v)), field("Lợi ích", i.benefit, v => setItem(n, "benefit", v)), field("Hướng dẫn thao tác mới", i.guide, v => setItem(n, "guide", v)),
        rlH("label", { className: "rl-check" }, rlH("input", { type: "checkbox", checked: i.important, onChange: e => setItem(n, "important", e.target.checked) }), "Quan trọng"),
        btn("↑", () => move(n, -1), "ghost"), btn("↓", () => move(n, 1), "ghost"), btn("Xóa mục", () => set("items", f.items.filter((_, j) => j !== n)), "ghost"))),
      btn("Thêm mục thay đổi", () => set("items", f.items.concat(rlItem())), "ghost"),
      preview ? rlH("div", { className: "rl-scroll" }, rlH(ReleaseBody, { rel: Object.assign({}, f, { id: rlVer(f.version) || "?" }) })) : null,
      rlH("div", { className: "rl-actions" }, btn(preview ? "Ẩn xem trước" : "Xem trước", () => setPreview(!preview), "ghost"), btn("Lưu nháp", () => save(false), "ghost"),
        btn(ask === "publish" ? "Xác nhận phát hành" : "Phát hành", () => save(true)), f.id ? btn(ask === "delete" ? "Xác nhận xóa" : "Xóa nháp", remove, "danger") : null, btn("Đóng", () => { setF(null); setAsk(""); }, "ghost"))));
}
(function () {
  const s = document.createElement("style");
  s.textContent = ".rl-scroll{max-height:55vh;overflow:auto;margin:10px 0}.rl-body{overflow-wrap:anywhere}.rl-body section{padding-left:10px;margin:12px 0}.rl-body em{margin-left:8px;font-size:.8em;color:#c2410c}.rl-hist button{display:grid;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid #8884;padding:10px 0;color:inherit;cursor:pointer}.rl-ed{padding:16px}.rl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.rl-ed label{display:grid;gap:4px;margin:6px 0}.rl-ed input,.rl-ed select,.rl-ed textarea{font:inherit;padding:7px;width:100%;box-sizing:border-box}.rl-ed .rl-check{display:flex}.rl-ed .rl-check input{width:auto}.rl-ed fieldset{margin:10px 0;min-width:0}.rl-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}";
  document.head.appendChild(s);
})();
