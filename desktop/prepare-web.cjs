const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),dest=path.join(__dirname,'web');
const dirs=new Set(['arboles','iconos','lib','personas','rutas','texturas']);
const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
fs.rmSync(dest,{recursive:true,force:true});
for(const name of tracked){
 const parts=name.split('/');
 if(!(parts.length===1&&/\.(html|js|json|webmanifest|css|png|jpg|svg)$/i.test(name))&&!dirs.has(parts[0]))continue;
 const src=path.join(root,name),out=path.join(dest,name);
 if(!fs.statSync(src).isFile())continue;
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(src,out);
}
if(!fs.existsSync(path.join(dest,'index.html')))throw Error('Missing index.html');
// Desktop always uses the installed assets, never a stale web service worker.
fs.writeFileSync(path.join(dest,'sw.js'),"self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));");
console.log('Packaged local web assets');
