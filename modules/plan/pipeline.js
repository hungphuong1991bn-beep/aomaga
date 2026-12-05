/* ===================== SẢN XUẤT GỐI ĐẦU & BÀN GIAO BÁN THÀNH PHẨM — GIAO DIỆN (v77) =====================
   Màn hình thứ ba của Kế hoạch sản xuất. Số liệu lấy từ domain/pipeline.js (suy ra, không cộng thêm vào sản lượng đã sản xuất);
   thao tác ghi qua data/handoverdata.js (ghi có điều kiện lên sổ bàn giao của từng đơn).

   v77 — thiết kế lại bố cục. NGUYÊN NHÂN lỗi chồng chữ ở bản v75: mỗi ô của hàng công đoạn được gán `grid-area: name|bar|n1…`
   bằng style nội tuyến, nhưng các tên vùng đó chỉ được khai báo trong @media (max-width:900px). Trên máy tính, lưới không có
   `grid-template-areas` nên cả 10 ô cùng rơi vào MỘT cột ngầm định ngoài cùng bên phải → chữ và nút đè lên nhau.
   Nay: một lưới cột duy nhất (--pl-cols) dùng chung cho dòng tiêu đề và mọi dòng; mỗi ô có lớp riêng (.pl-c-*);
   chuyển bảng → thẻ bằng @container theo bề rộng thực của vùng nội dung (không phụ thuộc cỡ cửa sổ/thanh bên);
   không dùng position:absolute cho dữ liệu, không dùng transform:scale. Màu lấy từ biến thiết kế chung (--c-*) nên đúng cả giao diện sáng/tối. */

