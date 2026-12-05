import sys; from lib import *
sizes=[tuple(map(int,s.split('x'))) for s in sys.argv[2].split(',')]; label=sys.argv[1]
srv=serve()
with sync_playwright() as p:
    b=p.chromium.launch()
    for (w,h) in sizes:
        ctx,pg,errs=new_page(b,w,h,1,w<800); login(pg); seed(pg); pg.wait_for_timeout(800)
        fullshot(pg, f"{OUT}/{label}_{w}x{h}.png"); print(w,h,errs[:3]); ctx.close()
    b.close()
