# Đo chồng lấn/chữ bị cắt/tràn ngang của mục Gối đầu & bàn giao ở 9 kích thước. Chạy: python3 pipeline_sweep.py
import sys, json
from pipeline_lib import *
SIZES=[(1366,768),(1280,720),(1920,1080),(2560,1440),(3840,2160),(1024,768),(768,1024),(390,844),(360,740)]
MEASURE="""()=>{
 const rows=[...document.querySelectorAll('.pl-st')]; let overlaps=[],clip=[];
 const inter=(a,b)=>!(a.right<=b.left+0.5||b.right<=a.left+0.5||a.bottom<=b.top+0.5||b.bottom<=a.top+0.5);
 for(const r of rows){const cs=[...r.children].filter(c=>getComputedStyle(c).display!=='none');
   for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){if(inter(cs[i].getBoundingClientRect(),cs[j].getBoundingClientRect()))overlaps.push(r.dataset.stage+':'+cs[i].className.split(' ').slice(-1)+'x'+cs[j].className.split(' ').slice(-1));}
   for(const c of cs){ if(c.scrollWidth>c.clientWidth+1) clip.push(c.className.split(' ').slice(-1)+':'+c.scrollWidth+'>'+c.clientWidth); }}
 const sc=document.querySelector('.mes-content-scroll');
 const scrolls=[...document.querySelectorAll('.pl-scroll')].filter(e=>e.scrollWidth>e.clientWidth+1).length;
 const mode=getComputedStyle(document.querySelector('.pl-hd')||document.body).display==='none'?'card':'table';
 const fs=getComputedStyle(document.querySelector('.pl-v')).fontSize;
 return {rows:rows.length,overlaps:[...new Set(overlaps)].slice(0,5),clip:[...new Set(clip)].slice(0,5),innerScroll:scrolls,pageHScroll:sc?sc.scrollWidth>sc.clientWidth+1:null,docX:document.documentElement.scrollWidth>innerWidth+1,mode,numFont:fs};}"""
srv=serve(); res={}
with sync_playwright() as p:
    b=p.chromium.launch()
    for (w,h) in SIZES:
        ctx,pg,errs=new_page(b,w,h,1,w<800); login(pg); pg.evaluate(PL_SEED); pg.wait_for_timeout(1200)
        open_pipeline(pg,w); pg.wait_for_timeout(500)
        m=pg.evaluate(MEASURE); m['errs']=errs[:2]; res[f'{w}x{h}']=m
        fullshot(pg,f"{OUT}/final_{w}x{h}.png"); ctx.close()
    b.close()
for k,v in res.items(): print(k,json.dumps(v,ensure_ascii=False))
