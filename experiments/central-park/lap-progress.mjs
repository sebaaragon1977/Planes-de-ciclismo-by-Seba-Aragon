// Pure experimental lap arithmetic; independent of geographic data.
export function lapProgress(totalMeters, loopMeters) {
  if (!Number.isFinite(totalMeters) || totalMeters < 0 || !Number.isFinite(loopMeters) || loopMeters <= 0) throw new RangeError('Invalid distance');
  const completedLaps = Math.floor(totalMeters / loopMeters);
  if (!Number.isSafeInteger(completedLaps)) throw new RangeError('Lap count exceeds safe integer range');
  return {completedLaps, distanceInLap: totalMeters % loopMeters};
}
