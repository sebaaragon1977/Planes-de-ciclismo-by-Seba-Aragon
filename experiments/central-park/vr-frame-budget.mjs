// Standalone experimental controller; no geographic accuracy implied.
export function landscapeBudget({vr=false, frameMs=16.7, previous='high'}={}) {
  if (!Number.isFinite(frameMs) || frameMs <= 0) throw new RangeError('Invalid frame time');
  const target = vr ? 1000/72 : 1000/60;
  const quality = frameMs > target*1.15 ? 'low' : frameMs < target*0.85 ? 'high' : previous === 'low' ? 'low' : 'high';
  return {quality, characters: !vr, spectators: !vr, gregarios: !vr,
    treeDistance: quality === 'low' ? 100 : 220,
    shadowDistance: quality === 'low' ? 35 : 80,
    instancing: true};
}

// Stateful adapter for render loops: smooth transient frame spikes and rate-limit changes.
export function createLandscapeController({vr=false, alpha=0.12, dwellMs=1500}={}) {
  if (!(alpha>0 && alpha<=1) || !Number.isFinite(dwellMs) || dwellMs<0) throw new RangeError('Invalid controller options');
  let average=1000/(vr?72:60), quality='high', lastChange=-Infinity, lastTime=-Infinity;
  return function sample(frameMs, nowMs) {
    if (!Number.isFinite(frameMs)||frameMs<=0||!Number.isFinite(nowMs)||nowMs<lastTime) throw new RangeError('Invalid frame sample');
    lastTime=nowMs;
    average += alpha*(Math.min(frameMs,250)-average);
    const next=landscapeBudget({vr,frameMs:average,previous:quality});
    if(next.quality!==quality && nowMs-lastChange>=dwellMs) {quality=next.quality;lastChange=nowMs;}
    return {...landscapeBudget({vr,frameMs:1000/(vr?72:60),previous:quality}), averageFrameMs:average};
  };
}

// Collect actual frame intervals from a render loop, excluding paused sessions.
export function createFrameTelemetry() {
  let previous=null, samples=[];
  return {reset(){previous=null;samples=[];}, sample(nowMs){
    if(!Number.isFinite(nowMs)) throw new RangeError('Invalid timestamp');
    if(previous!==null && nowMs<=previous) throw new RangeError('Non-increasing timestamp');
    if(previous!==null){samples.push(nowMs-previous);if(samples.length>300)samples.shift();}
    previous=nowMs;
  }, report(){if(!samples.length)return null;const sorted=[...samples].sort((a,b)=>a-b);return {frames:samples.length,fps:1000*samples.length/samples.reduce((a,b)=>a+b,0),p95FrameMs:sorted[Math.ceil(sorted.length*.95)-1]};}};
}

// Bridge for the actual animation loop; callbacks only fire on budget changes.
// Reset on XR session entry/exit or visibility changes to exclude paused frames.
export function createLandscapeRenderBridge(applyBudget) {
  if(typeof applyBudget !== 'function') throw new TypeError('Expected budget callback');
  let controller, telemetry, previous, signature;
  function reset(vr=false) {
    controller=createLandscapeController({vr});
    telemetry=createFrameTelemetry();
    previous=null; signature=null;
    const budget=landscapeBudget({vr,frameMs:1000/(vr?72:60)});
    applyBudget(budget); signature=budget.quality;
  }
  reset();
  return {reset, frame(nowMs) {
    if(!Number.isFinite(nowMs)||(previous!==null&&nowMs<=previous)) throw new RangeError('Invalid frame timestamp');
    telemetry.sample(nowMs);
    if(previous!==null) {
      const budget=controller(nowMs-previous,nowMs);
      if(budget.quality!==signature) {applyBudget(budget);signature=budget.quality;}
    }
    previous=nowMs;
  }, report(){return telemetry.report();}};
}