const AMG_PL_CSS = `
.pl-wrap{--pl-orange:#C2410C;--pl-yellow:#946200;--pl-u:calc(1px*var(--amg-fs,1));color:var(--c-text);min-width:0}
[data-theme="dark"] .pl-wrap{--pl-orange:#FB923C;--pl-yellow:#FACC15}
.pl-cq{container-type:inline-size;container-name:pl;min-width:0}
.pl-t-gray{--t:var(--c-dim)}.pl-t-orange{--t:var(--pl-orange)}.pl-t-blue{--t:var(--c-blue)}.pl-t-lime{--t:var(--c-green)}
.pl-t-green{--t:var(--c-green)}.pl-t-yellow{--t:var(--pl-yellow)}.pl-t-red{--t:var(--c-red)}

/* ---- Huy hiệu trạng thái (luôn có chữ, không chỉ dùng màu) ---- */
.pl-badge{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 10px;border-radius:999px;font-size:var(--fs-sm);font-weight:700;line-height:1.25;color:var(--t,var(--c-dim));background:color-mix(in srgb,var(--t,var(--c-dim)) 11%,var(--c-panel));border:1px solid color-mix(in srgb,var(--t,var(--c-dim)) 38%,transparent);white-space:nowrap}
.pl-badge::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}
.pl-badge.pl-t-lime{background:color-mix(in srgb,var(--c-green) 6%,var(--c-panel));border-style:dashed;font-weight:600}
.pl-badge.pl-t-green{background:color-mix(in srgb,var(--c-green) 20%,var(--c-panel));border-color:var(--c-green)}
.pl-badge.is-sm{font-size:var(--fs-xs);padding:2px 8px}

/* ---- KPI ---- */
.pl-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:14px}
.pl-kpi{--t:var(--c-blue);display:flex;gap:12px;align-items:flex-start;text-align:left;font:inherit;color:inherit;width:100%;min-width:0;padding:14px;border-radius:var(--r-lg);background:var(--c-panel);border:1px solid var(--c-border);border-left:4px solid var(--t);box-shadow:var(--sh-sm)}
button.pl-kpi{cursor:pointer;transition:box-shadow .12s ease,border-color .12s ease,background .12s ease}
button.pl-kpi:hover{border-color:var(--t);box-shadow:var(--sh-md)}
.pl-kpi.is-on{background:color-mix(in srgb,var(--t) 8%,var(--c-panel));border-color:var(--t)}
.pl-kpi-ic{flex:none;width:38px;height:38px;border-radius:10px;display:grid;place-items:center;color:var(--t);background:color-mix(in srgb,var(--t) 13%,var(--c-panel))}
.pl-kpi-b{min-width:0;flex:1}
.pl-kpi-n{display:block;font-size:var(--fs-3xl);font-weight:800;line-height:1.05;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.pl-kpi-l{display:block;margin-top:5px;font-size:var(--fs-md);font-weight:700;line-height:1.25}
.pl-kpi-d{display:block;margin-top:2px;font-size:var(--fs-xs);line-height:1.35;color:var(--c-dim)}

/* ---- Thanh chuyển màn hình + bộ lọc ---- */
.pl-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}
.pl-seg{display:inline-flex;flex-wrap:wrap;padding:3px;gap:3px;background:var(--c-inset);border:1px solid var(--c-border);border-radius:12px}
.pl-segbtn{font:inherit;font-size:var(--fs-md);font-weight:700;color:var(--c-dim);background:transparent;border:0;border-radius:9px;padding:8px 16px;min-height:38px;cursor:pointer;white-space:nowrap}
.pl-segbtn:hover{color:var(--c-text);background:var(--c-panel2)}
.pl-segbtn.is-on{background:var(--c-navy);color:#fff;box-shadow:0 1px 3px rgba(11,42,74,.35)}
[data-theme="dark"] .pl-segbtn.is-on{background:#2F6FD6}
.pl-filter{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(4,minmax(0,1fr)) auto;gap:10px;align-items:center;padding:12px;margin-bottom:12px;background:var(--c-panel);border:1px solid var(--c-border);border-radius:var(--r-lg);box-shadow:var(--sh-sm)}
.pl-fx{display:contents}
.pl-filter .mes-input{min-width:0}
.pl-search{position:relative;min-width:0}
.pl-search svg{position:absolute;left:11px;top:50%;margin-top:-8px;color:var(--c-faint);pointer-events:none}
.pl-search .mes-input{padding-left:34px}
.pl-filter .pl-fxtoggle{display:none}
.pl-active{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-2px 0 12px;font-size:var(--fs-sm);color:var(--c-dim)}

/* ---- Chú giải ---- */
.pl-legend{margin:0 0 12px;padding:10px 14px;background:var(--c-panel);border:1px solid var(--c-border);border-radius:var(--r-lg)}
.pl-legend>summary{cursor:pointer;font-weight:700;font-size:var(--fs-sm);color:var(--c-dim);list-style:none}
.pl-legend>summary::-webkit-details-marker{display:none}
.pl-legend>summary::before{content:"▸ ";color:var(--c-faint)}
.pl-legend[open]>summary::before{content:"▾ "}
.pl-leg-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:9px}
.pl-leg-t{font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);margin-right:4px}
.pl-leg-seg{display:inline-flex;gap:6px;align-items:center;font-size:var(--fs-xs);color:var(--c-dim);margin-right:8px}
.pl-leg-seg i{width:20px;height:10px;border-radius:3px;display:inline-block}

/* ---- Thẻ đơn hàng ---- */
.pl-card{background:var(--c-panel);border:1px solid var(--c-border);border-radius:var(--r-lg);box-shadow:var(--sh-sm);margin-bottom:14px;overflow:hidden}
.pl-card-h{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-start;justify-content:space-between;padding:14px 16px;background:linear-gradient(180deg,var(--c-panel),var(--c-inset));border-bottom:1px solid var(--c-border)}
.pl-ttl{min-width:0;flex:1 1 320px}
.pl-eyebrow{font-size:var(--fs-xs);font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--c-faint)}
.pl-cust{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-top:2px;font-size:var(--fs-xl);font-weight:800;letter-spacing:-.01em;line-height:1.25;overflow-wrap:anywhere}
.pl-metas{display:flex;flex-wrap:wrap;gap:6px 20px;margin-top:8px}
.pl-meta{display:inline-flex;gap:5px;align-items:baseline;font-size:var(--fs-sm);color:var(--c-dim)}
.pl-meta b{color:var(--c-text);font-weight:700;overflow-wrap:anywhere}
.pl-meta.is-late b{color:var(--c-red)}
.pl-card-a{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end}

/* ---- Bảng công đoạn: MỘT lưới cột dùng chung cho tiêu đề và mọi dòng ---- */
.pl-scroll{overflow-x:auto;padding:0 8px 6px}
.pl-grid{--pl-cols:minmax(calc(160*var(--pl-u)),1.3fr) repeat(5,minmax(calc(84*var(--pl-u)),.6fr)) minmax(calc(150*var(--pl-u)),1.3fr) calc(158*var(--pl-u)) calc(164*var(--pl-u));min-width:calc(1010*var(--pl-u))}
.pl-row{display:grid;grid-template-columns:var(--pl-cols);column-gap:10px;align-items:center;padding:11px 8px;border-top:1px solid var(--c-border)}
.pl-row.pl-hd{border-top:0;padding:11px 8px 8px;font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-dim);align-items:end;border-bottom:1px solid var(--c-border2)}
.pl-row.pl-st:hover{background:color-mix(in srgb,var(--c-blue) 4%,var(--c-panel))}
.pl-c{min-width:0}
.pl-c-n{text-align:right}
.pl-hd .pl-c-n{text-align:right}
.pl-lbl{display:none;font-size:var(--fs-xs);font-weight:600;color:var(--c-dim);line-height:1.25}
.pl-v{display:block;font-size:var(--fs-lg);font-weight:700;font-variant-numeric:tabular-nums;line-height:1.3}
.pl-v[class*="pl-t-"]{color:var(--t)}
.pl-v.is-zero{color:var(--c-faint);font-weight:600}
.pl-sub{display:block;font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);line-height:1.3}
.pl-sub.is-ng{color:var(--c-red)}
.pl-sname{display:block;font-size:var(--fs-lg);font-weight:800;line-height:1.25;overflow-wrap:anywhere}
.pl-smach{margin-top:2px;font-size:var(--fs-sm);color:var(--c-dim);line-height:1.35;overflow-wrap:anywhere}
.pl-smach.is-none{color:var(--c-faint);font-style:italic}
.pl-bar{min-width:0}
.pl-track{display:flex;height:12px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--c-faint) 22%,var(--c-panel));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c-faint) 22%,transparent)}
.pl-track i{display:block;height:100%;flex:none}
.pl-sg-ok{background:var(--c-green)}.pl-sg-wait{background:var(--pl-orange)}.pl-sg-at{background:var(--c-blue)}
.pl-sg-pend{background:repeating-linear-gradient(135deg,var(--pl-orange) 0 4px,color-mix(in srgb,var(--pl-orange) 40%,var(--c-panel)) 4px 8px)}
.pl-ptxt{display:flex;justify-content:space-between;gap:6px;margin-top:5px;font-size:var(--fs-xs);color:var(--c-dim);font-variant-numeric:tabular-nums}
.pl-ptxt b{color:var(--c-text)}
.pl-warn{margin-top:6px;font-size:var(--fs-xs);line-height:1.4;font-weight:600;color:var(--wc,var(--c-blue))}
.pl-warn.is-err{--wc:var(--c-red)}.pl-warn.is-warn{--wc:var(--pl-orange)}
.pl-acts{display:flex;flex-direction:column;gap:8px;align-items:stretch}
.pl-acts .mes-btn{width:100%;white-space:normal;min-height:36px;text-align:center}
.pl-act-g{display:flex;flex-direction:column;gap:3px}
.pl-hint{font-size:var(--fs-xs);color:var(--c-dim);text-align:center;line-height:1.3}
.pl-c-act:empty{display:none}
.mes-btn.pl-btn--navy{background:var(--c-navy);border-color:var(--c-navy);color:#fff}
.mes-btn.pl-btn--navy:hover:not(:disabled){background:#123A66;border-color:#123A66}
[data-theme="dark"] .mes-btn.pl-btn--navy{background:#2F6FD6;border-color:#2F6FD6}
[data-theme="dark"] .mes-btn.pl-btn--navy:hover:not(:disabled){background:#3E80E8;border-color:#3E80E8}
.mes-btn.pl-btn--orange{background:var(--pl-orange);border-color:var(--pl-orange);color:#fff}
.mes-btn.pl-btn--orange:hover:not(:disabled){filter:brightness(1.08);background:var(--pl-orange);border-color:var(--pl-orange)}
[data-theme="dark"] .mes-btn.pl-btn--orange{color:#1B1206}
.pl-grid.is-noact{--pl-cols:minmax(calc(160*var(--pl-u)),1.3fr) repeat(5,minmax(calc(84*var(--pl-u)),.6fr)) minmax(calc(150*var(--pl-u)),1.4fr) calc(176*var(--pl-u));min-width:calc(860*var(--pl-u))}
.pl-grid.is-noact .pl-c-act{display:none}
.pl-empty{padding:28px 16px;text-align:center;color:var(--c-dim);background:var(--c-panel);border:1px dashed var(--c-border2);border-radius:var(--r-lg)}

/* ---- Bảng nhỏ gọn cho laptop (vùng nội dung 900–1099px) ---- */
@container pl (min-width:900px) and (max-width:1099px){
  .pl-grid{--pl-cols:minmax(calc(118*var(--pl-u)),1.2fr) repeat(5,minmax(calc(58*var(--pl-u)),.6fr)) minmax(calc(100*var(--pl-u)),1fr) calc(128*var(--pl-u)) calc(122*var(--pl-u));min-width:calc(840*var(--pl-u))}
  .pl-row{column-gap:8px;padding:10px 6px}
  .pl-badge{white-space:normal}
  .pl-v{font-size:var(--fs-md)}
  .pl-grid.is-noact{--pl-cols:minmax(calc(118*var(--pl-u)),1.2fr) repeat(5,minmax(calc(58*var(--pl-u)),.6fr)) minmax(calc(100*var(--pl-u)),1fr) calc(136*var(--pl-u));min-width:calc(720*var(--pl-u))}
}
/* ---- Thẻ cho tablet/điện thoại (vùng nội dung < 900px): mỗi công đoạn là một thẻ, nút thao tác ở cuối ---- */
@container pl (max-width:899px){
  .pl-kpis{grid-template-columns:repeat(6,minmax(0,1fr))}
  .pl-kpi{grid-column:span 2}.pl-kpi:nth-child(n+4){grid-column:span 3}
  .pl-filter{grid-template-columns:repeat(4,minmax(0,1fr))}
  .pl-search{grid-column:1/-1}
  .pl-scroll{overflow:visible;padding:4px 12px 12px}
  .pl-grid{min-width:0}
  .pl-row.pl-hd{display:none}
  .pl-row.pl-st{grid-template-columns:repeat(30,minmax(0,1fr));gap:8px 6px;margin-top:10px;padding:12px;border:1px solid var(--c-border);border-radius:var(--r-md);background:var(--c-inset)}
  .pl-row.pl-st:hover{background:var(--c-inset)}
  .pl-row.pl-st{align-items:stretch}
  .pl-c-name{order:1;grid-column:1/21}.pl-c-stat{order:2;grid-column:21/31;justify-self:end;text-align:right}
  .pl-c-prog{order:3;grid-column:1/-1}
  .pl-c-recv{order:4}.pl-c-run{order:5}.pl-c-left{order:6}.pl-c-out{order:7}.pl-c-wait{order:8}
  .pl-c-n{grid-column:span 6;text-align:left;padding:8px 10px;border-radius:10px;background:var(--c-panel);border:1px solid var(--c-border)}
  .pl-c-act{order:9;grid-column:1/-1}
  .pl-lbl{display:block}
  .pl-v{font-size:var(--fs-xl);margin-top:2px}
  .pl-badge{white-space:normal}
  .pl-acts{flex-direction:row;flex-wrap:wrap}
  .pl-act-g{flex:1 1 150px}
  .pl-acts .mes-btn{min-height:42px}
}
@container pl (max-width:559px){
  .pl-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pl-kpi,.pl-kpi:nth-child(n+4){grid-column:span 1}.pl-kpi:last-child{grid-column:1/-1}
  .pl-kpi{padding:10px;gap:8px}.pl-kpi-d{display:none}.pl-kpi-ic{width:32px;height:32px}.pl-kpi-n{font-size:var(--fs-2xl)}.pl-kpi-l{font-size:var(--fs-sm)}
  .pl-filter{grid-template-columns:minmax(0,1fr) auto}
  .pl-search{grid-column:1/2}
  .pl-filter .pl-fxtoggle{display:inline-flex}
  .pl-fx{display:none}
  .pl-filter.is-open .pl-fx{display:grid;grid-template-columns:1fr 1fr;gap:10px;grid-column:1/-1}
  .pl-c-recv,.pl-c-run,.pl-c-left{grid-column:span 10}
  .pl-c-out,.pl-c-wait{grid-column:span 15}
  .pl-card-h{padding:12px}
  .pl-card-a{justify-content:flex-start;width:100%}
  .pl-top .pl-seg{width:100%}.pl-segbtn{flex:1 1 auto;padding:8px 10px}
}

/* ---- Phiếu bàn giao / lịch sử ---- */
.pl-slips{--pl-cols:minmax(calc(122*var(--pl-u)),1fr) minmax(calc(130*var(--pl-u)),1.2fr) minmax(calc(104*var(--pl-u)),1fr) minmax(calc(104*var(--pl-u)),1fr) minmax(calc(84*var(--pl-u)),.7fr) minmax(calc(120*var(--pl-u)),1fr) minmax(calc(134*var(--pl-u)),1fr) calc(150*var(--pl-u));min-width:calc(1000*var(--pl-u))}
.pl-slips.no-order{--pl-cols:minmax(calc(122*var(--pl-u)),1fr) minmax(calc(104*var(--pl-u)),1fr) minmax(calc(104*var(--pl-u)),1fr) minmax(calc(84*var(--pl-u)),.7fr) minmax(calc(120*var(--pl-u)),1fr) minmax(calc(134*var(--pl-u)),1fr) calc(150*var(--pl-u));min-width:calc(800*var(--pl-u))}
.pl-slips .pl-row{align-items:start}
.pl-slips .pl-row.pl-hd{align-items:end}
.pl-slips .pl-c{font-size:var(--fs-md);line-height:1.4;overflow-wrap:anywhere}
.pl-slips .pl-c b{font-weight:700}
.pl-mono{font-family:var(--font-mono);font-size:var(--fs-xs);color:var(--c-faint);overflow-wrap:anywhere}
.pl-sacts{display:flex;flex-wrap:wrap;gap:6px}
.pl-sacts .mes-btn{min-height:32px;padding:5px 10px;font-size:var(--fs-sm)}
.pl-reason{margin-top:4px;font-size:var(--fs-xs);font-weight:600;color:var(--c-red)}
.pl-sdet{padding:12px 14px;margin:0 8px 10px;border:1px solid var(--c-border);border-radius:var(--r-md);background:var(--c-inset)}
.pl-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 16px;margin:0 0 10px}
.pl-dl div{min-width:0}.pl-dl dt{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint)}
.pl-dl dd{margin:2px 0 0;font-size:var(--fs-md);font-weight:600;overflow-wrap:anywhere}
.pl-tl{list-style:none;margin:0;padding:0 0 0 14px;border-left:2px solid var(--c-border2)}
.pl-tl li{position:relative;margin:0 0 8px;padding-left:12px;font-size:var(--fs-sm);line-height:1.45}
.pl-tl li::before{content:"";position:absolute;left:-21px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--c-blue);border:2px solid var(--c-panel)}
.pl-tl time{display:block;font-size:var(--fs-xs);color:var(--c-faint);font-variant-numeric:tabular-nums}
@container pl (min-width:900px) and (max-width:1099px){
  .pl-slips{--pl-cols:minmax(calc(110*var(--pl-u)),1fr) minmax(calc(110*var(--pl-u)),1.1fr) minmax(calc(90*var(--pl-u)),1fr) minmax(calc(90*var(--pl-u)),1fr) minmax(calc(70*var(--pl-u)),.7fr) minmax(calc(100*var(--pl-u)),1fr) minmax(calc(110*var(--pl-u)),1fr) calc(128*var(--pl-u));min-width:calc(860*var(--pl-u))}
  .pl-slips.no-order{min-width:calc(720*var(--pl-u))}
}
@container pl (max-width:899px){
  .pl-slips{min-width:0}
  .pl-slips .pl-row.pl-hd{display:none}
  .pl-slips .pl-row{grid-template-columns:1fr;gap:6px;margin-top:10px;padding:12px;border:1px solid var(--c-border);border-radius:var(--r-md);background:var(--c-inset)}
  .pl-slips .pl-sc{display:grid;grid-template-columns:calc(104*var(--pl-u)) minmax(0,1fr);gap:8px;align-items:baseline}
  .pl-slips .pl-sc>.pl-lbl{display:block}
  .pl-sdet{margin:6px 0 0}
}

/* ---- Hộp thoại lập phiếu ---- */
.pl-info{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 16px;padding:12px 14px;margin-bottom:12px;border:1px solid var(--c-border);border-radius:var(--r-md);background:var(--c-inset)}
.pl-info div{min-width:0}.pl-info span{display:block;font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint)}
.pl-info b{display:block;margin-top:2px;font-size:var(--fs-md);font-weight:700;overflow-wrap:anywhere}
.pl-flow{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-bottom:12px;font-size:var(--fs-md);font-weight:700}
.pl-flow .pl-badge{font-size:var(--fs-md)}
.pl-mini-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}
.pl-mini{padding:10px 12px;border-radius:var(--r-md);border:1px solid var(--c-border);background:var(--c-panel);min-width:0}
.pl-mini b{display:block;font-size:var(--fs-2xl);font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums}
.pl-mini span{display:block;margin-top:2px;font-size:var(--fs-xs);color:var(--c-dim);line-height:1.3}
.pl-mini.is-key{border-color:var(--c-green);background:color-mix(in srgb,var(--c-green) 8%,var(--c-panel))}
.pl-mini.is-bad{border-color:var(--c-red);background:color-mix(in srgb,var(--c-red) 8%,var(--c-panel))}
.pl-fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 12px}
.pl-inline{display:flex;gap:8px;align-items:center}.pl-inline .mes-input{flex:1;min-width:0}
.pl-foot{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:8px}
.pl-check{display:flex;gap:8px;align-items:flex-start;font-size:var(--fs-sm);margin:4px 0 10px;cursor:pointer;line-height:1.4}
.pl-toast{position:fixed;top:70px;right:24px;z-index:4000;max-width:420px;padding:12px 16px;border-radius:10px;font-size:var(--fs-md);font-weight:600;color:#fff;background:#15803D;box-shadow:0 6px 20px rgba(0,0,0,.3)}

/* ---- Chế độ TV: nền tối, chữ lớn theo cỡ màn hình (clamp), không phóng to bằng transform ---- */
.pl-tv{--c-panel:#101B2D;--c-panel2:#16243B;--c-inset:#0D1626;--c-border:#263650;--c-border2:#34476A;--c-text:#F2F6FC;--c-dim:#B8C6DB;--c-faint:#8FA0BA;--c-green:#4FD08A;--c-blue:#78AEF2;--c-red:#FF7078;--pl-orange:#FB923C;--pl-yellow:#FACC15;--pl-u:calc(1em/16);--fs-xs:.78em;--fs-sm:.85em;--fs-md:.92em;--fs-lg:1em;--fs-xl:1.2em;--fs-2xl:1.5em;--fs-3xl:2em;
  position:fixed;inset:0;z-index:5000;overflow:auto;padding:clamp(14px,2vw,56px);background:#0A1220;color:var(--c-text);font-size:clamp(16px,1.2vw,42px);container-type:inline-size;container-name:pl}
.pl-tv-h{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:.8em}
.pl-tv-h h2{margin:0;font-size:1.9em;font-weight:800;letter-spacing:-.01em}
.pl-tv .pl-card{margin-bottom:1.1em}
.pl-tv .pl-grid.is-tv{--pl-cols:minmax(9em,1.2fr) repeat(5,minmax(5.2em,.6fr)) minmax(11em,1.6fr) minmax(10em,1fr);min-width:0}
.pl-tv .pl-grid.is-tv .pl-c-act{display:none}
.pl-tv .pl-track{height:.9em}
.pl-tv .pl-badge{font-size:.9em}
@media (max-width:900px){
  .pl-tv{padding:14px}
  .pl-mini-row{grid-template-columns:1fr}
}
`;
(function amgPlInjectCss() {
  try {
    if (typeof document === "undefined") return;
    let st = document.getElementById("amg-pl-css");
    if (!st) { st = document.createElement("style"); st.id = "amg-pl-css"; document.head.appendChild(st); }
    st.textContent = AMG_PL_CSS;
  } catch (e) {}
})();

