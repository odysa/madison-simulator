// List the city and utility street lamps around campus, in src/street-lamps.js.
//
// Source: City of Madison open data, "City Maintained Street Lights - Luminaire" and
// "Utility Maintained Street Lights". https://data-cityofmadison.opendata.arcgis.com/
// Policy: https://www.cityofmadison.com/policy/data. Downloaded 2026-12-31.
//
//   url=https://maps.cityofmadison.com/arcgis/rest/services/Public/OPEN_DATA_TE/MapServer
//   for layer in 28 26; do curl -fsSG "$url/$layer/query" -o lamps-$layer.json \
//     -d f=json -d inSR=4326 -d outSR=4326 -d geometryType=esriGeometryEnvelope \
//     -d orderByFields=OBJECTID -d outFields=* \
//     --data-urlencode where='Removal_Date IS NULL' \
//     --data-urlencode geometry=-89.4345,43.064,-89.3870,43.0815; done
//   node scripts/street-lamps.mjs lamps-28.json lamps-26.json > src/street-lamps.js
//
// The server returns at most 2,000 lamps at a time. The script stops if any are missing.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';

const data=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const height=data('height');
const world=new Campus(JSON.parse(data('campus')),
  new Int16Array(height.buffer,height.byteOffset,height.byteLength/2));
// The projection of scripts/grid.py.
const point=({x,y})=>[(x+89.4)*81440,(43.077-y)*111100].map(Math.round);
const POST_TOP=new Set(['Acorn (Bassett)','Bassett','KIM','Post Top','State Street']);
const SKIPPED=new Set(['Wall Pack']);

const rows=new Map();
for(const file of process.argv.slice(2)){
  const {features,exceededTransferLimit}=JSON.parse(readFileSync(file));
  if(exceededTransferLimit)throw Error(file+' is incomplete. Ask for a smaller area.');
  for(const {attributes:a,geometry} of features){
    if(!geometry||a.Removal_Date||SKIPPED.has(a.Fixture_Type))continue;
    const [x,z]=point(geometry);
    if(world.collide(x,z,0)==='boundary')continue;
    // Two heads on one pole share its place.
    rows.set(x+','+z,[x,z,POST_TOP.has(a.Fixture_Type)?1:0])
  }
}
const list=[...rows.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
console.log(`// Written by scripts/street-lamps.mjs from City of Madison open data. See that file.
// Each lamp is x, z and 1 for a low post-top lamp or 0 for a tall roadside one.
export const STREET_LAMPS=[
${list.reduce((lines,row)=>{
  const text='['+row+'],';
  if(!lines.length||lines.at(-1).length+text.length>100)lines.push('  '+text);else lines[lines.length-1]+=text;
  return lines
},[]).join('\n')}
];`);
