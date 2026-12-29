/* ═══════════════════════════════════════════════════════════════
   UI KIT DÙNG CHUNG · v49 ERP/MES Premium
   Một nguồn CSS duy nhất: biến thiết kế (màu, chữ, khoảng cách, bo góc, bóng), khung ứng dụng, Sidebar, bảng, thẻ,
   nút, ô nhập, thẻ KPI, bố cục Dashboard, đáp ứng (Full HD / 2K / 4K / TV / tablet / điện thoại).
   Nguyên tắc bố cục (v49):
   • KHÔNG dùng CSS zoom để phóng cả ứng dụng. Cỡ chữ co giãn bằng biến --amg-fs theo độ phân giải.
   • Khung ứng dụng cao đúng bằng màn hình (100dvh), KHÔNG cuộn trang: Sidebar cuộn riêng, vùng nội dung cuộn riêng
     (hai vùng là anh em, nên lăn chuột trên Sidebar không bao giờ làm cuộn nội dung).
   • Vùng nội dung dùng 100% chiều rộng còn lại, không đặt max-width cố định; bảng co theo cột, không bị cắt.
═══════════════════════════════════════════════════════════════ */
function amgCssVars() {
  const C = COLORS;
  return `:root{
    --c-bg:${C.bg};--c-panel:${C.bgPanel};--c-panel2:${C.bgPanel2};--c-inset:${C.bgInset};
    --c-border:${C.border};--c-border2:${C.borderLight};
    --c-text:${C.text};--c-dim:${C.textDim};--c-faint:${C.textFaint};
    --c-brand:${amgBrand()};--c-brand-h:${amgBrandHover()};--c-copper:${C.copper};
    --c-green:${C.green};--c-amber:${C.amber};--c-red:${C.red};--c-blue:${C.blue};--c-violet:${C.violet};--c-orange:${C.orange};
    --c-navy:${C.navy};
    --font:${FONT_BODY};--font-mono:${FONT_MONO};
    --fs-xs:calc(12px*var(--amg-fs));--fs-sm:calc(13px*var(--amg-fs));--fs-md:calc(14px*var(--amg-fs));
    --fs-lg:calc(16px*var(--amg-fs));--fs-xl:calc(18px*var(--amg-fs));--fs-2xl:calc(22px*var(--amg-fs));--fs-3xl:calc(28px*var(--amg-fs));
    --r-sm:${AMG_RADIUS.sm}px;--r-md:${AMG_RADIUS.md}px;--r-lg:${AMG_RADIUS.lg}px;--r-xl:${AMG_RADIUS.xl}px;
    --sh-sm:${AMG_SHADOW.sm};--sh-md:${AMG_SHADOW.md};--sh-lg:${AMG_SHADOW.lg};
    --sb-w:calc(256px*var(--amg-fs));--sb-w-c:68px;
    --focus:0 0 0 3px ${C.blue}33;
  }`;
}

