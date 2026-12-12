const {app,BrowserWindow,Menu,dialog,shell}=require('electron');
const path=require('node:path');
const {startServer}=require('./server.cjs');
const ORIGIN='http://127.0.0.1:42671',REPO='sebaaragon1977/Planes-de-ciclismo-by-Seba-Aragon',RELEASES='https://github.com/'+REPO+'/releases';
let win,server,checking=false;
const trusted=url=>{try{return new URL(url).origin===ORIGIN;}catch{return false;}};
function external(url){try{if(new URL(url).protocol==='https:')void shell.openExternal(url);}catch{}}
function newer(a,b){const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;}
async function checkUpdates(manual=false){
 if(checking||!win||win.isDestroyed())return;checking=true;
 try{
  const res=await fetch('https://api.github.com/repos/'+REPO+'/releases?per_page=30',{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  const releases=await res.json(),suffix=process.platform==='darwin'?'-mac-'+process.arch+'.dmg':'-win-'+process.arch+'.exe';
  const release=releases.filter(r=>!r.draft&&/^desktop-v\d+\.\d+\.\d+$/.test(r.tag_name)&&r.assets?.some(a=>a.name.endsWith(suffix))).sort((a,b)=>newer(a.tag_name.slice(9),b.tag_name.slice(9))?-1:1)[0];
  if(!release||!newer(release.tag_name.slice(9),app.getVersion())){if(manual)await dialog.showMessageBox(win,{message:release?'RutaViva está actualizada.':'Todavía no hay una actualización disponible.'});return;}
  const answer=await dialog.showMessageBox(win,{message:'Nueva versión disponible',detail:release.tag_name+(release.prerelease?' (preview)':'')+' — descargá el instalador oficial para actualizar.',buttons:['Descargar actualización','Más tarde'],cancelId:1});
  if(answer.response===0)external(RELEASES+'/tag/'+release.tag_name);
 }catch(e){if(manual&&win&&!win.isDestroyed())await dialog.showMessageBox(win,{type:'warning',message:'No se pudo consultar la actualización.',detail:String(e)});}finally{checking=false;}
}
function picker(contents,ses){
 let pending=null;
 contents.on('select-bluetooth-device',(event,devices,callback)=>{
  event.preventDefault();if(!trusted(contents.getURL()))return callback('');
  if(pending){pending.devices=devices;pending.callback=callback;return;}
  const request={devices,callback};pending=request;
  setTimeout(async()=>{
   try{const list=request.devices.filter(d=>d.deviceName).slice(0,15);
    const a=await dialog.showMessageBox(win,{message:'Seleccioná tu rodillo o sensor Bluetooth',detail:list.length?'Elegí el dispositivo.':'No se encontraron dispositivos encendidos.',buttons:[...list.map(d=>d.deviceName),'Cancelar'],cancelId:list.length,defaultId:list.length});
    request.callback(list[a.response]?.deviceId||'');
   }catch{request.callback('');}finally{pending=null;}
  },4000);
 });
 for(const [eventName,listKey,idKey,nameKey] of [['select-usb-device','deviceList','deviceId','productName'],['select-serial-port','portList','portId','displayName']]){
  ses.on(eventName,async(event,details,callback)=>{
   event.preventDefault();if(!trusted(contents.getURL())||(details.frame&&!trusted(details.frame.url)))return callback('');
   try{const list=(Array.isArray(details)?details:details[listKey]||[]).slice(0,12);
    const a=await dialog.showMessageBox(win,{message:'Seleccioná tu dispositivo USB / ANT+',buttons:[...list.map(d=>d[nameKey]||d.portName||d[idKey]),'Cancelar'],cancelId:list.length,defaultId:list.length});
    callback(list[a.response]?.[idKey]||'');}catch{callback('');}
  });
 }
 const allowed=['bluetooth','bluetooth-scanning','usb','serial','hid','fullscreen'];
 ses.setPermissionCheckHandler((wc,permission,origin)=>trusted(origin||wc?.getURL())&&allowed.includes(permission));
 ses.setPermissionRequestHandler((wc,permission,callback,details)=>callback(trusted(details.requestingUrl||wc?.getURL())&&allowed.includes(permission)));
}
async function create(){
 const root=app.isPackaged?path.join(process.resourcesPath,'web'):path.join(__dirname,'web');
 server=await startServer(root);
 win=new BrowserWindow({width:1440,height:900,minWidth:800,minHeight:520,backgroundColor:'#0b0f14',title:'RutaViva Desktop',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,partition:'persist:rutaviva-desktop'}});
 const ses=win.webContents.session;picker(win.webContents,ses);
 win.webContents.setWindowOpenHandler(({url})=>{external(url);return{action:'deny'};});
 win.webContents.on('will-navigate',(event,url)=>{if(!trusted(url)){event.preventDefault();external(url);}});
 await ses.clearStorageData({storages:['serviceworkers','cachestorage']});
 Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),{label:'RutaViva',submenu:[{label:'Buscar actualizaciones',click:()=>void checkUpdates(true)},{label:'Versión web',click:()=>external('https://sebaaragon1977.github.io/Planes-de-ciclismo-by-Seba-Aragon/')},{type:'separator'},{role:'quit'}]},{role:'editMenu'},{role:'viewMenu'},{role:'windowMenu'}]));
 await win.loadURL(ORIGIN+'/');
 setTimeout(()=>void checkUpdates(),12000);
}
if(!app.requestSingleInstanceLock())app.quit();else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(create).catch(e=>{dialog.showErrorBox('RutaViva Desktop',String(e));app.quit();});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>server?.close());
}
