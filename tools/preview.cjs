const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../build/web-mobile');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
if(!fs.existsSync(path.join(root,'index.html')))throw Error('Build web-mobile in Creator first');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+req.url.split('?')[0]);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 if(req.url==='/favicon.ico'){res.writeHead(204).end();return}
 // 试玩时每次刷新读取源配置，无需重新构建。
 const source=file===path.join(root,'settings.json')?path.resolve(__dirname,'../build-templates/web-mobile/settings.json'):file;
 fs.readFile(source,(err,data)=>{
  if(err){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
 });
});
const port=Number(process.env.HCT_PORT)||18737;
server.listen(port,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+port+'/index.html';console.log(url,'Close this window to stop.');
 if(!process.argv.includes('--no-open'))require('node:child_process').execFile('explorer.exe',[url]);
});
