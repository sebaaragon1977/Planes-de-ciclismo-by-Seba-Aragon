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
