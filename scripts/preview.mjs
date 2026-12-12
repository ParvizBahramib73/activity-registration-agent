import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../backend/api/handler.mjs';
const catalog=JSON.parse(await readFile(new URL('../data/catalog.json',import.meta.url),'utf8'));
const handle=createHandler(catalog);
const assets=new Map([['/','index.html'],['/index.html','index.html'],['/sports.html','sports.html'],['/academy.html','academy.html'],['/site.css','site.css'],['/widget/loader.js','widget/loader.js'],['/widget/frame.html','widget/frame.html'],['/widget/widget.css','widget/widget.css'],['/widget/widget.mjs','widget/widget.mjs']]);
for(const file of ['studio.html','studio.css','studio.mjs','widget/config.mjs','ai-console.html','ai-console.css','ai-console.mjs'])assets.set('/'+file,file);
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8'};
const server=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1');
 if(assets.has(url.pathname)&&req.method==='GET'){
  const file=assets.get(url.pathname);const bytes=await readFile(new URL('../apps/demo/'+file,import.meta.url));
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'X-Content-Type-Options':'nosniff'});res.end(bytes);return;
 }
 if(!url.pathname.startsWith('/api/')&&!['/health','/favicon.ico'].includes(url.pathname)){res.writeHead(404);res.end();return;}
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096){res.writeHead(413);res.end();return;}chunks.push(chunk);}
 const request=new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
 const response=await handle(request);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{if(!res.headersSent)res.writeHead(500);res.end();}
});
server.listen(8787,'127.0.0.1',()=>console.log('Mock preview: http://127.0.0.1:8787'));
