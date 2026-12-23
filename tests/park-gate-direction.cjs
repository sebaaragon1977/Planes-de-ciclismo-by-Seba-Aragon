'use strict';
// Synthetic geometry only; not an authentic geographic route.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
test('gate accepts closed loop and rejects reversed or open loop',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'park-direction-'));
  try {
    const file=path.join(dir,'fixture.json');
    const run=points=>{
      fs.writeFileSync(file,JSON.stringify({type:'Feature',geometry:{type:'LineString',coordinates:points}}));
      const r=spawnSync(process.execPath,[path.join(__dirname,'park-route-required.cjs'),file],{encoding:'utf8'});
      assert.ifError(r.error);
      return r;
    };
    const points=Array.from({length:241},(_,i)=>{
      const t=2*Math.PI*i/240;
      return [-73.97+0.008*Math.cos(t),40.785+0.020*Math.sin(t),30];
    });
    const valid=run(points);
    assert.equal(valid.status,0,valid.stdout+valid.stderr);
    const reversed=run([...points].reverse());
    assert.equal(reversed.status,1);
    assert.match(reversed.stdout+reversed.stderr,/expected counterclockwise/);
    const open=run(points.slice(0,-10));
    assert.equal(open.status,1);
    assert.match(open.stdout+open.stderr,/open loop/);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
