import {summarizeFrames} from './central-park-performance.mjs';
// Call sample(timestamp) from the existing renderer animation loop, not a second loop.
export function createFrameRecorder({warmup=120, capacity=1800}={}) {
  if (!Number.isInteger(warmup)||warmup<0||!Number.isInteger(capacity)||capacity<2||capacity>100000) throw new RangeError('Invalid recording limits');
  let previous=null, skipped=0, count=0, cursor=0;
  const buffer=new Float64Array(capacity);
  return {
    sample(timestamp) {
      if (!Number.isFinite(timestamp)) throw new TypeError('Invalid frame timestamp');
      if (previous!==null && timestamp<=previous) throw new RangeError('Frame timestamps must increase');
      if(previous!==null) {
        if(skipped<warmup) skipped++;
        else {buffer[cursor]=timestamp-previous;cursor=(cursor+1)%capacity;count=Math.min(count+1,capacity);}
      }
      previous=timestamp;
    },
    reset(){previous=null;skipped=0;count=0;cursor=0;},
    report(){return count<2?null:summarizeFrames(Array.from(buffer.subarray(0,count))); }
  };
}
