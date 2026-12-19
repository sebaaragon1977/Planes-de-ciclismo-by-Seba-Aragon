// Offline importer for an explicitly ordered list of OSM way IDs.
import {validateLoop} from './validate-central-park-loop.mjs';
export function assembleOsmLoop(osm, orderedIds) {
 if (!Array.isArray(orderedIds)||!orderedIds.length||new Set(orderedIds).size!==orderedIds.length) throw Error('Expected unique ordered way IDs');
 const nodes=new Map(osm.elements.filter(e=>e.type==='node').map(e=>[e.id,e]));
 const ways=new Map(osm.elements.filter(e=>e.type==='way').map(e=>[e.id,e]));
 let chain=[];
 for(const id of orderedIds){
  const way=ways.get(id);
  if(!way||!Array.isArray(way.nodes)||way.nodes.length<2) throw Error('Missing or invalid way '+id);
  let ids=[...way.nodes];
  if(chain.length){
   if(chain.at(-1)!==ids[0]&&chain.at(-1)===ids.at(-1)) ids.reverse();
   if(chain.at(-1)!==ids[0]) throw Error('Disconnected OSM ways');
   chain.push(...ids.slice(1));
   } else {
   // Orient the first way towards the second, even if OSM stores it backwards.
   const next=ways.get(orderedIds[1])?.nodes;
   if(Array.isArray(next)&&next.length>=2){
    const endpoints=[next[0],next.at(-1)];
    if(!endpoints.includes(ids.at(-1))&&endpoints.includes(ids[0])) ids.reverse();
   }
   chain=ids;
  }
 }
 if(chain[0]!==chain.at(-1)) throw Error('OSM node loop not closed');
 // A simple park circuit must not revisit an interior OSM node or retrace a way.
 if(new Set(chain.slice(0,-1)).size!==chain.length-1) throw Error('Repeated interior OSM node');
 let points=chain.map(id=>{const n=nodes.get(id);if(!n)throw Error('Missing OSM node '+id);return [n.lon,n.lat];});
 const area=points.slice(1).reduce((s,b,i)=>{const a=points[i],o=points[0];return s+(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);},0);
 if(area<0)points.reverse();
 const validation=validateLoop(points,{source:'OSM'});
 return {type:'Feature',geometry:{type:'LineString',coordinates:points},properties:{...validation,wayIds:[...orderedIds],elevationSource:null,provenanceVerified:false}};
}
