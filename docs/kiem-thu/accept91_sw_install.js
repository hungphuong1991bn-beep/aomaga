/* v91 — Service Worker tải bản mới có giới hạn song song + thời gian + thử lại (máy yếu/mạng chập chờn không còn đứng ở 'đang tải') */
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync((process.env.APP_DIR||'../..')+'/sw.js','utf8').replace("FETCH_TIMEOUT_MS = 30000","FETCH_TIMEOUT_MS = 150").replace("setTimeout(res, 700 * n)","setTimeout(res, 5)");
const handlers={},msgs=[],store={};let inflight=0,maxIn=0,calls={};
class Req{constructor(u,o){this.url=u;this.method='GET'}}
const ctx={self:{addEventListener:(t,f)=>handlers[t]=f,clients:{matchAll:()=>Promise.resolve([{postMessage:m=>msgs.push(m)}]),claim(){}},location:{origin:'https://x'},skipWaiting(){}},
 caches:{open:()=>Promise.resolve({put:(u,r)=>{store[u]=r;return Promise.resolve()}}),keys:()=>Promise.resolve([]),delete(){}},
 Request:Req,Response:class{constructor(b,o){this.ok=!o||o.status<400}},URL,AbortController,setTimeout,clearTimeout,console,Promise,Array,Date,Math};
ctx.fetch=(req,opt)=>{const u=req.url;calls[u]=(calls[u]||0)+1;inflight++;maxIn=Math.max(maxIn,inflight);
 return new Promise((res,rej)=>{const fin=f=>{inflight--;f()};
  if(u.includes('Recharts')){ // treo mãi, chỉ thoát khi bị abort
    opt&&opt.signal&&opt.signal.addEventListener('abort',()=>fin(()=>rej(new Error('abort'))));return;}
  if(u.includes('prop-types')) return setTimeout(()=>fin(()=>res({ok:false,status:404})),5);
  setTimeout(()=>fin(()=>res({ok:true,status:200,clone(){return this}})),3)})};
vm.createContext(ctx);vm.runInContext(src,ctx);
let p;handlers.install({waitUntil:x=>p=x});
p.then(()=>{const last=msgs[msgs.length-1];
 console.log((maxIn<=6&&last.done===last.total&&calls['./vendor/Recharts.js']===3?'PASS':'FAIL')+' S1. SW v91: cài đặt không treo khi 1 tệp bị giữ/1 tệp 404 — xong 100%, ≤6 tệp song song, thử lại 3 lần; tiến trình cuối:',JSON.stringify(last),'| song song tối đa:',maxIn,'| số lần thử Recharts:',calls['./vendor/Recharts.js'],'| tệp đã lưu:',Object.keys(store).length);
 console.log(maxIn<=6&&last.done===last.total&&calls['./vendor/Recharts.js']===3?'1 pass, 0 fail':'0 pass, 1 fail');process.exit(maxIn<=6&&last.done===last.total&&calls['./vendor/Recharts.js']===3?0:1)});
setTimeout(()=>{console.log('TREO: cài đặt không kết thúc');process.exit(2)},8000);
