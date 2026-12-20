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

test('mobile fallback stops the 3D timer and detaches visibility handling exactly once', async ()=>{
 const source=mobile.slice(mobile.indexOf('    let points, fallbackStarted='),mobile.indexOf('    if (!s || !r) return fail();'));
 const calls=[], nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'old',click:()=>calls.push('pause'),after:()=>calls.push('retry')});return nodes.get(id);};
 const controls={hidden:false};
 const context={$,s:{riding:true},ui:{querySelector:()=>controls},t:[],previewRoute:{file:'test.gpx',url:'?demo=1'},document:{documentElement:{lang:'en'},removeEventListener:()=>calls.push('detach'),createElement:()=>({})},clearInterval:id=>calls.push('clear:'+id),getPreviewPoints:async()=>[],showGpsPreview:()=>calls.push('gps')};
 const run=vm.runInNewContext('(async()=>{'+source+';paintTimer=42;await fail();await fail();})',context);
 await run();
 assert.deepEqual(calls,['clear:42','detach','pause','gps','retry']);
 assert.equal(controls.hidden,true);
 assert.equal($('rvSpeed').textContent,'–');
});
