const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{startServer}=require('./server.cjs');
test('local assets, query strings and missing files',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rutaviva-'));fs.writeFileSync(path.join(root,'index.html'),'RutaViva');fs.writeFileSync(path.join(root,'route.js'),'export const route=1;');
 const server=await startServer(root,0),base='http://127.0.0.1:'+server.address().port;
 try{assert.equal(await(await fetch(base+'/')).text(),'RutaViva');const r=await fetch(base+'/route.js?v=1');assert.match(r.headers.get('content-type'),/javascript/);assert.equal(await r.text(),'export const route=1;');assert.equal((await fetch(base+'/missing')).status,404);assert.equal((await fetch(base+'/',{method:'POST'})).status,405);}
 finally{server.closeAllConnections();await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true,force:true});}
});