/* ---------- Tiện ích hiển thị ---------- */
const AMG_PL_TONE_OF_HO = { amber: "yellow", blue: "orange", green: "green", red: "red", faint: "gray" }; // màu trạng thái phiếu → tông giao diện
const amgPlFmt = n => (n === null || n === undefined ? "—" : fmtNum(n));
function amgPlWhen(iso, withYear) {
  try { return iso ? new Date(iso).toLocaleString("vi-VN", Object.assign({ hour12: false, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }, withYear ? { year: "numeric" } : {})) : "—"; } catch (e) { return "—"; }
}
function amgPlLocalInput(iso) { const d = iso ? new Date(iso) : new Date(); const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
function PlBadge({ tone, children, title, small, testid }) {
  return rkh("span", { className: "pl-badge pl-t-" + (tone || "gray") + (small ? " is-sm" : ""), title: title || undefined, "data-status-badge": testid || undefined }, children);
}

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
    rkh("div", { className: "pl-foot" }, rkh(Button, { onClick: onClose }, "Đóng"), rkh(Button, { variant: "primary", disabled: busy || reason.trim().length < 3, onClick: go, "data-testid": "pl-reason-ok" }, busy ? "Đang lưu..." : confirmText)));
}

/* ---------- Lập / sửa phiếu ---------- */
function PlHandoverForm({ order, ledger, runs, machines, stageKey, slip, onClose, onDone }) {
  const editing = !!slip;
  const stages = amgPipelineStages(order, ledger, runs);
  const st = stages.find(s => s.key === stageKey);
  const key = useState(() => amgHoNewId())[0];
  const u = amgTrustedUser(window.__AMG_USER);
  const unit = amgOrderUnit(order);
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
  const maxOk = Math.max(0, amgHoR2(avail0 - (v.ng || 0)));
  const remainAfter = Math.max(0, amgHoR2(avail0 - v.total));
  const fromLabel = amgStageLabel(stageKey), toLabel = st && st.next ? amgStageLabel(st.next) : "—";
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
  const info = (l, val) => rkh("div", null, rkh("span", null, l), rkh("b", null, val || "—"));
  return rkh(Modal, { title: editing ? "Sửa phiếu " + slip.id : "Lập phiếu bàn giao", onClose, width: 700 },
    rkh("div", { className: "pl-flow" }, rkh(PlBadge, { tone: "blue" }, "Xuất: " + fromLabel), "→", rkh(PlBadge, { tone: "orange" }, "Nhận: " + toLabel)),
    rkh("div", { className: "pl-info" }, info("Khách hàng", order.customer), info("Quy cách", order.spec), info("Khối lượng đơn", order.quantity ? amgPlFmt(order.quantity) + " " + unit : "—"), info("Công đoạn xuất", fromLabel), info("Công đoạn nhận", toLabel)),
    rkh("div", { className: "pl-mini-row" },
      rkh("div", { className: "pl-mini" }, rkh("b", null, amgPlFmt(st ? st.produced : 0)), rkh("span", null, "Đã chạy tại công đoạn xuất (" + unit + ")")),
      rkh("div", { className: "pl-mini is-key" }, rkh("b", { style: { color: COLORS.green }, "data-testid": "pl-avail" }, amgPlFmt(Math.max(0, avail0))), rkh("span", null, "Có thể bàn giao — đạt còn khả dụng (" + unit + ")")),
      rkh("div", { className: "pl-mini" + (over ? " is-bad" : "") }, rkh("b", { style: over ? { color: COLORS.red } : undefined }, amgPlFmt(remainAfter)), rkh("span", null, "Còn lại sau phiếu này (" + unit + ")"))),
    rkh("div", { className: "pl-fgrid" },
      rkh(AmgFieldBox, { label: "Khối lượng thực tế bàn giao — ĐẠT (" + unit + ")", error: v.errors.kgOk, hint: "Tối đa " + amgPlFmt(Math.max(0, avail0)) + " " + unit + " (gồm cả NG nếu có)" },
        rkh("div", { className: "pl-inline" }, num("kgOk", "0", "pl-kgok"), rkh(Button, { size: "sm", disabled: maxOk <= 0, onClick: () => set("kgOk", String(maxOk)), "data-testid": "pl-fill-max", title: "Điền toàn bộ lượng còn có thể bàn giao" }, "Tối đa"))),
      rkh(AmgFieldBox, { label: "Khối lượng NG phát hiện khi giao (" + unit + ")", error: v.errors.kgNg }, num("kgNg", "0", "pl-kgng")),
      rkh(AmgFieldBox, { label: "Máy xuất" }, sel("fromMachineId", fromMs, "— Không chọn —")),
      rkh(AmgFieldBox, { label: "Máy nhận (nếu có)" }, sel("toMachineId", toMs, "— Chưa xác định —")),
      rkh(AmgFieldBox, { label: "Người bàn giao" }, rkh("input", { className: "mes-input", value: f.giver, onChange: e => set("giver", e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Người nhận (dự kiến)" }, rkh("input", { className: "mes-input", value: f.receiver, onChange: e => set("receiver", e.target.value), placeholder: "Người xác nhận sẽ được ghi khi nhận", style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Thời gian bàn giao" }, rkh("input", { className: "mes-input", type: "datetime-local", value: f.handoverAt, onChange: e => set("handoverAt", e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Ghi chú" }, rkh("input", { className: "mes-input", value: f.note, onChange: e => set("note", e.target.value), style: amgInputStyle }))),
    avail0 <= AMG_HO_EPS && !editing && rkh(AmgNotice, { tone: "warn" }, "Hiện không còn sản lượng đạt khả dụng để bàn giao. Hãy ghi thêm sản lượng ở công đoạn xuất hoặc kiểm tra các phiếu đang giữ chỗ."),
    over && rkh(AmgNotice, { tone: "err" }, `Không được bàn giao vượt sản lượng đạt còn khả dụng (${amgPlFmt(Math.max(0, avail0))} ${unit}).`),
    needReason && rkh(AmgFieldBox, { label: "Lý do sửa phiếu đã xác nhận (bắt buộc, có nhật ký)" }, rkh("input", { className: "mes-input", "data-testid": "pl-edit-reason", value: f.reason, onChange: e => set("reason", e.target.value), style: amgInputStyle })),
    !editing && rkh("label", { className: "pl-check" }, rkh("input", { type: "checkbox", checked: f.release, onChange: e => set("release", e.target.checked) }), "Bàn giao ngay — gửi cho công đoạn nhận xác nhận (bỏ tích = lưu ở trạng thái Chờ bàn giao)"),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { className: "pl-foot" }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { className: "pl-btn--navy", disabled: busy || blocked, onClick: submit, "data-testid": "pl-submit" }, busy ? "Đang lưu..." : editing ? "Lưu thay đổi" : f.release ? "Xác nhận bàn giao" : "Lưu chờ bàn giao")));
}

/* ---------- Chi tiết một phiếu (thông tin đầy đủ + dòng thời gian) ---------- */
function PlSlipDetail({ sl }) {
  const f = (k, v) => rkh("div", { key: k }, rkh("dt", null, k), rkh("dd", null, v === undefined || v === null || v === "" ? "—" : v));
  const hist = (sl.history || []).slice().reverse();
  const receiver = sl.status === "da_xn" ? `${sl.confirmedBy || sl.receiver || "—"} · ${amgPlWhen(sl.confirmedAt, true)}` : (sl.receiver ? sl.receiver + " (dự kiến)" : "—");
  return rkh("div", { className: "pl-sdet", "data-testid": "pl-slip-detail" },
    rkh("dl", { className: "pl-dl" },
      f("Mã phiếu", sl.id), f("Thời gian bàn giao", amgPlWhen(sl.handoverAt, true)), f("Người bàn giao", sl.giver), f("Người nhận", receiver),
      f("Công đoạn", `${amgStageLabel(sl.fromStage)} → ${amgStageLabel(sl.toStage)}`), f("Máy", `${sl.fromMachineId || "—"} → ${sl.toMachineId || "—"}`),
      f("Khối lượng đạt", fmtNum(sl.kgOk) + " kg"), f("Khối lượng NG", sl.kgNg ? fmtNum(sl.kgNg) + " kg" : "Không"),
      sl.note ? f("Ghi chú", sl.note) : null, (sl.rejectReason || sl.cancelReason) ? f("Lý do " + (sl.rejectReason ? "từ chối" : "hủy"), sl.rejectReason || sl.cancelReason) : null),
    rkh("div", { style: { fontWeight: 800, fontSize: FZ(13), margin: "4px 0 8px" } }, "Nhật ký phiếu"),
    hist.length ? rkh("ol", { className: "pl-tl" }, hist.map((h, i) => rkh("li", { key: i }, rkh("time", null, amgPlWhen(h.at, true)), `${h.by || "—"} · ${h.detail}`))) : rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có nhật ký."));
}

/* ---------- Danh sách phiếu + thao tác (dùng chung cho chi tiết đơn và màn hình Phiếu bàn giao) ---------- */
function PlSlipTable({ slips, orders, onAct, showOrder }) {
  const [open, setOpen] = useState(null);
  if (!slips.length) return rkh("div", { className: "pl-empty" }, "Chưa có phiếu bàn giao nào.");
  const heads = ["Phiếu · Thời gian", showOrder ? "Đơn hàng" : null, "Công đoạn xuất · Máy", "Công đoạn nhận · Máy", "Khối lượng (kg)", "Người bàn giao · Người nhận", "Trạng thái", "Thao tác"].filter(h => h !== null);
  return rkh("div", { className: "pl-scroll" },
    rkh("div", { className: "pl-slips" + (showOrder ? "" : " no-order"), role: "table", "data-testid": "pl-slips" },
      rkh("div", { className: "pl-row pl-hd", role: "row" }, heads.map((h, i) => rkh("div", { key: i, className: "pl-c", role: "columnheader" }, h))),
      slips.map(sl => {
        const m = amgHoStatusMeta(sl.status), acts = amgPlSlipActions(sl), ord = (orders || []).find(o => o.id === sl.orderId);
        const tone = AMG_PL_TONE_OF_HO[m.color] || "gray", isOpen = open === sl.id, live = AMG_HO_LIVE.indexOf(sl.status) > -1;
        const cell = (label, ...kids) => rkh("div", { className: "pl-c pl-sc" }, rkh("span", { className: "pl-lbl" }, label), rkh("div", null, ...kids));
        return rkh(React.Fragment, { key: sl.id },
          rkh("div", { className: "pl-row", role: "row", "data-slip": sl.id, "data-status": sl.status },
            cell("Phiếu · Thời gian", rkh("b", null, "#" + (sl.seq || "?")), " · " + amgPlWhen(sl.handoverAt), rkh("div", { className: "pl-mono" }, sl.id)),
            showOrder && cell("Đơn hàng", rkh("b", null, ord ? (ord.customer || amgOrderLabel(ord)) : (sl.customer || sl.orderId)), rkh("div", { className: "pl-sub" }, (ord ? ord.spec : sl.spec) || "")),
            cell("Công đoạn xuất", rkh("b", null, amgStageLabel(sl.fromStage)), rkh("div", { className: "pl-smach" }, "Máy: " + (sl.fromMachineId || "—"))),
            cell("Công đoạn nhận", rkh("b", null, amgStageLabel(sl.toStage)), rkh("div", { className: "pl-smach" }, "Máy: " + (sl.toMachineId || "—"))),
            cell("Khối lượng (kg)", rkh("b", null, fmtNum(sl.kgOk)), sl.kgNg ? rkh("div", { className: "pl-sub is-ng" }, "NG: " + fmtNum(sl.kgNg)) : null),
            cell("Người", rkh("div", null, "Giao: ", rkh("b", null, sl.giver || "—")), rkh("div", null, "Nhận: ", rkh("b", null, (sl.status === "da_xn" ? sl.confirmedBy : "") || sl.receiver || "—"))),
            cell("Trạng thái", rkh(PlBadge, { tone, testid: sl.status }, m.label), (live && sl.kgNg > 0) ? rkh("div", { style: { marginTop: 4 } }, rkh(PlBadge, { tone: "red", small: true }, "Có sai lệch NG")) : null,
              (sl.rejectReason || sl.cancelReason) ? rkh("div", { className: "pl-reason" }, "Lý do: " + (sl.rejectReason || sl.cancelReason)) : null),
            rkh("div", { className: "pl-c pl-sc" }, rkh("div", { className: "pl-sacts" },
              acts.map(a => rkh(Button, { key: a, "data-act": a, size: "sm", className: a === "confirm" ? "pl-btn--orange" : a === "release" ? "pl-btn--navy" : "", onClick: () => onAct(a, sl) }, AMG_PL_ACT[a])),
              rkh(Button, { size: "sm", onClick: () => setOpen(isOpen ? null : sl.id), "data-act": "history", "aria-expanded": isOpen }, isOpen ? "Ẩn chi tiết" : "Chi tiết")))),
          isOpen && rkh(PlSlipDetail, { sl }));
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

/* ---------- Thanh tiến độ phân đoạn (số liệu từ amgPipelineProgress) ---------- */
function PlBar({ st, unit }) {
  const p = amgPipelineProgress(st), w = n => n + "%", u = unit || "kg";
  return rkh("div", { className: "pl-bar", title: `Đã chuyển ${amgPlFmt(st.outConfirmed)} · chờ nhận ${amgPlFmt(st.outWaiting)} · chờ bàn giao ${amgPlFmt(st.outPending)} · đã chạy chưa lập phiếu ${amgPlFmt(p.atStage)} / ${amgPlFmt(p.target)} ${u}` },
    rkh("div", { className: "pl-track", role: "progressbar", "aria-label": "Tiến độ đã chạy", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(p.pct) },
      rkh("i", { className: "pl-sg-ok", style: { width: w(p.transferred) } }),
      rkh("i", { className: "pl-sg-wait", style: { width: w(p.waiting) } }),
      rkh("i", { className: "pl-sg-pend", style: { width: w(p.pending) } }),
      rkh("i", { className: "pl-sg-at", style: { width: w(p.atStagePct) } })),
    rkh("div", { className: "pl-ptxt" }, rkh("span", null, rkh("b", null, amgPlFmt(st.produced)), " / " + amgPlFmt(p.target) + " " + u), rkh("span", null, Math.round(p.pct) + "%")));
}

/* ---------- Dòng tiêu đề + hàng một công đoạn (MỖI Ô MỘT LỚP .pl-c-*, đặt cột bằng lưới chung --pl-cols) ---------- */
function PlStageHead({ unit, noAct }) {
  const u = unit || "kg";
  const H = [["pl-c-name", "Công đoạn · Máy", "Công đoạn và máy đang/đã chạy"], ["pl-c-n", `Đã nhận (${u})`, "Bán thành phẩm đã được công đoạn này xác nhận nhận (công đoạn đầu: theo số lượng đơn)"],
    ["pl-c-n", `Đã chạy (${u})`, "Sản lượng đạt đã ghi tại máy của công đoạn"], ["pl-c-n", `Đã chuyển (${u})`, "Đã chuyển và được công đoạn sau xác nhận nhận"],
    ["pl-c-n", `Chờ nhận (${u})`, "Đã lập phiếu, đang chờ giao hoặc chờ công đoạn sau xác nhận nhận"], ["pl-c-n", `Còn tại máy (${u})`, "Còn tại máy = đã nhận − đã chạy (phần còn phải chạy)"],
    ["pl-c-prog", "Tiến độ", "Tỷ lệ sản lượng đã chạy so với khối lượng đơn"], ["pl-c-stat", "Trạng thái", ""]];
  if (!noAct) H.push(["pl-c-act", "Thao tác", ""]);
  return rkh("div", { className: "pl-row pl-hd", role: "row" }, H.map(([c, t, tip], i) => rkh("div", { key: i, className: "pl-c " + c, role: "columnheader", title: tip || undefined }, t)));
}
function PlNum({ cls, label, value, tone, sub, subNg }) {
  const zero = !(value > AMG_HO_EPS);
  return rkh("div", { className: "pl-c pl-c-n " + cls },
    rkh("span", { className: "pl-lbl" }, label),
    rkh("span", { className: "pl-v" + (zero ? " is-zero" : tone ? " pl-t-" + tone : "") }, amgPlFmt(value)),
    sub ? rkh("span", { className: "pl-sub" + (subNg ? " is-ng" : "") }, sub) : null);
}
function PlStageRow({ order, st, onHandover, onConfirmIn, readOnly }) {
  const key = amgPipelineStageStatus(st), meta = AMG_PL_STATUS[key], unit = amgOrderUnit(order);
  const canH = !!st.next && st.available > AMG_HO_EPS && amgPlCan("t", st.key) && order.status !== "completed";
  const canC = st.inWaiting > AMG_HO_EPS && amgPlCan("c", st.key);
  const recv = st.isFirst ? st.inputBase : st.received;
  const ng = amgHoR2(st.ngMachine + st.ngSlip);
  return rkh("div", { className: "pl-row pl-st pl-s-" + key, role: "row", "data-stage": st.key, "data-order": order.id, "data-status": key },
    rkh("div", { className: "pl-c pl-c-name", role: "cell" }, rkh("b", { className: "pl-sname" }, st.label), rkh("div", { className: "pl-smach" + (st.machines.length ? "" : " is-none") }, st.machines.length ? "Máy: " + st.machines.join(", ") : "Chưa phân máy")),
    rkh(PlNum, { cls: "pl-c-recv", label: `Đã nhận (${unit})`, value: recv, tone: "blue", sub: st.isFirst ? "theo đơn" : null }),
    rkh(PlNum, { cls: "pl-c-run", label: `Đã chạy (${unit})`, value: st.produced, tone: "blue", sub: ng > AMG_HO_EPS ? "NG: " + amgPlFmt(ng) : null, subNg: true }),
    rkh(PlNum, { cls: "pl-c-out", label: `Đã chuyển (${unit})`, value: st.outConfirmed, tone: "green" }),
    rkh(PlNum, { cls: "pl-c-wait", label: `Chờ nhận (${unit})`, value: amgHoR2(st.outWaiting + st.outPending), tone: "orange" }),
    rkh(PlNum, { cls: "pl-c-left", label: `Còn tại máy (${unit})`, value: st.remainToRun, tone: "blue" }),
    rkh("div", { className: "pl-c pl-c-prog", role: "cell" }, rkh(PlBar, { st, unit })),
    rkh("div", { className: "pl-c pl-c-stat", role: "cell" }, rkh(PlBadge, { tone: meta.tone, title: meta.hint, testid: key }, meta.label),
      st.warnings.map(wn => rkh("div", { key: wn.code, className: "pl-warn is-" + wn.level, "data-warn": wn.code }, (wn.level === "info" ? "ℹ " : "⚠ ") + wn.text))),
    !readOnly && rkh("div", { className: "pl-c pl-c-act", role: "cell" }, rkh("div", { className: "pl-acts" },
      canH && rkh("div", { className: "pl-act-g" }, rkh(Button, { className: "pl-btn--navy", onClick: () => onHandover(st.key), "data-act": "handover", "data-stage": st.key, title: "Lập phiếu bàn giao sang " + amgStageLabel(st.next) }, "Lập phiếu"), rkh("div", { className: "pl-hint" }, "Có thể giao " + amgPlFmt(st.available) + " " + unit)),
      canC && rkh("div", { className: "pl-act-g" }, rkh(Button, { className: "pl-btn--orange", onClick: () => onConfirmIn(st, order), "data-act": "confirm-in", "data-stage": st.key, title: "Xem các phiếu đang chờ công đoạn này xác nhận nhận" }, "Nhận " + amgPlFmt(st.inWaiting) + " " + unit)))));
}

/* ---------- Thẻ một đơn hàng ---------- */
function PlOrderCard({ c, stages, onDetail, onHandover, onConfirmIn, readOnly }) {
  const o = c.order, unit = amgOrderUnit(o), key = amgPipelineOrderStatus(c.stages), meta = AMG_PL_STATUS[key];
  const running = c.stages.filter(st => st.state === "running").length, mode = !!(c.stages[0] && c.stages[0].mode);
  const late = !!(o.deliveryDate && String(o.deliveryDate) < amgTodayKey());
  const meta1 = (l, v, cls) => v ? rkh("span", { className: "pl-meta" + (cls ? " " + cls : "") }, l + ":", rkh("b", null, v)) : null;
  return rkh("div", { className: "pl-card", "data-order-card": o.id },
    rkh("div", { className: "pl-card-h" },
      rkh("div", { className: "pl-ttl" },
        rkh("div", { className: "pl-eyebrow" }, "Đơn hàng"),
        rkh("div", { className: "pl-cust" }, rkh("span", null, o.customer || "Đơn chưa đặt tên"), rkh(PlBadge, { tone: meta.tone, title: meta.hint, testid: "order-" + key }, meta.label)),
        rkh("div", { className: "pl-metas" },
          meta1("Quy cách", o.spec), meta1("Khối lượng", o.quantity ? amgPlFmt(o.quantity) + " " + unit : ""), meta1("Ngày đặt", o.orderDate ? fmtDate(o.orderDate) : ""),
          meta1("Ngày giao", o.deliveryDate ? fmtDate(o.deliveryDate) + (late ? " (quá hạn)" : "") : "", late ? "is-late" : ""),
          meta1("Đang chạy", `${running}/${c.stages.length} công đoạn`))),
      !readOnly && rkh("div", { className: "pl-card-a" }, rkh(PlBadge, { tone: mode ? "green" : "gray", small: true, title: mode ? "Công đoạn sau chỉ chạy tối đa lượng đã xác nhận nhận" : "Đơn cũ: chạy theo quy tắc cũ" }, mode ? "Kiểm soát bàn giao" : "Đơn cũ"),
        rkh(Button, { onClick: onDetail, "data-act": "detail" }, rkh(History, { size: 15 }), "Lịch sử gối đầu"))),
    rkh("div", { className: "pl-scroll" }, rkh("div", { className: "pl-grid" + (readOnly ? " is-tv" : ""), role: "table" },
      rkh(PlStageHead, { unit, noAct: readOnly }),
      stages.map(st => rkh(PlStageRow, { key: st.key, order: o, st, readOnly, onHandover: k => onHandover(o.id, k), onConfirmIn })))));
}

/* ---------- Chi tiết gối đầu của một đơn ---------- */
function PlOrderDetail({ order, ledger, runs, machines, orders, onClose, notify, ledgerOf }) {
  const stages = amgPipelineStages(order, ledger, runs);
  const slips = amgHoSlips(ledger).slice().sort((a, b) => (b.seq || 0) - (a.seq || 0));
  const { onAct, view } = usePlActions(orders, runs, machines, ledgerOf, notify);
  const [modeDlg, setModeDlg] = useState(false);
  const mode = amgHoMode(order, ledger);
  const power = amgIsPower(amgTrustedUser(window.__AMG_USER));
  const unit = amgOrderUnit(order);
  return rkh(Modal, { title: `Lịch sử gối đầu · ${amgOrderLabel(order)}`, onClose, width: 1080 },
    rkh("div", { className: "pl-cq" },
      rkh("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 } },
        rkh(PlBadge, { tone: mode ? "green" : "gray" }, mode ? "Kiểm soát bàn giao: BẬT" : "Kiểm soát bàn giao: TẮT (đơn cũ)"),
        rkh("span", { style: { fontSize: FZ(12), color: COLORS.textDim } }, mode ? "Công đoạn sau chỉ chạy tối đa lượng đã xác nhận nhận." : "Chạy theo quy tắc cũ (không vượt sản lượng công đoạn trước)."),
        power && rkh(Button, { onClick: () => setModeDlg(true), "data-testid": "pl-mode" }, mode ? "Tắt kiểm soát" : "Bật kiểm soát")),
      rkh("div", { className: "pl-card", style: { marginBottom: 14 } }, rkh("div", { className: "pl-scroll" }, rkh("div", { className: "pl-grid is-noact" },
        rkh(PlStageHead, { unit, noAct: true }), stages.map(st => rkh(PlStageRow, { key: st.key, order, st, readOnly: true }))))),
      rkh("div", { style: { fontWeight: 800, fontSize: FZ(15), margin: "4px 0 8px" } }, `Phiếu bàn giao (${slips.length})`),
      rkh("div", { className: "pl-card" }, rkh(PlSlipTable, { slips, orders, onAct }))),
    view,
    modeDlg && rkh(PlReasonModal, { title: (mode ? "Tắt" : "Bật") + " kiểm soát bàn giao", label: mode ? "Lý do tắt (bắt buộc)" : "Lý do bật (bắt buộc)", confirmText: mode ? "Tắt kiểm soát" : "Bật kiểm soát", onClose: () => setModeDlg(false), onSubmit: async why => { await amgHoSetMode(order.id, !mode, why); notify((mode ? "Đã tắt" : "Đã bật") + " kiểm soát bàn giao"); } }));
}

/* ---------- Thẻ KPI ---------- */
function PlKpi({ icon, n, label, desc, tone, onClick, on, testid }) {
  const body = [rkh("span", { className: "pl-kpi-ic", key: "i" }, icon),
    rkh("span", { className: "pl-kpi-b", key: "b" }, rkh("span", { className: "pl-kpi-n" }, n), rkh("span", { className: "pl-kpi-l" }, label), rkh("span", { className: "pl-kpi-d" }, desc))];
  return onClick
    ? rkh("button", { type: "button", className: "pl-kpi pl-t-" + tone + (on ? " is-on" : ""), onClick, "aria-pressed": !!on, "data-testid": testid, title: "Bấm để lọc" }, body)
    : rkh("div", { className: "pl-kpi pl-t-" + tone, "data-testid": testid }, body);
}
function PlKpiRow({ sum, status, onFilter }) {
  const click = k => (onFilter ? () => onFilter(k) : undefined);
  return rkh("div", { className: "pl-kpis" },
    rkh(PlKpi, { icon: rkh(ClipboardList, { size: 20 }), n: sum.orders, label: "Đơn đang gối đầu", desc: "Đã xác nhận quy trình, đang sản xuất", tone: "blue", testid: "pl-kpi-orders" }),
    rkh(PlKpi, { icon: rkh(Factory, { size: 20 }), n: sum.running, label: "Công đoạn đang chạy", desc: "Có lệnh máy đang chạy thực tế", tone: "blue", onClick: click("running"), on: status === "running", testid: "pl-kpi-running" }),
    rkh(PlKpi, { icon: rkh(TrendingUp, { size: 20 }), n: sum.parallelOrders, label: "Đơn chạy ≥ 2 công đoạn", desc: "Công đoạn trước và sau chạy cùng lúc", tone: "green", testid: "pl-kpi-parallel" }),
    rkh(PlKpi, { icon: rkh(ClockIcon, { size: 20 }), n: sum.waiting, label: "Công đoạn có phiếu chờ nhận", desc: "Chờ xác nhận nhận bán thành phẩm", tone: sum.waiting > 0 ? "orange" : "gray", onClick: click("waiting"), on: status === "waiting", testid: "pl-kpi-waiting" }),
    rkh(PlKpi, { icon: rkh(AlertTriangle, { size: 20 }), n: sum.warns, label: "Cảnh báo", desc: sum.warns > 0 ? "Thiếu nguyên liệu, vượt bàn giao…" : "Không có cảnh báo", tone: sum.warns > 0 ? "red" : "gray", onClick: click("warn"), on: status === "warn", testid: "pl-kpi-warn" }));
}

/* ---------- Chú giải màu ---------- */
function PlLegend() {
  const [open, setOpen] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 900 : true));
  const order = ["chua_nhan", "cho_nhan", "dang_sx", "chuyen_mot_phan", "chuyen_du", "tam_dung", "sai_lech"];
  return rkh("details", { className: "pl-legend", open, onToggle: e => setOpen(e.currentTarget.open), "data-testid": "pl-legend" },
    rkh("summary", null, "Chú giải màu sắc"),
    rkh("div", { className: "pl-leg-row" }, rkh("span", { className: "pl-leg-t" }, "Trạng thái"), order.map(k => rkh(PlBadge, { key: k, tone: AMG_PL_STATUS[k].tone, title: AMG_PL_STATUS[k].hint, small: true }, AMG_PL_STATUS[k].label))),
    rkh("div", { className: "pl-leg-row" }, rkh("span", { className: "pl-leg-t" }, "Thanh tiến độ"),
      [["pl-sg-ok", "Đã chuyển & được nhận"], ["pl-sg-wait", "Chờ nhận (đã giao)"], ["pl-sg-pend", "Chờ bàn giao (chưa giao)"], ["pl-sg-at", "Đã chạy, chưa lập phiếu"]].map(([c, t]) => rkh("span", { key: t, className: "pl-leg-seg" }, rkh("i", { className: c }), t)),
      rkh("span", { className: "pl-leg-seg" }, rkh("i", { style: { background: "color-mix(in srgb,var(--c-faint) 30%,var(--c-panel))" } }), "Chưa chạy")));
}

/* ---------- Màn hình TV ---------- */
function PlTV({ cards, onClose }) {
  useEffect(() => { const h = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  const sum = amgPipelineSummary(cards);
  return rkh("div", { className: "pl-tv", "data-testid": "pl-tv" },
    rkh("div", { className: "pl-tv-h" }, rkh("h2", null, "Sản xuất gối đầu"), rkh(Button, { onClick: onClose }, "Thoát (Esc)")),
    rkh(PlKpiRow, { sum, status: "" }),
    cards.length === 0 && rkh("div", { className: "pl-empty" }, "Không có đơn đang chạy gối đầu."),
    cards.map(c => rkh(PlOrderCard, { key: c.order.id, c, stages: c.stages, readOnly: true })));
}

/* ---------- Màn hình chính ---------- */
const AMG_PL_DISPLAY_FILTERS = ["chuyen_mot_phan", "chuyen_du", "sai_lech", "chua_nhan"]; // bộ lọc theo trạng thái hiển thị mới; các giá trị cũ vẫn giữ nguyên
function PipelineScreen({ orders, machines, runs, handovers, currentUser }) {
  const [view, setView] = useState("orders");
  const [f, setF] = useState({ q: "", customer: "", stage: "", machine: "", status: "" });
  const [dlg, setDlg] = useState(null);
  const [tv, setTv] = useState(false);
  const [msg, setMsg] = useState(null);
  const [fxOpen, setFxOpen] = useState(false);
  const timer = React.useRef(null);
  const notify = m => { if (timer.current) clearTimeout(timer.current); setMsg(m); timer.current = setTimeout(() => setMsg(null), 6000); };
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
      if (AMG_PL_DISPLAY_FILTERS.indexOf(f.status) > -1) return amgPipelineStageStatus(st) === f.status;
      if (f.status === "warn" ? !st.warnings.some(w => w.level !== "info") : f.status === "waiting" ? st.inWaiting + st.inPending <= AMG_HO_EPS : st.state !== f.status) return false;
    }
    return true;
  };
  const shown = cards.map(c => ({ c, stages: c.stages.filter(st => match(c, st)) })).filter(x => x.stages.length > 0 &&
    (!f.customer || x.c.order.customer === f.customer) && (!q || amgSearchNorm([x.c.order.customer, x.c.order.spec, x.c.order.id, amgOrderLabel(x.c.order)].join(" ")).includes(q)));
  const sum = useMemo(() => amgPipelineSummary(cards), [cards]);
  const slips = useMemo(() => amgHoFlatten(handovers), [handovers]);
  const [sf, setSf] = useState({ status: "", q: "", toStage: "", orderId: "" });
  const slipRows = slips.filter(s => (!sf.status || s.status === sf.status) && (!sf.toStage || s.toStage === sf.toStage) && (!sf.orderId || s.orderId === sf.orderId) &&
    (!sf.q || amgSearchNorm([s.id, s.customer, s.spec, s.giver, s.receiver, s.fromMachineId, s.toMachineId].join(" ")).includes(amgSearchNorm(sf.q))));
  const input = { className: "mes-input", style: amgInputStyle };
  const setFv = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const activeN = ["customer", "stage", "machine", "status"].filter(k => f[k]).length + (f.q ? 1 : 0);
  const clearF = () => setF({ q: "", customer: "", stage: "", machine: "", status: "" });
  const toggleStatus = s => setFv("status", f.status === s ? "" : s);
  // "Nhận (n)": mở danh sách phiếu đang chờ đúng công đoạn/đơn này xác nhận nhận (giữ nguyên cơ chế xác nhận bằng phiếu)
  const confirmIn = (st, order) => { setView("slips"); setSf({ status: "cho_xn", q: "", toStage: st.key, orderId: order.id }); };
  const detailCard = dlg && dlg.kind === "detail" ? cards.find(c => c.order.id === dlg.orderId) : null;
  const formCard = dlg && dlg.kind === "form" ? cards.find(c => c.order.id === dlg.orderId) : null;
  const stageOpt = (k) => rkh("option", { key: k, value: k }, amgStageLabel(k));
  const sfNote = sf.toStage ? `Đang xem phiếu chờ ${amgStageLabel(sf.toStage)} xác nhận nhận` + (sf.orderId && orders.find(o => o.id === sf.orderId) ? " · " + amgOrderLabel(orders.find(o => o.id === sf.orderId)) : "") : "";
  return rkh("div", { className: "pl-wrap", "data-testid": "pipeline" },
    msg && rkh("div", { className: "mes-fade-in pl-toast", role: "status" }, msg),
    rkh("div", { className: "pl-cq" },
      rkh(PlKpiRow, { sum, status: f.status, onFilter: s => { setView("orders"); toggleStatus(s); } }),
      rkh("div", { className: "pl-top" },
        rkh("div", { className: "pl-seg", role: "tablist" },
          [["orders", "Tiến độ theo đơn"], ["slips", `Phiếu bàn giao (${slips.length})`]].map(([k, l]) => rkh("button", { key: k, type: "button", role: "tab", "aria-selected": view === k, className: "pl-segbtn" + (view === k ? " is-on" : ""), onClick: () => setView(k), "data-testid": "pl-view-" + k }, l))),
        rkh(Button, { onClick: () => setTv(true), "data-testid": "pl-tv-btn" }, "📺 Chế độ TV")),
      view === "orders" && rkh(React.Fragment, null,
        rkh("div", { className: "pl-filter" + (fxOpen ? " is-open" : "") },
          rkh("div", { className: "pl-search" }, rkh(Search, { size: 16 }), rkh("input", Object.assign({ placeholder: "Tìm đơn / khách hàng / quy cách", "aria-label": "Tìm đơn, khách hàng, quy cách", value: f.q, onChange: e => setFv("q", e.target.value), "data-testid": "pl-q" }, input))),
          rkh(Button, { className: "pl-fxtoggle", onClick: () => setFxOpen(o => !o), "aria-expanded": fxOpen }, rkh(Filter, { size: 15 }), "Bộ lọc" + (activeN ? ` (${activeN})` : "")),
          rkh("div", { className: "pl-fx" },
            rkh("select", Object.assign({ "aria-label": "Lọc khách hàng", value: f.customer, onChange: e => setFv("customer", e.target.value), "data-testid": "pl-customer" }, input), rkh("option", { value: "" }, "Mọi khách hàng"), customers.map(c => rkh("option", { key: c, value: c }, c))),
            rkh("select", Object.assign({ "aria-label": "Lọc công đoạn", value: f.stage, onChange: e => setFv("stage", e.target.value), "data-testid": "pl-stage" }, input), rkh("option", { value: "" }, "Mọi công đoạn"), routeStages.map(stageOpt)),
            rkh("select", Object.assign({ "aria-label": "Lọc máy", value: f.machine, onChange: e => setFv("machine", e.target.value), "data-testid": "pl-machine" }, input), rkh("option", { value: "" }, "Mọi máy"), machines.filter(m => amgMachineStage(m)).map(m => rkh("option", { key: m.id, value: m.id }, amgMachineLabel(m)))),
            rkh("select", Object.assign({ "aria-label": "Lọc trạng thái", value: f.status, onChange: e => setFv("status", e.target.value), "data-testid": "pl-status" }, input), rkh("option", { value: "" }, "Mọi trạng thái"),
              [["running", "Đang sản xuất"], ["paused", "Tạm dừng"], ["assigned", "Đã phân máy (chưa chạy)"], ["unassigned", "Chưa phân máy"], ["chua_nhan", "Chưa nhận"], ["waiting", "Chờ nhận (có phiếu chờ)"], ["chuyen_mot_phan", "Đã chuyển một phần"], ["chuyen_du", "Đã chuyển đủ"], ["complete", "Hoàn thành"], ["sai_lech", "Có sai lệch"], ["warn", "Có cảnh báo"]].map(([k, l]) => rkh("option", { key: k, value: k }, l)))),
          activeN > 0 && rkh(Button, { variant: "ghost", onClick: clearF, "data-testid": "pl-clear" }, "Xóa lọc")),
        activeN > 0 && rkh("div", { className: "pl-active" }, `Đang lọc: ${shown.length}/${cards.length} đơn`),
        rkh(PlLegend, null),
        shown.length === 0 && rkh("div", { className: "pl-empty" }, cards.length === 0 ? "Chưa có đơn nào đã xác nhận quy trình đang sản xuất." : "Không có đơn/công đoạn phù hợp bộ lọc."),
        shown.map(({ c, stages }) => rkh(PlOrderCard, { key: c.order.id, c, stages, onDetail: () => setDlg({ kind: "detail", orderId: c.order.id }), onHandover: (orderId, key) => setDlg({ kind: "form", orderId, stageKey: key }), onConfirmIn: confirmIn }))),
      view === "slips" && rkh(React.Fragment, null,
        rkh("div", { className: "pl-filter", style: { gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr) auto" } },
          rkh("div", { className: "pl-search" }, rkh(Search, { size: 16 }), rkh("input", Object.assign({ placeholder: "Tìm mã phiếu / khách hàng / người giao…", "aria-label": "Tìm phiếu", value: sf.q, onChange: e => setSf(x => Object.assign({}, x, { q: e.target.value })) }, input))),
          rkh("select", Object.assign({ "aria-label": "Lọc trạng thái phiếu", value: sf.status, onChange: e => setSf(x => Object.assign({}, x, { status: e.target.value })), "data-testid": "pl-slip-status" }, input), rkh("option", { value: "" }, "Mọi trạng thái"), Object.keys(AMG_HO_STATUS).map(k => rkh("option", { key: k, value: k }, AMG_HO_STATUS[k].label))),
          (sf.status || sf.q || sf.toStage) ? rkh(Button, { variant: "ghost", onClick: () => setSf({ status: "", q: "", toStage: "", orderId: "" }) }, "Xóa lọc") : rkh("span", null)),
        sfNote && rkh("div", { className: "pl-active" }, rkh(PlBadge, { tone: "orange", small: true }, sfNote), "Xác nhận nhận ở cột Thao tác."),
        rkh("div", { className: "pl-card" }, rkh(PlSlipTable, { slips: slipRows, orders, onAct, showOrder: true })))),
    dlg && dlg.kind === "form" && formCard && rkh(PlHandoverForm, { order: formCard.order, ledger: formCard.ledger, runs, machines, stageKey: dlg.stageKey, onClose: () => setDlg(null), onDone: notify }),
    dlg && dlg.kind === "detail" && detailCard && rkh(PlOrderDetail, { order: detailCard.order, ledger: detailCard.ledger, runs, machines, orders, onClose: () => setDlg(null), notify, ledgerOf }),
    actView,
    tv && rkh(PlTV, { cards: cards.filter(c => c.stages.some(st => st.state === "running" || st.state === "paused" || st.state === "assigned")), onClose: () => setTv(false) }));
}
