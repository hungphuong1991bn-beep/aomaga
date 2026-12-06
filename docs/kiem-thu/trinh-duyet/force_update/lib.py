import subprocess, time, sys, os, shutil
URL='http://127.0.0.1:8791/'
P=F=0
def ok(n,c,x=''):
    global P,F
    if c: P+=1; print('PASS',n)
    else: F+=1; print('FAIL',n,'::',str(x)[:300])
def done():
    print(f'\n{P} pass, {F} fail'); return 1 if F else 0
def deploy(rel,*extra):
    subprocess.check_call([os.path.join(os.environ.get('WORK','/tmp/amg-fu-e2e'),'deploy.sh'),'/tmp/amg-fu-e2e/'+rel])
def reset_site(rel='rel1'):
    shutil.rmtree('/tmp/amg-fu-e2e/site',ignore_errors=True); os.makedirs('/tmp/amg-fu-e2e/site'); deploy(rel)
def start_server():
    subprocess.call(['pkill','-f','server[.]js /tmp/amg-fu-e2e/sit[e]']); time.sleep(.5)
    for f in ('slow_index','no_sw'):
        try: os.remove('/tmp/amg-fu-e2e/'+f)
        except: pass
    s=subprocess.Popen(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'server.js'),'/tmp/amg-fu-e2e/site','8791'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); return s
def overlay(pg): return pg.locator('#amg-force-update')
def wait_lock(pg,t=30000): pg.wait_for_selector('#amg-force-update',state='visible',timeout=t)
INIT="window.__AMG_FORCE_TEST={pollMs:3000,kioskAutoS:3,debug:true};"
def boot(ctx,wait_sw=True):
    pg=ctx.new_page(); logs=[]
    pg.on('console',lambda m: logs.append(m.text)); pg.on('pageerror',lambda e: logs.append('PAGEERR '+str(e)))
    pg.goto(URL); pg.wait_for_function("window.AMG_FORCE",timeout=30000)
    if wait_sw:
        pg.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active))",timeout=30000)
        pg.reload(); pg.wait_for_function("!!navigator.serviceWorker.controller",timeout=30000)
    return pg,logs
