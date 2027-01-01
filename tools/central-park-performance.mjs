// Pure frame-time analysis; feed measured requestAnimationFrame or XR frame intervals in ms.
// No hardware performance claims are made by this module.
export function summarizeFrames(intervals) {
  if (!Array.isArray(intervals) || intervals.length < 2 || intervals.some(x => !Number.isFinite(x) || x <= 0)) throw new TypeError('Expected positive frame intervals in milliseconds');
  const sorted = [...intervals].sort((a,b)=>a-b);
  const mean = sorted.reduce((a,b)=>a+b,0)/sorted.length;
  const percentile = p => sorted[Math.ceil(p*sorted.length)-1];
  return {samples:sorted.length, fps:1000/mean, p95Ms:percentile(.95), p99Ms:percentile(.99), over72HzBudget:sorted.filter(x=>x>1000/72).length/sorted.length};
}
export function compareFrames(baseline,candidate) {
  const before=summarizeFrames(baseline), after=summarizeFrames(candidate);
  return {before,after,fpsChangePercent:100*(after.fps/before.fps-1),p95ChangePercent:100*(after.p95Ms/before.p95Ms-1)};
}
