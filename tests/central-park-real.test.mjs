import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {validateLoop} from '../tools/validate-central-park-loop.mjs';
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
test('published owner-provided GPS route is a closed, valid loop without duplicate points or timestamps',()=>{
 const gpx=read('../rutas/real-central-park-social.gpx');
 const p=[...gpx.matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)"><ele>([^<]+)<\/ele><\/trkpt>/g)].map(m=>[+m[2],+m[1],+m[3]]);
 assert.equal(p.length,417);
 assert.deepEqual(p[0],p.at(-1));
 assert.doesNotMatch(gpx,/<time>/i);
 const result=validateLoop(p);
 assert.ok(Math.abs(result.lengthMeters-9860.84)<1);
 assert.ok(Math.abs(result.ascentMeters-86.21)<.1);
 assert.equal(result.direction,'counterclockwise');
 assert.equal(result.closureGapMeters,0);
});
const mobile=read('../movil.js');
const choice=mobile.slice(mobile.indexOf('  const javierPreview ='),mobile.indexOf('  window.__rvPreview = preview;'));
const choose=vm.runInNewContext('(params,phone)=>{'+choice+';return previewRoute;}');
test('mobile first visit uses Central Park while explicit Tourmalet demo remains available',()=>{
 assert.equal(choose(new URLSearchParams(),true).name,'Real Central Park Social');
 assert.equal(choose(new URLSearchParams('demo=1&tour=1'),true).file,'rutas/tourmalet.gpx');
 assert.equal(choose(new URLSearchParams('demo=1&park=1'),false).file,'rutas/real-central-park-social.gpx');
 assert.equal(choose(new URLSearchParams('demo=1'),true).file,'rutas/real-central-park-social.gpx');
 assert.equal(choose(new URLSearchParams('demo=1&javier=1'),true).file,'rutas/yerba-buena-san-javier.gpx');
 assert.match(mobile,/loadPoints\(points,previewRoute\.name,\{tiles:true,demo:false\}\)/);
 assert.match(mobile,/retry\.href = previewRoute\.url/);
 assert.match(mobile,/share\(ui\.querySelector\("\.share"\), previewRoute\.url\)/);
});
const art=read('../central-park-real-arte.js');
const fn=art.slice(art.indexOf('function selectParkTrees('),art.indexOf('function addTrees('));
const chooseTrees=vm.runInNewContext(fn+';selectParkTrees');
test('textured trees keep the nearest and look-ahead trees within per-species and global budgets',()=>{
 const points=[{kind:0,x:0,z:0,id:0},{kind:0,x:1,z:0,id:1},{kind:1,x:100,z:0,id:2},{kind:1,x:500,z:0,id:3},{kind:2,x:110,z:0,id:4}];
 const cam={x:0,z:0}, front={x:100,z:0};
 const a=chooseTrees(points,cam,front,85,3,[1,1,1]);
 assert.deepEqual(Array.from(a,p=>p.id),[0,2,4]);
 assert.equal(chooseTrees(points,cam,front,85,2,[8,8,8]).length,2);
 assert.equal(chooseTrees([],cam,front,85,3,[1,1,1]).length,0);
 assert.match(art,/cur\.refreshTrees\?\.\(ts\).*__rvVRScenic/);
});

const gpsSource=mobile.slice(mobile.indexOf('  function gpsMetrics('),mobile.indexOf('  function showGpsPreview('));
const metrics=vm.runInNewContext(gpsSource+';gpsMetrics');
test('GPS fallback computes length and ascent independently of WebGL',()=>{
 const a=metrics([{lat:0,lon:0,ele:10},{lat:0,lon:.001,ele:20},{lat:0,lon:.002,ele:15}]);
 assert.ok(Math.abs(a.total-222.39)<.1);assert.equal(a.ascent,10);
 assert.match(mobile,/points=points\|\|await getPreviewPoints\(previewRoute\.file\);showGpsPreview\(ui,points,t\)/);
 assert.match(mobile,/if \(!s \|\| !r\) return fail\(\)/);
});

test('phone demo starts clear and allows panel and playback control in three languages',()=>{
 const block=mobile.slice(mobile.indexOf('    let compact;'),mobile.indexOf('    if (innerWidth < 365'));
 for(const [lang,open,close] of [['es','Menú','Cerrar'],['en','Menu','Close'],['pt','Menu','Fechar']]){
  let clicks=0;
  const element=()=>({children:[],append(...items){this.children.push(...items)},setAttribute(k,v){this[k]=v}});
  const ui={classList:{add(){}},querySelector:s=>s,append(sheet,bar){this.sheet=sheet;this.toggle=bar.children[1]},addEventListener(){}};
  const make=vm.runInNewContext('(phone)=>{'+block+';return compact;}',{
   document:{documentElement:{lang},createElement:element},ui,set(){},previewRoute:{credit:'GPS'},t:[],
   $:id=>({click(){assert.equal(id,'rvPause');clicks++}})
  });
  assert.equal(make(false),undefined);
  const c=make(true), toggle=ui.toggle;
  assert.equal(c.play.hidden,true);
  c.play.onclick();assert.equal(clicks,1);
  assert.equal(toggle.textContent,open);assert.equal(ui.sheet.hidden,true);
  assert.deepEqual(ui.sheet.children,['header','footer']);
  toggle.onclick();assert.equal(toggle.textContent,close);assert.equal(ui.sheet.hidden,false);
  toggle.onclick();assert.equal(ui.sheet.hidden,true);assert.equal(toggle['aria-expanded'],'false');
 }
});

test('canopy shade wraps at lap seam, remains bounded and preserves uncovered road',()=>{
 const light=vm.runInNewContext(art.slice(art.indexOf('function canopyLight('),art.indexOf('function shadeParkRoad('))+';canopyLight');
 const rt={n:101,total:500}, pos={getX:i=>i%2?3:-3,getZ:i=>Math.floor(i/2)*5};
 const clear=light(rt,pos,[]);assert.ok(clear.every(x=>x===1));
 const rgb=light(rt,pos,[{k:99,x:-10.8,z:3.6,h:10,rad:5}]);
 assert.equal(rgb.length,606);assert.ok(rgb.every(x=>x>=.70&&x<=1));
 assert.ok(rgb[0]<rgb[3]);assert.equal(rgb[300],1);assert.deepEqual(rgb.slice(0,6),rgb.slice(-6));
});
