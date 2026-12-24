// Offline import gate for an explicitly licensed GeoJSON LineString.
import {validateParkLoop} from './geometry-gate.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const [input,output]=process.argv.slice(2);
if(!input||!output||input===output) throw Error('Usage: node import-osm.mjs input.geojson output.json');
const feature=JSON.parse(readFileSync(input,'utf8'));
if(feature.type!=='Feature'||feature.geometry?.type!=='LineString') throw Error('Expected one ordered LineString feature');
const p=feature.properties??{};
if(p.license!=='ODbL-1.0'||!Array.isArray(p.osmWayIds)||!p.osmWayIds.length||!p.osmWayIds.every(id=>Number.isSafeInteger(id)&&id>0)) throw Error('Missing OSM provenance');
if(!p.sourceDate||!/^\d{4}-\d{2}-\d{2}$/.test(p.sourceDate)) throw Error('Missing source date');
const coordinates=feature.geometry.coordinates;
const metrics=validateParkLoop(coordinates);
writeFileSync(output,JSON.stringify({id:'central-park-real-experimental',attribution:'© OpenStreetMap contributors',license:'ODbL-1.0',licenseUrl:'https://www.openstreetmap.org/copyright',sourceDate:p.sourceDate,osmWayIds:p.osmWayIds,coordinates,metrics},null,2)+'\n',{flag:'wx'});
