// Validate a closed, ordered GeoJSON LineString before importing a real park loop.
// No coordinates are bundled: this tool does not establish OSM provenance.
export function validateLoop(points, {source} = {}) {
 if (!Array.isArray(points)||points.length<4) throw Error('Too few points');
 for(const p of points) {
  if(!Array.isArray(p)||(p.length!==2&&p.length!==3)||!p.every(Number.isFinite)) throw Error('Invalid coordinate');
  if(p[0]<-74.00||p[0]>-73.94||p[1]<40.75||p[1]>40.81) throw Error('Outside Central Park area');
 }
 const rad=Math.PI/180;
 const dist=(a,b)=>{const h=Math.sin((b[1]-a[1])*rad/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)));};
 const closureGapMeters=dist(points[0],points.at(-1));
 if(closureGapMeters>2) throw Error('Open loop');
 let length=0,area=0,ascent=0,descent=0;
 const elevation=points.every(p=>p.length===3);
 if(!elevation && points.some(p=>p.length===3)) throw Error('Mixed elevation dimensions');
 if(points[0].length===3 && points.at(-1).length===3 && Math.abs(points[0][2]-points.at(-1)[2])>1) throw Error('Elevation discontinuity at loop closure');
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=dist(a,b);
  if(d<0.01) throw Error('Duplicate consecutive coordinate');
  if(d>250) throw Error('Geometry gap exceeds 250 m');
  length+=d;area+=(a[0]-points[0][0])*(b[1]-points[0][1])-(b[0]-points[0][0])*(a[1]-points[0][1]);
  if(a.length===3&&b.length===3){const dz=b[2]-a[2];if(Math.abs(dz)>Math.max(2,d*0.30)) throw Error('Implausible elevation gradient');if(elevation){ascent+=Math.max(0,dz);descent+=Math.max(0,-dz);}}
 }
 length+=closureGapMeters;
 if(elevation){const seamDz=points[0][2]-points.at(-1)[2];ascent+=Math.max(0,seamDz);descent+=Math.max(0,-seamDz);}
 if(length<9000||length>11000) throw Error('Unexpected full-loop length');
 if(area<=0) throw Error('Expected counterclockwise direction');
 return {closureGapMeters,lengthMeters:length,direction:'counterclockwise',ascentMeters:elevation?ascent:null,descentMeters:elevation?descent:null,attribution:source==='OSM'?'© OpenStreetMap contributors':null,attributionUrl:source==='OSM'?'https://www.openstreetmap.org/copyright':null};
}
