// Feed measured frame intervals in milliseconds; no synthetic FPS claims.
export function frameBudget(samples, targetHz = 72) {
  if (!Array.isArray(samples) || !samples.length || samples.some(x => !Number.isFinite(x) || x <= 0) || !Number.isFinite(targetHz) || targetHz <= 0) throw new RangeError('Invalid frame samples');
  const sorted = [...samples].sort((a,b) => a-b);
  const budgetMs = 1000 / targetHz;
  const meanMs = samples.reduce((a,b)=>a+b,0)/samples.length;
  return { fps: 1000/meanMs, p95Ms: sorted[Math.ceil(sorted.length*.95)-1], budgetMs, missedFraction: samples.filter(x=>x>budgetMs).length/samples.length };
}
