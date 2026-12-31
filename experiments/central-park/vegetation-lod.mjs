// Experimental deterministic vegetation LOD, distances in meters.
// Hysteresis avoids switching meshes repeatedly near a boundary.
export function vegetationLOD(distance, previous = null, vr = false) {
  if (!Number.isFinite(distance) || distance < 0) throw new RangeError('distance');
  const limits = vr ? [22, 65, 140] : [35, 100, 220];
  let level = previous === null ? limits.filter(x => distance >= x).length : previous;
  if (!Number.isInteger(level) || level < 0 || level > 3) throw new RangeError('previous');
  while (level < 3 && distance >= limits[level] * 1.1) level++;
  while (level > 0 && distance < limits[level-1] * 0.9) level--;
  return level; // 0 detailed, 1 simplified, 2 billboard, 3 culled
}
