// Offline validation for a candidate Central Park GeoJSON LineString.
// Does not certify OSM provenance or elevation accuracy.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const rad=x=>x*Math.PI/180;
function distance(a,b){const h=Math.sin(rad(b[1]-a[1])/2)**2+Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*Math.sin(rad(b[0]-a[0])/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));}
export function validate(points){
 assert(Array.isArray(points)&&points.length>=20,'Insufficient geometry');
 for(const p of points){assert(Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite),'Missing coordinates/elevation');assert(p[0]>=-74.0&&p[0]<=-73.94&&p[1]>=40.76&&p[1]<=40.81,'Outside park envelope');}
 assert(distance(points[0],points.at(-1))<=10,'Loop not closed');
 let length=0,area=0,ascent=0;
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];const d=distance(a,b);assert(d<=150,'Geometry gap');length+=d;area+=(a[0]+74)*(b[1]-40.76)-(b[0]+74)*(a[1]-40.76);ascent+=Math.max(0,b[2]-a[2]);}
 assert(area>0,'Expected counterclockwise loop');
 assert(Math.abs(length-9680)<=484,'Length outside 5% tolerance');
 assert(ascent>0,'Flat elevation profile');
 return {length,ascent,orientation:'CCW'};
}
if(process.argv[2]){const data=JSON.parse(readFileSync(process.argv[2],'utf8'));const geometry=data.type==='Feature'?data.geometry:data;assert.equal(geometry.type,'LineString');console.log(validate(geometry.coordinates));}
