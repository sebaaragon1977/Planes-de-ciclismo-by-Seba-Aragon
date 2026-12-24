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
