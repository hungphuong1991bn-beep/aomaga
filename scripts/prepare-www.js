#!/usr/bin/env node
/* Chuẩn bị thư mục www/ = BẢN ĐÓNG GÓI SẴN trong bộ cài Windows (Electron) và Android (Capacitor).
   Bản này là mức dự phòng cuối cùng: ứng dụng luôn chạy được ngay cả khi chưa từng tải bản cập nhật nào hoặc bản cập nhật bị lỗi.
   Cùng một hàm dựng (scripts/lib/build-web.js) với bản phát hành OTA nên www/release.json cho biết chính xác từng tệp (SHA-256)
   → lần cập nhật đầu tiên chỉ tải những tệp khác biệt.
   www/ là thư mục sinh ra (không commit). Không sửa file gốc của bản Web. */
'use strict';
const path = require('path');
const { buildWeb } = require('./lib/build-web');
try {
  const r = buildWeb({ outDir: path.join(path.resolve(__dirname, '..'), 'www') });
  console.log(`www/ sẵn sàng (v${r.version}, ${r.id}): ${r.files} tệp, ${r.refs} tệp tham chiếu trong index.html, ${r.vendor} thư viện đóng gói sẵn. Cập nhật từ xa: ${r.baseUrl && r.hasKey ? 'BẬT (' + r.baseUrl + ')' : 'TẮT (thiếu baseUrl hoặc khoá công khai)'}.`);
} catch (e) { console.error(e.fatal ? e.message : e.stack); process.exit(1); }
