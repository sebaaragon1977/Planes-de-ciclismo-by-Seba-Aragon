// Experimental Central Park geometry gate. Coordinates are GeoJSON [lon, lat, elevation?].
export function validateParkLoop(points) {
  if (!Array.isArray(points) || points.length < 4) throw Error('Too few points');
  const rad = Math.PI / 180;
  const distance = (a,b) => {
    const h = Math.sin((b[1]-a[1])*rad/2)**2 + Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;
    return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
  };
  for (const p of points) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || p[0]<-74.00 || p[0]>-73.94 || p[1]<40.75 || p[1]>40.81) throw Error('Outside Central Park envelope');
  }
  let length=0, area=0, gain=0;
  const elevationAvailable=points.every(p=>Number.isFinite(p[2]));
  for(let i=0;i<points.length;i++){
    const a=points[i], b=points[(i+1)%points.length];
    const segment=distance(a,b);
    if(segment>250) throw Error('Geometry gap >250 m');
    length+=segment;
    area+=(a[0]+74)*(b[1]-40)-(b[0]+74)*(a[1]-40);
    if(elevationAvailable) gain+=Math.max(0,b[2]-a[2]);
  }
  if(distance(points[0],points.at(-1))>20) throw Error('Loop not closed');
  if(length<9200 || length>10200) throw Error('Unexpected loop length');
  if(area<=0) throw Error('Expected counterclockwise loop');
  return {lengthMeters:length, direction:'counterclockwise', elevationGainMeters:elevationAvailable?gain:null};
}
export function lapPosition(distanceMeters, lengthMeters) {
  if(!Number.isFinite(distanceMeters)||distanceMeters<0||!Number.isFinite(lengthMeters)||lengthMeters<=0) throw Error('Invalid distance');
  return {lap:Math.floor(distanceMeters/lengthMeters)+1, offsetMeters:distanceMeters%lengthMeters};
}
