# Quét toàn bộ tab × toàn bộ độ phân giải: chụp ảnh + đo tràn ngang/chữ bị cắt. Chạy: python3 sweep.py [nhãn] [w1xh1,...] [lọc tab]
import sys, json, re
from lib import *
SIZES = [(320,568),(375,667),(390,844),(768,1024),(1024,768),(1280,720),(1366,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]
LABEL = sys.argv[1] if len(sys.argv) > 1 else "after"
if len(sys.argv) > 2 and sys.argv[2] != "all": SIZES = [tuple(map(int, s.split('x'))) for s in sys.argv[2].split(',')]
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
MEASURE = """() => {
  const sc = document.querySelector('.mes-content-scroll'); if(!sc) return {err:'no scroll'};
  const r0 = sc.getBoundingClientRect(); const bad=[];
  const inScroller = (el)=>{ for(let p=el.parentElement;p&&p!==sc;p=p.parentElement){ const o=getComputedStyle(p); if(/(auto|scroll)/.test(o.overflowX) && p.scrollWidth>p.clientWidth+1) return true; if(/(hidden|clip)/.test(o.overflowX)) return true; } return false; };
  const all=[...sc.querySelectorAll('*')];
  for(const el of all){ const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') continue; const r=el.getBoundingClientRect(); if(r.width===0||r.height===0) continue;
    if(r.right>r0.right+2 && !inScroller(el)){ bad.push((el.tagName+'.'+String(el.className).split(' ')[0]).slice(0,60)+' r='+Math.round(r.right)); } }
  const clip=[]; for(const el of all){ const cs=getComputedStyle(el); if(cs.display==='none') continue; if(el.children.length===0 && el.textContent.trim() && (cs.textOverflow==='ellipsis'||cs.overflow==='hidden') && el.scrollWidth>el.clientWidth+1 && cs.whiteSpace!=='normal') clip.push((el.tagName+'.'+String(el.className).split(' ')[0]).slice(0,40)+':'+el.textContent.trim().slice(0,24)); }
  return {sw: sc.scrollWidth, cw: sc.clientWidth, hscroll: sc.scrollWidth>sc.clientWidth+1, docX: document.documentElement.scrollWidth>window.innerWidth+1, bad: [...new Set(bad)].slice(0,8), nbad: new Set(bad).size, clip:[...new Set(clip)].slice(0,5)}; }"""
res = {}
srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w,h) in SIZES:
        mobile = w < 800
        ctx, pg, errs = new_page(b, w, h, 1, mobile)
        login(pg); seed(pg); pg.wait_for_timeout(500)
        def open_menu():
            if w <= 860:
                hb = pg.locator('.mes-hamburger-btn')
                if hb.count() and hb.first.is_visible(): hb.first.click(); pg.wait_for_timeout(300)
        open_menu()
        labels = [(t.strip() or f"tab{i}") for i, t in enumerate(pg.locator(".mes-nav-item").all_inner_texts())]
        if w <= 860: pg.mouse.click(w-5, h//2); pg.wait_for_timeout(200)
        for i, lab in enumerate(labels):
            if ONLY and not any(o.lower() in lab.lower() for o in ONLY): continue
            if w <= 860 and not pg.locator('.mes-sidebar--open').count(): open_menu()
            it = pg.locator('.mes-nav-item').nth(i)
            try: it.scroll_into_view_if_needed(timeout=2000); it.click(timeout=3000)
            except Exception as e: res[f"{w}x{h}|{lab}"] = {"err": "click: " + str(e)[:80]}; continue
            pg.wait_for_timeout(700)
            m = pg.evaluate(MEASURE); m["errs"] = [e for e in errs][-3:]
            res[f"{w}x{h}|{lab}"] = m
            slug = re.sub(r'[^a-z0-9]+', '-', lab.lower().encode('ascii','ignore').decode()) or f"t{i}"
            pg.screenshot(path=f"{OUT}/{LABEL}_{w}x{h}_{i:02d}_{slug}.png")
        ctx.close()
    b.close()
json.dump(res, open(f"{OUT}/{LABEL}_report.json", "w"), ensure_ascii=False, indent=1)
bad = {k:v for k,v in res.items() if v.get("hscroll") or v.get("nbad") or v.get("err") or v.get("errs")}
print(f"{len(res)} màn đo, {len(bad)} có vấn đề")
for k,v in bad.items(): print(k, "hscroll" if v.get("hscroll") else "", v.get("sw"), v.get("cw"), "bad=", v.get("nbad"), v.get("bad", [])[:3], v.get("err",""), v.get("errs",""))
