// Experimental offline geometry gate; no claim of geographic authenticity.
export function validateLoop(points) {
  if (!Array.isArray(points) || points.length < 4) throw Error('Too few points');
  const rad = Math.PI / 180;
  const distance = (a,b) => {
    const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
    return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
  };
  for (const p of points) {
    if (!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||p.lat<40.76||p.lat>40.81||p.lon< -74.00||p.lon> -73.94) throw Error('Invalid Central Park coordinates');
    if (!Number.isFinite(p.ele)) throw Error('Missing elevation');
  }
  if (distance(points[0],points.at(-1))>20) throw Error('Loop not closed');
  let meters=0, area=0, ascent=0;
  const origin=points[0];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=distance(a,b);
    if(d>250) throw Error('Geometry gap');
    meters+=d;
    area+=(a.lon-origin.lon)*(b.lat-origin.lat)-(b.lon-origin.lon)*(a.lat-origin.lat);
    ascent+=Math.max(0,b.ele-a.ele);
  }
  if(meters<9200||meters>10200) throw Error('Unexpected loop length');
  if(area<=0) throw Error('Expected counterclockwise loop');
  return {meters,ascent,direction:'CCW'};
}
