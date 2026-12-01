#!/usr/bin/env node
/* Soạn "Nội dung thay đổi" cho bản phát hành OTA.  Dùng: node scripts/ota/gen-notes.js [số-commit=12] > notes.txt
   Vấn đề cũ: ghi chú lấy nguyên tiêu đề commit nên GitHub web upload chỉ hiện "Add files via upload".
   Cách mới, mỗi commit thành một dòng có nghĩa:
     1) Tiêu đề commit rõ nghĩa (không phải kiểu mặc định của GitHub) → giữ nguyên.
     2) Tiêu đề chung chung → mô tả theo tệp thật sự đổi: "Cập nhật Kế hoạch sản xuất, Tổng quan (3 tệp)".
     3) Nếu mọi commit đều chung chung → thêm dòng đầu lấy từ tiêu đề mục mới nhất trong CHANGELOG.md.
   Mỗi dòng ≤ 300 ký tự (giới hạn của build-web). Không cần cấu hình thêm. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const N = Math.max(1, parseInt(process.argv[2], 10) || 12);
const git = a => { try { return cp.execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch (e) { return ''; } };

// Tiêu đề do GitHub / công cụ sinh tự động, không nói gì về nội dung
const GENERIC = /^(add(ed)? (files?|folder|new files?)( via upload)?|upload(ed)?( files?)?( via .*)?|update(d)?( [\w./\- ]+)?|create(d)?( [\w./\- ]+)?|delete(d)?( [\w./\- ]+)?|rename(d)?( .*)?|remove(d)?( files?)?|initial commit|first commit|commit|fix|changes?|wip|merge .*|\.+|\s*)$/i;
const isGeneric = s => String(s || '').trim().length < 4 || GENERIC.test(String(s || '').trim());

// Đường dẫn → tên chức năng dễ hiểu (khớp đầu tiên thắng)
const AREAS = [
  [/^modules\/plan\/command_center/, 'Trung tâm điều hành máy'], [/^modules\/plan\//, 'Kế hoạch sản xuất'],
  [/^modules\/ops\//, 'Điều hành sản xuất'], [/^modules\/dashboard\//, 'Tổng quan'],
  [/^modules\/orders\//, 'Đơn hàng & BOM'], [/^modules\/machines\//, 'Danh mục máy'],
  [/^modules\/admin\/updatecenter/, 'Trung tâm cập nhật'], [/^modules\/admin\//, 'Quản trị hệ thống'],
  [/^modules\/hr\//, 'Nhân sự'], [/^modules\/quality\//, 'Chất lượng & phế liệu'], [/^modules\/reports\//, 'Báo cáo'],
  [/^modules\/downtime\//, 'Thời gian dừng máy'], [/^modules\/records\//, 'Hồ sơ & biểu mẫu'], [/^modules\/keotrung\//, 'Kéo trúng'],
  [/^modules\/auth\//, 'Đăng nhập'], [/^modules\/app\//, 'Khung ứng dụng'],
  [/^ui\//, 'Giao diện chung'], [/^data\//, 'Dữ liệu'], [/^domain\//, 'Nghiệp vụ'], [/^core\//, 'Lõi hệ thống'],
  [/^(ota|electron|android|native)\//, 'Bộ cài & cập nhật'], [/^(scripts|\.github)\//, 'Quy trình phát hành'],
  [/^docs\//, 'Tài liệu'], [/^CHANGELOG\.md$/, null], [/^(package(-lock)?\.json|sw\.js|index\.html|manifest\.json)$/, 'Cấu hình ứng dụng']
];
const areaOf = f => { for (const [re, name] of AREAS) if (re.test(f)) return name; return null; };

function describeFiles(files) {
  const areas = []; let n = 0;
  files.forEach(f => { const a = areaOf(f); if (a === null && areas.indexOf(null) < 0 && /CHANGELOG/.test(f)) return; n++; if (a && areas.indexOf(a) < 0) areas.push(a); });
  if (!n) return 'Cập nhật tài liệu';
  const named = areas.slice(0, 3).join(', ') + (areas.length > 3 ? ' và ' + (areas.length - 3) + ' mục khác' : '');
  return 'Cập nhật ' + (named || 'ứng dụng') + ' (' + n + ' tệp)';
}

const log = git(['log', '-n', String(N), '--no-merges', '--pretty=%H%x09%s']).split('\n').filter(Boolean);
const notes = []; let anyMeaningful = false;
log.forEach(line => {
  const i = line.indexOf('\t'), sha = line.slice(0, i), subj = line.slice(i + 1).trim();
  let text;
  if (!isGeneric(subj)) { text = subj; anyMeaningful = true; }
  else {
    const files = git(['diff-tree', '--no-commit-id', '--name-only', '-r', '-m', '--root', sha]).split('\n').filter(Boolean);
    text = describeFiles(files);
  }
  if (text && notes.indexOf(text) < 0) notes.push(text.slice(0, 280));
});

if (!anyMeaningful) { // lấy tiêu đề mô tả của mục mới nhất trong CHANGELOG làm dòng đầu
  try {
    const cl = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
    const m = /^## (?:\[[^\]]*\]|Chưa phát hành)?\s*[—–-]?\s*(.+)$/m.exec(cl);
    if (m && m[1].trim()) notes.unshift(m[1].trim().slice(0, 280));
  } catch (e) { /* bỏ qua */ }
}
process.stdout.write((notes.length ? notes : ['Cập nhật phiên bản mới']).join('\n') + '\n');
