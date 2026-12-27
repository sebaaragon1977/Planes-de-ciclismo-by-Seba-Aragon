// Scenic VR policy, independent of geographic data and rendering engine.
export function scenicVisibility({vr=false, gregarios=true, spectators=true}={}) {
  return {gregarios: !vr && gregarios, spectators: !vr && spectators};
}
