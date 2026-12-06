// Mô phỏng GitHub Pages: tĩnh, Cache-Control max-age=600 (thử thách bộ đệm), 404 khi thiếu.
const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2], port=+process.argv[3];
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.pem':'text/plain'};
http.createServer((q,r)=>{
  let u=decodeURIComponent(q.url.split('?')[0]); if(u.endsWith('/')) u+='index.html';
  if(fs.existsSync('/tmp/amg-fu-e2e/no_sw')&&/sw\.js$/.test(u)){ r.writeHead(503); return r.end('nf'); }
  const slow=fs.existsSync('/tmp/amg-fu-e2e/slow_index')&&/index\.html$/.test(u)&&!/_fu=/.test(q.url);
  const f=path.join(root,u); if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end('nf'); }
  const go=()=>{ r.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'public, max-age=600'}); fs.createReadStream(f).pipe(r); };
  slow?setTimeout(go,6000):go();
}).listen(port,'127.0.0.1',()=>console.log('up',port));
