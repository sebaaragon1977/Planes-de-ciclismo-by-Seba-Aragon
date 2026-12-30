// Experimental pure VR quality controller; no renderer dependencies.
export function landscapeBudget(vr, frameMs, previous = 1) {
  if (!Number.isFinite(frameMs) || frameMs <= 0) throw new RangeError('frameMs');
  if (!Number.isFinite(previous)) throw new RangeError('previous');
  if (!vr) return {actors:true,spectators:true,scale:1};
  const p = Math.max(0.65, Math.min(1, previous));
  const scale = frameMs > 16.7 ? Math.max(0.65,p-(frameMs > 33.4 ? 0.10 : 0.05))
    : frameMs < 11 ? Math.min(1,p+0.02) : p;
  return {actors:false,spectators:false,scale};
}
