import hashlib, json, re
from playwright.sync_api import sync_playwright
BASE="http://127.0.0.1:8765/index.html"
FAKE=open('/home/claude/src/docs/kiem-thu/fakertdb.js',encoding='utf8').read()
SHIM=open('/tmp/e2e/react_shim.js',encoding='utf8').read()
XLSX_STUB="""window.XLSX={utils:{json_to_sheet:d=>({__d:d}),book_new:()=>({s:[]}),book_append_sheet:(wb,ws,n)=>wb.s.push({n,ws}),aoa_to_sheet:a=>({__a:a}),sheet_to_json:()=>[]},writeFile:(wb,fn)=>{window.__xlsx={fn,wb}}};"""
def sha(u,p): return hashlib.sha256(f"amg:{u}:{p}".encode()).hexdigest()
def users_seed():
    us={"admin":{"username":"admin","role":"admin","fullName":"Quản trị","pwHash":sha("admin","admin123")},
        "nv1":{"username":"nv1","role":"employee","fullName":"Nhân viên 1","pwHash":sha("nv1","nv123")}}
    return us
INIT = "(function(){const module={exports:{}};"+FAKE+"\nconst s=module.exports.makeServer();window.__server=s;module.exports.attach(window,s,{});const U="+json.dumps(users_seed())+";Object.keys(U).forEach(k=>s.patch({['users/'+k]:{d:JSON.stringify(U[k]),t:Date.now()}}));})();"
def open_app(p, viewport=None, tz=None):
    b=p.chromium.launch()
    ctx=b.new_context(viewport=viewport or {"width":1440,"height":900}, **({"timezone_id":tz,"locale":"vi-VN"} if tz else {}))
    pg=ctx.new_page()
    errs=[]
    pg.on("pageerror",lambda e:errs.append("PAGEERROR "+str(e)[:300]))
    pg.on("console",lambda m:errs.append("CONSOLE "+m.text[:300]) if m.type=="error" else None)
    def route(r):
        u=r.request.url
        if "react@18" in u: r.fulfill(body=SHIM,content_type="application/javascript")
        elif "react-dom@18" in u: r.fulfill(body="",content_type="application/javascript")
        elif "prop-types" in u: r.fulfill(body="window.PropTypes={};",content_type="application/javascript")
        elif "recharts" in u: r.fulfill(body="window.Recharts=new Proxy({},{get:(t,k)=>(typeof k===\"string\"?function(){return null}:undefined)});",content_type="application/javascript")
        elif "xlsx" in u: r.fulfill(body=XLSX_STUB,content_type="application/javascript")
        elif u.startswith("http://127.0.0.1"): r.continue_()
        else: r.abort()
    ctx.route("**/*",route)
    pg.add_init_script(INIT)
    return b,pg,errs
def login(pg,user="admin",pw="admin123"):
    pg.goto(BASE); pg.wait_for_selector("input",timeout=15000)
    ins=pg.locator("input")
    ins.nth(0).fill(user); pg.locator("input[type=password]").fill(pw); pg.keyboard.press("Enter")
    pg.wait_for_timeout(1500)
