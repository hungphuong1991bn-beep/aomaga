/* ===================== BIỂU MẪU TÀI KHOẢN (v46) — 3 vai trò ===================== */
const AMG_ROLE_HELP = {
  admin: "Toàn quyền điều khiển hệ thống, lập tài khoản và phân quyền.",
  manager: "Toàn quyền sử dụng tất cả chức năng, trừ phân quyền và lập tài khoản.",
  leader: "Xem mọi tab trừ Quản trị hệ thống; thao tác chung mọi công đoạn/tổ ở Kế hoạch sản xuất, Chất lượng & phế liệu, Điểm danh – Chấm công. Không thêm/xóa nhân viên, không xem lương, không vào quản trị. Không gán tổ cố định.",
  employee: "Xem tất cả các tab; điều khiển Kế hoạch sản xuất (phân đơn vào máy, chạy lệnh) và nhập số liệu sản xuất."
};
function UserFormModal({ initial, onClose, onSave, isNew }) {
  const [form, setForm] = useState(Object.assign({ role: "employee", team: "", scopeStages: [], disabled: false }, initial, { password: "" }));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const localMode = !!(window.__isOfflineDb || !window.__auth);
  const set = (k, v) => setForm(f => Object.assign({}, f, { [k]: v }));
  async function submit() {
    if (busy) return;
    setErr("");
    if (!String(form.username || "").trim()) { setErr("Vui lòng nhập tên đăng nhập."); return; }
    if (isNew && String(form.password || "").length < 6) { setErr("Mật khẩu tối thiểu 6 ký tự."); return; }
    setBusy(true);
    try {
      const payload = { username: String(form.username).trim().toLowerCase(), fullName: String(form.fullName || "").trim(), role: form.role, team: form.role === "employee" ? (form.team || "") : "", scopeStages: [], disabled: !!form.disabled };
      if (form.password) payload.password = form.password;
      await onSave(payload, isNew);
      onClose();
    } catch (e) { setErr(e.message || String(e)); setBusy(false); }
  }
  const [showPw, setShowPw] = useState(false);
  const field = (label, child, hint) => rkh("div", { className: "uf-f" }, rkh("div", { className: "uf-lbl" }, label), child, hint && rkh("div", { className: "uf-hint" }, hint));
  const ROLE_SHORT = { admin: "Toàn quyền", manager: "Mọi chức năng, trừ phân quyền", leader: "Xem hầu hết, điều hành sản xuất", employee: "Xem tất cả, nhập số liệu" };
  const rolePicker = rkh("div", null,
    rkh("div", { className: "rp-grid", role: "radiogroup" }, AMG_ROLE_VALUES.map(r => rkh("button", { key: r, type: "button", role: "radio", "aria-checked": form.role === r, className: "rp-opt" + (form.role === r ? " is-on" : ""), onClick: () => set("role", r) },
      rkh("b", null, rkh("i", { style: { background: amgRoleTone(r) } }), amgRoleValueLabel(r)), rkh("span", null, ROLE_SHORT[r])))),
    rkh("div", { className: "rp-help" }, AMG_ROLE_HELP[form.role]));
  const pwLabel = isNew ? "Mật khẩu (tối thiểu 6 ký tự)" : "Đặt lại mật khẩu (để trống nếu không đổi)";
  return rkh(Modal, { title: isNew ? "Tạo tài khoản mới" : `Chỉnh sửa tài khoản: ${initial.username}`, onClose, width: 520 },
    field("Tên đăng nhập", rkh("input", { className: "mes-input", style: { width: "100%" }, disabled: !isNew, autoCapitalize: "none", autoCorrect: "off", spellCheck: false, value: form.username, onChange: e => set("username", e.target.value.replace(/\s+/g, ".")), placeholder: "ví dụ: nguyen.van.a (chữ không dấu, không khoảng trắng)" })),
    field("Họ và tên hiển thị", rkh("input", { className: "mes-input", style: { width: "100%" }, value: form.fullName || "", onChange: e => set("fullName", e.target.value) })),
    field("Vai trò", rolePicker),
    form.role === "employee" && field("Tổ (không bắt buộc)", rkh("select", { className: "mes-input", style: { width: "100%" }, value: form.team || "", onChange: e => set("team", e.target.value) }, rkh("option", { value: "" }, "— Không chọn —"), TEAMS.map(t => rkh("option", { key: t, value: t }, t)))),
    (isNew || localMode) && field(pwLabel, rkh("div", { className: "uf-pw" },
      rkh("input", { className: "mes-input", style: { width: "100%" }, type: showPw ? "text" : "password", autoComplete: "new-password", value: form.password, onChange: e => set("password", e.target.value) }),
      rkh("button", { type: "button", className: "uf-eye", "aria-label": showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu", onClick: () => setShowPw(v => !v) }, rkh(showPw ? EyeOff : Eye, { size: 16 }))), isNew && !localMode ? "Mật khẩu được gửi thẳng tới Firebase Authentication, ứng dụng không lưu lại." : ""),
    !isNew && !localMode && rkh("div", { className: "uf-hint", style: { marginBottom: 14 } }, "Đổi mật khẩu người khác: thực hiện trong Firebase Console (ứng dụng không giữ mật khẩu)."),
    !isNew && rkh("label", { className: "uf-lock", style: { marginBottom: 14 } }, rkh("input", { type: "checkbox", checked: !!form.disabled, onChange: e => set("disabled", e.target.checked) }), "Khóa tài khoản (không cho đăng nhập)"),
    err && rkh("div", { className: "uf-err" }, err),
    rkh("div", { className: "uf-foot" }, rkh(Button, { onClick: onClose, disabled: busy }, "Hủy"), rkh(Button, { variant: "primary", disabled: busy, onClick: submit }, rkh(Save, { size: 14 }), busy ? " Đang lưu..." : " Lưu tài khoản")));
}
