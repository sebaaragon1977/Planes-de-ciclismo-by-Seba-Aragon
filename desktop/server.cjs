const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.gpx':'application/gpx+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.wasm':'application/wasm','.mp3':'audio/mpeg','.ogg':'audio/ogg','.woff2':'font/woff2'};
function startServer(root,port=42671){
 root=path.resolve(root);
 const server=http.createServer((req,res)=>{
  const fail=n=>{res.writeHead(n);res.end();};
  if(!['GET','HEAD'].includes(req.method))return fail(405);
  if(req.headers.host!=='127.0.0.1:'+server.address().port)return fail(403);
  let name;try{name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{return fail(400);}
  if(name.includes('\\')||name.includes('\0'))return fail(400);
  const target=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!target.startsWith(root+path.sep))return fail(403);
  fs.stat(target,(err,st)=>{
   if(err||!st.isFile())return fail(404);
   res.writeHead(200,{'Content-Type':types[path.extname(target).toLowerCase()]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
   if(req.method==='HEAD')return res.end();
   const stream=fs.createReadStream(target);stream.on('error',()=>res.destroy());stream.pipe(res);
  });
 });
 return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve(server);});});
}
module.exports={startServer};