function GlobalStyle() {
  return /*#__PURE__*/React.createElement("style", null, `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
    :root{--amg-fs:1;}
    @media (min-width:1700px){:root{--amg-fs:1.06;}}
    @media (min-width:2200px){:root{--amg-fs:1.25;}}
    @media (min-width:3000px){:root{--amg-fs:1.55;}}
    ${amgCssVars()}

    *,*::before,*::after{box-sizing:border-box;}
    html,body{height:100%;margin:0;background:var(--c-bg);color:var(--c-text);}
    body{font-family:var(--font);font-size:var(--fs-md);line-height:1.5;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow:hidden;}
    #root{height:100%;min-height:0;overflow:auto;}
    .mes-root{font-family:var(--font);height:100%;}
    .mes-display{font-family:var(--font);letter-spacing:-.012em;}
    .mes-mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.01em;}
    .mes-num{font-variant-numeric:tabular-nums;font-feature-settings:"tnum";}
    h1,h2,h3,h4{margin:0;}
    button,input,select,textarea{font-family:inherit;}
    :focus-visible{outline:2px solid var(--c-blue);outline-offset:2px;}
    ::selection{background:${COLORS.blue}33;}
    *{scrollbar-width:thin;scrollbar-color:var(--c-border2) transparent;}
    ::-webkit-scrollbar{width:10px;height:10px;}
    ::-webkit-scrollbar-track{background:transparent;}
    ::-webkit-scrollbar-thumb{background:var(--c-border2);border-radius:8px;border:2px solid transparent;background-clip:content-box;}
    ::-webkit-scrollbar-thumb:hover{background:var(--c-faint);background-clip:content-box;}

    /* ═══════ KHUNG ỨNG DỤNG: cao bằng màn hình, hai vùng cuộn độc lập ═══════ */
    .mes-app-shell{display:flex;width:100%;height:100vh;height:100dvh;overflow:hidden;background:var(--c-bg);}
    .mes-main{flex:1 1 0;min-width:0;min-height:0;display:flex;flex-direction:column;}
    .mes-content-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:auto;overscroll-behavior:contain;scroll-behavior:auto;}
    .mes-content-wrap{width:100%;max-width:none;margin:0;padding:clamp(14px,1.5vw,32px);min-width:0;}
    .mes-page{animation:mesPage .16s ease-out;min-width:0;}
    @keyframes mesPage{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
    .mes-fade-in{animation:mesPage .16s ease-out;}
    @keyframes mesFadeIn{from{opacity:0}to{opacity:1}}

    /* ═══════ SIDEBAR ═══════ */
    .mes-sidebar{width:var(--sb-w);flex:0 0 var(--sb-w);height:100%;min-height:0;display:flex;flex-direction:column;background:linear-gradient(190deg,${COLORS.sidebarBg},${COLORS.sidebarBg2});color:#fff;transition:width .18s ease,flex-basis .18s ease;box-shadow:1px 0 0 rgba(255,255,255,.04) inset,2px 0 18px rgba(4,22,56,.45);position:relative;z-index:60;}
    .mes-sidebar--collapsed{width:var(--sb-w-c);flex-basis:var(--sb-w-c);}
    .mes-sb-head{flex:0 0 auto;display:flex;align-items:center;gap:11px;padding:16px 14px;min-height:64px;border-bottom:1px solid #244A7D;}
    .mes-sidebar--collapsed .mes-sb-head{justify-content:center;padding:16px 8px;}
    .mes-sb-logo{width:38px;height:38px;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 2px 6px rgba(0,0,0,.2);overflow:hidden;}
    .mes-sb-brand{min-width:0;flex:1;}
    .mes-sb-brand b{display:block;font-size:var(--fs-lg);font-weight:800;letter-spacing:-.01em;line-height:1.15;}
    .mes-sb-brand span{display:block;font-size:var(--fs-xs);font-weight:700;letter-spacing:.1em;color:#AFC5E5;}
    /* Chỉ vùng danh sách menu được cuộn. min-height:0 + overflow-y:auto + overscroll-behavior:contain */
    .mes-sb-nav{flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:8px 10px 14px;scrollbar-width:thin;scrollbar-color:#244A7D transparent;}
    .mes-sb-nav::-webkit-scrollbar{width:6px;}
    .mes-sb-nav::-webkit-scrollbar-thumb{background:#244A7D;border-radius:6px;border:0;background-clip:border-box;}
    .mes-sb-nav::-webkit-scrollbar-thumb:hover{background:#315D96;}
    .mes-sb-foot{flex:0 0 auto;padding:10px;border-top:1px solid #244A7D;}
    .mes-sb-group{margin-top:14px;}
    .mes-sb-group:first-child{margin-top:4px;}
    .mes-sb-title{padding:0 12px 6px;font-size:var(--fs-xs);font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#AFC5E5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .mes-sidebar--collapsed .mes-sb-title{padding:0;height:1px;margin:10px 12px 8px;background:#244A7D;font-size:0;overflow:hidden;}
    .mes-nav-item{position:relative;display:flex;align-items:center;gap:11px;width:100%;padding:9px 12px;margin:0 0 2px;border:0;border-radius:9px;background:transparent;color:#FFFFFF;cursor:pointer;text-align:left;font-size:var(--fs-md);font-weight:500;line-height:1.28;transition:background .16s ease,color .16s ease,box-shadow .16s ease;}
    .mes-nav-item svg{flex-shrink:0;color:#DCE8F8;opacity:1;transition:color .16s ease;}
    .mes-nav-item span{min-width:0;overflow-wrap:anywhere;}
    .mes-nav-item:hover{background:rgba(110,165,235,.20);color:#fff;}
    .mes-nav-item:hover svg{color:#fff;}
    .mes-nav-item.is-active{background:#315D96;color:#fff;font-weight:700;box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 2px 8px rgba(3,16,40,.35);}
    .mes-nav-item.is-active::before{content:"";position:absolute;left:-10px;top:7px;bottom:7px;width:4px;border-radius:0 4px 4px 0;background:#9CC8FF;}
    .mes-nav-item.is-active svg{opacity:1;color:#fff;}
    .mes-nav-item:focus-visible{outline:2px solid #fff;outline-offset:-2px;}
    .mes-sidebar--collapsed .mes-nav-item{justify-content:center;padding:11px 0;}
    .mes-sidebar--collapsed .mes-nav-item span{display:none;}
    .mes-sidebar--collapsed .mes-sb-brand{display:none;}
    .mes-sb-collapse{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 10px;border-radius:9px;border:1px solid #244A7D;background:rgba(110,165,235,.14);color:#fff;cursor:pointer;font-size:var(--fs-sm);font-weight:600;transition:background .16s ease;}
    .mes-sb-collapse:hover{background:rgba(110,165,235,.26);}
    .mes-sb-tip{position:fixed;z-index:400;transform:translateY(-50%);padding:6px 10px;border-radius:7px;background:#0B1830;color:#fff;font-size:var(--fs-sm);font-weight:600;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none;border:1px solid rgba(255,255,255,.14);}

    /* ═══════ THANH TRÊN ═══════ */
    .mes-topbar{flex:0 0 auto;height:60px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 clamp(14px,1.5vw,28px);background:var(--c-panel);border-bottom:1px solid var(--c-border);z-index:50;}
    .mes-topbar-crumb{display:flex;flex-direction:column;min-width:0;line-height:1.2;}
    .mes-topbar-crumb small{font-size:var(--fs-xs);font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);}
    .mes-topbar-crumb b{font-size:var(--fs-lg);font-weight:700;color:var(--c-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}

    /* ═══════ THẺ, NÚT, Ô NHẬP ═══════ */
    .mes-card{background:var(--c-panel);border:1px solid var(--c-border);border-radius:var(--r-lg);box-shadow:var(--sh-md);min-width:0;}
    .mes-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 14px;min-height:36px;border-radius:var(--r-md);border:1px solid var(--c-border2);background:var(--c-panel);color:var(--c-text);font-size:var(--fs-md);font-weight:600;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background .12s ease,border-color .12s ease,box-shadow .12s ease,color .12s ease;}
    .mes-btn:hover:not(:disabled){background:var(--c-panel2);border-color:var(--c-faint);}
    .mes-btn:active:not(:disabled){transform:translateY(.5px);}
    .mes-btn:disabled{opacity:.5;cursor:not-allowed;}
    .mes-btn--sm{padding:5px 10px;min-height:30px;font-size:var(--fs-sm);border-radius:var(--r-sm);}
    .mes-btn--primary{background:var(--c-brand);border-color:var(--c-brand);color:#fff;box-shadow:0 1px 2px rgba(15,31,56,.18);}
    .mes-btn--primary:hover:not(:disabled){background:var(--c-brand-h);border-color:var(--c-brand-h);}
    .mes-btn--danger{background:${COLORS.redDim};border-color:${COLORS.red}55;color:var(--c-red);}
    .mes-btn--danger:hover:not(:disabled){background:${COLORS.red}22;border-color:${COLORS.red};}
    .mes-btn-ghost,.mes-btn--ghost{background:transparent;border-color:transparent;color:var(--c-dim);box-shadow:none;}
    .mes-btn-ghost:hover:not(:disabled),.mes-btn--ghost:hover:not(:disabled){background:var(--c-panel2);border-color:transparent;color:var(--c-text);}
    .mes-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:var(--r-sm);border:1px solid var(--c-border);background:var(--c-panel);color:var(--c-dim);cursor:pointer;flex-shrink:0;transition:background .12s ease,color .12s ease;}
    .mes-iconbtn:hover:not(:disabled){background:var(--c-panel2);color:var(--c-text);}
    .mes-iconbtn--danger{color:var(--c-red);}
    /* ---- Global Header (v52) ---- */
    .mes-collapse-btn{display:inline-flex;}
    .mes-clock{display:flex;align-items:center;gap:10px;flex-shrink:0;}
    .mes-clock-td{display:flex;flex-direction:column;align-items:flex-end;line-height:1.15;}
    .mes-clock-time{font-size:var(--fs-lg);font-weight:700;color:var(--c-text);letter-spacing:.02em;font-variant-numeric:tabular-nums;}
    .mes-clock-date{font-size:var(--fs-xs);color:var(--c-faint);white-space:nowrap;}
    .mes-clock-shift{font-size:var(--fs-xs);font-weight:600;padding:3px 10px;border-radius:999px;background:var(--c-panel2);border:1px solid var(--c-border);color:var(--c-dim);white-space:nowrap;}
    .mes-sync{display:inline-flex;align-items:center;gap:8px;padding:4px 12px 4px 10px;border:1px solid;border-radius:999px;font:inherit;font-size:var(--fs-xs);font-weight:600;white-space:nowrap;flex-shrink:0;cursor:pointer;min-height:32px;line-height:1.15;}
    .mes-sync-text{display:flex;flex-direction:column;align-items:flex-start;min-width:0;}
    .mes-sync-text b{font-weight:700;}
    .mes-sync-text small{font-size:.86em;font-weight:500;opacity:.8;font-variant-numeric:tabular-nums;}
    /* Chấm sáng realtime (v69): Online = xanh + nhấp nháy nhẹ + vòng sáng lan tỏa; Đang đồng bộ/kết nối = vòng quay; Offline/Lỗi = đỏ, đứng yên */
    .mes-sync-dot{position:relative;display:inline-block;width:9px;height:9px;border-radius:50%;flex-shrink:0;}
    .mes-sync--online .mes-sync-dot{animation:mesSyncBlink 2.6s ease-in-out infinite;}
    .mes-sync--online .mes-sync-dot::after{content:"";position:absolute;inset:0;border-radius:50%;background:inherit;animation:mesSyncRing 2.2s ease-out infinite;}
    .mes-sync--syncing .mes-sync-dot,.mes-sync--connecting .mes-sync-dot{background:transparent !important;border:2px solid currentColor;border-top-color:transparent;animation:mesSyncSpin .8s linear infinite;}
    .mes-sync--connecting .mes-sync-dot{animation-duration:1.2s;}
    .mes-sync--attention .mes-sync-dot{animation:mesSyncBlink 1.6s ease-in-out infinite;}
    @keyframes mesSyncBlink{0%,100%{opacity:1}50%{opacity:.55}}
    @keyframes mesSyncRing{0%{transform:scale(1);opacity:.55}80%,100%{transform:scale(2.8);opacity:0}}
    @keyframes mesSyncSpin{to{transform:rotate(360deg)}}
    .mes-sync-toast{position:absolute;top:calc(100% + 8px);right:0;z-index:9100;display:flex;align-items:flex-start;gap:8px;width:max-content;max-width:min(320px,86vw);padding:9px 12px;border-radius:10px;font-size:var(--fs-sm);line-height:1.4;font-weight:600;color:#fff;background:#1f2937;box-shadow:0 8px 24px rgba(0,0,0,.28);cursor:pointer;animation:mesFadeIn .18s ease;}
    .mes-sync-toast .mes-sync-dot{margin-top:5px;}
    .mes-sync-toast--err{background:#7F1D1D;}
    .mes-sync-toast--ok{background:#14532D;}
    @media (prefers-reduced-motion:reduce){.mes-sync-dot,.mes-sync-dot::after{animation:none !important;}.mes-sync-dot::after{display:none;}.mes-sync--syncing .mes-sync-dot,.mes-sync--connecting .mes-sync-dot{border-top-color:currentColor;}.mes-sync-toast{animation:none;}}
    .mes-syncpanel{position:absolute;top:calc(100% + 8px);right:0;z-index:9000;width:min(360px,92vw);max-height:70vh;overflow:auto;background:var(--c-panel,#fff);color:var(--c-text,inherit);border:1px solid var(--c-border2,rgba(0,0,0,.15));border-radius:10px;padding:10px 12px;box-shadow:0 8px 28px rgba(0,0,0,.22);}
    .mes-gsearch{position:relative;flex:1 1 auto;max-width:560px;min-width:0;margin:0 auto;}
    .mes-gsearch-box{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px;border:1px solid var(--c-border);border-radius:10px;background:var(--c-panel2);position:relative;z-index:95;}
    .mes-gsearch-box.is-open{background:var(--c-panel);border-color:var(--c-copper);box-shadow:0 0 0 3px rgba(214,17,28,.12);}
    .mes-gsearch-input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--c-text);font:inherit;font-size:var(--fs-md);}
    .mes-gsearch-kbd{font-size:11px;padding:1px 6px;border:1px solid var(--c-border);border-radius:5px;color:var(--c-faint);background:var(--c-panel);font-family:inherit;white-space:nowrap;}
    .mes-gsearch-panel{position:absolute;left:0;right:0;top:42px;z-index:100;max-height:70vh;overflow-y:auto;overscroll-behavior:contain;padding:6px;}
    .mes-gsearch-gh{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint);padding:8px 8px 4px;}
    .mes-gsearch-item{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;border:none;background:transparent;padding:7px 10px;border-radius:8px;cursor:pointer;color:var(--c-text);font:inherit;}
    .mes-gsearch-item.is-active{background:var(--c-panel2);}
    .mes-gsearch-t{font-weight:600;font-size:var(--fs-md);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .mes-gsearch-s{font-size:var(--fs-xs);color:var(--c-faint);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .mes-gsearch-empty{padding:16px;font-size:var(--fs-sm);color:var(--c-dim);}
    @media (max-width:560px){.mes-topbar-crumb{display:none !important;}.mes-clock{display:none !important;}}
    @media (max-width:1180px){.mes-clock-date{display:none;}.mes-sync-text small{display:none;}.mes-gsearch-kbd{display:none;}}
    @media (max-width:640px){.mes-sync{padding:4px 9px;gap:6px;}.mes-sync-text b{max-width:11ch;overflow:hidden;text-overflow:ellipsis;}}
    @media (max-width:420px){.mes-sync-text{display:none;}.mes-sync{padding:0;width:32px;justify-content:center;}}
    .mes-input{width:100%;min-height:36px;background:var(--c-panel);border:1px solid var(--c-border2);border-radius:var(--r-md);color:var(--c-text);padding:7px 11px;font-size:var(--fs-md);outline:none;font-family:inherit;transition:border-color .12s ease,box-shadow .12s ease;}
    .mes-input:hover{border-color:var(--c-faint);}
    .mes-input:focus{border-color:var(--c-blue);box-shadow:var(--focus);}
    .mes-input:disabled{background:var(--c-panel2);color:var(--c-faint);cursor:not-allowed;}
    select.mes-input{padding-right:8px;}
    textarea.mes-input{min-height:72px;resize:vertical;}
    .mes-input::placeholder{color:var(--c-faint);}
    .mes-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:var(--fs-xs);font-weight:700;white-space:nowrap;line-height:1.5;}

    /* ═══════ BẢNG: co giãn theo cột, không khung cuộn nhỏ, tiêu đề dính ═══════ */
    .mes-table{width:100%;border-collapse:separate;border-spacing:0;font-size:var(--fs-md);}
    .mes-table th{text-align:left;padding:10px 12px;color:var(--c-dim);background:var(--c-inset);font-weight:700;font-size:var(--fs-xs);text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid var(--c-border2);vertical-align:bottom;position:sticky;top:0;z-index:2;line-height:1.3;}
    .mes-table th:first-child{border-top-left-radius:var(--r-md);}
    .mes-table th:last-child{border-top-right-radius:var(--r-md);}
    .mes-table td{padding:10px 12px;border-bottom:1px solid var(--c-border);vertical-align:middle;overflow-wrap:anywhere;line-height:1.4;}
    .mes-table tbody tr{transition:background .1s ease;}
    .mes-table tbody tr:hover{background:var(--c-panel2);}
    .mes-table tbody tr:last-child td{border-bottom:0;}
    .mes-table .num,.mes-table td.mes-mono{font-variant-numeric:tabular-nums;}
    /* Trên máy tính: không tạo khung cuộn ngang/dọc riêng (thanh tiêu đề dính theo vùng nội dung). Màn hẹp mới cuộn ngang. */
    .mes-scroll-x{overflow:visible;}
    @media (min-width:1101px){.mes-scroll-x{overflow:visible !important;max-height:none !important;}}
    .amg-clamp{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;line-height:1.3;}
    .amg-hdr{display:grid;align-items:center;gap:10px;padding:10px 14px;background:var(--c-inset);border-bottom:1px solid var(--c-border2);font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-dim);position:sticky;top:0;z-index:3;border-radius:var(--r-lg) var(--r-lg) 0 0;}
    .amg-row{display:grid;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--c-border);border-left:3px solid transparent;font-size:var(--fs-md);cursor:pointer;transition:background .12s ease;}
    .amg-row:hover{background:var(--c-panel2);}
    .amg-row--card{display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:12px 14px;}
    .amg-row--sel{background:${COLORS.blue}12;}
    /* ═══════ v66 · BẢNG ĐƠN HÀNG (cao cấp, gọn) ═══════
       13 cột; thao tác gom vào menu ⋮. Thang chữ riêng: tiêu đề cột nhỏ-hoa, chữ chính 13.5px, số liệu tabular, phụ 12px.
       Mọi cỡ chữ đi qua --amg-fs nên tự phóng theo độ phân giải; ô tự xuống dòng thay vì cắt chữ. */
    .od-hdr,.od-row{--od-t1:calc(14px*var(--amg-fs));--od-t2:calc(13px*var(--amg-fs));--od-t3:calc(12px*var(--amg-fs));--od-t4:calc(11px*var(--amg-fs));grid-template-columns:var(--od-cols);column-gap:10px;}
    .od-hdr{padding:11px 16px 11px 19px;background:linear-gradient(180deg,var(--c-panel2),var(--c-inset));border-bottom:1px solid var(--c-border2);font-size:calc(10.5px*var(--amg-fs));font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c-faint);line-height:1.25;}
    .od-hdr>div{min-width:0;overflow-wrap:anywhere;}
    .od-hdr button{color:inherit;transition:color .12s ease;text-transform:inherit;letter-spacing:inherit;}
    .od-hdr button:hover,.od-hdr button[data-on="1"]{color:var(--c-text);}
    .od-row{padding:11px 16px;border-left-width:4px;min-height:calc(62px*var(--amg-fs));font-size:var(--od-t2);line-height:1.4;font-feature-settings:"tnum","cv11";transition:background .12s ease,box-shadow .12s ease;}
    .od-row>div{min-width:0;overflow-wrap:anywhere;}
    .od-row:hover{background:color-mix(in srgb,var(--c-blue) 5%,var(--c-panel));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c-blue) 14%,transparent);}
    .od-no{font-family:var(--font-mono);font-weight:600;color:var(--c-faint);font-size:var(--od-t3);}
    .od-cust{font-size:var(--od-t1);font-weight:700;letter-spacing:-.012em;color:var(--c-text);line-height:1.28;}
    .od-note{font-size:var(--od-t4);color:var(--c-dim);margin-top:2px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .od-sub{font-size:var(--od-t4);color:var(--c-faint);line-height:1.35;}
    .od-text,.od-mat{font-size:var(--od-t2);font-weight:600;color:var(--c-text);}
    .od-mat{font-family:var(--font-mono);letter-spacing:-.01em;}
    .od-spec{display:inline-block;max-width:100%;padding:3px 9px;border-radius:7px;background:var(--c-inset);border:1px solid var(--c-border);font-family:var(--font-mono);font-size:var(--od-t3);font-weight:600;letter-spacing:-.015em;color:var(--c-text);line-height:1.35;overflow-wrap:anywhere;}
    .od-qty{display:flex;flex-direction:column;gap:1px;}
    .od-qty b{font-size:var(--od-t1);font-weight:700;color:var(--c-text);font-variant-numeric:tabular-nums;letter-spacing:-.01em;}
    .od-qty b i{font-style:normal;font-size:var(--od-t4);font-weight:600;color:var(--c-faint);margin-left:3px;}
    .od-qty-r{align-items:flex-end;text-align:right;padding-right:12px;}
    .od-done{display:flex;flex-direction:column;gap:5px;}
    .od-row{row-gap:8px;align-items:start;border-bottom:1px solid var(--c-border2);}
    .od-stack{display:flex;flex-direction:column;align-items:flex-start;gap:4px;}
    .od-stack>.od-done{align-self:stretch;}
    .od-dates{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 6px;align-items:baseline;}
    .od-dates .od-date{flex-direction:row;flex-wrap:wrap;align-items:center;column-gap:6px;row-gap:2px;}
    .od-row>.od-flow{grid-column:2/-1;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;}
    .od-machines{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;}
    .od-steps{display:flex;flex-wrap:wrap;gap:4px 0;margin:0;padding:0;list-style:none;font-size:calc(12px*var(--amg-fs));}
    .od-step{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;color:var(--c-dim);}
    .od-step+.od-step::before{content:"";width:18px;height:2px;margin:0 4px 0 8px;background:var(--c-border2);}
    .od-step i{width:13px;height:13px;border-radius:50%;border:2px solid var(--st);box-sizing:border-box;font:700 9px/9px sans-serif;font-style:normal;text-align:center;}
    .od-step--on{color:var(--c-text);font-weight:700;}
    .od-step--on i{background:var(--st);color:#fff;}
    .od-done b{font-size:var(--od-t1);font-weight:700;color:var(--c-green);font-variant-numeric:tabular-nums;letter-spacing:-.01em;}
    .od-done b em{font-style:normal;font-size:var(--od-t4);font-weight:700;color:var(--c-faint);margin-left:5px;}
    .od-done [role=progressbar]{height:5px !important;border:0 !important;background:var(--c-inset) !important;box-shadow:inset 0 0 0 1px var(--c-border);}
    .od-date{display:flex;flex-direction:column;gap:3px;}
    .od-date b{font-size:var(--od-t2);font-weight:700;color:var(--c-text);font-variant-numeric:tabular-nums;letter-spacing:-.01em;}
    .od-time{display:inline-flex;align-items:center;gap:4px;font-size:var(--od-t4);color:var(--c-faint);font-variant-numeric:tabular-nums;}
    .od-chip{display:inline-flex;align-items:center;width:fit-content;padding:0 8px;border-radius:999px;font-size:var(--od-t4);font-weight:600;line-height:1.6;white-space:nowrap;background:var(--c-inset);border:1px solid var(--c-border);color:var(--c-dim);}
    .od-chip--soon{background:${COLORS.amber}1f;border-color:${COLORS.amber}55;color:#8A5A00;}
    .od-chip--over{background:${COLORS.red}14;border-color:${COLORS.red}55;color:var(--c-red);}
    .od-prio,.od-st{display:inline-flex;align-items:center;gap:5px;width:fit-content;max-width:100%;padding:1px 9px;border-radius:999px;font-size:var(--od-t4);font-weight:700;line-height:1.65;white-space:nowrap;border:1px solid transparent;letter-spacing:.01em;}
    .od-prio svg{flex:0 0 auto;}
    .od-st::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex:0 0 auto;}
    .od-flags{display:flex;flex-direction:column;gap:4px;align-items:flex-start;}
    .od-act{display:flex;align-items:center;justify-content:center;}
    .od-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px 16px;}
    .od-row--card{gap:10px;padding:13px 16px;}
    /* Nút ⋮ + menu nổi (dùng chung: KebabMenu trong ui/grid.js) */
    .amg-kebab{display:inline-flex;align-items:center;justify-content:center;border-radius:var(--r-sm);border:1px solid transparent;background:transparent;color:var(--c-faint);cursor:pointer;transition:background .12s ease,color .12s ease,border-color .12s ease;padding:0;}
    .amg-kebab:hover,.amg-kebab--on{background:var(--c-panel2);color:var(--c-text);border-color:var(--c-border);}
    .amg-kebab:focus-visible,.amg-pick:focus-visible,.amg-kebab-item:focus-visible{outline:2px solid var(--c-blue);outline-offset:1px;}
    .amg-kebab-menu{position:fixed;z-index:9500;min-width:178px;padding:5px;border-radius:var(--r-md);background:var(--c-panel);border:1px solid var(--c-border2);box-shadow:var(--sh-lg);animation:amgKebabIn .12s ease-out;transform-origin:top right;}
    .amg-kebab-menu--up{transform-origin:bottom right;}
    @keyframes amgKebabIn{from{opacity:0;transform:translateY(-4px) scale(.98);}to{opacity:1;transform:none;}}
    .amg-kebab-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 11px;border:0;border-radius:var(--r-sm);background:transparent;color:var(--c-text);font:inherit;font-size:var(--fs-sm);font-weight:600;text-align:left;cursor:pointer;white-space:nowrap;}
    .amg-kebab-item svg{color:var(--c-dim);}
    .amg-kebab-item em{margin-left:auto;padding-left:14px;font-style:normal;font-size:var(--fs-xs);color:var(--c-faint);}
    .amg-kebab-item:hover:not(:disabled){background:var(--c-panel2);}
    .amg-kebab-item:disabled{opacity:.45;cursor:not-allowed;}
    .amg-kebab-item--danger,.amg-kebab-item--danger svg{color:var(--c-red);}
    .amg-kebab-item--danger:hover:not(:disabled){background:${COLORS.red}14;}
    .amg-kebab-sep{height:1px;margin:4px 6px;background:var(--c-border);}
    /* Nút chọn tròn (chế độ Chọn nhiều) */
    .amg-pick{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border-radius:50%;border:0;background:transparent;color:var(--c-border2);cursor:pointer;transition:color .12s ease,transform .12s ease;}
    .amg-pick:hover{color:var(--c-blue);}
    .amg-pick--on{color:var(--c-blue);}
    .amg-pick--on svg{fill:color-mix(in srgb,var(--c-blue) 16%,transparent);}

    /* ═══════ v67 · ĐIỀU HÀNH SẢN XUẤT / TV MODE (Industrial MES, nền navy) ═══════
       --k = hệ số phóng chữ: TV = tỉ lệ màn hình (Full HD = 1, 4K ≈ 2), thường = --amg-fs. Mọi kích thước đi qua calc(Npx*var(--k)).
       Sắc thái: run xanh lá · wait vàng · info xanh dương · pause cam · stop đỏ — gán qua [class*="--tone"] để dùng chung cho thẻ/chip/ô màu. */
    .ops{--n0:#071326;--n1:#0B1B34;--n2:#10264A;--n3:#17335F;--nb:#27487A;--nt:#F1F6FF;--nd:#A9BCDA;--nf:#7389AE;position:relative;display:flex;flex-direction:column;gap:calc(12px*var(--k));padding:calc(14px*var(--k));border-radius:16px;color:var(--nt);font-size:calc(13px*var(--k));line-height:1.3;min-width:0;background:radial-gradient(1200px 500px at 0% -10%,#16346A 0%,transparent 60%),var(--n1);border:1px solid #1B3560;}
    .ops *,.ops *::before,.ops *::after{box-sizing:border-box;}
    .ops [class*="--run"]{--c:#3DDC84;--bg:rgba(34,197,94,.16);--bd:rgba(61,220,132,.5);}
    .ops [class*="--wait"]{--c:#FACC15;--bg:rgba(250,204,21,.14);--bd:rgba(250,204,21,.5);}
    .ops [class*="--info"]{--c:#4DA3FF;--bg:rgba(77,163,255,.16);--bd:rgba(77,163,255,.5);}
    .ops [class*="--pause"]{--c:#FB923C;--bg:rgba(251,146,60,.16);--bd:rgba(251,146,60,.55);}
    .ops [class*="--stop"]{--c:#FF5C5C;--bg:rgba(255,92,92,.16);--bd:rgba(255,92,92,.6);}
    .ops [class*="--idle"]{--c:#94A3B8;--bg:rgba(148,163,184,.12);--bd:rgba(148,163,184,.45);}
    .ops [class*="--maint"]{--c:#B197FC;--bg:rgba(177,151,252,.16);--bd:rgba(177,151,252,.55);}
    .ops--tv{position:fixed;inset:0;z-index:200;border-radius:0;border:0;padding:calc(12px*var(--k)) calc(18px*var(--k));display:grid;grid-template-rows:auto auto minmax(0,1fr) calc(252px*var(--k));overflow:hidden;}
    .ops-head{display:flex;align-items:center;gap:calc(14px*var(--k));flex-wrap:wrap;}
    .ops-brand{display:flex;align-items:center;gap:calc(10px*var(--k));}
    .ops-logo{display:inline-flex;align-items:center;justify-content:center;width:calc(40px*var(--k));height:calc(40px*var(--k));border-radius:11px;background:linear-gradient(135deg,#2E6BD6,#1B4AA0);color:#fff;box-shadow:0 4px 14px rgba(46,107,214,.4);}
    .ops-brand-n{font-size:calc(11px*var(--k));font-weight:700;letter-spacing:.12em;color:var(--nd);text-transform:uppercase;}
    .ops-brand-n b{color:#7CB8FF;margin-left:2px;}
    .ops-title{margin:0;font-size:calc(21px*var(--k));font-weight:800;letter-spacing:.05em;color:#fff;line-height:1.1;}
    .ops-clock{margin:0 auto;text-align:center;line-height:1.05;}
    .ops-clock-t{font-size:calc(30px*var(--k));font-weight:800;letter-spacing:.02em;color:#fff;}
    .ops-clock-t small{font-size:.55em;color:var(--nd);font-weight:700;}
    .ops-clock-d{font-size:calc(12px*var(--k));color:var(--nd);font-weight:600;margin-top:2px;}
    .ops-head-r{display:flex;align-items:center;gap:calc(8px*var(--k));flex-wrap:wrap;justify-content:flex-end;}
    .ops-pill{display:inline-flex;align-items:center;gap:6px;padding:calc(5px*var(--k)) calc(11px*var(--k));border-radius:999px;border:1px solid var(--nb);background:rgba(255,255,255,.06);font-size:calc(12px*var(--k));font-weight:700;color:var(--nt);white-space:nowrap;}
    .ops-pill em{font-style:normal;font-weight:600;color:var(--nd);}
    .ops-pill--ok{color:#4ADE80;border-color:rgba(61,220,132,.5);}.ops-pill--info{color:#4DA3FF;border-color:rgba(77,163,255,.5);}
    .ops-pill--warn{color:#FACC15;border-color:rgba(250,204,21,.5);}.ops-pill--err{color:#FF6B6B;border-color:rgba(255,92,92,.6);background:rgba(255,92,92,.12);}
    .ops-dot{display:inline-block;width:calc(8px*var(--k));height:calc(8px*var(--k));border-radius:50%;background:currentColor;flex:0 0 auto;}
    .ops-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:calc(6px*var(--k)) calc(12px*var(--k));border-radius:9px;border:1px solid var(--nb);background:var(--n3);color:var(--nt);font:inherit;font-size:calc(12.5px*var(--k));font-weight:700;cursor:pointer;white-space:nowrap;transition:background .12s ease,border-color .12s ease;}
    .ops-btn:hover{background:#1E418A;border-color:#3A63A8;}
    .ops-btn--p{background:linear-gradient(180deg,#2F73E0,#1F56B8);border-color:#3F82EE;}.ops-btn--p:hover{background:linear-gradient(180deg,#3A7FEE,#2563CF);}
    .ops-btn--ok{background:#15803D;border-color:#22A152;}.ops-btn--ok:hover{background:#17964A;}
    .ops-btn--g{background:transparent;}
    .ops-btn:focus-visible,.ops-fc:focus-visible,.ops-kpi:focus-visible,.ops-t:focus-visible,.ops-a:focus-visible{outline:2px solid #7CB8FF;outline-offset:2px;}
    .ops-pager{display:inline-flex;align-items:center;gap:6px;}
    .ops-pager-i{font-size:calc(13px*var(--k));font-weight:800;color:#fff;min-width:calc(72px*var(--k));text-align:center;}
    .ops-dots{display:inline-flex;gap:4px;max-width:calc(160px*var(--k));flex-wrap:wrap;}
    .ops-dots i{width:calc(7px*var(--k));height:calc(7px*var(--k));border-radius:50%;background:#2B4A7E;}.ops-dots i.is-on{background:#7CB8FF;transform:scale(1.25);}
    .ops-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(calc(190px*var(--k)),100%),1fr));gap:calc(10px*var(--k));}
    .ops-kpi{display:flex;align-items:center;gap:calc(12px*var(--k));text-align:left;padding:calc(10px*var(--k)) calc(14px*var(--k));border-radius:calc(12px*var(--k));border:1px solid var(--nb);border-left:calc(5px*var(--k)) solid var(--c);background:linear-gradient(135deg,var(--bg),rgba(16,38,74,.9) 70%);color:var(--nt);font:inherit;min-width:0;cursor:default;}
    button.ops-kpi{cursor:pointer;}button.ops-kpi:hover{border-color:var(--bd);}.ops-kpi.is-on{box-shadow:0 0 0 2px var(--bd);}
    .ops-kpi-ic{display:inline-flex;align-items:center;justify-content:center;width:calc(42px*var(--k));height:calc(42px*var(--k));border-radius:12px;background:var(--bg);color:var(--c);flex:0 0 auto;}
    .ops-kpi-b{display:flex;flex-direction:column;min-width:0;}
    .ops-kpi-l{font-size:calc(11.5px*var(--k));font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--nd);}
    .ops-kpi-v{font-size:calc(34px*var(--k));font-weight:800;line-height:1.05;color:#fff;font-variant-numeric:tabular-nums;}
    .ops-kpi-s{font-size:calc(11px*var(--k));color:var(--nd);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops-main{display:grid;grid-template-columns:minmax(0,1fr) calc(300px*var(--k));gap:calc(12px*var(--k));min-height:0;}
    .ops-side{display:flex;flex-direction:column;gap:calc(12px*var(--k));min-height:0;overflow:hidden;}
    .ops-bottom{display:grid;grid-template-columns:minmax(0,1fr) calc(430px*var(--k));gap:calc(12px*var(--k));min-height:0;}
    .ops-bottom>.ops-panel{min-height:0;}
    .ops-tvm{min-height:0;min-width:0;overflow:hidden;position:relative;}
    .ops-tvm-in{display:flex;flex-direction:column;gap:calc(10px*var(--k));animation:opsFade .4s ease-out;}
    @keyframes opsFade{from{opacity:.2;transform:translateY(4px);}to{opacity:1;transform:none;}}
    .ops-seg{display:flex;flex-direction:column;gap:calc(10px*var(--k));min-width:0;}
    .ops-mach{display:flex;flex-direction:column;gap:calc(14px*var(--k));min-width:0;}
    .ops-gh{display:flex;align-items:center;gap:calc(8px*var(--k));height:calc(24px*var(--k));min-width:0;}
    .ops--tv .ops-gh{height:calc(24px*var(--k));}
    .ops-gh-c{width:calc(5px*var(--k));height:calc(18px*var(--k));border-radius:3px;flex:0 0 auto;}
    .ops-gh h3{margin:0;font-size:calc(15px*var(--k));font-weight:800;letter-spacing:.03em;color:#fff;white-space:nowrap;}
    .ops-gh h3 small{font-size:.75em;font-weight:600;color:var(--nd);}
    .ops-gh-n{font-size:calc(12px*var(--k));font-weight:700;color:var(--nd);margin-right:auto;white-space:nowrap;}
    .ops-mini{min-width:calc(26px*var(--k));padding:1px 8px;border-radius:999px;font-size:calc(11.5px*var(--k));font-weight:800;text-align:center;color:var(--c);background:var(--bg);border:1px solid var(--bd);}
    .ops-grid{display:grid;min-width:0;}
    .ops-grid--auto{grid-template-columns:repeat(auto-fill,minmax(min(calc(252px*var(--k)),100%),1fr));gap:calc(10px*var(--k));}
    .ops-t{position:relative;display:flex;flex-direction:column;gap:calc(3px*var(--k));min-width:0;min-height:0;overflow:hidden;padding:calc(8px*var(--k)) calc(11px*var(--k)) calc(8px*var(--k)) calc(10px*var(--k));border-radius:calc(11px*var(--k));border:1px solid var(--nb);border-left:calc(5px*var(--k)) solid var(--c);background:linear-gradient(180deg,#12294F,#0E2142);font-size:calc(12px*var(--k));line-height:1.25;}
    .ops-t--stop{background:linear-gradient(180deg,rgba(120,30,40,.55),#1A1F3C);border-color:var(--bd);}
    .ops-t--wait{background:linear-gradient(180deg,#152A4C,#0F2142);}
    .ops-t--idle{background:linear-gradient(180deg,#13233F,#0F1D36);border-style:dashed;border-left-style:solid;}
    .ops-t--maint{background:linear-gradient(180deg,rgba(90,60,150,.45),#1A1F3C);border-color:var(--bd);}
    .ops-grid--auto .ops-t{cursor:pointer;transition:border-color .12s ease,transform .12s ease;}.ops-grid--auto .ops-t:hover{border-color:var(--c);transform:translateY(-1px);}
    .ops-t-top{display:flex;align-items:center;gap:calc(6px*var(--k));min-width:0;}
    .ops-t-code{font-size:calc(15px*var(--k));font-weight:800;color:#fff;letter-spacing:.01em;flex:0 0 auto;}
    .ops-t-name{flex:1;min-width:0;font-size:calc(11px*var(--k));color:var(--nd);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops-t-menu{flex:0 0 auto;margin:calc(-3px*var(--k)) calc(-6px*var(--k)) calc(-3px*var(--k)) 0;}
    .ops-t-menu .amg-kebab{color:var(--nd);}.ops-t-menu .amg-kebab:hover,.ops-t-menu .amg-kebab--on{background:rgba(255,255,255,.1);color:#fff;border-color:transparent;}
    .ops-chip{display:inline-flex;align-items:center;gap:calc(4px*var(--k));padding:calc(1px*var(--k)) calc(8px*var(--k));border-radius:999px;font-size:calc(10.5px*var(--k));font-weight:800;letter-spacing:.05em;line-height:1.6;white-space:nowrap;color:var(--c);background:var(--bg);border:1px solid var(--bd);flex:0 0 auto;}
    .ops-chip.is-live svg{animation:opsPulse 1.6s ease-in-out infinite;}
    @keyframes opsPulse{0%,100%{opacity:1;}50%{opacity:.35;}}
    .ops-t-order{display:flex;align-items:baseline;gap:calc(6px*var(--k));min-width:0;overflow:hidden;white-space:nowrap;}
    .ops-t-order b{font-size:calc(13.5px*var(--k));font-weight:800;color:#fff;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;}
    .ops-link{cursor:inherit;}.ops-grid--auto .ops-link:hover,.ops-or-r:hover .ops-link{text-decoration:underline;}
    .ops-t-prod{display:flex;gap:calc(5px*var(--k));min-width:0;color:var(--nd);overflow:hidden;white-space:nowrap;}
    .ops-t-prod span{overflow:hidden;text-overflow:ellipsis;min-width:0;}.ops-t-prod b{color:#fff;font-weight:700;}.ops-t-prod i{font-style:normal;color:var(--nf);}
    .ops-t-stage{display:flex;align-items:center;justify-content:space-between;gap:calc(6px*var(--k));min-width:0;}
    .ops-stage{display:inline-block;padding:0 calc(8px*var(--k));border-radius:999px;border:1px solid;font-size:calc(11px*var(--k));font-weight:800;line-height:1.55;white-space:nowrap;}
    .ops-t-op{display:inline-flex;align-items:center;gap:4px;min-width:0;color:#DCE7FA;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops-t-prog{display:flex;align-items:center;gap:calc(8px*var(--k));min-width:0;}
    .ops-t-prog b{font-size:calc(12px*var(--k));font-weight:800;color:#fff;min-width:calc(36px*var(--k));text-align:right;}
    .ops-bar{flex:1;height:calc(7px*var(--k));border-radius:999px;background:rgba(255,255,255,.13);overflow:hidden;min-width:0;}
    .ops-bar-f{height:100%;border-radius:999px;background:var(--c);transition:width .4s ease;}
    .ops-t-foot{display:flex;align-items:baseline;justify-content:space-between;gap:calc(6px*var(--k));min-width:0;}
    .ops-t-qty{color:var(--nd);font-size:calc(11.5px*var(--k));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
    .ops-t-time{display:inline-flex;align-items:baseline;gap:calc(6px*var(--k));white-space:nowrap;}.ops-t-time em{font-style:normal;color:var(--nf);font-size:calc(11px*var(--k));}
    .ops-rc{font-size:calc(14px*var(--k));font-weight:800;color:#7CF2A6;}
    .ops-t--pause .ops-rc{color:#FFB874;}.ops-t--stop .ops-rc{color:#FF9B9B;}
    .ops-t-note{font-size:calc(11px*var(--k));font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops-t-note--pause{color:#FFB874;}.ops-t-note--stop{color:#FF9B9B;}
    .ops-t-next{font-size:calc(11px*var(--k));color:#9FC8FF;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.ops-t-next b{color:#fff;}
    .ops-t-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;min-height:0;}
    .ops-t-empty b{font-size:calc(21px*var(--k));font-weight:800;letter-spacing:.07em;color:var(--c);}
    .ops-t-empty span{font-size:calc(11.5px*var(--k));color:var(--nd);overflow:hidden;text-overflow:ellipsis;max-width:100%;white-space:nowrap;}
    .ops-panel{min-width:0;padding:calc(12px*var(--k));border-radius:calc(13px*var(--k));border:1px solid var(--nb);background:rgba(16,38,74,.72);overflow:hidden;}
    .ops-panel-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:calc(8px*var(--k));font-size:calc(12px*var(--k));font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--nd);}
    .ops-panel-h>span{display:inline-flex;align-items:center;gap:6px;}
    .ops-pg{font-size:calc(12px*var(--k));font-weight:800;color:#7CB8FF;letter-spacing:.02em;text-transform:none;}
    .ops-empty{padding:calc(14px*var(--k));color:var(--nd);font-weight:600;}.ops-empty--big{font-size:calc(20px*var(--k));text-align:center;padding-top:calc(60px*var(--k));}
    .ops-legend{display:inline-flex;gap:8px;flex-wrap:wrap;text-transform:none;letter-spacing:0;font-weight:600;font-size:calc(10.5px*var(--k));}
    .ops-lg{display:inline-flex;align-items:center;gap:4px;font-style:normal;color:var(--nd);}.ops-lg::before{content:"";width:8px;height:8px;border-radius:2px;background:var(--c);}
    .ops-ov-l{display:flex;flex-direction:column;gap:calc(8px*var(--k));}
    .ops-ov-g{padding:calc(5px*var(--k)) calc(6px*var(--k));border-radius:8px;border:1px solid transparent;}.ops-ov-g.is-cur{border-color:#3F82EE;background:rgba(63,130,238,.12);}
    .ops-ov-t{display:flex;justify-content:space-between;gap:8px;font-size:calc(11.5px*var(--k));color:#DCE7FA;font-weight:700;margin-bottom:calc(4px*var(--k));}.ops-ov-t b{color:#fff;font-family:var(--font-mono);}
    .ops-ov-d{display:flex;flex-wrap:wrap;gap:calc(3px*var(--k));}
    .ops-d{width:calc(10px*var(--k));height:calc(10px*var(--k));border-radius:3px;background:var(--c);display:block;}
    .ops-stats .ops-st-r{display:flex;justify-content:space-between;gap:10px;padding:calc(3.5px*var(--k)) 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:calc(12px*var(--k));}
    .ops-st-r:last-child{border-bottom:0;}.ops-st-r span{color:var(--nd);}.ops-st-r b{color:#fff;text-align:right;}.ops-st-r b.is-run{color:#4ADE80;}.ops-st-r b.is-wait{color:#FACC15;}.ops-st-r b.is-stop{color:#FF6B6B;}
    .ops-al-l{display:flex;flex-direction:column;gap:calc(6px*var(--k));}
    .ops:not(.ops--tv) .ops-al-l{max-height:calc(440px*var(--k));overflow-y:auto;padding-right:2px;}
    .ops-a{display:flex;align-items:flex-start;gap:calc(8px*var(--k));width:100%;text-align:left;padding:calc(6px*var(--k)) calc(9px*var(--k));border:0;border-left:calc(4px*var(--k)) solid var(--c);border-radius:8px;background:var(--bg);color:var(--nt);font:inherit;cursor:pointer;}
    .ops-a:disabled{cursor:default;color:var(--nt);opacity:1;}
    .ops-a-dot{width:8px;height:8px;border-radius:50%;background:var(--c);margin-top:calc(5px*var(--k));flex:0 0 auto;}
    .ops-a-b{flex:1;min-width:0;display:flex;flex-direction:column;}
    .ops-a-t{font-size:calc(12.5px*var(--k));font-weight:700;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops-a-d{font-size:calc(11px*var(--k));color:var(--nd);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ops:not(.ops--tv) .ops-a-t,.ops:not(.ops--tv) .ops-a-d{white-space:normal;}
    .ops-a-ago{flex:0 0 auto;font-size:calc(11px*var(--k));color:var(--nf);white-space:nowrap;}
    .ops-more{font-size:calc(11.5px*var(--k));color:var(--nd);text-align:center;font-weight:700;}
    .ops-ot{--oc:minmax(88px,.8fr) minmax(120px,1.4fr) minmax(90px,1fr) minmax(64px,.6fr) minmax(110px,1.1fr) minmax(110px,1.1fr) minmax(104px,1fr) minmax(112px,1fr) minmax(84px,.8fr) minmax(118px,1fr) minmax(200px,1.2fr);display:flex;flex-direction:column;min-width:0;}
    .ops-ot--tv{--oc:minmax(80px,.8fr) minmax(120px,1.5fr) minmax(90px,1fr) minmax(60px,.6fr) minmax(100px,1.1fr) minmax(100px,1.1fr) minmax(100px,1fr) minmax(110px,1fr) minmax(80px,.8fr) minmax(112px,1fr);}
    .ops-oh,.ops-or-r{display:grid;grid-template-columns:var(--oc);column-gap:calc(10px*var(--k));align-items:center;min-width:0;}
    .ops-oh{padding:calc(6px*var(--k)) calc(8px*var(--k));font-size:calc(10.5px*var(--k));font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--nf);border-bottom:1px solid var(--nb);}
    .ops-or-r{padding:calc(7px*var(--k)) calc(8px*var(--k));border-bottom:1px solid rgba(255,255,255,.07);border-left:calc(3px*var(--k)) solid var(--c);font-size:calc(12.5px*var(--k));min-height:calc(34px*var(--k));transition:background .12s ease;}
    .ops-or-r:hover{background:rgba(255,255,255,.05);}.ops-or-r:last-child{border-bottom:0;}
    .ops--tv .ops-or-r{min-height:calc(30px*var(--k));padding-top:calc(4px*var(--k));padding-bottom:calc(4px*var(--k));}
    .ops-oc{min-width:0;overflow:hidden;}.ops-oc-id b{color:#fff;}
    .ops-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;}.ops--tv .ops-clamp{-webkit-line-clamp:1;}
    .ops-prio{margin-left:6px;font-style:normal;font-size:.85em;font-weight:800;}
    .ops-sc,.ops-mc{display:flex;flex-wrap:wrap;gap:4px;}
    .ops-mchip{padding:0 7px;border-radius:6px;font-size:calc(11.5px*var(--k));font-weight:800;line-height:1.55;color:var(--c);background:var(--bg);border:1px solid var(--bd);}
    .ops-oc.is-over{color:#FF6B6B;}
    .ops-acts{display:flex;gap:6px;flex-wrap:wrap;}
    .ops-or--narrow .ops-or-r{grid-template-columns:repeat(auto-fit,minmax(min(calc(150px*var(--k)),100%),1fr));gap:calc(8px*var(--k)) calc(14px*var(--k));padding:calc(11px*var(--k));margin-bottom:calc(8px*var(--k));border:1px solid var(--nb);border-left:calc(4px*var(--k)) solid var(--c);border-radius:calc(10px*var(--k));background:rgba(255,255,255,.03);}
    .ops-or--narrow .ops-oc::before{content:attr(data-l);display:block;font-size:calc(10px*var(--k));font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--nf);margin-bottom:1px;}
    .ops-or--narrow .ops-oc-id,.ops-or--narrow .ops-oc-c,.ops-or--narrow .ops-oc-a{grid-column:1/-1;}
    .ops-filters{display:flex;gap:calc(8px*var(--k));flex-wrap:wrap;align-items:center;}
    .ops-fc{padding:calc(5px*var(--k)) calc(12px*var(--k));border-radius:999px;border:1px solid var(--nb);background:rgba(255,255,255,.05);color:var(--nd);font:inherit;font-size:calc(12.5px*var(--k));font-weight:700;cursor:pointer;}
    .ops-fc:hover{color:#fff;border-color:#3A63A8;}.ops-fc.is-on{background:#1E4C9C;border-color:#4C8DF0;color:#fff;}
    .ops-in{padding:calc(6px*var(--k)) calc(10px*var(--k));border-radius:9px;border:1px solid var(--nb);background:#0A1A33;color:#fff;font:inherit;font-size:calc(12.5px*var(--k));min-width:0;}
    .ops-in--q{flex:1;min-width:min(200px,100%);max-width:360px;}.ops-in::placeholder{color:var(--nf);}
    .ops-cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:calc(14px*var(--k));align-items:start;}
    .ops-colm{display:flex;flex-direction:column;gap:calc(14px*var(--k));min-width:0;}
    .ops-cols-s{position:sticky;top:8px;display:flex;flex-direction:column;gap:calc(12px*var(--k));min-width:0;}
    .ops-trio{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:calc(12px*var(--k));align-items:start;}
    .ops-toast{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:calc(10px*var(--k)) calc(14px*var(--k));border-radius:10px;border:1px solid rgba(61,220,132,.5);border-left:4px solid #3DDC84;background:rgba(34,197,94,.14);font-weight:700;}
    .ops--tv .ops-toast{position:fixed;left:50%;bottom:calc(20px*var(--k));transform:translateX(-50%);z-index:5;}
    @media (max-width:640px){.ops{padding:10px;border-radius:12px;}.ops-clock{order:3;margin:0;flex:1 0 100%;text-align:left;}.ops-head-r{justify-content:flex-start;}.ops-kpi-v{font-size:calc(28px*var(--k));}}
    @media (prefers-reduced-motion:reduce){.ops *{animation:none !important;transition:none !important;}}

    /* ═══════ v63 · TRANG QUẢN TRỊ HỆ THỐNG ═══════ */
    .ad-root{display:flex;flex-direction:column;gap:0;min-width:0;}
    .ad-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:16px;}
    .ad-stat{display:flex;align-items:center;gap:12px;padding:14px 16px;text-align:left;font-family:inherit;color:inherit;}
    .ad-stat--btn{cursor:pointer;transition:box-shadow .15s ease,border-color .15s ease,transform .12s ease;}
    .ad-stat--btn:hover{box-shadow:var(--sh-lg);border-color:var(--c-border2);transform:translateY(-1px);}
    .ad-stat-t{min-width:0;}
    .ad-stat-l{font-size:var(--fs-xs);font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--c-faint);}
    .ad-stat-v{font-size:calc(20px*var(--amg-fs));font-weight:800;line-height:1.2;letter-spacing:-.015em;font-variant-numeric:tabular-nums;}
    .ad-ico{flex:0 0 auto;width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;}
    .ad-tabs{display:flex;gap:4px;padding:4px;margin-bottom:16px;border-radius:13px;background:var(--c-inset);border:1px solid var(--c-border);overflow-x:auto;scrollbar-width:none;width:fit-content;max-width:100%;}
    .ad-tabs::-webkit-scrollbar{display:none;}
    .ad-tabs--inner{margin-bottom:12px;}
    .ad-tab{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border:0;border-radius:10px;background:transparent;color:var(--c-dim);font-family:inherit;font-size:var(--fs-sm);font-weight:600;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease;}
    .ad-tab:hover{color:var(--c-text);}
    .ad-tab.is-on{background:var(--c-panel);color:var(--c-text);font-weight:700;box-shadow:var(--sh-sm);}
    .ad-tab-n{min-width:20px;padding:0 6px;border-radius:999px;background:var(--c-border);color:var(--c-dim);font-size:calc(11px*var(--amg-fs));font-weight:700;text-align:center;line-height:1.7;font-variant-numeric:tabular-nums;}
    .ad-tab.is-on .ad-tab-n{background:var(--c-brand);color:#fff;}
    .ad-stack{display:flex;flex-direction:column;gap:16px;min-width:0;}
    .ad-stack>.mes-card{margin-bottom:0 !important;}
    .ad-panel{overflow:hidden;}
    .ad-ph{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--c-border);flex-wrap:wrap;}
    .ad-ph-t{flex:1 1 260px;min-width:0;}
    .ad-ph-t h3{font-size:var(--fs-lg);font-weight:700;letter-spacing:-.012em;line-height:1.3;}
    .ad-ph-t p{margin:2px 0 0;font-size:var(--fs-sm);color:var(--c-dim);line-height:1.5;max-width:880px;}
    .ad-ph-a{flex:0 0 auto;display:flex;gap:8px;flex-wrap:wrap;}
    .ad-pb{padding:16px 20px;}
    .ad-pb--flush{padding:0;}
    .ad-search{position:relative;margin-bottom:12px;}
    .ad-search--pad{margin:12px 20px;}
    .ad-search>svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--c-faint);pointer-events:none;}
    .ad-search .mes-input{padding-left:32px;}
    .ad-list{display:flex;flex-direction:column;border:1px solid var(--c-border);border-radius:var(--r-md);overflow:hidden;}
    .ad-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid var(--c-border);flex-wrap:wrap;}
    .ad-item:last-child{border-bottom:0;}
    .ad-item:hover{background:var(--c-panel2);}
    .ad-item-main{flex:1 1 280px;min-width:0;}
    .ad-item-t{font-size:calc(14px*var(--amg-fs));font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere;}
    .ad-item-act{display:flex;gap:6px;flex:0 0 auto;}
    .ad-item-r{flex:0 0 auto;text-align:right;}
    .ad-msg{padding:10px 14px;border-radius:var(--r-md);font-size:var(--fs-sm);line-height:1.5;margin:10px 0;border:1px solid transparent;white-space:pre-line;}
    .ad-msg--ok{background:${COLORS.green}14;border-color:${COLORS.green}40;color:${COLORS.green};}
    .ad-msg--err{background:${COLORS.red}10;border-color:${COLORS.red}40;color:var(--c-red);}
    .ad-msg--info{background:${COLORS.blue}10;border-color:${COLORS.blue}33;color:var(--c-dim);}
    .ad-lbl{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-dim);margin:14px 0 6px;}
    .ad-sum{padding:10px 12px;border-radius:var(--r-md);background:var(--c-inset);border:1px solid var(--c-border);margin-bottom:8px;overflow-wrap:anywhere;}
    .ad-modal-foot{display:flex;gap:10px;justify-content:flex-end;margin-top:18px;}
    .ad-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px 24px;}
    .ad-kv>div{min-width:0;}
    .ad-url{font-size:var(--fs-sm);color:var(--c-copper);overflow-wrap:anywhere;}
    .ad-table th:first-child,.ad-table td:first-child{padding-left:20px;}
    .ad-table th:last-child,.ad-table td:last-child{padding-right:20px;}
    .ad-more{display:flex;justify-content:center;padding:12px;border-top:1px solid var(--c-border);}
    @media (max-width:640px){.ad-ph,.ad-pb{padding-left:14px;padding-right:14px;}.ad-search--pad{margin-left:14px;margin-right:14px;}.ad-tabs{width:100%;}}

    /* ═══════ v82.1 · QUẢN TRỊ — giao diện mới, tối ưu điện thoại ═══════ */
    .ad-root .mes-card{border-radius:16px;box-shadow:0 1px 2px rgba(15,31,56,.05),0 6px 20px -8px rgba(15,31,56,.10);}
    .ad-stats{grid-template-columns:repeat(4,minmax(0,1fr));}
    .ad-stat{position:relative;overflow:hidden;}
    .ad-stat::after{content:"";position:absolute;right:-18px;top:-18px;width:70px;height:70px;border-radius:50%;background:currentColor;opacity:.04;pointer-events:none;}
    .ad-stat-v{font-size:calc(22px*var(--amg-fs));}
    .ad-stat-s{font-size:var(--fs-xs);color:var(--c-faint);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .ad-tabs{width:100%;padding:5px;gap:4px;border-radius:14px;position:sticky;top:0;z-index:5;scroll-snap-type:x proximity;backdrop-filter:saturate(1.4) blur(6px);}
    .ad-tab{scroll-snap-align:start;min-height:38px;}
    .ad-tab.is-on{box-shadow:0 1px 3px rgba(15,31,56,.12);}
    .ad-tabs--inner{position:static;width:fit-content;backdrop-filter:none;}
    /* Thanh công cụ (tìm kiếm + bộ lọc) */
    .ad-toolbar{display:flex;flex-direction:column;gap:10px;padding:12px 20px;border-bottom:1px solid var(--c-border);background:var(--c-inset);}
    .ad-toolbar .ad-search{margin:0;}
    .ad-toolbar .mes-input{width:100%;min-height:40px;}
    .ad-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;}
    .ad-chips::-webkit-scrollbar{display:none;}
    .ad-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid var(--c-border2);background:var(--c-panel);color:var(--c-dim);font-family:inherit;font-size:var(--fs-sm);font-weight:600;cursor:pointer;white-space:nowrap;min-height:34px;transition:background .12s,color .12s,border-color .12s;}
    .ad-chip:hover{color:var(--c-text);}
    .ad-chip.is-on{background:var(--c-navy);border-color:var(--c-navy);color:#fff;}
    .ad-chip b{font-weight:700;font-size:.92em;opacity:.8;font-variant-numeric:tabular-nums;}
    /* Danh sách tài khoản: lưới trên máy tính, thẻ xếp dọc trên điện thoại (không dùng bảng nên không bị ép cột) */
    .ac-list{display:flex;flex-direction:column;}
    .ac-head,.ac-row{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1.2fr) minmax(0,1fr) 92px;gap:12px;align-items:center;padding:12px 20px;}
    .ac-head{font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);background:var(--c-inset);border-bottom:1px solid var(--c-border);padding-top:9px;padding-bottom:9px;}
    .ac-row{border-bottom:1px solid var(--c-border);transition:background .1s;}
    .ac-row:last-child{border-bottom:0;}
    .ac-row:hover{background:var(--c-panel2);}
    .ac-row.is-off{opacity:.62;}
    .ac-id{display:flex;align-items:center;gap:12px;min-width:0;}
    .ac-av{flex:0 0 auto;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:calc(15px*var(--amg-fs));letter-spacing:.02em;}
    .ac-who{min-width:0;}
    .ac-name{font-weight:700;font-size:var(--fs-md);line-height:1.3;overflow-wrap:anywhere;}
    .ac-user{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;font-size:var(--fs-xs);color:var(--c-faint);}
    .ac-user .mes-mono{color:var(--c-copper);font-weight:600;}
    .ac-me{display:inline-block;padding:0 7px;border-radius:999px;background:var(--c-border);color:var(--c-dim);font-size:calc(11px*var(--amg-fs));font-weight:700;line-height:1.7;}
    .ac-role{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
    .ac-team{font-size:var(--fs-sm);color:var(--c-dim);overflow-wrap:anywhere;}
    .ac-team .ac-lbl{display:none;}
    .ac-act{display:flex;gap:6px;justify-content:flex-end;}
    .ac-act .mes-iconbtn{width:38px;height:38px;}
    /* Nhật ký: dòng lưới trên máy tính, thẻ trên điện thoại */
    .au-head,.au-row{display:grid;grid-template-columns:150px 150px 190px minmax(0,1fr);gap:12px;align-items:start;padding:11px 20px;}
    .au-head{font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);background:var(--c-inset);border-bottom:1px solid var(--c-border);align-items:center;}
    .au-row{border-bottom:1px solid var(--c-border);}
    .au-row:last-child{border-bottom:0;}
    .au-row:hover{background:var(--c-panel2);}
    .au-time{font-family:var(--font-mono);font-size:var(--fs-xs);color:var(--c-faint);white-space:nowrap;}
    .au-user{font-weight:700;overflow-wrap:anywhere;}
    .au-detail{color:var(--c-dim);overflow-wrap:anywhere;line-height:1.5;}
    .ad-filter{width:230px;min-height:40px;}
    .ad-legacy{padding:14px 16px;border-radius:16px;border:1px solid var(--c-amber);border-left-width:6px;}
    .ad-legacy-ok{padding:12px 16px;font-size:var(--fs-sm);color:var(--c-green);font-weight:600;}
    .ad-legacy h4{font-weight:800;margin:0 0 6px;font-size:var(--fs-md);}
    .ad-legacy p{margin:0 0 10px;font-size:var(--fs-sm);color:var(--c-dim);line-height:1.5;}
    .ad-legacy-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}
    /* Chọn vai trò trong biểu mẫu tài khoản */
    .rp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
    .rp-opt{display:flex;flex-direction:column;gap:3px;text-align:left;padding:10px 12px;border-radius:12px;border:1.5px solid var(--c-border2);background:var(--c-panel);color:var(--c-text);font-family:inherit;cursor:pointer;min-height:48px;transition:border-color .12s,background .12s;}
    .rp-opt b{font-size:var(--fs-sm);display:flex;align-items:center;gap:6px;}
    .rp-opt i{width:9px;height:9px;border-radius:50%;display:inline-block;}
    .rp-opt span{font-size:calc(11.5px*var(--amg-fs));color:var(--c-faint);line-height:1.35;}
    .rp-opt.is-on{border-color:var(--c-navy);background:var(--c-inset);box-shadow:0 0 0 3px rgba(11,42,74,.10);}
    .rp-help{margin-top:8px;padding:9px 12px;border-radius:10px;background:var(--c-inset);border:1px solid var(--c-border);font-size:var(--fs-xs);color:var(--c-dim);line-height:1.5;}
    .uf-lbl{font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);margin-bottom:5px;}
    .uf-hint{font-size:var(--fs-xs);color:var(--c-faint);margin-top:4px;line-height:1.45;}
    .uf-f{margin-bottom:14px;}
    .uf-pw{position:relative;}
    .uf-pw .mes-input{padding-right:44px;}
    .uf-eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:transparent;color:var(--c-faint);cursor:pointer;border-radius:8px;display:flex;align-items:center;justify-content:center;}
    .uf-lock{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--c-border2);background:var(--c-inset);font-size:var(--fs-sm);cursor:pointer;min-height:46px;}
    .uf-lock input{width:20px;height:20px;flex:0 0 auto;}
    .uf-err{color:var(--c-red);font-size:var(--fs-sm);margin-bottom:10px;white-space:pre-wrap;background:${COLORS.red}10;border:1px solid ${COLORS.red}33;padding:9px 12px;border-radius:10px;}
    .uf-foot{display:flex;gap:10px;}
    .uf-foot .mes-btn{flex:1;justify-content:center;min-height:44px;}
    /* ───── Điện thoại ───── */
    @media (max-width:860px){
      .ad-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px;}
      .ad-stat{padding:12px;gap:10px;align-items:flex-start;}
      .ad-ico{width:34px;height:34px;border-radius:10px;}
      .ad-stat-l{font-size:calc(10.5px*var(--amg-fs));letter-spacing:.04em;}
      .ad-stat-v{font-size:calc(17px*var(--amg-fs));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .ad-tabs{margin-bottom:12px;top:-1px;}
      .ad-tab{padding:8px 12px;}
      .ad-ph{padding:14px;gap:10px;}
      .ad-ph-t{flex:1 1 calc(100% - 52px);}
      .ad-ph-a{flex:1 1 100%;}
      .ad-ph-a .mes-btn,.ad-ph-a .mes-input{width:100%;justify-content:center;min-height:44px;}
      .ad-filter{width:100%;}
      .ad-toolbar{padding:10px 14px;}
      .ad-pb{padding:14px;}
      .ad-pb.ad-pb--flush{padding:0;}
      .ad-root .amg-brand-logo{display:none;}
      .ad-stat-s{white-space:normal;line-height:1.3;}
      .ac-row .ac-team.is-empty{display:none;}
      .ad-item{padding:12px 14px;}
      .ad-item-act{width:100%;}
      .ad-item-act .mes-btn{flex:1;justify-content:center;min-height:42px;}
      .ad-item-r{text-align:left;flex:1 1 100%;}
      .ad-kv{grid-template-columns:minmax(0,1fr);gap:12px;}
      .ac-head,.au-head{display:none;}
      .ac-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"id act" "role role" "team team";gap:8px 10px;padding:14px;}
      .ac-row .ac-id{grid-area:id;}
      .ac-row .ac-act{grid-area:act;align-self:start;}
      .ac-row .ac-role{grid-area:role;}
      .ac-row .ac-team{grid-area:team;display:flex;gap:6px;padding-top:8px;border-top:1px dashed var(--c-border);}
      .ac-team .ac-lbl{display:inline;color:var(--c-faint);}
      .ac-act .mes-iconbtn{width:42px;height:42px;}
      .au-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"type time" "detail detail" "user user";gap:6px 10px;padding:12px 14px;}
      .au-row>:nth-child(1){grid-area:time;text-align:right;}
      .au-row>:nth-child(2){grid-area:user;font-size:var(--fs-xs);color:var(--c-faint);}
      .au-row>:nth-child(2)::before{content:"Bởi ";font-weight:500;}
      .au-row>:nth-child(3){grid-area:type;}
      .au-row>:nth-child(4){grid-area:detail;}
      .ad-legacy{padding:12px 14px;}
      .ad-legacy .mes-btn{width:100%;justify-content:center;min-height:44px;}
      .mes-mobile-modal-backdrop .mes-input,.mes-mobile-modal-backdrop select{font-size:16px;min-height:44px;}
    }
    @media (max-width:380px){.ad-stat-v{font-size:calc(15px*var(--amg-fs));}.rp-grid{grid-template-columns:minmax(0,1fr);}}
    @media (min-width:861px) and (max-width:1100px){.ad-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}

    /* v54 — bảng Kế hoạch sản xuất: cột rõ ràng, chữ tự xuống dòng, không cắt/chồng chữ */
    .pl-hdr,.pl-row{display:grid;grid-template-columns:var(--pl-cols);column-gap:10px;}
    .pl-hdr{align-items:center;padding:11px 16px 11px 19px;background:var(--c-inset);border-bottom:1px solid var(--c-border2);font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-dim);position:sticky;top:0;z-index:3;border-radius:var(--r-lg) var(--r-lg) 0 0;}
    .pl-hdr>div{min-width:0;overflow-wrap:anywhere;line-height:1.25;}
    .pl-row{align-items:center;padding:14px 16px;border-bottom:1px solid var(--c-border);border-left:4px solid transparent;cursor:pointer;transition:background .12s ease;font-size:var(--fs-md);}
    .pl-row:nth-child(even){background:color-mix(in srgb,var(--c-inset) 38%,transparent);}
    .pl-row:hover{background:var(--c-panel2);}
    .pl-cell{min-width:0;overflow-wrap:anywhere;word-break:normal;line-height:1.4;}
    .pl-main{font-weight:800;font-size:var(--fs-md);color:var(--c-text);line-height:1.3;}
    .pl-spec{font-size:var(--fs-sm);font-weight:600;color:var(--c-dim);margin-top:2px;line-height:1.35;}
    .pl-sub{font-size:var(--fs-xs);font-weight:500;color:var(--c-faint);line-height:1.4;}
    .pl-num{font-variant-numeric:tabular-nums;}
    .pl-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;}
    .pl-tags:empty{display:none;}
    .pl-tag{display:inline-block;padding:1px 8px;border-radius:var(--r-sm);font-size:var(--fs-xs);font-weight:700;background:var(--c-inset);border:1px solid var(--c-border);color:var(--c-dim);white-space:nowrap;}
    .pl-act{display:flex;flex-direction:column;gap:6px;align-items:stretch;}
    .pl-act .mes-btn,.pl-act button{width:100%;justify-content:center;text-align:center;white-space:normal;line-height:1.25;}
    .pl-hdr,.pl-row{min-width:0;}
    .pl-cell[data-col="due"]{white-space:nowrap;overflow-wrap:normal;}
    .pl-cell[data-col="status"]{display:flex;flex-direction:column;align-items:flex-start;gap:5px;}
    .pl-cell .amg-pill{max-width:100%;white-space:normal;align-items:flex-start;gap:6px;padding:3px 10px 3px 9px;border-radius:12px;line-height:1.35;text-align:left;overflow-wrap:break-word;}
    .pl-cell .amg-pill::before{flex:0 0 auto;margin-top:.42em;width:6px;height:6px;}
    .pl-hdr>div:last-child{text-align:center !important;}
    .pl-act .mes-btn,.pl-act button{padding-left:8px;padding-right:8px;font-size:var(--fs-sm);min-height:32px;}
    /* v94 — dòng kế hoạch thấp: máy phụ trách trải ngang, nút thao tác xếp 2 cột */
    .pl-hdr,.pl-row:not(.pl-row--card){column-gap:8px;}
    .pl-row:not(.pl-row--card){align-items:start;row-gap:8px;padding-top:10px;padding-bottom:10px;}
    .pl-flow{display:flex;flex-direction:column;gap:7px;min-width:0;}
    .pl-prog{min-width:0;}
    .pl-prog-line{display:flex;align-items:center;gap:8px;font-size:var(--fs-sm);}
    .pl-prog-bar{flex:1;min-width:40px;}
    .pl-delivery{display:flex;flex-direction:column;align-items:flex-start;gap:6px;}
    .pl-machines{grid-column:2/-1;display:flex;flex-wrap:wrap;align-items:center;gap:5px 10px;min-width:0;padding:6px 10px;border-radius:var(--r-md);background:color-mix(in srgb,var(--c-inset) 70%,transparent);border:1px solid var(--c-border);}
    .pl-machines--empty{background:transparent;border:0;padding-top:0;padding-bottom:0;font-size:var(--fs-xs);}
    .pl-machines-l{display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);}
    .pl-count{min-width:20px;padding:0 6px;border-radius:999px;background:var(--c-panel);border:1px solid var(--c-border2);text-align:center;color:var(--c-text);}
    .pl-chips{display:flex;flex-wrap:wrap;gap:4px;min-width:0;}
    .pl-machines .amg-pill{white-space:nowrap;padding:1px 8px;border-radius:999px;align-items:center;}
    .pl-machines .amg-pill::before{display:none;}
    .pl-who{min-width:0;overflow-wrap:anywhere;}
    .pl-row:not(.pl-row--card) .pl-act{flex-direction:row;flex-wrap:wrap;gap:5px;}
    .pl-row:not(.pl-row--card) .pl-act button{width:auto;flex:1 1 calc(50% - 3px);min-width:0;min-height:30px;padding-left:3px;padding-right:3px;font-size:var(--fs-xs);}
    .pl-row:not(.pl-row--card) .pl-act button[data-testid^="stage-confirm-row-"]{flex-basis:100%;}
    .cust-box{position:relative;}
    .cust-list{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:60;margin:0;padding:4px;list-style:none;max-height:260px;overflow-y:auto;background:var(--c-panel);border:1px solid var(--c-border2);border-radius:var(--r-md);box-shadow:var(--sh-lg,0 10px 28px rgba(0,0,0,.22));}
    .cust-head{padding:5px 9px 3px;font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint);}
    .cust-opt{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:var(--r-sm);cursor:pointer;font-size:var(--fs-md);color:var(--c-text);}
    .cust-opt.is-hi{background:var(--c-panel2);outline:1px solid var(--c-border2);}
    .cust-name{font-weight:700;min-width:0;overflow-wrap:anywhere;}
    .cust-cnt{flex:0 0 auto;font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);}
    .cust-new{margin-top:4px;font-size:var(--fs-xs);color:var(--c-blue);font-weight:600;}
    .pl-stt{text-align:center;font-weight:800;color:var(--c-faint);font-size:var(--fs-sm);}
    .pl-stt-badge{flex:0 0 auto;min-width:26px;height:26px;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--r-sm);background:var(--c-inset);border:1px solid var(--c-border);font-size:var(--fs-xs);font-weight:800;color:var(--c-dim);}
    .pl-specval{font-size:var(--fs-sm);font-weight:700;color:var(--c-text);line-height:1.4;}
    .pl-row--card{display:flex;flex-direction:column;align-items:stretch;gap:10px;padding:14px 16px;}
    .pl-card-top{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;}
    .pl-card-st{display:flex;flex-direction:column;gap:6px;align-items:flex-end;text-align:right;}
    .pl-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 18px;}
    .pl-row--card .pl-act{flex-direction:row;flex-wrap:wrap;justify-content:flex-end;}
    .pl-row--card .pl-act button{width:auto;}
    .amg-kv-l{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint);line-height:1.25;}
    .amg-kv-v{font-size:var(--fs-md);font-weight:600;color:var(--c-text);overflow-wrap:anywhere;}
    .amg-kpi{padding:12px 14px;text-align:left;min-width:0;border-radius:var(--r-lg);background:var(--c-panel);border:1px solid var(--c-border);border-left-width:4px;box-shadow:var(--sh-sm);transition:box-shadow .15s ease,border-color .15s ease,background .15s ease;font-family:inherit;color:inherit;}
    button.amg-kpi{cursor:pointer;}
    button.amg-kpi:hover{box-shadow:var(--sh-md);}
    .amg-kpi--on{box-shadow:0 0 0 2px var(--amg-kpi-c) inset;}
    .amg-pager{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--c-border);background:var(--c-inset);border-radius:0 0 var(--r-lg) var(--r-lg);}
    .amg-pg{min-width:32px;height:32px;padding:0 9px;border-radius:var(--r-sm);border:1px solid var(--c-border2);background:var(--c-panel);color:var(--c-text);font-weight:600;font-size:var(--fs-sm);cursor:pointer;}
    .amg-pg:hover:not(:disabled){background:var(--c-panel2);}
    .amg-pg:disabled{opacity:.4;cursor:not-allowed;}
    .amg-pg--on{background:var(--c-brand);border-color:var(--c-brand);color:#fff;}
    .amg-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 10px;border-radius:999px;font-size:var(--fs-xs);font-weight:700;white-space:nowrap;line-height:1.5;}
    .amg-pill::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;}
    .amg-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
    .amg-toolbar .mes-input{width:auto;min-width:0;}
    .amg-mcard{transition:border-color .2s ease,box-shadow .2s ease;}

    /* ═══════ v56 · TRUNG TÂM ĐIỀU HÀNH SẢN XUẤT (modules/plan/command_center.js) ═══════
       Bố cục viết bằng class (không dùng style="display:grid" nội tuyến) để quy tắc responsive của điện thoại bên dưới không ghi đè. */
    .cc-root{display:flex;flex-direction:column;gap:12px;min-width:0;}
    .cc-kpis{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;}
    @media (max-width:1280px){.cc-kpis{grid-template-columns:repeat(4,minmax(0,1fr));}}
    @media (max-width:640px){.cc-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}
    .cc-kpi{display:flex;flex-direction:column;gap:1px;text-align:left;padding:8px 12px;border-radius:var(--r-lg);background:var(--c-panel);border:1px solid var(--c-border);border-left:4px solid var(--cc-c);cursor:pointer;min-width:0;font-family:inherit;color:var(--c-text);box-shadow:var(--sh-sm);transition:box-shadow .15s ease;}
    .cc-kpi:hover{box-shadow:var(--sh-md);}
    .cc-kpi--on{box-shadow:0 0 0 2px var(--cc-c) inset;background:var(--c-panel2);}
    .cc-kpi-l{font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);line-height:1.25;}
    .cc-kpi-v{font-size:calc(26px*var(--amg-fs));font-weight:800;line-height:1.1;color:var(--cc-c);}
    .cc-kpi-s{font-size:calc(11.5px*var(--amg-fs));color:var(--c-faint);line-height:1.3;}
    .cc-alerts{padding:8px 12px;}
    .cc-alerts-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
    .cc-alert-chips{display:flex;gap:6px;flex-wrap:wrap;flex:1 1 auto;}
    .cc-achip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;border:1.5px solid var(--cc-c);background:transparent;color:var(--cc-c);font-weight:700;font-size:var(--fs-sm);cursor:pointer;font-family:inherit;}
    .cc-achip--on{background:var(--cc-c);color:#fff;}
    .cc-alert-list{display:flex;flex-direction:column;gap:4px;margin-top:8px;max-height:280px;overflow:auto;}
    .cc-alert{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;text-align:left;padding:7px 10px;border-radius:8px;border:1px solid var(--c-border);border-left:4px solid var(--cc-c);background:var(--c-inset);cursor:pointer;font-family:inherit;color:var(--c-text);font-size:var(--fs-sm);}
    .cc-alert:hover{background:var(--c-panel2);}
    .cc-alert-dot{width:8px;height:8px;border-radius:50%;background:var(--cc-c);flex:0 0 auto;align-self:center;}
    .cc-alert-t{font-weight:700;}
    .cc-alert-d{color:var(--c-dim);}
    .cc-sticky{position:sticky;top:0;z-index:30;background:var(--c-bg);padding:6px 0 8px;box-shadow:0 8px 8px -9px rgba(0,0,0,.45);}
    @media (max-width:860px){.cc-sticky{position:static;box-shadow:none;}}
    .cc-nav{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;}
    @media (min-width:1100px){.cc-nav{flex-wrap:wrap;overflow:visible;}}
    .cc-gbtn{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:6px 12px;border-radius:999px;border:2px solid var(--c-border2);background:var(--c-panel);color:var(--c-text);font-weight:700;font-size:var(--fs-md);cursor:pointer;scroll-snap-align:center;white-space:nowrap;font-family:inherit;}
    .cc-gbtn::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--cc-c);flex:0 0 auto;}
    .cc-gbtn:hover{border-color:var(--cc-c);}
    .cc-gbtn--on{background:var(--cc-c);border-color:var(--cc-c);color:#fff;box-shadow:var(--sh-sm);}
    .cc-gbtn--on::before{background:#fff;}
    .cc-gcount{font-size:.86em;padding:0 7px;border-radius:99px;background:rgba(127,127,127,.18);}
    .cc-gbtn--on .cc-gcount{background:rgba(255,255,255,.28);}
    .cc-grun{font-size:.8em;padding:0 6px;border-radius:99px;background:var(--c-green);color:#fff;}
    .cc-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;}
    .cc-search{position:relative;flex:1 1 300px;min-width:220px;}
    .cc-search .mes-input{width:100%;padding-left:34px;padding-right:32px;min-height:42px;}
    .cc-search > svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--c-faint);pointer-events:none;}
    .cc-search input::-webkit-search-cancel-button{display:none;}
    .cc-search-x{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:28px;height:28px;border:0;border-radius:50%;background:var(--c-panel2);color:var(--c-dim);font-size:18px;line-height:1;cursor:pointer;}
    .cc-seg{display:inline-flex;border:1.5px solid var(--c-border2);border-radius:10px;overflow:hidden;background:var(--c-panel);}
    .cc-seg button{min-height:40px;padding:6px 14px;border:0;background:transparent;color:var(--c-dim);font-weight:700;font-size:var(--fs-md);cursor:pointer;font-family:inherit;}
    .cc-seg button.on{background:var(--c-brand);color:#fff;}
    .cc-sorts{display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;}
    .cc-sort{border:1px solid var(--c-border);background:var(--c-panel);color:var(--c-dim);border-radius:8px;padding:5px 10px;font-weight:700;font-size:var(--fs-sm);cursor:pointer;font-family:inherit;}
    .cc-sort--on{border-color:var(--c-blue);color:var(--c-blue);}
    .cc-sort--h{border:0;background:transparent;padding:0;text-align:left;border-radius:0;}
    .cc-filters{display:flex;gap:6px;overflow-x:auto;margin-top:6px;padding-bottom:2px;}
    .cc-fbtn{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:4px 12px;border-radius:999px;border:1.5px solid var(--cc-c);background:var(--c-panel);color:var(--cc-c);font-weight:700;font-size:var(--fs-sm);cursor:pointer;font-family:inherit;}
    .cc-fbtn--on{background:var(--cc-c);color:#fff;}
    .cc-banner{padding:8px 12px;border-radius:10px;background:var(--c-panel2);border:1px solid var(--c-border2);font-weight:600;font-size:var(--fs-sm);color:var(--c-text);}
    .cc-sec-h{font-weight:800;font-size:var(--fs-lg);padding:4px 2px 6px;margin-bottom:8px;border-bottom:3px solid var(--c-border2);}
    .cc-section{margin-bottom:16px;}
    .cc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,268px),1fr));gap:10px;}
    .cc-tile{display:flex;flex-direction:column;min-width:0;border-radius:12px;overflow:hidden;background:var(--c-panel);border:2px solid var(--cc-c);box-shadow:var(--sh-sm);}
    .cc-tile[data-state="idle"]{border-width:1px;border-color:var(--c-border2);}
    .cc-tile-band{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;background:var(--cc-c);color:#fff;}
    .cc-tile-id{font-size:calc(17px*var(--amg-fs));font-weight:800;line-height:1.1;}
    .cc-tile-type{font-size:calc(11px*var(--amg-fs));opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .cc-tile-st{font-size:calc(11.5px*var(--amg-fs));font-weight:800;letter-spacing:.03em;text-align:right;flex:0 0 auto;}
    .cc-tile-body{padding:8px 10px;display:flex;flex-direction:column;gap:5px;flex:1 1 auto;}
    .cc-tile-top{display:flex;justify-content:space-between;align-items:center;gap:6px;}
    .cc-tile-cust{flex:1 1 auto;min-width:0;font-weight:800;font-size:calc(14.5px*var(--amg-fs));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;}
    .cc-link{background:none;border:0;padding:0;color:var(--c-text);cursor:pointer;font-family:inherit;text-decoration:underline dotted var(--c-faint);text-underline-offset:3px;}
    .cc-link:hover{color:var(--c-blue);}
    .cc-chip{display:inline-block;flex:0 0 auto;padding:1px 8px;border-radius:999px;border:1px solid;font-size:calc(11px*var(--amg-fs));font-weight:800;white-space:nowrap;}
    .cc-tile-spec{font-size:calc(12.5px*var(--amg-fs));color:var(--c-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .cc-tile-prod{font-family:inherit;color:var(--c-faint);}
    .cc-tile-empty{padding:12px 0;text-align:center;font-weight:700;color:var(--c-faint);font-size:calc(14px*var(--amg-fs));}
    .cc-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;}
    .cc-nl{display:block;font-size:calc(10.5px*var(--amg-fs));color:var(--c-faint);font-weight:700;}
    .cc-nums b{font-size:calc(13px*var(--amg-fs));font-weight:800;}
    .cc-bar{height:8px;border-radius:99px;background:var(--c-inset);border:1px solid var(--c-border);overflow:hidden;min-width:40px;}
    .cc-bar > div{height:100%;transition:width .4s ease;}
    .cc-tile-meta{display:flex;gap:4px 10px;flex-wrap:wrap;font-size:calc(11.5px*var(--amg-fs));color:var(--c-dim);}
    .cc-warn{font-size:calc(11.5px*var(--amg-fs));font-weight:700;color:var(--c-amber);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .cc-acts{display:flex;gap:5px;flex-wrap:wrap;padding:0 10px 9px;}
    .cc-hit{outline:3px solid var(--c-blue);outline-offset:2px;animation:ccHit 1.2s ease-in-out 4;}
    @keyframes ccHit{0%,100%{box-shadow:0 0 0 0 rgba(37,99,235,.55);}50%{box-shadow:0 0 0 8px rgba(37,99,235,0);}}
    .cc-rows{display:flex;flex-direction:column;border:1px solid var(--c-border);border-radius:var(--r-lg);overflow:hidden;background:var(--c-panel);}
    .cc-row{display:grid;grid-template-columns:minmax(92px,.8fr) minmax(112px,.9fr) minmax(150px,1.9fr) minmax(86px,.8fr) 78px 78px 78px minmax(96px,1fr) minmax(100px,1fr) minmax(130px,1.4fr);gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--c-border);border-left:4px solid var(--cc-c);font-size:var(--fs-sm);background:var(--c-panel);}
    .cc-row:nth-child(even){background:var(--c-inset);}
    .cc-row--h{position:sticky;top:0;font-weight:800;color:var(--c-dim);background:var(--c-panel2) !important;border-left-color:transparent;font-size:var(--fs-xs);border:1px solid var(--c-border);border-radius:var(--r-lg) var(--r-lg) 0 0;margin-bottom:-1px;}
    .cc-r-id b{font-size:var(--fs-md);}
    .cc-r-sub{font-size:calc(11.5px*var(--amg-fs));color:var(--c-faint);overflow-wrap:anywhere;}
    .cc-r-warn{font-size:calc(11.5px*var(--amg-fs));color:var(--c-amber);font-weight:700;}
    .cc-r-order{min-width:0;}
    .cc-r-order .cc-link{font-weight:800;text-align:left;overflow-wrap:anywhere;}
    .cc-r-num{text-align:right;}
    .cc-r-numh{text-align:right;}
    .cc-r-prog{display:flex;align-items:center;gap:6px;}
    .cc-r-acts{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;}
    .cc-rows .cc-hit{outline-offset:-3px;}
    .cc-orders{padding:10px 12px;border-radius:var(--r-lg);background:var(--c-panel);border:1px solid var(--c-border);}
    .cc-ocards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:10px;}
    .cc-ocard{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--c-inset);border:1px solid var(--c-border);border-left:5px solid var(--c-border2);min-width:0;}
    .cc-ocard-h{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;}
    .cc-ocard-t{font-weight:800;font-size:var(--fs-md);overflow-wrap:anywhere;}
    .cc-ocard-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px;}
    .cc-ocard-g b{font-size:var(--fs-sm);}
    .cc-ocard-m{display:flex;gap:5px;flex-wrap:wrap;}
    .cc-ocard-a{display:flex;gap:6px;flex-wrap:wrap;}
    .cc-mchip{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;border:1.5px solid var(--c-border2);background:var(--c-panel);color:var(--c-text);font-weight:800;font-size:var(--fs-sm);cursor:pointer;}
    .cc-mchip-s{font-family:inherit;font-weight:600;font-size:.82em;opacity:.85;}
    .cc-j-head{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px;font-size:var(--fs-sm);}
    .cc-journey{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:10px;}
    .cc-step{display:flex;flex-direction:column;gap:3px;padding:10px;border-radius:12px;background:var(--c-inset);border:1px solid var(--c-border);border-top:5px solid var(--c-border2);min-width:0;}
    .cc-step[data-state="running"]{background:var(--c-panel2);box-shadow:0 0 0 2px var(--cc-c) inset;}
    .cc-step[data-state="pending"]{opacity:.78;}
    .cc-step-h{display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap;}
    .cc-step-q{font-size:var(--fs-sm);font-weight:700;}
    .cc-step-m{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0;}
    @media (max-width:860px){
      .cc-row{grid-template-columns:minmax(0,1fr);}
      .cc-tile-id{font-size:calc(18px*var(--amg-fs));}
      .cc-acts .mes-btn{min-height:38px;}
      .cc-gbtn{min-height:44px;}
    }
    @media (prefers-reduced-motion: reduce){.cc-hit{animation:none !important;}}
    .amg-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px;padding:10px 12px;border-radius:var(--r-md);background:var(--c-inset);border:1px solid var(--c-border);}
    .amg-metrics--compact{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;padding:8px 10px;}
    .amg-metric-l{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint);line-height:1.25;}
    .amg-metric-l--tv{font-size:calc(14px*var(--amg-fs));color:#8EA3C2;}
    .amg-metric-v{font-size:var(--fs-md);font-weight:600;color:var(--c-text);overflow-wrap:anywhere;font-variant-numeric:tabular-nums;}
    .amg-metric-v--strong{font-weight:800;font-size:var(--fs-lg);}
    .amg-metric-v--tv{font-size:calc(22px*var(--amg-fs));color:#F1F6FF;}
    .amg-clockrow{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;padding:2px 0;}
    .amg-clock{font-size:calc(30px*var(--amg-fs));font-weight:800;line-height:1;letter-spacing:.02em;font-variant-numeric:tabular-nums;}
    .amg-clock--tv{font-size:calc(58px*var(--amg-fs));}
    .amg-clock-l{font-size:var(--fs-xs);font-weight:700;color:var(--c-faint);text-transform:uppercase;letter-spacing:.05em;}
    .amg-clock-l--tv{font-size:calc(15px*var(--amg-fs));color:#8EA3C2;}
    .amg-unit{display:inline-block;padding:0 6px;margin-left:4px;border-radius:var(--r-sm);font-size:.82em;font-weight:700;background:var(--c-inset);border:1px solid var(--c-border);color:var(--c-dim);}
    .amg-print-only{display:none;}
    .mes-flow-line{color:var(--c-faint);font-size:var(--fs-sm);}
    .pulse-dot{animation:mesPulse 1.6s ease-in-out infinite;}
    @keyframes mesPulse{0%,100%{opacity:1}50%{opacity:.4}}

    /* ═══════ DASHBOARD ĐIỀU HÀNH ═══════ */
    .dx{display:flex;flex-direction:column;gap:clamp(12px,1.1vw,20px);min-width:0;}
    .dx-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;}
    .dx-h1{font-size:var(--fs-2xl);font-weight:800;letter-spacing:-.02em;line-height:1.15;color:var(--c-text);}
    .dx-sub{font-size:var(--fs-sm);color:var(--c-dim);margin-top:3px;}
    .dx-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(clamp(150px,13vw,260px),1fr));gap:clamp(8px,.8vw,14px);}
    .dx-kpi{position:relative;display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:var(--r-lg);background:var(--c-panel);border:1px solid var(--c-border);box-shadow:var(--sh-sm);text-align:left;font-family:inherit;color:inherit;min-width:0;}
    button.dx-kpi{cursor:pointer;transition:box-shadow .15s ease,border-color .15s ease;}
    button.dx-kpi:hover{box-shadow:var(--sh-md);border-color:var(--c-border2);}
    .dx-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:8px;}
    .dx-kpi-l{font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-dim);line-height:1.25;}
    .dx-kpi-ic{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
    .dx-kpi-v{font-size:var(--fs-3xl);font-weight:800;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums;}
    .dx-kpi-s{font-size:var(--fs-xs);color:var(--c-faint);line-height:1.35;}
    .dx-grid{display:grid;gap:clamp(12px,1.1vw,20px);min-width:0;}
    .dx-grid--2{grid-template-columns:repeat(2,minmax(0,1fr));}
    .dx-grid--3{grid-template-columns:repeat(3,minmax(0,1fr));}
    .dx-grid--21{grid-template-columns:minmax(0,2fr) minmax(0,1fr);}
    .dx-grid--12{grid-template-columns:minmax(0,1fr) minmax(0,2fr);}
    @media (max-width:1280px){.dx-grid--3{grid-template-columns:repeat(2,minmax(0,1fr));}.dx-grid--21,.dx-grid--12{grid-template-columns:minmax(0,1fr);}}
    @media (max-width:860px){.dx-grid--2,.dx-grid--3,.dx-grid--21,.dx-grid--12{grid-template-columns:minmax(0,1fr);}}
    .dx-card{display:flex;flex-direction:column;min-width:0;padding:0;}
    .dx-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--c-border);flex-wrap:wrap;}
    .dx-card-t{display:flex;align-items:center;gap:8px;font-size:var(--fs-lg);font-weight:700;color:var(--c-text);min-width:0;}
    .dx-card-n{font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);}
    .dx-card-b{padding:14px 16px;min-width:0;}
    .dx-card-b--flush{padding:0;}
    /* Chất lượng & phế liệu (v65) */
    .qc-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--c-border);}
    .qc-bar--foot{border-bottom:0;border-top:1px solid var(--c-border);}
    .qc-filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;}
    .qc-filters .mes-input{width:auto;min-width:0;min-height:34px;padding:5px 10px;font-size:var(--fs-sm);}
    .qc-lbl{font-size:var(--fs-sm);font-weight:700;color:var(--c-text);}
    .qc-summary{font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);}
    .qc-seg{display:inline-flex;gap:2px;padding:3px;border-radius:10px;background:var(--c-panel2);border:1px solid var(--c-border);max-width:100%;overflow-x:auto;}
    .qc-seg button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--c-dim);font:inherit;font-size:var(--fs-sm);font-weight:600;padding:6px 14px;border-radius:8px;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease;}
    .qc-seg button:hover{color:var(--c-text);}
    .qc-seg button[aria-selected="true"]{background:var(--c-panel);color:var(--c-text);box-shadow:var(--sh-sm);}
    .qc-n{min-width:20px;padding:0 6px;border-radius:999px;background:var(--c-border);color:var(--c-dim);font-size:var(--fs-xs);font-weight:700;line-height:18px;text-align:center;}
    .qc-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);}
    .qc-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;}
    .qc-split{display:grid;grid-template-columns:minmax(260px,1fr) minmax(0,1.7fr);align-items:start;}
    .qc-chart{padding:14px 16px;min-width:0;border-right:1px solid var(--c-border);}
    .qc-sub{margin-bottom:8px;font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-dim);}
    .qc-chips{display:flex;gap:6px;flex-wrap:wrap;padding:12px 16px 4px;}
    .qc-table .r{text-align:right;}
    .qc-table th.r{text-align:right;}
    .qc-table tfoot td{font-weight:700;border-top:2px solid var(--c-border2);}
    .qc-row-sub td{background:var(--c-inset);font-weight:700;}
    .qc-rate{display:flex;align-items:center;gap:10px;min-width:150px;}
    .qc-pct{flex-shrink:0;width:58px;text-align:right;font-weight:700;font-size:var(--fs-sm);}
    @media (max-width:900px){.qc-split{grid-template-columns:1fr;}.qc-chart{border-right:0;border-bottom:1px solid var(--c-border);}}
    @media (max-width:560px){.qc-seg{display:flex;width:100%;}.qc-seg button{flex:1 1 0;justify-content:center;padding:6px 8px;}.qc-bar{padding:10px 12px;}}
    .dx-empty{padding:22px 16px;text-align:center;color:var(--c-faint);font-size:var(--fs-sm);line-height:1.5;}
    .dx-bar{height:8px;border-radius:99px;background:var(--c-panel2);overflow:hidden;border:1px solid var(--c-border);}
    .dx-bar>i{display:block;height:100%;border-radius:99px;transition:width .3s ease;}
    .dx-run{display:grid;gap:12px;align-items:center;padding:11px 16px;border-bottom:1px solid var(--c-border);grid-template-columns:minmax(150px,1.5fr) minmax(130px,1.3fr) minmax(110px,1fr) minmax(150px,1.3fr) minmax(110px,.9fr) minmax(120px,1fr);cursor:pointer;transition:background .12s ease;border-left:3px solid transparent;}
    .dx-run:hover{background:var(--c-panel2);}
    .dx-run-h{cursor:default;background:var(--c-inset);font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-dim);padding-top:9px;padding-bottom:9px;}
    .dx-run-h:hover{background:var(--c-inset);}
    @media (max-width:1180px){.dx-run{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;}.dx-run-h{display:none;}}
    .dx-run-c{min-width:0;font-size:var(--fs-sm);color:var(--c-dim);}
    .dx-run-c b,.dx-run-c strong{color:var(--c-text);font-weight:700;font-size:var(--fs-md);}
    .dx-run-c small{display:block;font-size:var(--fs-xs);color:var(--c-faint);}
    .dx-mach{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(190px,14vw,300px),1fr));gap:10px;padding:14px 16px;}
    .dx-mc{display:flex;flex-direction:column;gap:5px;padding:10px 12px;border-radius:var(--r-md);border:1px solid var(--c-border);background:var(--c-panel);cursor:pointer;text-align:left;font-family:inherit;color:inherit;min-width:0;border-left-width:4px;transition:box-shadow .12s ease,border-color .12s ease;}
    .dx-mc:hover{box-shadow:var(--sh-md);}
    .dx-mc-top{display:flex;justify-content:space-between;align-items:center;gap:8px;}
    .dx-mc-id{font-size:var(--fs-md);font-weight:800;}
    .dx-mc-l{font-size:var(--fs-xs);color:var(--c-faint);}
    .dx-mc-v{font-size:var(--fs-sm);color:var(--c-text);font-weight:600;overflow-wrap:anywhere;}
    .dx-alert{display:flex;gap:10px;align-items:flex-start;width:100%;padding:10px 16px;border:0;border-bottom:1px solid var(--c-border);background:transparent;text-align:left;cursor:pointer;color:var(--c-text);font-family:inherit;transition:background .12s ease;}
    .dx-alert:hover{background:var(--c-panel2);}
    .dx-alert-dot{width:9px;height:9px;border-radius:50%;margin-top:6px;flex-shrink:0;}
    .dx-alert-t{font-size:var(--fs-md);font-weight:700;line-height:1.35;}
    .dx-alert-d{font-size:var(--fs-sm);color:var(--c-dim);overflow-wrap:anywhere;}
    .dx-alert-go{margin-left:auto;flex-shrink:0;align-self:center;font-size:var(--fs-xs);font-weight:700;color:var(--c-blue);white-space:nowrap;}
    .dx-seg{display:inline-flex;border:1px solid var(--c-border2);border-radius:var(--r-md);overflow:hidden;background:var(--c-panel);}
    .dx-seg button{padding:7px 13px;font-size:var(--fs-sm);font-weight:600;border:0;cursor:pointer;background:transparent;color:var(--c-dim);font-family:inherit;}
    .dx-seg button:hover{background:var(--c-panel2);}
    .dx-seg button[aria-pressed="true"]{background:var(--c-navy);color:#fff;}
    .dx-list-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--c-border);font-size:var(--fs-sm);}
    .dx-list-row:last-child{border-bottom:0;}
    .dx-note{font-size:var(--fs-xs);color:var(--c-faint);line-height:1.45;}

    /* ═══════ TỔNG QUAN – TRUNG TÂM ĐIỀU HÀNH (v57) ═══════ */
    .ov-page{display:flex;flex-direction:column;gap:clamp(12px,1.1vw,20px);min-width:0;max-width:100%;}
    .ov-page *{min-width:0;box-sizing:border-box;}
    .ov-banner{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:clamp(14px,1.6vw,24px) clamp(16px,2vw,30px);border-radius:var(--r-xl);color:#fff;background:linear-gradient(115deg,#0B1F3F 0%,#14397A 55%,#1D5BB8 100%);box-shadow:var(--sh-md);}
    .ov-banner::before{content:"";position:absolute;inset:0;opacity:.18;background:repeating-linear-gradient(90deg,transparent 0 46px,rgba(255,255,255,.35) 46px 47px),repeating-linear-gradient(0deg,transparent 0 46px,rgba(255,255,255,.35) 46px 47px);-webkit-mask-image:linear-gradient(90deg,transparent,#000 70%);mask-image:linear-gradient(90deg,transparent,#000 70%);pointer-events:none;}
    .ov-banner::after{content:"";position:absolute;right:-40px;top:-60px;width:220px;height:220px;border-radius:50%;border:26px solid rgba(255,255,255,.07);pointer-events:none;}
    .ov-banner>*{position:relative;z-index:1;}
    .ov-banner-l{flex:1 1 320px;}
    .ov-greet{font-size:var(--fs-sm);font-weight:600;opacity:.85;letter-spacing:.02em;}
    .ov-hello{margin:2px 0 4px;font-size:clamp(22px,2.4vw,34px);font-weight:800;line-height:1.15;letter-spacing:-.02em;color:#fff;overflow-wrap:anywhere;}
    .ov-desc{font-size:var(--fs-md);opacity:.92;}
    .ov-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;}
    .ov-tag{padding:3px 11px;border-radius:99px;font-size:var(--fs-xs);font-weight:700;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);}
    .ov-banner-r{display:flex;flex-direction:column;align-items:flex-end;gap:10px;}
    .ov-clock{text-align:right;}
    .ov-clock-d{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:var(--fs-sm);opacity:.9;}
    .ov-clock-t{font-size:clamp(26px,3vw,42px);font-weight:800;letter-spacing:.02em;line-height:1.05;font-variant-numeric:tabular-nums;}
    .ov-banner-act{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end;}
    .ov-banner .mes-sync{background:rgba(255,255,255,.92) !important;}
    .ov-refresh{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:var(--r-md);border:1px solid rgba(255,255,255,.4);background:#2563EB;color:#fff;font-weight:700;font-size:var(--fs-sm);font-family:inherit;cursor:pointer;min-height:38px;}
    .ov-refresh:hover{background:#1D4ED8;}
    .ov-spin{animation:ovspin .8s linear infinite;}
    @keyframes ovspin{to{transform:rotate(360deg);}}
    .ov-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(8px,.8vw,14px);}
    @media (max-width:1280px){.ov-kpis{grid-template-columns:repeat(3,minmax(0,1fr));}}
    @media (max-width:640px){.ov-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}
    .ov-kpi{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:var(--r-lg);border:1px solid var(--c-border);border-top:3px solid var(--c-border);box-shadow:var(--sh-sm);text-align:left;font-family:inherit;color:var(--c-text);}
    button.ov-kpi{cursor:pointer;transition:box-shadow .15s ease,transform .15s ease;}
    button.ov-kpi:hover{box-shadow:var(--sh-md);transform:translateY(-1px);}
    .ov-kpi-top{display:flex;align-items:center;gap:10px;}
    .ov-kpi-ic{width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
    .ov-kpi-l{font-size:var(--fs-sm);font-weight:700;line-height:1.25;color:var(--c-text);}
    .ov-kpi-v{font-size:clamp(24px,2.3vw,34px);font-weight:800;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
    .ov-kpi-v small{font-size:.45em;font-weight:700;color:var(--c-dim);}
    .ov-kpi-v--empty{font-size:var(--fs-md);font-weight:700;color:var(--c-faint);letter-spacing:0;}
    .ov-kpi-s{font-size:var(--fs-xs);color:var(--c-dim);line-height:1.35;}
    .ov-delta{color:var(--c-green);}
    .ov-grid{display:grid;gap:clamp(12px,1.1vw,20px);align-items:start;}
    .ov-grid--stage{grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);align-items:stretch;}
    .ov-grid--stage>.ov-card{height:100%;}
    .ov-grid--stage>.ov-card>.ov-card-b{flex:1 1 auto;display:flex;flex-direction:column;min-height:0;}
    .ov-grid--stage .ov-card-h{min-height:52px;}
    .ov-grid--stage .ov-stbl{flex:1 1 auto;}
    .ov-grid--stage .ov-stbl>button.ov-strow{flex:1 1 0;min-height:48px;}
    .ov-grid--stage .ov-stbl>.ov-legend{margin-top:auto;border-top:1px solid var(--c-border);}
    .ov-mwrap{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;}
    .ov-msum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(120px,1.3fr);gap:0;border-bottom:1px solid var(--c-border);background:var(--c-inset);}
    .ov-msum-i{display:flex;flex-direction:column;gap:3px;padding:10px 14px;border-right:1px solid var(--c-border);justify-content:center;}
    .ov-msum-i:last-child{border-right:0;}
    .ov-msum-l{font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);text-transform:uppercase;letter-spacing:.04em;}
    .ov-msum-v{font-size:clamp(18px,1.6vw,24px);font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;}
    @media (max-width:760px){.ov-msum{grid-template-columns:repeat(2,minmax(0,1fr));}.ov-msum-i{border-bottom:1px solid var(--c-border);}}
    .ov-grid--2{grid-template-columns:repeat(2,minmax(0,1fr));}
    @media (max-width:1280px){.ov-grid--stage,.ov-grid--2{grid-template-columns:minmax(0,1fr);}}
    .ov-card{display:flex;flex-direction:column;padding:0;overflow:hidden;}
    .ov-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:var(--c-navy);color:#fff;flex-wrap:wrap;}
    .ov-card-t{display:flex;align-items:center;gap:8px;font-size:var(--fs-lg);font-weight:700;min-width:0;flex-wrap:wrap;}
    .ov-card-n{font-size:var(--fs-xs);font-weight:600;opacity:.75;}
    .ov-card-a{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
    .ov-card-b{padding:14px;}
    .ov-card-b--flush{padding:0;}
    .ov-fold{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;cursor:pointer;}
    .ov-fold:hover{background:rgba(255,255,255,.22);}
    .ov-link{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--c-blue);font-weight:700;font-size:var(--fs-xs);cursor:pointer;font-family:inherit;padding:4px 2px;}
    .ov-card-h .ov-link{color:#fff;}
    .ov-link:hover{text-decoration:underline;}
    .ov-empty{padding:22px 16px;text-align:center;color:var(--c-faint);font-size:var(--fs-sm);line-height:1.5;}
    .ov-hint,.ov-note{font-size:var(--fs-xs);color:var(--c-faint);line-height:1.45;padding:8px 14px;}
    .ov-note--lock{display:flex;align-items:center;gap:8px;border:1px dashed var(--c-border2);border-radius:var(--r-md);color:var(--c-dim);}
    .ov-muted{color:var(--c-faint);font-size:var(--fs-xs);}
    .ov-ok{color:var(--c-green);font-weight:700;} .ov-wait{color:var(--c-blue);font-weight:700;} .ov-stop{color:var(--c-red);font-weight:700;}
    .ov-dot{display:inline-block;width:9px;height:9px;border-radius:50%;flex-shrink:0;}
    .ov-pbar{height:8px;border-radius:99px;background:var(--c-panel2);overflow:hidden;border:1px solid var(--c-border);width:100%;}
    .ov-pbar--thin{height:6px;}
    .ov-pbar>i{display:block;height:100%;border-radius:99px;transition:width .3s ease;}
    .ov-chip{display:inline-block;padding:2px 9px;border-radius:99px;font-size:var(--fs-xs);font-weight:700;border:1px solid var(--c-border2);white-space:normal;line-height:1.35;}
    .ov-chip--red{color:var(--c-red);background:${COLORS.red}1A;border-color:${COLORS.red}55;} .ov-chip--amber{color:var(--c-amber);background:${COLORS.amber}1A;border-color:${COLORS.amber}55;}
    .ov-pill{padding:6px 12px;border-radius:99px;border:1px solid var(--c-border2);background:var(--c-panel);color:var(--c-dim);font-size:var(--fs-xs);font-weight:700;cursor:pointer;font-family:inherit;min-height:32px;}
    .ov-pill:hover{background:var(--c-panel2);} .ov-pill[aria-pressed="true"]{background:var(--c-navy);color:#fff;border-color:var(--c-navy);}
    .ov-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 7px;border-radius:99px;color:#fff;font-size:var(--fs-xs);font-weight:800;}
    .ov-stbl{display:flex;flex-direction:column;overflow-x:auto;overscroll-behavior-x:contain;}
    .ov-stbl>.ov-strow{min-width:640px;}
    .ov-stbl>.ov-legend{min-width:0;position:sticky;left:0;}
    .ov-strow>div{min-width:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;}
    .ov-strow{display:grid;grid-template-columns:minmax(104px,1.25fr) minmax(40px,.45fr) minmax(40px,.45fr) minmax(46px,.55fr) repeat(3,minmax(66px,1fr)) minmax(88px,1.1fr);gap:6px;align-items:center;padding:9px 14px;border:0;border-bottom:1px solid var(--c-border);background:transparent;text-align:left;font-family:inherit;color:var(--c-text);font-size:var(--fs-sm);width:100%;}
    button.ov-strow{cursor:pointer;} button.ov-strow:hover{background:var(--c-panel2);}
    .ov-strow--h{background:var(--c-inset);font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);text-transform:uppercase;letter-spacing:.04em;}
    .ov-strow--late{box-shadow:inset 4px 0 0 var(--c-red);} .ov-strow--warn{box-shadow:inset 4px 0 0 var(--c-amber);}
    .ov-st-name{display:flex;align-items:center;gap:7px;flex-wrap:wrap;}
    .ov-st-pct{display:flex;flex-direction:column;gap:3px;} .ov-pct{font-weight:800;font-variant-numeric:tabular-nums;}
    .ov-unit-line{white-space:nowrap;}
    .ov-legend,.ov-lg2{display:flex;flex-wrap:wrap;gap:6px 14px;padding:8px 14px;font-size:var(--fs-xs);color:var(--c-faint);}
    .ov-legend i,.ov-lg2 i,.ov-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:middle;}
    @media (max-width:1180px){
      .ov-strow--h,.ov-orow--h{display:none;}
      .ov-strow,.ov-orow{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px;}
      .ov-stbl>.ov-strow{min-width:0;}
      .ov-strow>div[data-l]::before,.ov-orow>div[data-l]::before{content:attr(data-l);display:block;font-size:var(--fs-xs);color:var(--c-faint);font-weight:600;}
      .ov-st-name,.ov-o-name,.ov-st-pct,.ov-o-pct{grid-column:1/-1;}
    }
    .ov-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;padding:12px;flex:1 1 auto;align-content:stretch;}
    @media (max-width:520px){.ov-mgrid{grid-template-columns:minmax(0,1fr);}}
    .ov-mg{display:flex;flex-wrap:nowrap;align-items:center;min-height:64px;justify-content:space-between;gap:6px;padding:10px 10px 10px 12px;border-radius:var(--r-md);border:1px solid var(--c-border);border-left:5px solid var(--c-border2);background:var(--c-panel);text-align:left;font-family:inherit;color:var(--c-text);cursor:pointer;}
    .ov-mg:hover{box-shadow:var(--sh-md);} .ov-mg--on{outline:2px solid var(--c-blue);} .ov-mg--warn{background:${COLORS.amber}0D;}
    .ov-mg-n{font-weight:800;font-size:var(--fs-md);} .ov-mg-c{font-size:var(--fs-sm);color:var(--c-dim);} .ov-mg-c b{font-size:var(--fs-lg);color:var(--c-text);}
    .ov-mg-s{display:flex;flex-wrap:wrap;gap:2px 7px;font-size:var(--fs-xs);margin-top:3px;}
    .ov-mg-main{flex:1 1 auto;min-width:0;}
    .ov-mg-flag{margin-top:3px;font-size:var(--fs-xs);font-weight:700;color:var(--c-amber);}
    .ov-ring{flex-shrink:0;}
    .ov-mdetail{border-top:1px solid var(--c-border);padding:12px;background:var(--c-inset);}
    .ov-mdetail-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;}
    .ov-mdetail-f{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
    .ov-mlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:340px;overflow-y:auto;overscroll-behavior:contain;}
    .ov-mi{display:flex;flex-direction:column;gap:2px;padding:7px 9px;border-radius:var(--r-md);border:1px solid var(--c-border);border-left:4px solid var(--c-border2);background:var(--c-panel);text-align:left;font-family:inherit;color:var(--c-text);cursor:pointer;font-size:var(--fs-xs);}
    .ov-mi:hover{box-shadow:var(--sh-md);} .ov-mi-t{display:flex;justify-content:space-between;gap:6px;} .ov-mi-d{color:var(--c-dim);overflow-wrap:anywhere;}
    .ov-otabs,.ov-ofilters{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px;border-bottom:1px solid var(--c-border);align-items:center;}
    .ov-otab{padding:6px 12px;border-radius:99px;border:1px solid var(--c-border2);background:var(--c-panel);color:var(--c-dim);font-size:var(--fs-sm);font-weight:700;cursor:pointer;font-family:inherit;}
    .ov-search{display:flex;align-items:center;gap:6px;flex:1 1 220px;} .ov-search input{flex:1;min-width:0;}
    .ov-ofilters select{width:auto;max-width:100%;}
    .ov-otbl{display:flex;flex-direction:column;}
    .ov-orow{display:grid;grid-template-columns:minmax(150px,1.6fr) .9fr .9fr .9fr .9fr .8fr .9fr 1fr minmax(100px,1fr);gap:8px;align-items:center;padding:9px 14px;border:0;border-bottom:1px solid var(--c-border);background:transparent;text-align:left;font-family:inherit;color:var(--c-text);font-size:var(--fs-sm);width:100%;}
    button.ov-orow{cursor:pointer;} button.ov-orow:hover{background:var(--c-panel2);}
    .ov-orow--h{background:var(--c-inset);font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);text-transform:uppercase;letter-spacing:.04em;}
    .ov-th{border:0;background:transparent;color:inherit;font:inherit;text-transform:inherit;letter-spacing:inherit;cursor:pointer;padding:0;text-align:left;}
    .ov-o-name b{display:block;overflow-wrap:anywhere;} .ov-o-name small,.ov-orow small{display:block;color:var(--c-faint);font-size:var(--fs-xs);overflow-wrap:anywhere;}
    .ov-o-pct{display:flex;flex-direction:column;gap:3px;}
    .ov-more{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;flex-wrap:wrap;}
    .ov-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
    .ov-card-h .dx-seg{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.3);} .ov-card-h .dx-seg button{color:#fff;} .ov-card-h .dx-seg button:hover{background:rgba(255,255,255,.2);} .ov-card-h .dx-seg button[aria-pressed="true"]{background:#fff;color:var(--c-navy);}
    .ov-range{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;padding:10px 14px;border-bottom:1px solid var(--c-border);} .ov-range label{display:flex;flex-direction:column;gap:3px;font-size:var(--fs-xs);color:var(--c-dim);font-weight:600;}
    .ov-perf{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(10px,1vw,16px);padding:14px;}
    .ov-pc{border:1px solid var(--c-border);border-radius:var(--r-md);padding:12px;background:var(--c-panel);display:flex;flex-direction:column;gap:8px;} .ov-pc--wide{grid-column:span 2;}
    .ov-pc-t{font-weight:700;font-size:var(--fs-md);} .ov-pc-t small{font-weight:500;color:var(--c-faint);font-size:var(--fs-xs);}
    @media (max-width:1280px){.ov-perf{grid-template-columns:repeat(2,minmax(0,1fr));}}
    @media (max-width:860px){.ov-perf{grid-template-columns:minmax(0,1fr);}.ov-pc--wide{grid-column:auto;}}
    .ov-chart{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;min-height:200px;}
    .ov-chart-y{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end;font-size:var(--fs-xs);color:var(--c-faint);padding-bottom:34px;font-variant-numeric:tabular-nums;position:relative;} .ov-chart-y em{position:absolute;top:-16px;right:0;font-style:normal;font-weight:700;}
    .ov-chart-plot{position:relative;display:flex;flex-direction:column;} .ov-chart-grid{position:absolute;inset:0 0 34px 0;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;} .ov-chart-grid i{border-top:1px dashed var(--c-border);height:0;}
    .ov-bars{position:relative;display:grid;gap:4px;flex:1;align-items:end;}
    .ov-bcol{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-height:200px;}
    .ov-btrack{width:100%;max-width:38px;flex:1;display:flex;align-items:flex-end;min-height:150px;} .ov-btrack i{display:block;width:100%;border-radius:4px 4px 0 0;}
    .ov-bv{font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);min-height:16px;} .ov-bl{font-size:var(--fs-xs);color:var(--c-dim);min-height:15px;} .ov-bs{font-size:10px;color:var(--c-faint);min-height:13px;}
    .ov-hbars{display:flex;flex-direction:column;gap:9px;} .ov-hb{display:grid;grid-template-columns:minmax(80px,.7fr) minmax(0,2fr);gap:8px;align-items:center;font-size:var(--fs-sm);} .ov-hb-l{display:flex;align-items:center;gap:6px;}
    .ov-hb-bars{display:flex;flex-direction:column;gap:3px;} .ov-hb-row{display:flex;align-items:center;gap:6px;} .ov-hb-t{flex:1;height:9px;background:var(--c-panel2);border-radius:99px;overflow:hidden;} .ov-hb-t i{display:block;height:100%;border-radius:99px;} .ov-hb-row span{font-size:var(--fs-xs);font-variant-numeric:tabular-nums;min-width:56px;text-align:right;color:var(--c-dim);}
    .ov-donutbox{display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;} .ov-donut{flex-shrink:0;max-width:100%;}
    .ov-lg{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px;font-size:var(--fs-xs);flex:1 1 150px;} .ov-lg li{display:flex;align-items:center;gap:4px;} .ov-lg li span{flex:1;} .ov-lg li b{font-variant-numeric:tabular-nums;}
    .ov-alist{display:flex;flex-direction:column;max-height:min(60vh,560px);overflow-y:auto;overscroll-behavior:contain;}
    .ov-alert{display:flex;gap:10px;align-items:flex-start;width:100%;padding:10px 14px;border:0;border-bottom:1px solid var(--c-border);background:transparent;text-align:left;font-family:inherit;color:var(--c-text);} button.ov-alert{cursor:pointer;} button.ov-alert:hover{background:var(--c-panel2);}
    .ov-adot{width:9px;height:9px;border-radius:50%;margin-top:6px;flex-shrink:0;} .ov-abody{display:flex;flex-direction:column;gap:2px;flex:1;} .ov-at{font-weight:700;font-size:var(--fs-md);line-height:1.35;overflow-wrap:anywhere;} .ov-ad{font-size:var(--fs-sm);color:var(--c-dim);overflow-wrap:anywhere;} .ov-am{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:2px;}
    .ov-ago{flex-shrink:0;font-size:var(--fs-xs);font-weight:700;color:var(--c-blue);align-self:center;white-space:nowrap;}
    .ov-foot{display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:var(--r-md);border:1px solid ${COLORS.green}55;background:${COLORS.green}12;font-size:var(--fs-sm);color:var(--c-dim);}
    @media (max-width:560px){.ov-banner-r{align-items:flex-start;width:100%;}.ov-clock{text-align:left;}.ov-clock-d{justify-content:flex-start;}.ov-banner-act{justify-content:flex-start;}.ov-mgrid{grid-template-columns:minmax(0,1fr);}.ov-kpi-v{font-size:24px;}}
    @media (prefers-reduced-motion: reduce){.ov-spin{animation:none;}button.ov-kpi{transition:none;}}

    /* ═══════ IN ẤN ═══════ */
    @media print{
      html,body{height:auto !important;overflow:visible !important;background:#fff !important;color:#000 !important;}
      .mes-app-shell,.mes-main,.mes-content-scroll{display:block !important;height:auto !important;overflow:visible !important;}
      .mes-sidebar,.mes-topbar,.mes-no-print,.mes-sidebar-overlay{display:none !important;}
      .mes-card{box-shadow:none !important;}
      .amg-print-only{display:block !important;}
    }
    @media (prefers-reduced-motion: reduce){.pulse-dot{animation:none !important;} .mes-page,.mes-fade-in{animation:none !important;} *{transition:none !important;}}

    /* ═══════ RESPONSIVE / MOBILE (≤860px) ═══════ */
    .mes-hamburger-btn{display:none;}
    .mes-sidebar-close{display:none;}
    .mes-sidebar-overlay{display:none;}
    @media (max-width: 860px){
      .mes-topbar-shift{display:none !important;}
      .mes-login-shell{background:linear-gradient(160deg,#0A2A52,#1a3d6e) !important;align-items:flex-start !important;overflow-y:auto !important;height:auto !important;min-height:100vh !important;padding:28px 16px !important;}
      .mes-login-blur-bg,.mes-login-vignette{display:none !important;}
      .mes-login-hero{width:100% !important;max-width:440px !important;aspect-ratio:auto !important;background-image:none !important;box-shadow:none !important;margin:0 auto !important;position:static !important;}
      .mes-login-card{position:static !important;left:auto !important;top:auto !important;width:100% !important;height:auto !important;max-height:none !important;border-radius:18px !important;}
      /* Sidebar thành ngăn kéo trượt từ trái */
      .mes-sidebar,.mes-sidebar--collapsed{position:fixed;left:0;top:0;bottom:0;width:272px;max-width:84vw;flex-basis:auto;height:100dvh;z-index:300;transform:translateX(-100%);transition:transform .2s ease;box-shadow:2px 0 24px rgba(0,0,0,.5);}
      .mes-sidebar--open{transform:translateX(0);}
      .mes-sidebar--collapsed .mes-sb-brand{display:block;}
      .mes-sidebar--collapsed .mes-nav-item{justify-content:flex-start;padding:9px 12px;}
      .mes-sidebar--collapsed .mes-nav-item span{display:inline;}
      .mes-sidebar--collapsed .mes-sb-title{height:auto;margin:0;background:none;font-size:var(--fs-xs);padding:0 12px 6px;}
      .mes-sb-tip{display:none;}
      .mes-sidebar-close{display:flex !important;margin-left:auto;}
      .mes-sb-collapse{display:none !important;}
      .mes-sidebar-overlay{display:block;position:fixed;inset:0;background:rgba(3,5,8,.6);z-index:290;animation:mesFadeIn .18s ease;}
      .mes-hamburger-btn{display:flex !important;}
      .mes-content-wrap{padding:12px !important;}
      .mes-topbar{padding:0 12px !important;}
      .mes-topbar-user,.mes-topbar-divider{display:none !important;}
      .mes-collapse-btn{display:none !important;}
      .mes-topbar-crumb small{display:none;}
      .mes-topbar-crumb{max-width:30vw;}
      .mes-topbar{gap:8px !important;}
      .mes-topbar-right{gap:6px !important;}
      .mes-clock-time{font-size:var(--fs-md);}
      .mes-topbar-right .mes-iconbtn[aria-label^="Đổi giao diện"]{display:none;}
      .mes-card{border-radius:12px;}
      .mes-table{font-size:var(--fs-sm);}
      .mes-table th,.mes-table td{padding:8px 8px;}
      .mes-scroll-x{overflow-x:auto;overflow-y:visible;-webkit-overflow-scrolling:touch;}
      .mes-content-scroll div[style*="display: flex"]:not(.mes-sb-nav){flex-wrap:wrap;}
      .mes-content-scroll div[style*="display: grid"]{grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr)) !important;}
      .mes-content-scroll *{min-width:0;}
      .mes-content-scroll button,.mes-content-scroll select,.mes-content-scroll input{max-width:100%;}
      .mes-mobile-modal-backdrop{padding:8px !important;align-items:flex-end !important;}
      .mes-mobile-modal-backdrop > div{max-height:94vh !important;border-radius:16px 16px 0 0 !important;}
    }
    @media (min-width: 861px){
      .mes-sidebar-close{display:none !important;}
    }
    /* Màn hình nhỏ cỡ tablet ngang: vẫn hiển thị đủ cột, bảng cho phép cuộn ngang an toàn thay vì cắt cột */
    @media (min-width:861px) and (max-width:1100px){
      .mes-scroll-x{overflow-x:auto;}
    }

    /* ═══════ v69 · TRUNG TÂM CẬP NHẬT + NHẬN DIỆN AOMAGA ═══════ */
    .amg-brand-logo{display:inline-flex;flex:0 0 auto;max-width:100%;background:#fff;border-radius:10px;padding:4px 8px;box-shadow:0 1px 4px rgba(0,0,0,.2);overflow:hidden;}
    .amg-brand-logo img{height:100%;width:auto;max-width:100%;object-fit:contain;display:block;user-select:none;}
    .uc-root{display:flex;flex-direction:column;gap:16px;min-width:0;}
    .uc-root>.mes-card{margin:0 !important;}
    .uc-hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:clamp(14px,2vw,24px);border-radius:var(--r-xl);color:#fff;background:linear-gradient(115deg,#0B1F3F 0%,#14397A 55%,#1D5BB8 100%);box-shadow:var(--sh-md);}
    .uc-hero::after{content:"";position:absolute;right:-40px;top:-70px;width:220px;height:220px;border-radius:50%;border:26px solid rgba(255,255,255,.07);pointer-events:none;}
    .uc-hero>*{position:relative;z-index:1;}
    .uc-hero-l{display:flex;align-items:center;gap:16px;min-width:0;flex:1 1 340px;}
    .uc-hero-t{min-width:0;}
    .uc-eyebrow{font-size:var(--fs-xs);font-weight:700;letter-spacing:.1em;opacity:.8;}
    .uc-hero h2{font-size:clamp(20px,2.4vw,30px);font-weight:800;letter-spacing:.02em;line-height:1.15;margin:2px 0 8px;color:#fff;overflow-wrap:anywhere;}
    .uc-badge{display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);font-size:var(--fs-sm);font-weight:700;max-width:100%;line-height:1.35;}
    .uc-badge-dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;box-shadow:0 0 0 2px rgba(255,255,255,.35);}
    .uc-badge-dot.is-busy{animation:mesSyncBlink 1s ease-in-out infinite;}
    .uc-hero-a{display:flex;gap:10px;flex-wrap:wrap;}
    .uc-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}
    .uc-stat{padding:14px 16px;min-width:0;}
    .uc-stat-l{display:flex;align-items:center;gap:6px;font-size:var(--fs-xs);font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--c-faint);}
    .uc-stat-v{font-size:calc(21px*var(--amg-fs));font-weight:800;line-height:1.25;margin-top:4px;overflow-wrap:anywhere;letter-spacing:-.01em;}
    .uc-stat-s{font-size:var(--fs-xs);color:var(--c-dim);margin-top:3px;overflow-wrap:anywhere;line-height:1.4;}
    .uc-panel{overflow:hidden;min-width:0;}
    .uc-ph{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--c-border);}
    .uc-ph-t{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;}
    .uc-ph-t h3{font-size:var(--fs-lg);font-weight:700;letter-spacing:-.01em;}
    .uc-ph-n{font-size:var(--fs-xs);color:var(--c-faint);font-weight:600;}
    .uc-pb{padding:14px 16px;min-width:0;}
    .uc-pb--res{padding-top:0;}
    .uc-kvgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px 20px;}
    .uc-kv{display:flex;flex-direction:column;gap:3px;min-width:0;}
    .uc-kv-k{font-size:var(--fs-xs);color:var(--c-faint);font-weight:700;letter-spacing:.05em;text-transform:uppercase;}
    .uc-kv-v{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:var(--fs-md);font-weight:600;overflow-wrap:anywhere;min-width:0;}
    .uc-kv-v small{font-weight:500;color:var(--c-faint);font-size:var(--fs-xs);}
    .uc-dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;display:inline-block;}
    .uc-msg{display:flex;align-items:flex-start;gap:8px;margin-top:12px;padding:10px 12px;border-radius:var(--r-md);border:1px solid;font-size:var(--fs-sm);line-height:1.5;}
    .uc-pb--res .uc-msg{margin-top:0;}
    .uc-msg>span{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;}
    .uc-msg>svg{margin-top:2px;}
    .uc-msg-t{opacity:.7;}
    .uc-msg--ok{color:var(--c-green);border-color:color-mix(in srgb,var(--c-green) 40%,transparent);background:color-mix(in srgb,var(--c-green) 9%,var(--c-panel));}
    .uc-msg--warn{color:var(--c-amber);border-color:color-mix(in srgb,var(--c-amber) 40%,transparent);background:color-mix(in srgb,var(--c-amber) 9%,var(--c-panel));}
    .uc-msg--err{color:var(--c-red);border-color:color-mix(in srgb,var(--c-red) 40%,transparent);background:color-mix(in srgb,var(--c-red) 9%,var(--c-panel));}
    .uc-msg .mes-iconbtn{margin:-4px -4px -4px 0;width:28px;height:28px;}
    .uc-job-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;}
    .uc-job-n{font-size:var(--fs-sm);color:var(--c-dim);}
    .uc-bar{height:5px;border-radius:5px;background:var(--c-border);overflow:hidden;margin-bottom:10px;}
    .uc-bar i{display:block;height:100%;width:35%;border-radius:5px;background:var(--c-blue);animation:ucBar 1.3s ease-in-out infinite;}
    @keyframes ucBar{0%{margin-left:-35%}100%{margin-left:100%}}
    .uc-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
    .uc-step{display:flex;align-items:flex-start;gap:10px;font-size:var(--fs-sm);color:var(--c-faint);line-height:1.45;}
    .uc-step-i{flex:0 0 22px;height:22px;border-radius:50%;border:1.5px solid currentColor;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;}
    .uc-step--run{color:var(--c-blue);font-weight:700;}
    .uc-step--ok{color:var(--c-green);}
    .uc-step--ok .uc-step-i{background:var(--c-green);border-color:var(--c-green);color:#fff;}
    .uc-step--warn{color:var(--c-amber);font-weight:700;}
    .uc-step--err{color:var(--c-red);font-weight:700;}
    .uc-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start;}
    .uc-notes{margin:0;padding-left:20px;font-size:var(--fs-md);line-height:1.6;}
    .uc-notes li+li{margin-top:4px;}
    .uc-notes{list-style:none;padding-left:0;}
    .uc-notes li{padding:6px 0;border-bottom:1px dashed var(--c-border);}
    .uc-notes li:last-child{border-bottom:0;}
    .uc-note-gen{color:var(--c-faint);font-style:italic;}
    .uc-empty{font-size:var(--fs-sm);color:var(--c-faint);line-height:1.5;padding:4px 0;}
    .uc-hint{font-size:var(--fs-xs);color:var(--c-dim);line-height:1.55;margin-top:10px;}
    .uc-ctl{display:flex;flex-direction:column;}
    .uc-ctl-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--c-border);}
    .uc-ctl-row:first-child{padding-top:0;}
    .uc-ctl-t{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px;}
    .uc-ctl-t b{font-size:var(--fs-md);}
    .uc-ctl-t small{font-size:var(--fs-xs);color:var(--c-dim);line-height:1.45;}
    .uc-seg{display:inline-flex;padding:3px;gap:2px;border-radius:10px;background:var(--c-inset);border:1px solid var(--c-border);max-width:100%;flex-wrap:wrap;}
    .uc-seg button{border:0;background:transparent;color:var(--c-dim);font:inherit;font-size:var(--fs-sm);font-weight:600;padding:6px 12px;border-radius:8px;cursor:pointer;min-height:32px;}
    .uc-seg button.is-on{background:var(--c-panel);color:var(--c-text);font-weight:700;box-shadow:var(--sh-sm);}
    .uc-seg button:disabled{opacity:.55;cursor:not-allowed;}
    .uc-devlist{display:flex;flex-direction:column;}
    .uc-dev{display:grid;grid-template-columns:minmax(80px,.8fr) 1.2fr .9fr 1fr 1.4fr 1.4fr;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--c-border);font-size:var(--fs-sm);min-width:0;}
    .uc-dev>span{min-width:0;overflow-wrap:anywhere;}
    .uc-dev:last-child{border-bottom:0;}
    .uc-dev--h{font-size:var(--fs-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);padding-top:0;}
    .uc-dev-st{display:flex;gap:6px;flex-wrap:wrap;}
    .uc-tl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;}
    .uc-tl li{position:relative;padding:0 0 12px 18px;border-left:2px solid var(--c-border);margin-left:5px;}
    .uc-tl li:last-child{padding-bottom:0;border-left-color:transparent;}
    .uc-tl li::before{content:"";position:absolute;left:-6px;top:3px;width:10px;height:10px;border-radius:50%;background:var(--c-blue);border:2px solid var(--c-panel);}
    .uc-tl-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--fs-sm);}
    .uc-tl-h small{color:var(--c-faint);font-size:var(--fs-xs);}
    .uc-tl-n{font-size:var(--fs-sm);color:var(--c-dim);margin-top:2px;line-height:1.5;overflow-wrap:anywhere;}
    .uc-about{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px 16px;}
    .uc-about-t{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 260px;font-size:var(--fs-sm);color:var(--c-dim);}
    .uc-about-t b{color:var(--c-text);font-size:var(--fs-md);}
    @media (max-width:1100px){.uc-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.uc-cols{grid-template-columns:minmax(0,1fr);}}
    @media (max-width:760px){
      .uc-dev--h{display:none;}
      .uc-dev{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;padding:12px 0;}
      .uc-dev>span::before{content:attr(data-l);display:block;font-size:var(--fs-xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--c-faint);}
      .uc-dev-st{grid-column:1 / -1;}
    }
    @media (max-width:560px){
      .uc-hero-l{flex-basis:100%;}
      .uc-hero-a{width:100%;}.uc-hero-a .mes-btn{flex:1 1 140px;justify-content:center;}
      .amg-brand-logo{height:52px !important;}
      .uc-ctl-row .mes-btn{width:100%;justify-content:center;}
    }
    @media (max-width:420px){.uc-grid{grid-template-columns:minmax(0,1fr);}}
    @media (prefers-reduced-motion:reduce){.uc-bar i,.uc-badge-dot.is-busy{animation:none !important;}.uc-bar i{width:100%;opacity:.5;}}
    /* v69 · ô ma trận quyền không ngắt giữa chữ cái (VTSXCP) */
    .mes-table td[title]{white-space:nowrap;word-break:keep-all;}

    /* ═══════ v72 · SỬA CHỒNG CHỮ TRÊN MOBILE (Tổng quan) ═══════
       Nguyên nhân 1: hàng công đoạn là <button> trong cột flex có flex:1 1 0 (để cân chiều cao 2 thẻ trên desktop) → trên mobile thẻ không còn cao theo nội dung,
       mỗi hàng bị ép còn 48px trong khi nội dung (dạng thẻ 2 cột) cao hơn → chữ đè lên nhau.
       Nguyên nhân 2: quy tắc dạng thẻ của .ov-orow nằm TRƯỚC quy tắc nền .ov-orow (cùng độ ưu tiên) nên bị ghi đè → bảng "Đơn hàng cần chú ý" vẫn dùng lưới 9 cột trên điện thoại.
       Khối này đặt SAU các quy tắc nền để thắng thứ tự. */
    @media (max-width:1180px){
      .ov-grid--stage>.ov-card{height:auto;}
      .ov-grid--stage>.ov-card>.ov-card-b{flex:0 0 auto;}
      .ov-grid--stage .ov-stbl>button.ov-strow,.ov-grid--stage .ov-stbl>.ov-strow{flex:0 0 auto;min-height:0;}
      .ov-grid--stage .ov-stbl>.ov-legend{margin-top:0;}
      .ov-strow--h,.ov-orow--h{display:none;}
      .ov-strow,.ov-orow{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px;align-items:start;padding:10px 14px;}
      .ov-stbl{overflow-x:visible;}
      .ov-stbl>.ov-strow{min-width:0;}
      .ov-st-name,.ov-o-name,.ov-st-pct,.ov-o-pct{grid-column:1/-1;}
      .ov-strow>div,.ov-orow>div{min-width:0;overflow-wrap:anywhere;word-break:normal;}
    }
    @media (max-width:700px){.ov-strow{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 10px;}}

    /* ═══════ v71 · THANH THÔNG BÁO CẬP NHẬT TOÀN APP ═══════ */
    .amg-upd{flex:0 0 auto;display:flex;align-items:flex-start;gap:12px;padding:9px 16px;color:#fff;background:linear-gradient(90deg,#092D63,#0E3F86);border-bottom:1px solid #244A7D;border-left:4px solid #D6111C;box-shadow:0 2px 8px rgba(4,22,56,.18);position:relative;z-index:40;animation:mesFadeIn .2s ease;}
    .amg-upd-ic{flex:0 0 auto;width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.14);color:#DCE8F8;}
    .amg-upd-body{flex:1 1 0;min-width:0;}
    .amg-upd-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--fs-md);font-weight:800;letter-spacing:.01em;line-height:1.3;}
    .amg-upd-chip{font-size:var(--fs-xs);font-weight:700;padding:1px 8px;border-radius:999px;border:1px solid;background:rgba(255,255,255,.08);white-space:nowrap;}
    .amg-upd-meta{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:2px;font-size:var(--fs-sm);color:#DCE8F8;}
    .amg-upd-meta b{color:#fff;}
    .amg-upd-note{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .amg-upd-bar{margin-top:6px;height:5px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden;max-width:420px;}
    .amg-upd-bar i{display:block;height:100%;width:0;border-radius:5px;background:#78AEF2;transition:width .25s ease;}
    .amg-upd-bar.is-indet i{width:35%;animation:amgUpdIndet 1.1s ease-in-out infinite;}
    @keyframes amgUpdIndet{0%{margin-left:-35%;}100%{margin-left:100%;}}
    .amg-upd-msg{margin-top:4px;font-size:var(--fs-sm);color:#FFD9A0;}
    .amg-upd-act{flex:0 0 auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end;}
    .amg-upd-btn{border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;border-radius:8px;padding:6px 12px;font:600 var(--fs-sm)/1.2 inherit;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background .15s ease;}
    .amg-upd-btn:hover{background:rgba(255,255,255,.14);}
    .amg-upd-btn:disabled{opacity:.6;cursor:default;}
    .amg-upd-btn--go{background:#D6111C;border-color:#D6111C;font-weight:700;}
    .amg-upd-btn--go:hover{background:#E0262F;}
    .amg-upd-btn:focus-visible{outline:2px solid #fff;outline-offset:2px;}
    .amg-upd-kv{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--c-border);font-size:var(--fs-md);}
    .amg-upd-kv:last-child{border-bottom:0;}
    .amg-upd-h{font-size:var(--fs-xs);font-weight:800;letter-spacing:.06em;color:var(--c-dim);margin:2px 0 6px;}
    .amg-upd-notes{margin:0;padding-left:18px;font-size:var(--fs-md);line-height:1.55;}
    .amg-upd-muted{font-size:var(--fs-sm);color:var(--c-faint);}
    .amg-upd-hist{padding:8px 10px;border-radius:8px;background:var(--c-inset);}
    @media (max-width:860px){
      .amg-upd{padding:8px 12px;gap:10px;}
      .amg-upd-act{flex-basis:100%;justify-content:flex-start;padding-left:42px;}
      .amg-upd-note{white-space:normal;}
    }
    @media (prefers-reduced-motion:reduce){.amg-upd,.amg-upd-bar.is-indet i{animation:none !important;}.amg-upd-bar.is-indet i{width:100%;opacity:.5;}}

    /* ═══════ v73 · THEO DÕI THỜI GIAN DỪNG MÁY: bảng sự kiện là trung tâm (tiêu đề gọn · lọc 1 hàng · 4 KPI nhỏ · bảng cuộn riêng · khối phân tích đóng/mở) ═══════ */
    .dt-page{min-width:0;}
    .dt-head{display:flex;align-items:center;justify-content:space-between;gap:8px 14px;flex-wrap:wrap;margin-bottom:10px;}
    .dt-head-l{display:flex;align-items:center;gap:10px;min-width:0;}
    .dt-head-ic{flex:0 0 auto;width:34px;height:34px;border-radius:9px;border:1px solid;display:flex;align-items:center;justify-content:center;}
    .dt-head-t{margin:0;font-size:var(--fs-xl);font-weight:800;line-height:1.2;letter-spacing:-.01em;}
    .dt-head-s{font-size:var(--fs-xs);color:var(--c-faint);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .dt-head-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
    .dt-banner{padding:8px 12px;border-radius:8px;background:rgba(217,119,6,.1);border:1px solid rgba(217,119,6,.4);font-size:var(--fs-sm);margin-bottom:10px;}
    .dt-filters{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;margin-bottom:10px;border-top:3px solid var(--c-blue);}
    .dt-filters .mes-input{width:auto;min-width:0;height:34px;min-height:34px;padding:4px 10px;font-size:var(--fs-sm);}
    .dt-filters .dt-fsel{flex:1 1 140px;max-width:230px;}
    .dt-filters .dt-fsel--p{flex:0 1 124px;}
    .dt-filters .dt-fsel--s{flex:0 1 112px;}
    .dt-filters .dt-fsearch{flex:2 1 200px;max-width:340px;}
    .dt-fdates{display:flex;align-items:center;gap:6px;}
    .dt-fdates .mes-input{width:136px;}
    .dt-fact{display:flex;gap:6px;align-items:center;margin-left:auto;flex-wrap:wrap;}
    .dt-fadv{flex:1 0 100%;display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 12px;padding-top:8px;border-top:1px dashed var(--c-border2);}
    .dt-fadv label{display:flex;flex-direction:column;gap:3px;font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);flex:1 1 170px;min-width:0;}
    .dt-fadv .mes-input{width:100%;}
    .dt-fadv .dt-chk{flex:0 1 auto;flex-direction:row;align-items:center;gap:6px;font-size:var(--fs-sm);font-weight:600;padding-bottom:6px;}
    .dt-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px;}
    .dt-kpi{display:flex;align-items:center;gap:10px;min-width:0;padding:7px 12px;border-radius:var(--r-md);background:var(--c-panel);border:1px solid var(--c-border);border-left:3px solid var(--dt-c,var(--c-blue));}
    .dt-kpi-ic{flex:0 0 auto;width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;}
    .dt-kpi-b{min-width:0;flex:1;}
    .dt-kpi-l{font-size:calc(11px * var(--amg-fs,1));font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--c-dim);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .dt-kpi-v{display:flex;align-items:baseline;gap:8px;font-size:calc(18px * var(--amg-fs,1));font-weight:800;line-height:1.25;min-width:0;white-space:nowrap;overflow:hidden;}
    .dt-kpi-v>span:first-child{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;}
    .dt-kpi-u{font-size:var(--fs-xs);font-weight:600;color:var(--c-faint);min-width:0;overflow:hidden;text-overflow:ellipsis;}
    .dt-tcard{margin-bottom:10px;overflow:hidden;border-top:3px solid var(--c-red);}
    .dt-th{display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--c-border);}
    .dt-th-t{display:flex;align-items:baseline;gap:4px 12px;flex-wrap:wrap;min-width:0;font-size:var(--fs-lg);font-weight:800;}
    .dt-th-per{font-size:var(--fs-xs);color:var(--c-faint);font-weight:500;}
    .dt-legend{display:flex;gap:4px 12px;flex-wrap:wrap;margin-left:auto;font-size:var(--fs-xs);color:var(--c-dim);}
    .dt-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;}
    .dt-alchip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;border:1px solid;font-size:var(--fs-xs);font-weight:700;cursor:pointer;white-space:nowrap;}
    .dt-open{display:flex;align-items:center;gap:10px;padding:6px 12px;background:rgba(220,38,38,.07);border-bottom:1px solid rgba(220,38,38,.28);}
    .dt-open-l{flex:0 0 auto;display:flex;align-items:center;gap:7px;font-size:var(--fs-xs);font-weight:800;letter-spacing:.05em;color:var(--c-red);white-space:nowrap;}
    .dt-open-l i{width:9px;height:9px;border-radius:50%;background:var(--c-red);animation:dtPulse 1.4s ease-out infinite;}
    .dt-open-c{display:flex;gap:6px;overflow-x:auto;min-width:0;flex:1;padding:2px 0;scrollbar-width:thin;}
    .dt-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;padding:3px 10px;border-radius:999px;border:1px solid rgba(220,38,38,.4);background:var(--c-panel);color:var(--c-text);font-size:var(--fs-xs);cursor:pointer;white-space:nowrap;}
    .dt-chip:hover{background:rgba(220,38,38,.1);}
    .dt-chip b{font-weight:800;}
    .dt-chip em{font-style:normal;font-weight:800;color:var(--c-red);}
    .dt-chip-r{color:var(--c-dim);}
    .dt-alerts{display:grid;gap:6px;padding:8px 12px;max-height:200px;overflow:auto;border-bottom:1px solid var(--c-border);}
    .dt-al-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--fs-sm);}
    .dt-al{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap;padding:6px 10px;border-radius:8px;border-left:4px solid;font-size:var(--fs-sm);}
    .dt-tscroll{overflow:auto;overscroll-behavior:contain;max-height:max(340px,calc(100vh - 420px));}
    .dt-table{table-layout:fixed;width:100%;min-width:1040px;font-size:var(--fs-sm);}
    .dt-cl{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.25;}
    .dt-table th{white-space:nowrap;font-size:calc(11px * var(--amg-fs,1));letter-spacing:0;padding:8px 7px;overflow:hidden;text-overflow:ellipsis;}
    .dt-table td{padding:6px 7px;line-height:1.3;}
    .dt-table tbody tr{cursor:pointer;}
    .dt-table tbody tr:nth-child(even){background:rgba(120,135,160,.07);}
    .dt-table tbody tr:hover{background:rgba(37,99,235,.10);}
    .dt-table tbody tr.is-open{background:rgba(220,38,38,.09);}
    .dt-table tbody tr.is-open:hover{background:rgba(220,38,38,.15);}
    .dt-table tbody tr.is-open td:first-child{box-shadow:inset 4px 0 0 var(--c-red);}
    .dt-table tbody tr.is-unclosed td:first-child{box-shadow:inset 4px 0 0 var(--c-amber);}
    .dt-table tbody tr.is-off{opacity:.62;}
    .dt-table tbody tr.is-off td:first-child{box-shadow:inset 4px 0 0 var(--c-faint);}
    .dt-table tbody tr:focus-visible{outline:2px solid var(--c-blue);outline-offset:-2px;}
    .dt-id{font-size:calc(10.5px * var(--amg-fs,1));color:var(--c-dim);}
    .dt-nw{white-space:nowrap;}
    .dt-mc-m{font-weight:800;white-space:nowrap;}
    .dt-dur{font-weight:800;white-space:nowrap;}
    
    .dt-live{color:var(--c-red);font-weight:800;}
    .dt-tm{display:inline-flex;flex-direction:column;line-height:1.15;}
    .dt-tm b{font-weight:700;font-variant-numeric:tabular-nums;}
    .dt-tm small{font-size:calc(10.5px * var(--amg-fs,1));color:var(--c-faint);}
    .dt-st{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:12px;border:1px solid;font-size:var(--fs-xs);font-weight:700;line-height:1.25;}
    .dt-st i{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:currentColor;}
    .dt-st.is-open{font-weight:800;white-space:nowrap;}
    .dt-st.is-open i{animation:dtPulse 1.4s ease-out infinite;}
    @keyframes dtPulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,.55);}70%{box-shadow:0 0 0 7px rgba(220,38,38,0);}100%{box-shadow:0 0 0 0 rgba(220,38,38,0);}}
    .dt-pager{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;flex-wrap:wrap;padding:6px 12px;border-top:1px solid var(--c-border);background:var(--c-inset);font-size:var(--fs-xs);color:var(--c-dim);}
    .dt-pg-ctl{display:flex;align-items:center;gap:8px;}
    .dt-pg-ctl label{display:flex;align-items:center;gap:6px;}
    .dt-pg-ctl .mes-input{width:auto;height:30px;min-height:30px;padding:2px 8px;}
    .dt-pg-n{min-width:48px;text-align:center;font-weight:700;color:var(--c-text);}
    .dt-cards{display:grid;gap:8px;padding:8px;}
    .dt-cards--2{grid-template-columns:repeat(2,minmax(0,1fr));}
    .dt-mc{display:grid;gap:6px;padding:9px 11px;border-radius:var(--r-md);border:1px solid var(--c-border);border-left:4px solid var(--c-border2);background:var(--c-panel);font-size:var(--fs-sm);cursor:pointer;}
    .dt-mc.is-open{border-left-color:var(--c-red);background:rgba(220,38,38,.07);}
    .dt-mc.is-unclosed{border-left-color:var(--c-amber);}
    .dt-mc.is-off{opacity:.62;}
    .dt-mc-1{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
    .dt-mc-kv{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px;}
    .dt-mc-kv>span:nth-child(odd){color:var(--c-faint);}
    .dt-mc-kv>b{font-weight:600;min-width:0;overflow-wrap:anywhere;}
    .dt-mc-t{display:inline-flex;align-items:center;gap:6px;}
    .dt-fold{margin-bottom:10px;}
    .dt-fold-h{width:100%;display:flex;align-items:center;gap:10px;padding:9px 14px;background:none;border:0;cursor:pointer;color:var(--c-text);text-align:left;}
    .dt-fold-h:hover{background:var(--c-panel2);}
    .dt-fold-t{font-size:var(--fs-md);font-weight:700;white-space:nowrap;}
    .dt-fold-m{flex:1;min-width:0;font-size:var(--fs-xs);color:var(--c-faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .dt-fold-chev{margin-left:auto;display:flex;color:var(--c-faint);}
    .dt-fold-b{padding:2px 14px 14px;display:grid;gap:12px;}
    .dt-an{display:grid;gap:12px;}
    .dt-mini{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;}
    .dt-mini-i{display:flex;flex-direction:column;gap:1px;padding:6px 12px;border-radius:var(--r-md);background:var(--c-inset);border-left:3px solid var(--c-border2);min-width:0;}
    .dt-mini-i span{font-size:var(--fs-xs);font-weight:700;color:var(--c-dim);text-transform:uppercase;letter-spacing:.03em;}
    .dt-mini-i b{font-size:var(--fs-md);font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .dt-rep{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;}
    .dt-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
    .dt-chart{padding:10px 12px 8px;min-width:0;}
    .dt-chart-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:4px;}
    .dt-chart-t{font-size:var(--fs-md);font-weight:700;line-height:1.3;min-width:0;}
    .dt-chart-e{flex:0 0 auto;font-size:var(--fs-xs);color:var(--c-faint);white-space:nowrap;}
    .dt-chart-b{height:220px;min-width:0;}
    .dt-chart-b .recharts-wrapper{max-width:100%;}
    .dt-chart-empty{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;color:var(--c-faint);font-size:var(--fs-sm);}
    .dt-chart-empty b{color:var(--c-dim);font-size:var(--fs-md);}
    .dt-tv .dt-tscroll{max-height:max(360px,calc(100vh - 300px));}
    .dt-tv .dt-chart-b{height:300px;}
    @media (max-width:1100px){.dt-legend{display:none;}.dt-alchip{margin-left:auto;}}
    @media (max-width:1023px){.dt-charts{grid-template-columns:minmax(0,1fr);}}
    @media (max-width:900px){.dt-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}.dt-head-s{display:none;}.dt-tscroll{max-height:max(340px,calc(100vh - 480px));}}
    @media (max-width:720px){
      .dt-tscroll{max-height:none;overflow:visible;}
      .dt-filters .dt-fsel,.dt-filters .dt-fsel--p,.dt-filters .dt-fsel--s{flex:1 1 44%;max-width:none;}
      .dt-filters .dt-fsearch{flex:1 1 100%;max-width:none;}
      .dt-fdates{flex:1 1 100%;}.dt-fdates .mes-input{flex:1 1 0;width:auto;}
      .dt-fact{margin-left:0;width:100%;}.dt-fact .mes-btn{flex:1 1 auto;}
      .dt-kpi{padding:6px 10px;gap:8px;}
      .dt-kpi-v{font-size:calc(16px * var(--amg-fs,1));}
      .dt-kpi-u{display:none;}
      .dt-open{flex-wrap:wrap;gap:4px 10px;}
      .dt-open-c{flex:1 1 100%;}
      .dt-pager{justify-content:center;}
      .dt-chart-b{height:210px;}
      .dt-fold-m{display:none;}
    }
    @media (max-width:380px){.dt-kpis{grid-template-columns:minmax(0,1fr);}}
    @media (prefers-reduced-motion:reduce){.dt-open-l i,.dt-st.is-open i{animation:none;}}

    /* ═══════ v71 · TỔNG QUAN: thông tin tác giả & phiên bản ═══════ */
    .ov-credit{display:flex;align-items:center;gap:9px;margin-top:10px;padding-top:9px;border-top:1px solid rgba(255,255,255,.16);font-size:var(--fs-sm);color:rgba(255,255,255,.82);line-height:1.35;max-width:100%;}
    .ov-credit-logo{flex:0 0 auto;width:22px;height:22px;border-radius:6px;background:#fff;object-fit:contain;padding:1px;}
    .ov-credit-t{min-width:0;}
    .ov-credit-a b{color:#fff;font-weight:700;}
    .ov-credit-v{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;font-size:var(--fs-xs);color:rgba(255,255,255,.72);}
    .ov-credit-v b{color:#fff;font-weight:700;}
    .ov-credit-x{opacity:.9;}
    .ov-credit-new{padding:0 7px;border-radius:999px;border:1px solid #FFD9A0;color:#FFD9A0;font-weight:700;}

    /* ═══════════════════════════════════════════════════════════════════════════════
       v76 · TỔNG QUAN — ENTERPRISE DASHBOARD (theo ảnh demo AOMAGA MES Enterprise)
       Khối này đặt CUỐI CÙNG để thắng các quy tắc nền .ov-* ở trên. Chỉ ảnh hưởng trang Tổng quan (+ Sidebar/Header dùng chung).
       Màu dùng biến (--c-*) nên giao diện tối vẫn đọc được. Hệ breakpoint:
         ≥2200 TV/4K (chữ tự phóng bằng --amg-fs) · ≥1500 Desktop Full HD · 1281–1499 Laptop 1366/1440 · 861–1280 Laptop nhỏ/Tablet ngang
         · 641–860 Tablet dọc · ≤640 Điện thoại (390×844).
       ═══════════════════════════════════════════════════════════════════════════════ */
    .ov-page{gap:clamp(12px,1.05vw,22px);}
    .ov-card{border-radius:14px;box-shadow:var(--sh-sm);border-color:var(--c-border);}
    .ov-card-h{background:var(--c-panel);color:var(--c-text);border-bottom:1px solid var(--c-border);padding:13px 18px;}
    .ov-card-t{font-size:var(--fs-xl);font-weight:800;letter-spacing:-.01em;color:var(--c-text);}
    .ov-card-t>svg{color:var(--c-navy);flex-shrink:0;}
    .ov-card-n{color:var(--c-faint);opacity:1;font-weight:600;}
    .ov-card-h .ov-link{color:var(--c-blue);}
    .ov-fold{width:28px;height:28px;border:1px solid var(--c-border);background:var(--c-panel2);color:var(--c-dim);}
    .ov-fold:hover{background:var(--c-inset);color:var(--c-text);}
    .ov-card-h .dx-seg{background:var(--c-panel);border-color:var(--c-border2);}
    .ov-card-h .dx-seg button{color:var(--c-dim);}
    .ov-card-h .dx-seg button:hover{background:var(--c-panel2);}
    .ov-card-h .dx-seg button[aria-pressed="true"]{background:var(--c-blue);color:#fff;}

    /* — Banner chào mừng — */
    .ov-banner{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:clamp(14px,2.2vw,36px);flex-wrap:nowrap;min-height:clamp(140px,12.5vw,230px);padding:clamp(14px,1.4vw,24px) clamp(16px,1.8vw,30px);border-radius:16px;color:var(--c-text);
      background:linear-gradient(100deg,var(--c-panel) 0%,color-mix(in srgb,var(--c-blue) 7%,var(--c-panel)) 48%,color-mix(in srgb,var(--c-blue) 20%,var(--c-panel)) 100%);border:1px solid color-mix(in srgb,var(--c-blue) 18%,var(--c-border));box-shadow:var(--sh-sm);}
    .ov-banner::before,.ov-banner::after{display:none;}
    .ov-banner>.ov-banner-photo{position:absolute;z-index:0;top:0;right:0;bottom:0;width:min(56%,1000px);background-repeat:no-repeat;background-size:270% auto;background-position:34% 54%;
      -webkit-mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.85) 40%,#000 70%);mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.85) 40%,#000 70%);pointer-events:none;}
    .ov-banner-brand{display:flex;align-items:center;justify-content:center;}
    .ov-banner-logo{display:block;height:clamp(58px,6.4vw,104px);width:auto;aspect-ratio:2/1;object-fit:contain;padding:5px 9px;border-radius:14px;background:#fff;box-shadow:0 6px 18px rgba(15,40,90,.14);}
    .ov-banner-l{min-width:0;flex:none;}
    .ov-greet{font-size:clamp(18px,1.9vw,30px);font-weight:800;line-height:1.15;color:var(--c-navy);opacity:1;letter-spacing:-.01em;}
    .ov-hello{margin:2px 0 6px;font-size:clamp(20px,2.1vw,34px);font-weight:800;color:var(--c-navy);}
    .ov-desc{font-size:var(--fs-md);color:var(--c-text);opacity:.92;font-weight:500;}
    .ov-credit{border-top:1px solid color-mix(in srgb,var(--c-blue) 20%,var(--c-border));color:var(--c-dim);margin-top:10px;padding-top:8px;}
    .ov-credit-logo{display:none;}
    .ov-credit-a b,.ov-credit-v b{color:var(--c-text);}
    .ov-credit-v{color:var(--c-dim);}
    .ov-credit-new{border-color:var(--c-amber);color:var(--c-amber);}
    .ov-banner-r{display:flex;flex-direction:column;align-items:stretch;gap:10px;min-width:clamp(190px,17vw,300px);padding:clamp(12px,1.1vw,18px) clamp(14px,1.3vw,22px);border-radius:14px;background:color-mix(in srgb,var(--c-panel) 94%,transparent);border:1px solid var(--c-border);box-shadow:0 10px 28px rgba(15,40,90,.16);backdrop-filter:blur(4px);}
    .ov-clock{display:flex;flex-direction:column-reverse;align-items:center;gap:2px;text-align:center;}
    .ov-clock-t{font-size:clamp(26px,2.5vw,42px);font-weight:800;color:var(--c-navy);letter-spacing:.01em;line-height:1.05;}
    .ov-clock-d{justify-content:center;font-size:var(--fs-sm);font-weight:600;color:var(--c-dim);opacity:1;}
    .ov-banner-act{justify-content:center;}
    .ov-refresh{width:100%;justify-content:center;gap:8px;padding:9px 16px;border-radius:999px;border:0;background:linear-gradient(180deg,#2F7BFF,#1F5FE0);color:#fff;font-weight:700;box-shadow:0 6px 14px rgba(31,95,224,.35);}
    .ov-refresh:hover{background:linear-gradient(180deg,#2A70EE,#1A55CC);}

    /* — Hàng KPI chính (6 thẻ) — */
    .ov-kmain{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(8px,.95vw,16px);}
    .ov-km{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;padding:clamp(11px,1vw,16px) clamp(12px,1.1vw,18px) clamp(10px,.9vw,14px);border-radius:14px;background:var(--c-panel);border:1px solid var(--c-border);box-shadow:var(--sh-sm);text-align:left;font-family:inherit;color:inherit;overflow:hidden;}
    .ov-km::after{content:"";position:absolute;right:-26px;bottom:-30px;width:110px;height:110px;border-radius:50%;background:var(--km-c);opacity:.07;pointer-events:none;}
    button.ov-km{cursor:pointer;transition:box-shadow .15s ease,transform .15s ease,border-color .15s ease;}
    button.ov-km:hover{box-shadow:var(--sh-md);transform:translateY(-2px);border-color:color-mix(in srgb,var(--km-c) 45%,var(--c-border));}
    .ov-km-top{display:flex;align-items:center;gap:10px;min-width:0;}
    .ov-km-ic{width:clamp(34px,2.6vw,44px);height:clamp(34px,2.6vw,44px);border-radius:50%;display:flex;align-items:center;justify-content:center;flex:0 0 auto;}
    .ov-km-l{font-size:var(--fs-sm);font-weight:700;line-height:1.25;color:var(--c-text);overflow-wrap:anywhere;}
    .ov-km-v{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 12px;font-size:clamp(26px,2.4vw,40px);font-weight:800;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;}
    .ov-km-vp{white-space:nowrap;}
    .ov-km-v small{font-size:.42em;font-weight:700;color:var(--c-dim);letter-spacing:0;}
    .ov-km-s{font-size:var(--fs-xs);font-weight:600;color:var(--c-dim);line-height:1.35;overflow-wrap:anywhere;}
    .ov-km-bar{margin-top:auto;padding-top:2px;min-height:8px;}
    .ov-km-bar .ov-pbar{background:color-mix(in srgb,var(--km-c) 12%,var(--c-panel2));border-color:transparent;}

    /* — Chỉ số chi tiết (các KPI cũ, nhỏ gọn hơn) — */
    .ov-card--kpis .ov-card-b{padding:12px 14px;}
    .ov-card--kpis .ov-kpis{gap:clamp(8px,.7vw,12px);}
    .ov-card--kpis .ov-kpi{padding:9px 12px;gap:4px;border-radius:12px;box-shadow:none;border-top-width:3px;}
    .ov-card--kpis .ov-kpi-ic{width:30px;height:30px;border-radius:9px;}
    .ov-card--kpis .ov-kpi-l{font-size:var(--fs-xs);}
    .ov-card--kpis .ov-kpi-v{font-size:clamp(18px,1.5vw,26px);}

    /* — Tiến độ công đoạn: ảnh máy thật từng công đoạn — */
    .ov-grid--stage{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);}
    .ov-grid--stage .ov-stbl>button.ov-strow,.ov-grid--stage .ov-stbl>.ov-strow{flex:1 0 auto;min-height:56px;}
    .ov-strow--h{background:var(--c-inset);}
    .ov-st-ph{flex:0 0 auto;width:clamp(32px,2.8vw,46px);height:clamp(32px,2.8vw,46px);border-radius:10px;overflow:hidden;border:2px solid var(--c-border);background:#fff;display:inline-flex;}
    .ov-st-ph img{width:100%;height:100%;object-fit:cover;display:block;}
    .ov-st-name b{font-size:var(--fs-md);font-weight:800;}
    .ov-pbar{height:9px;background:color-mix(in srgb,var(--c-blue) 8%,var(--c-panel2));border-color:transparent;}

    /* — Tình trạng máy móc: biểu đồ vành khuyên — */
    .ov-mdonut{display:flex;align-items:center;justify-content:center;gap:clamp(12px,1.6vw,28px);flex-wrap:wrap;padding:14px 16px 12px;border-bottom:1px solid var(--c-border);background:linear-gradient(180deg,var(--c-panel),color-mix(in srgb,var(--c-blue) 5%,var(--c-panel)));}
    .ov-mleg{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;min-width:min(100%,170px);flex:1 1 170px;max-width:280px;font-size:var(--fs-md);}
    .ov-mleg li{display:grid;grid-template-columns:12px minmax(0,1fr) auto 52px;align-items:center;gap:8px;padding-bottom:7px;border-bottom:1px solid var(--c-border);}
    .ov-mleg li:last-child{border-bottom:0;padding-bottom:0;}
    .ov-mleg i{width:11px;height:11px;border-radius:50%;}
    .ov-mleg b{font-variant-numeric:tabular-nums;text-align:right;}
    .ov-mleg em{font-style:normal;color:var(--c-dim);font-weight:700;font-variant-numeric:tabular-nums;text-align:right;}
    .ov-msum{background:var(--c-panel);}
    .ov-mg{border-radius:12px;}

    /* — Đơn hàng cần chú ý + cột hoạt động/cảnh báo — */
    .ov-grid--ops{grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);align-items:start;}
    .ov-grid--ops1{grid-template-columns:minmax(0,1fr);}
    .ov-side{display:flex;flex-direction:column;gap:clamp(12px,1.05vw,22px);min-width:0;}
    .ov-orow--h{background:var(--c-inset);}
    .ov-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-weight:700;}
    .ov-side .ov-alist{max-height:clamp(260px,32vh,420px);}
    .ov-card--tl .ov-alert{display:grid;grid-template-columns:calc(48px*var(--amg-fs,1)) 12px minmax(0,1fr) auto;align-items:start;column-gap:10px;position:relative;padding:10px 16px;}
    .ov-card--tl .ov-alert::before{content:"";position:absolute;left:calc(16px + 48px*var(--amg-fs,1) + 10px + 5px);top:0;bottom:0;width:2px;background:var(--c-border);}
    .ov-card--tl .ov-alert:first-child::before{top:18px;}
    .ov-card--tl .ov-alert:last-child::before{bottom:calc(100% - 18px);}
    .ov-card--tl .ov-adot{position:relative;z-index:1;width:12px;height:12px;margin-top:3px;box-shadow:0 0 0 3px var(--c-panel);}
    .ov-tl-time{font-size:var(--fs-sm);font-weight:700;color:var(--c-dim);padding-top:1px;font-variant-numeric:tabular-nums;}
    .ov-card--tl .ov-ago{font-size:calc(11px*var(--amg-fs));color:var(--c-faint);font-weight:600;}
    .ov-foot{border-radius:12px;}

    /* — Sidebar & Header (theo demo) — */
    .mes-sb-head{flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:14px 16px 12px;min-height:0;position:relative;}
    .mes-sb-head .mes-sb-logo{width:100%;max-width:148px;height:auto;aspect-ratio:2/1;border-radius:12px;padding:3px 6px;}
    .mes-sb-head .mes-sb-brand{flex:none;text-align:center;width:100%;}
    .mes-sb-head .mes-sb-brand b{font-size:var(--fs-md);letter-spacing:.02em;}
    .mes-sb-head .mes-sb-brand span{letter-spacing:.06em;font-size:calc(11px*var(--amg-fs));}
    .mes-sidebar--collapsed .mes-sb-head .mes-sb-logo{width:44px;max-width:44px;aspect-ratio:1;padding:2px;}
    .mes-sb-head .mes-sidebar-close{position:absolute;top:8px;right:8px;}
    .mes-nav-item.is-active{background:linear-gradient(90deg,#2F6FE0,#2A64D2);box-shadow:0 4px 12px rgba(10,40,110,.45);}
    .mes-sb-photo{flex:0 0 auto;position:relative;height:clamp(96px,13vh,150px);margin:0 10px 8px;border-radius:12px;overflow:hidden;background-repeat:no-repeat;background-size:300% auto;background-position:36% 56%;border:1px solid #244A7D;}
    .mes-sb-photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,40,88,0) 30%,rgba(6,28,66,.92) 100%);}
    .mes-sb-photo-t{position:absolute;left:10px;right:10px;bottom:8px;z-index:1;line-height:1.25;}
    .mes-sb-photo-t b{display:block;font-size:var(--fs-sm);font-weight:800;letter-spacing:.02em;}
    .mes-sb-photo-t i{display:block;font-size:calc(11px*var(--amg-fs));color:#C7D8F2;}
    .mes-sidebar--collapsed .mes-sb-photo{display:none;}
    @media (max-height:1199px){.mes-sb-photo{display:none;}}
    @media (max-height:800px){.mes-sb-head{padding:10px 14px 8px;}.mes-sb-head .mes-sb-logo{max-width:112px;}.mes-sb-head .mes-sb-brand span{display:none;}}
    .mes-topbar-crumb{flex:0 0 auto;max-width:none;min-width:max-content;margin-right:6px;}
    .mes-gsearch{max-width:min(560px,34vw);}
    @media (min-width:861px){.mes-topbar-left{flex:0 0 auto;}.mes-gsearch{min-width:120px;}}
    .mes-topbar-crumb b{white-space:nowrap;}
    .mes-topbar-crumb b{font-size:var(--fs-2xl);font-weight:800;letter-spacing:-.01em;color:var(--c-navy);overflow:visible;text-overflow:clip;}
    @media (max-width:860px){.mes-topbar-crumb{flex:0 1 auto;max-width:34vw;}.mes-topbar-crumb b{font-size:var(--fs-xl);overflow:hidden;text-overflow:ellipsis;}}

    /* ───────── Responsive ───────── */
    @media (min-width:2200px){.ov-kmain{gap:20px;}.ov-banner{min-height:260px;}}
    @media (max-width:1499px){
      .ov-grid--ops{grid-template-columns:minmax(0,1fr);}
      .ov-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;}
    }
    @media (max-width:1180px){.ov-kmain{grid-template-columns:repeat(3,minmax(0,1fr));}}
    @media (max-width:1280px){
      .ov-grid--stage{grid-template-columns:minmax(0,1fr);}
      .ov-banner-r{min-width:170px;}
      .ov-mwrap{display:grid;grid-template-columns:minmax(260px,330px) minmax(0,1fr);align-items:stretch;}
      .ov-mwrap>.ov-mdonut{grid-column:1;grid-row:1;border-bottom:0;border-right:1px solid var(--c-border);flex-direction:column;}
      .ov-mwrap>.ov-msum{grid-column:1;grid-row:2;grid-template-columns:repeat(2,minmax(0,1fr));border-right:1px solid var(--c-border);}
      .ov-mwrap>.ov-mgrid{grid-column:2;grid-row:1/3;grid-template-columns:repeat(2,minmax(0,1fr));}
      .ov-mwrap>.ov-mdetail,.ov-mwrap>.ov-hint{grid-column:1/-1;}
    }
    @media (max-width:860px){
      .ov-side{grid-template-columns:minmax(0,1fr);}
      .ov-banner{grid-template-columns:auto minmax(0,1fr);}
      .ov-banner-r{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;min-width:0;}
      .ov-banner-r .ov-clock{flex-direction:column-reverse;align-items:flex-start;text-align:left;}
      .ov-banner-r .ov-clock-d{justify-content:flex-start;}
      .ov-banner-r .ov-refresh{width:auto;}
      .ov-banner>.ov-banner-photo{width:70%;opacity:.55;}
      .ov-mwrap{display:flex;}
      .ov-mwrap>.ov-mdonut{border-right:0;border-bottom:1px solid var(--c-border);flex-direction:row;}
    }
    @media (max-width:640px){
      .ov-banner{grid-template-columns:minmax(0,1fr);gap:10px;padding:14px;min-height:0;}
      .ov-banner-brand{justify-content:flex-start;}
      .ov-banner-logo{height:52px;}
      .ov-banner>.ov-banner-photo{width:100%;opacity:.22;-webkit-mask-image:none;mask-image:none;}
      .ov-banner-r{grid-column:auto;padding:10px 12px;}
      .ov-kmain{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
      .ov-km{padding:10px 11px;}
      .ov-km-l{font-size:var(--fs-xs);}
      .ov-km-v{font-size:clamp(22px,7vw,30px);}
      .ov-card-h{padding:11px 12px;}
      .ov-card-t{font-size:var(--fs-lg);}
      .ov-card--tl .ov-alert{grid-template-columns:40px 12px minmax(0,1fr);padding:10px 12px;}
      .ov-card--tl .ov-alert::before{left:calc(12px + 40px + 10px + 5px);}
      .ov-card--tl .ov-ago{display:none;}
      .ov-mleg{flex:1 1 100%;}
    }
    .ov-strow>.ov-st-name::before{display:none !important;}
    @media (max-width:860px){.mes-sidebar:not(.mes-sidebar--open){box-shadow:none !important;}}
    @media (max-width:860px){
      .ov-st-pct{flex-direction:row;flex-wrap:wrap;align-items:center;gap:4px 10px;}
      .ov-st-pct>.ov-pbar{flex:1 1 55%;}
      .ov-st-pct>.ov-pct{flex:0 0 auto;}
      .ov-st-pct>small{flex:1 0 100%;}
    }
    /* Bảng đơn hàng: thẻ hẹp → mỗi đơn 2 dòng, không mất cột nào. Dùng media query thường (bộ phân tích CSS của jsdom trong test không hỗ trợ container query).
       Thẻ đơn hàng hẹp khi: màn 1500–2199px (thẻ chiếm ~64% bên cạnh cột hoạt động) hoặc màn ≤1400px (thẻ gần full-width nhưng sidebar chiếm chỗ). */
    @media (min-width:1500px) and (max-width:2199px){
      .ov-orow--h{display:none;}
      .ov-orow{grid-template-columns:repeat(12,minmax(0,1fr));gap:6px 10px;align-items:start;padding:11px 14px;}
      .ov-orow>div[data-l]::before{content:attr(data-l);display:block;font-size:calc(11px*var(--amg-fs));color:var(--c-faint);font-weight:600;}
      .ov-orow>div:nth-child(1){grid-column:span 5;order:1;}
      .ov-orow>div:nth-child(7){grid-column:span 3;order:2;}
      .ov-orow>div:nth-child(8){grid-column:span 4;order:3;}
      .ov-orow>div:nth-child(2){grid-column:span 2;order:4;}
      .ov-orow>div:nth-child(3){grid-column:span 2;order:5;}
      .ov-orow>div:nth-child(4){grid-column:span 2;order:6;}
      .ov-orow>div:nth-child(5){grid-column:span 2;order:7;}
      .ov-orow>div:nth-child(6){grid-column:span 2;order:8;}
      .ov-orow>div:nth-child(9){grid-column:span 2;order:9;}
      .ov-o-name::before{display:none !important;}
    }
    @media (max-width:1400px){
      .ov-orow--h{display:none;}
      .ov-orow{grid-template-columns:repeat(12,minmax(0,1fr));gap:6px 10px;align-items:start;padding:11px 14px;}
      .ov-orow>div[data-l]::before{content:attr(data-l);display:block;font-size:calc(11px*var(--amg-fs));color:var(--c-faint);font-weight:600;}
      .ov-orow>div:nth-child(1){grid-column:span 5;order:1;}
      .ov-orow>div:nth-child(7){grid-column:span 3;order:2;}
      .ov-orow>div:nth-child(8){grid-column:span 4;order:3;}
      .ov-orow>div:nth-child(2){grid-column:span 2;order:4;}
      .ov-orow>div:nth-child(3){grid-column:span 2;order:5;}
      .ov-orow>div:nth-child(4){grid-column:span 2;order:6;}
      .ov-orow>div:nth-child(5){grid-column:span 2;order:7;}
      .ov-orow>div:nth-child(6){grid-column:span 2;order:8;}
      .ov-orow>div:nth-child(9){grid-column:span 2;order:9;}
      .ov-o-name::before{display:none !important;}
    }
    @media (max-width:660px){
      .ov-orow{grid-template-columns:repeat(2,minmax(0,1fr));}
      .ov-orow>div{grid-column:span 1 !important;order:0 !important;}
      .ov-orow>div:nth-child(1),.ov-orow>div:nth-child(9){grid-column:1/-1 !important;}
      .ov-orow>div:nth-child(1){order:-1 !important;}
    }

    /* ═══ v88 — Tổng quan: Đơn hàng cần chú ý cao bằng cột Hoạt động + Cảnh báo; giao diện hiện đại ═══ */
    .ov-card--orders,.ov-side>.ov-card{border-radius:16px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 8px 24px -12px rgba(15,23,42,.14);}
    .ov-card--orders .ov-card-h,.ov-side>.ov-card .ov-card-h{padding:14px 20px;border-bottom:1px solid var(--c-border);background:linear-gradient(180deg,var(--c-panel),var(--c-panel2));}
    .ov-card--orders .ov-card-t>svg,.ov-side>.ov-card .ov-card-t>svg{width:30px;height:30px;padding:6px;border-radius:9px;background:color-mix(in srgb,var(--c-blue) 12%,transparent);color:var(--c-blue);box-sizing:border-box;}
    .ov-card--orders .ov-card-n,.ov-side>.ov-card .ov-card-n{font-size:var(--fs-xs);padding:2px 9px;border-radius:99px;background:var(--c-inset);border:1px solid var(--c-border);color:var(--c-dim);}
    /* tab lọc dạng viên thuốc có huy hiệu số lượng */
    .ov-card--orders .ov-otabs{gap:6px;padding:12px 20px 4px;border-bottom:0;}
    .ov-card--orders .ov-otab{display:inline-flex;align-items:center;gap:7px;padding:6px 8px 6px 12px;border:1px solid var(--c-border);background:var(--c-panel);transition:background .15s,border-color .15s,color .15s;}
    .ov-card--orders .ov-otab:hover{background:var(--c-panel2);border-color:var(--c-border2);}
    .ov-otab-n{min-width:22px;height:20px;padding:0 6px;border-radius:99px;display:inline-flex;align-items:center;justify-content:center;font-size:var(--fs-xs);font-weight:800;background:var(--c-inset);color:var(--c-dim);font-variant-numeric:tabular-nums;}
    .ov-card--orders .ov-ofilters{padding:10px 20px 12px;border-bottom:1px solid var(--c-border);}
    .ov-card--orders .ov-ofilters .mes-input{border-radius:10px;}
    .ov-card--orders .ov-pill{border-radius:10px;}
    /* bảng: tiêu đề dính trên đầu, mỗi dòng có vạch trạng thái bên trái */
    .ov-card--orders .ov-card-b{display:flex;flex-direction:column;min-height:0;flex:1 1 auto;}
    .ov-card--orders .ov-otbl{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;max-height:clamp(420px,62vh,720px);scrollbar-gutter:stable;}
    .ov-card--orders .ov-orow--h{position:sticky;top:0;z-index:2;background:var(--c-inset);border-bottom:1px solid var(--c-border2);padding-top:10px;padding-bottom:10px;}
    .ov-card--orders .ov-orow{padding:12px 20px 12px 17px;border-left:3px solid transparent;transition:background .15s,border-color .15s;}
    .ov-card--orders button.ov-orow:hover{background:color-mix(in srgb,var(--c-blue) 5%,var(--c-panel));}
    .ov-card--orders .ov-orow--overdue{border-left-color:var(--c-red);}
    .ov-card--orders .ov-orow--risk{border-left-color:var(--c-violet,#7C3AED);}
    .ov-card--orders .ov-orow--soon,.ov-card--orders .ov-orow--paused{border-left-color:var(--c-amber);}
    .ov-card--orders .ov-orow--producing,.ov-card--orders .ov-orow--waiting{border-left-color:var(--c-blue);}
    .ov-card--orders .ov-o-name b{font-size:var(--fs-md);font-weight:700;}
    .ov-card--orders .ov-chip{font-size:var(--fs-xs);white-space:nowrap;}
    .ov-card--orders .ov-more{position:sticky;bottom:0;background:var(--c-panel);border-top:1px solid var(--c-border);padding:10px 20px;}
    /* cột bên: danh sách là các hàng thoáng, huy hiệu & thời gian rõ ràng */
    .ov-side>.ov-card .ov-alert{padding:12px 20px;gap:12px;transition:background .15s;}
    .ov-side>.ov-card .ov-alert:last-child{border-bottom:0;}
    .ov-side>.ov-card .ov-at{font-size:var(--fs-md);font-weight:700;}
    .ov-side>.ov-card .ov-badge{height:26px;min-width:26px;box-shadow:0 2px 6px -2px rgba(0,0,0,.3);}
    .ov-card--alerts .ov-alert{border-left:3px solid transparent;}
    .ov-card--alerts button.ov-alert:hover{border-left-color:var(--c-red);}
    .ov-card--alerts .ov-ago{padding:4px 10px;border-radius:99px;background:color-mix(in srgb,var(--c-blue) 10%,transparent);}
    .ov-card--tl .ov-alert{padding:12px 20px;}
    .ov-card--tl .ov-alert::before{left:calc(20px + 48px*var(--amg-fs,1) + 10px + 5px);}
    .ov-side .ov-alist{scrollbar-gutter:stable;}
    /* Màn rộng (≥1500px): hai cột đặt cạnh nhau → ba thẻ CAO BẰNG NHAU.
       Thẻ Đơn hàng quyết định chiều cao hàng; cột bên bị "contain:size" nên không làm hàng cao thêm, rồi giãn đầy bằng hàng; Hoạt động và Cảnh báo chia đôi, mỗi thẻ tự cuộn bên trong. */
    @media (min-width:1500px){
      .ov-grid--ops{align-items:stretch;}
      .ov-grid--ops>.ov-card--orders{height:100%;}
      .ov-grid--ops>.ov-side{contain:size;min-height:0;}
      .ov-grid--ops>.ov-side>.ov-card{flex:1 1 0;min-height:0;}
      .ov-grid--ops>.ov-side>.ov-card>.ov-card-b{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;}
      .ov-grid--ops>.ov-side .ov-alist{flex:1 1 auto;min-height:0;max-height:none;}
    }
    /* Màn hẹp: cột bên thành lưới 2 cột — hai thẻ cao bằng nhau */
    @media (max-width:1499px) and (min-width:861px){
      .ov-side{align-items:stretch;}
      .ov-side>.ov-card{height:100%;}
      .ov-side .ov-alist{max-height:clamp(300px,44vh,460px);}
      .ov-card--orders .ov-otbl{max-height:clamp(380px,56vh,620px);}
    }
    @media (max-width:860px){
      .ov-card--orders .ov-otabs,.ov-card--orders .ov-ofilters{padding-left:14px;padding-right:14px;}
      .ov-card--orders .ov-otbl{max-height:none;}
    }
    /* ═══ v95.2 · Thẻ đơn hàng mobile + thanh điều hướng dưới ═══ */
    .od-row.od-row--card{align-items:stretch;min-height:0;gap:10px;padding:14px;}
    .odm-head{display:flex;align-items:center;gap:8px;}
    .odm-head>.od-no{flex:0 0 auto;min-width:18px;}
    .odm-head>div:nth-child(2){flex:1 1 0;min-width:0;}
    .odm-head>.od-prio,.odm-head>.od-act{flex:0 0 auto;}
    .odm-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;}
    .odm-mat{font-size:var(--fs-sm);color:var(--c-dim);}
    .odm-mat b{color:var(--c-text);}
    .odm-qty{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:12px;background:var(--c-inset);}
    .odm-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:8px;}
    .odm-dates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:8px;}
    .odm-dates .od-date{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;}
    .od-row--card>.od-flow{display:flex;flex-direction:column;gap:6px;}
    .od-row--card .od-steps{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;}
    .od-row--card .od-step+.od-step::before{width:8px;margin:0 4px 0 5px;}
    .amg-bnav{display:none;}
    @media (max-width:860px){
      .od-row.od-row--card{border-bottom:8px solid var(--c-inset);}
      .mes-content-scroll .pm-kpis{display:flex !important;flex-wrap:nowrap !important;overflow-x:auto;scrollbar-width:none;}
      .mes-content-scroll .pm-kpis>*{flex:0 0 132px;}
      .amg-bnav{display:flex;flex:0 0 auto;position:relative;z-index:200;background:var(--c-panel);border-top:1px solid var(--c-border2);padding:4px 4px calc(4px + env(safe-area-inset-bottom,0px));}
      .amg-bnav-item{flex:1 1 0;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:0;background:none;color:var(--c-dim);font:600 11px/1.2 inherit;font-family:inherit;white-space:nowrap;cursor:pointer;}
      .amg-bnav-item span{display:flex;padding:3px 14px;border-radius:99px;}
      .amg-bnav-item.is-active{color:var(--c-blue);font-weight:800;}
      .amg-bnav-item.is-active span{background:color-mix(in srgb,var(--c-blue) 14%,transparent);}
    }
    @media print{.amg-bnav{display:none !important;}}
    ${typeof amgPremiumCss === "function" ? amgPremiumCss() : ""}
  `);
}
