'use strict';
// Synthetic fixtures only: verify that the geographic gate rejects invalid routes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const gate = path.join(__dirname,'park-route-required.cjs');
test('geographic gate rejects missing input',()=>{
  const r=spawnSync(process.execPath,[gate],{encoding:'utf8'});
  assert.ifError(r.error);
  assert.equal(r.status,1);
  assert.match(r.stderr,/Pass the actual Central Park/);
});
test('geographic gate rejects missing elevation and out-of-bounds points',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'park-gate-'));
  try {
    const file=path.join(dir,'fixture.json');
    for(const [point,expected] of [
      [[-73.97,40.78],/Missing finite longitude/],
      [[0,0,10],/Point outside Central Park/]
    ]){
      fs.writeFileSync(file,JSON.stringify({type:'Feature',geometry:{type:'LineString',coordinates:Array.from({length:100},()=>point)}}));
      const r=spawnSync(process.execPath,[gate,file],{encoding:'utf8'});
      assert.ifError(r.error);
      assert.equal(r.status,1);
      assert.match(r.stderr,expected);
    }
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
