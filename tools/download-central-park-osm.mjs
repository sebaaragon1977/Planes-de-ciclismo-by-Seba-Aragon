// Download raw OSM candidates, not a certified cycling loop.
import {readFile,writeFile} from 'node:fs/promises';
const query=await readFile(new URL('./central-park-osm-query.overpassql',import.meta.url),'utf8');
const response=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(90000)});
if(!response.ok) throw new Error('Overpass HTTP '+response.status);
const data=await response.json();
if(data.remark || !Array.isArray(data.elements)) throw new Error(data.remark || 'Invalid Overpass response');
const ways=data.elements.filter(w=>w.type==='way'&&Array.isArray(w.nodes)&&Array.isArray(w.geometry)&&w.nodes.length===w.geometry.length&&w.geometry.length>1&&w.geometry.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)));
if(!ways.length) throw new Error('No valid OSM candidate ways');
const output={source:'OpenStreetMap',attribution:'© OpenStreetMap contributors',license:'ODbL',copyright:'https://www.openstreetmap.org/copyright',osmTimestamp:data.osm3s?.timestamp_osm_base??null,ways};
await writeFile(process.argv[2]??'central-park-osm-candidates.json',JSON.stringify(output,null,2),{flag:'wx'});
console.log('Saved '+ways.length+' candidate ways; connectivity, direction and elevation remain unverified.');
