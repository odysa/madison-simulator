// Offline check of actual render geometry, not just the world database.
// Snapshot format in scripts/campus-buildings.json, from building-survey.py
// references[id] = [name, UW number, intersection over union of outlines]
// buildings[] = [index, OSM id, area, inside, UW matches, coverage, p50,
//                p97, ...one array of [east, south, height] triples]
// matches[] = [UW map id, fraction of UW polygon, fraction of OSM polygon]
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {districtStyles} from '../src/district-materials.js';
import {decks} from '../src/district-parking.js';
import {rises} from '../src/district-roofs.js';
import {hasLandmark} from '../src/landmarks.js';
import {academicDoors} from '../src/directory-doors.js';

const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const samples=JSON.parse(read('scripts/campus-buildings.json'));
const campus=new Map(samples.buildings.map(row=>[row[0],row]));
const recent=new Set([
  38856035,1531310168,1391651477,153060482,916831421,484383229,1000383053,
  490171328,894733524,-17899257,1543013592,1595830796,907777252,153640713,153630414
]);
const special=new Set([107463323,107463313,-19566386,102234779,37257115,-2071317,38855412,107463303,-17899257,153060482,175346220,38856035,37516017,56997838,412588608,37965574,-18858953,153060483,153060489,-2075103,
  39201164,153640713,153063316,1531310168,1391651477,916831421,173709889,
  37749302,37749299,37751511,153640720,173710620,173710621,37965212,39201161,38953076,39015616,49982700,38856039,37748615,39201160,295708135,-18849422,1543013592,153630414,36969789,38064535,484383229,56997836,37256547,338130757,360719077,1000383053]);
const flags=new Set([101606146,193492268,1000383053,101606150]);
const format=h=>Number.isFinite(h)?h.toFixed(1):'';
const average=a=>a.length?a.reduce((v,p)=>v+p,0)/a.length:null;
const ratio=(a,b)=>b?Math.round(100*a/b)+'%':'';
const osm=id=>'https://www.openstreetmap.org/'+(id<0?'relation/':'way/')+Math.abs(id);
const uw=id=>'https://map.wisc.edu/api/v1/map_objects/'+id+'.geojson';

// Cast each probe vertically against the sloping or horizontal parts
// of the actual mesh. Vertical facade triangles have zero projected area.
function roofErrors(batch,points,base,packed){
  if(!points?.length)return [0,null,null];
  const {pos,idx}=batch;
  const heights=new Float64Array(points.length/3);
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
    const x=pos[a],z=pos[a+2],y=pos[a+1];
    const u=pos[b]-x,v=pos[b+2]-z,U=pos[c]-x,V=pos[c+2]-z;
    const det=u*V-U*v;
    if(Math.abs(det)<.02)continue;
    const x0=x+Math.min(0,u,U),x1=x+Math.max(0,u,U);
    const z0=z+Math.min(0,v,V),z1=z+Math.max(0,v,V);
    for(let k=0;k<points.length;k+=3){
      const X=points[k],Z=points[k+1];
      if(X<x0||X>x1||Z<z0||Z>z1)continue;
      const p=((X-x)*V-(Z-z)*U)/det,q=((Z-z)*u-(X-x)*v)/det;
      if(p< -1e-7||q< -1e-7||p+q>1.0000001)continue;
      const top=y+p*(pos[b+1]-y)+q*(pos[c+1]-y)-base;
      heights[k/3]=Math.max(heights[k/3],top)
    }
  }
  const before=[],after=[];
  for(let j=0;j<heights.length;j++){
    const h=points[j*3+2];
    before.push(Math.abs(packed-h));
    after.push(Math.abs(heights[j]-h))
  }
  return [heights.length,average(before),average(after)]
}

export function audit(){
  const data=JSON.parse(gunzipSync(read('public/world/campus.gz')));
  const heights=gunzipSync(read('public/world/height.gz'));
  const packed=data.buildings.map(b=>b[4]);
  const w=new Campus(data,new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
  const rows=[];
  const budget=[0,0,0];
  for(let index=0;index<w.buildings.length;index++){
    const b=w.buildings[index],source=campus.get(index);
    const [id,label,kind,base,,,,tag]=b;
    if(source&&source[1]!==id)throw Error('World pack changed. Regenerate measurements at '+index);
    const [, ,area,inside,matches,coverage,median,p97,points]=source||[];
    const map=matches?.[0]?.[0],ref=samples.references[map];
    const name=label||ref?.[0]||('Unnamed '+(kind==='university'?'university ':'')+'building '+Math.abs(id));
    const authored=hasLandmark(id)||special.has(id);
    let finish=authored?'site model':decks[id]?'parking deck':districtStyles.get(id)?.name||(tag?'OSM '+tag:'inferred');
    const lodPeaks=[],triangles=[];
    let count=0,before=null,after=null;
    for(let lod=0;lod<3;lod++){
      const m=new Batch();
      building(m,b,w,lod);
      if(!m.idx.length||m.pos.length!==m.tile.length*3||m.idx.length%3)
        throw Error('Invalid building geometry '+index);
      let high=-Infinity;
      for(let i=1;i<m.pos.length;i+=3)high=Math.max(high,m.pos[i]-base);
      if(!Number.isFinite(high))throw Error('No valid roof '+id);
      lodPeaks.push(high);
      triangles.push(m.idx.length/3);
      budget[lod]+=triangles[lod];
      if(!lod&&source){
        if(m.street?.length)finish='street model';
        [count,before,after]=roofErrors(m,points,base,packed[index])
      }
    }
    const reliable=!!source&&coverage>=.7&&count>=8&&!recent.has(id);
    const notes=[];
    if(source){
      if(!map)notes.push('no UW match');
      else if(ref[2]<.85)notes.push('plan');
      if(recent.has(id))notes.push('changed since 2017');
      else if(!reliable)notes.push('sample gap');
      else if(after>=4)notes.push('height');
      if(finish==='inferred')notes.push('finish');
      if(flags.has(id))notes.push('separate review')
    }
    rows.push({index,id,name,kind,x:b.x,z:b.z,area,inside,source:!!source,map,ref,matches,
      packed:packed[index],coverage,median,p97,lodPeaks,triangles,count,before,after,reliable,
      finish,authored,plates:!!rises[id],portal:!!academicDoors[id]&&!flags.has(id),notes})
  }
  return {rows,budget}
}

function csv(rows){
  console.log('index,osm_id,name,class,x_m,z_m,campus,inside_boundary,packed_area_m2,map_id,uw_no,group_outline_iou,all_matches,packed_height_m,p50_m,p97_m,lidar_coverage,near_peak_m,medium_peak_m,far_peak_m,probe_count,packed_mae_m,modeled_mae_m,profile,finish,portal,review,osm_url,uw_url');
  for(const r of rows){
    const cells=[r.index,r.id,r.name,r.kind,format(r.x),format(r.z),Number(r.source),r.inside,r.area,
      r.map,r.ref?.[1],r.ref?.[2],r.matches?.map(v=>v.join('/')).join(' '),r.packed,r.median,r.p97,r.coverage,...r.lodPeaks.map(format),
      r.count,format(r.before),format(r.after),r.plates?'traced':r.authored?'site':decks[r.id]?'parking':r.finish==='street model'?'street':'footprint',r.finish,
      r.portal?'directory':'',r.notes.join(' / '),osm(r.id),r.map?uw(r.map):''];
    console.log(cells.map(c=>typeof c==='string'?'"'+c.replaceAll('"','""')+'"':c).join(','))
  }
}

// Report the measured scope and keep mismatches visible. No threshold is
// used to select entries for the full inventory emitted by --csv.
function weighted(rows,key){
  const n=rows.reduce((v,r)=>v+r.count,0);
  return n?rows.reduce((v,r)=>v+r.count*r[key],0)/n:null
}
// City art changes frequently. Keep profiling numbers available without
// requiring a survey update for each storefront or rail added to the map.
export function detailBudget({rows,budget}){
  const levels=['near','middle','distant'];
  return Object.fromEntries(levels.map((name,i)=>{
    const largest=[...rows].sort((a,b)=>b.triangles[i]-a.triangles[i]||a.index-b.index).slice(0,12);
    return [name,{buildings:rows.length,triangles:budget[i],largest:largest.map(r=>({
      id:r.id,name:r.name,triangles:r.triangles[i]
    }))}]
  }))
}

export function report({rows}){
  const scoped=rows.filter(r=>r.source);
  const withMap=scoped.filter(r=>r.map);
  const references=Object.values(samples.references);
  const reliable=scoped.filter(r=>r.reliable);
  const limited=scoped.filter(r=>r.notes.includes('sample gap'));
  const measured=reliable.filter(r=>r.plates);
  const trace=Object.values(rises);
  const named=scoped.filter(r=>r.authored);
  const changed=scoped.filter(r=>recent.has(r.id));
  const flagged=scoped.filter(r=>r.notes.includes('height')).sort((a,b)=>b.after-a.after);
  const projected=scoped.filter(r=>r.portal);
  const loose=scoped.filter(r=>r.finish==='inferred').sort((a,b)=>b.area-a.area);
  const plans=[...new Map(withMap.filter(r=>r.notes.includes('plan')).map(r=>[r.map,r])).values()]
    .sort((a,b)=>a.ref[2]-b.ref[2]);
  const sampleSize=rows=>rows.reduce((n,r)=>n+r.count,0);
  const table=([title,list])=>
    `| ${title} | ${list.length} | ${sampleSize(list)} | ${weighted(list,'before').toFixed(2)} m | ${weighted(list,'after').toFixed(2)} m |`;
  const linked=r=>`[${r.name}](${osm(r.id)})`;
  const ref=r=>`[${r.ref[0]}](${uw(r.map)})`;
  const match=r=>`${ref(r)} (${ratio(r.ref[2],1)})`;
  const footprintLink='[UW–Madison boundary](https://www.openstreetmap.org/relation/7144092)';
  const summary=[
    '# UW–Madison building survey',
    '',
    'Generated by `node scripts/campus-buildings.mjs --write`. Run the inventory commands below to inspect individual addresses, plans and measurements.',
    '',
    '## Coverage',
    '',
    `* All **${rows.length}** packed building records generated nonempty geometry at three detail levels. Run \`node scripts/campus-buildings.mjs --budget\` for current triangle totals and the twelve largest meshes at each level. The game renders only nearby districts.`,
    `* **${scoped.length}** records were checked in more depth. ${scoped.filter(r=>r.inside).length} have an interior point inside the ${footprintLink}. The rest match a UW polygon or carry a university building classification. This includes clinics, residences, sheds, split wings and some privately owned sites. The figures count footprints, not institutions.`,
    `* **${withMap.length}** records overlap **${references.length}** [UW Campus Map](https://map.wisc.edu/) features. ${references.filter(r=>r[2]>=.85).length} of those features overlap the union of their matching polygons by at least 85% intersection over union. ${scoped.length-withMap.length} records lack this independent footprint check. The comparison uses the packed roof outline before arcade and entrance edits.`,
    `* **${named.length}** site models, **${trace.length}** buildings with **${trace.reduce((n,r)=>n+r.length-2,0)}** additional traced roof sections and **${Object.keys(decks).length}** multilevel parking structures use distinct geometry. ${projected.length} footprints have a directory entrance projected onto a wall. Bespoke entrances are additional.`,
    '',
    '## Roof heights',
    '',
    'The check casts vertical rays against the actual close meshes. It compares their roof heights with the [USGS 3DEP Dane County 2017](https://usgs-lidar-public.s3.amazonaws.com/WI_DaneCo_2017/ept.json) building returns, sampled every 9 m with a 3 × 3 m median and 1 m edge clearance. The baseline extrudes each packed footprint to its original single height. Error is mean absolute vertical distance, weighted equally per valid probe.',
    '',
    '| Comparison | Footprints | Probes | Single height | Rendered roof |',
    '| --- | ---: | ---: | ---: | ---: |',
    table(['All eligible sites',reliable]),
    table(['Of those, traced multi-level roofs',measured]),
    '',
    `These are fit statistics. The same point cloud informed the roof traces, so the errors do not measure independent accuracy. Of ${sampleSize(scoped)} candidate probes, results above use footprints with ≥70% coverage and at least 8 probes. ${limited.length} records have insufficient coverage or probes, and ${changed.length} changed substantially after the survey.`,
    '',
    '## Outstanding checks',
    '',
    `* **Mean roof error ≥4 m** — ${flagged.map(r=>linked(r)+' ('+format(r.after)+' m)').join(', ')||'none among eligible records'}. Irregular rooflines, additions and shared walls need street or aerial verification.`,
    `* **Outline overlap below 85%** — ${plans.map(match).join(', ')||'none'}. Differences can reflect roof overhangs, connected wings or survey dates. Open the UW links for the underlying GeoJSON.`,
    `* **Finish inferred** — ${loose.length} footprints still use a generic appearance. The largest include ${loose.slice(0,6).map(linked).join(', ')}. The remaining finish assignments include color and bay families estimated from photos and map tags. They do not certify exact masonry or window counts.`,
    `* **Post-survey construction** — ${changed.map(linked).join(', ')}. Older returns at these locations may describe demolished structures.`,
    '',
    '## Evidence for modeled details',
    '',
    '| Site | Evidence and interpretation |',
    '| --- | --- |',
    '| [Medical Sciences Center](https://map.wisc.edu/api/v1/map_objects/429.geojson) | University Avenue views locate the five bays, limestone portal and four stair flights. Landing profiles, rail heights and window spacing are estimated. [Sources and walking checks](../tests/district-medical-center.md). |',
    '| [Health Sciences Learning Center](https://map.wisc.edu/api/v1/map_objects/397.geojson) | The [UW reference photo](https://map.wisc.edu/api/v1/map_objects/397.geojson), November 2025 Panoramax Highland Avenue views, Dane County aerial and 2024 3DEP locate the recessed east entrance, curved glazed skywalk bend, named sandstone wall, stepped east facade and curved north library wing. Mullion pitches, door recesses and interior penthouse louver details are estimates. |',
    '| [Rennebohm Hall](https://map.wisc.edu/api/v1/map_objects/452.geojson) | [School of Pharmacy photographs](https://pharmacy.wisc.edu/wp-content/uploads/Rennebohm-Hall_019.jpg), the county orthophoto and 2024 3DEP locate the pond gallery, teaching tower and eastern labs. Window depths, stair edges and planting are estimates. [Evidence and checks](../tests/district-rennebohm.md). |',
    '| [American Family Children’s Hospital](https://map.wisc.edu/api/v1/map_objects/644.geojson) | The [west drop-off](https://www.uwhealth.org/locations/american-family-childrens-hospital-169), [southwest view](https://map.wisc.edu/api/v1/map_objects/364.geojson), 2026 Dane County aerials and 2017 3DEP returns establish the rounded lobby, fan, stepped wards and the split approach to [Lot 63](https://www.openstreetmap.org/way/870590652). Wall widths, glazing details, posts, planting and central bronze forms are estimates. See [Highland approach](../tests/district-childrens.md). |',
    '| [Veterinary Medicine North](https://map.wisc.edu/api/v1/map_objects/721.geojson) | The [campus addition](https://cpd.fpm.wisc.edu/projects/vet-med-renov/) replaced the lot after the height survey. The [west lobby](https://api.panoramax.xyz/#focus=pic&pic=1e5f232d-a22c-4edd-b346-b88764b38c44) and [emergency entrance](https://api.panoramax.xyz/#focus=pic&pic=0cc65698-c526-41ee-8e2e-71c5abc65bca) face Easterday Lane. The [2026 aerial](https://dcimapapps.danecounty.gov/arcgisimg/rest/services/ColorOrtho3Inch2026Web/ImageServer) informs the roof garden and overhead links. Heights and grades are estimates. See the [survey notes](../tests/veterinary.md). |',
    '| [Educational Sciences](https://map.wisc.edu/api/v1/map_objects/373.geojson) | The [Johnson Street colonnade](https://api.panoramax.xyz/#focus=pic&pic=e6d2bfd9-cae4-4fa0-bffc-ad13c8f2ebbc) spans a [covered walk](https://www.openstreetmap.org/way/1564547880). LiDAR and county photography locate the two high corners and low lecture roof. Door surrounds, pier spacing and window recesses are estimated. See the [survey notes](../tests/educational-sciences.md). |',
    '| [Babcock Hall](https://www.openstreetmap.org/way/38856035) | The [Dairy Store approach](https://api.panoramax.xyz/#focus=pic&pic=375b22ec-e670-4830-a67d-ac742a4e0aa0) and [west frontage](https://api.panoramax.xyz/#focus=pic&pic=c15643b0-975e-439e-89a9-78c62318fb7b) distinguish the raised retail entrance from the academic stop. UW documents the [three-storey research addition](https://news.wisc.edu/uw-madison-celebrates-completion-of-new-and-improved-babcock-hall/) after the survey. Treads, signs and glazing are estimates. See the [survey notes](../tests/babcock.md). |',
    '| [Stock Pavilion](https://www.openstreetmap.org/way/37516017) | The [National Register description](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/85001504_text), [historic elevations](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/85001504_photos), [north entrance](https://api.panoramax.xyz/#focus=pic&pic=39ac7765-a0ad-49f2-b251-60f91fd9b6a9) and [west return](https://api.panoramax.xyz/#focus=pic&pic=90680b9b-6b17-4bd0-b70f-43e8be8671fc) inform the gables, concrete trim and segmental arches. The 2024 county aerial and 2017 survey show a mixed membrane and tile roof. Fine details, rear doors and stair dimensions are estimated on the packed outline. |',
    '| [Witte Residence Hall](https://www.housing.wisc.edu/undergraduate/residence-halls/witte/) | The [courtyard view](https://www.housing.wisc.edu/wp-content/uploads/sites/168/2026/05/2025-11-03-witte-exterior-1-1600x1067.jpg) and [11th floor](https://www.housing.wisc.edu/wp-content/uploads/sites/168/2026/06/Witte_11th_floor-1237x1600.png) show the double-height lounges, glazed top floor and stair towers. Dimensions are estimated on the packed outline. |',
    '| [Morgridge Hall](https://cai.wisc.edu/morgridge-hall/) and [Levy Hall](https://ls.wisc.edu/irving-and-dorothy-levy-hall) | [Morgridge aerial](https://news.wisc.edu/content/uploads/2025/08/CONSTRUCtION-Drone-CDIS-2025-06-05AD-36.jpg) and [Levy aerial](https://news.wisc.edu/content/uploads/2025/08/CONSTRUCTION-Drone-Irving-Dorothy-Levy-Hall-College-of-Letters-Science-2025-06-05AD-76.jpg) informed setbacks, cantilevers, screen walls and sheltered approaches. Dimensions and completed finishes are estimates. |',
    '| [Chazen Museum of Art](https://www.machado-silvetti.com/the-chazen-museum-of-art) | Architect’s plans and section, the [west entrance](https://news.wisc.edu/content/uploads/2025/10/Chazen_Study_Day_AD21-9086-1200x798.jpg), [bronze wall](https://chazen.wisc.edu/wp-content/uploads/2023/12/Chazen_exterior013-1024x683.jpg) and [Elvehjem](https://map.wisc.edu/api/v1/map_objects/375.geojson) informed the seven skylight boxes and open east, west and center paths beneath the gallery. Service-side windows are approximate. |',
    '| [Hasler Lab](https://limnology.wisc.edu/hasler-lab-overview/) | Recessed ground floor, deck and handrail preserve the [covered lakeside route](https://www.openstreetmap.org/way/533298161). |',
    '| [Agricultural Hall](https://news.wisc.edu/content/uploads/2018/05/Ag_Hall_autumn16_4562-e1649881106393.jpg) and [Lathrop Hall](https://news.wisc.edu/content/uploads/2023/12/Aerial_Campus18_0240.jpg) | [Additional aerial](https://news.wisc.edu/content/uploads/2018/11/Aerial_Campus18_0283.jpg), landings and local grade inform the colonnade, auditorium, clerestory and walkable flights. |',
    '| [Wendt Commons](https://map.wisc.edu/api/v1/map_objects/489.geojson) | The [reference views and elevation checks](../tests/wendt.md) distinguish the recessed north lobby, the lower stair off Randall and the gallery roof. |',
    '| [Bakke](https://news.wisc.edu/content/uploads/2026/12/Bakke_sunset2024-09-24JM_0569.jpg) and [Lakeshore](https://news.wisc.edu/content/uploads/2024/11/Aerial-Lakeshore-neighborhood-2023-10-14JM-1668.jpg) | The aerial and street elevation guide the curved track wing. UW Housing views of [Dejope](https://www.housing.wisc.edu/undergraduate/residence-halls/dejope/), [Waters](https://www.housing.wisc.edu/undergraduate/residence-halls/waters/), [Tripp](https://www.housing.wisc.edu/undergraduate/residence-halls/tripp/) and [Kronshage](https://www.housing.wisc.edu/undergraduate/residence-halls/kronshage/) distinguish stone gables, tile roofs and dining wings. |',
    '| [McArdle](https://mcardle.wisc.edu/history/) and [Water Science](https://map.wisc.edu/api/v1/map_objects/488.geojson) | The [laboratory photograph](https://mcardle.wisc.edu/wp-content/uploads/sites/781/2019/10/McArdle_MC1_perspectiveCX.jpg) informed the approximate module of the polychrome facing and the setbacks. The map photograph shows Water Science’s east loading door, arched transom and stepped gable. |',
    '| [Weeks Hall](https://map.wisc.edu/api/v1/map_objects/389.geojson) | The [Geology Museum](https://museum.geoscience.wisc.edu/visit/) approach follows the raised walk through the [Dayton opening](https://api.panoramax.xyz/#focus=pic&pic=44b23d0b-a533-4848-8e78-ce1d327f7063). The court and stepped roof use 3DEP returns. Bridge levels, wall details, doors and landscaping are estimates. [Sources and checks](../tests/weeks.md). |',
    '| [Engineering Centers Building](https://map.wisc.edu/api/v1/map_objects/376.geojson) | The north plaza, east glass lobby, bridge over Engineering Drive and barrel roof use street photos, Dane orthophotos and 3DEP. Tread count, glass divisions, door recesses and soffit height are estimates. [Sources and checks](../tests/engineering-centers.md). |',
    '| [WARF Office Building](https://map.wisc.edu/api/v1/map_objects/487.geojson) | The chamfered corner piers, 7-bay finned facades, paired upper windows, two ~9 m recessed northeast corners, rooftop enclosures and north approach stairs to Walnut Street use UW photography, Panoramax street views, the 2026 Dane County orthophoto and 3DEP. Fin depths, tread dimensions and plaza planters are estimates. [Sources and checks](../tests/warf.md). |',
    '| [Art Lofts](https://art.wisc.edu/about/locations-hours-tours/) | The [UW Art plan](https://art.wisc.edu/wp-content/uploads/sites/3/2017/02/ArtLoftsFloorplan.pdf) and [campus photo](https://map.wisc.edu/api/v1/map_objects/521.geojson) locate the entrance at the end of Frances Street. Ramp levels and the open red frame use 3DEP. The hardware, furniture and warehouse cladding are estimates. [Sources and checks](../tests/art-lofts.md). |',
    '| [Kellner Family Athletic Center](https://badgersbuildingchampions.com/) | The Wisconsin Athletics site plan and [UW photo of Veterans Memorial Plaza](https://news.wisc.edu/content/uploads/2026/12/Camp-Randall-Athletic-Center-2026-12-04TW-8402-1200x799.jpg) inform the barrel roof, public steps and fitness center frontage. Stair count and plaza height are estimated. |',
    '| [Kohl Center](https://map.wisc.edu/api/v1/map_objects/411.geojson) and [greenhouses](https://livingcollection.biology.wisc.edu/wp-content/uploads/sites/780/2026/08/Aerial_Campus18_0238-1600x1067.jpg) | The curved atrium, [autumn banners](https://news.wisc.edu/content/uploads/2025/11/campus-autumn-2025-10-24JM_1850.jpg), [D.C. Smith](https://map.wisc.edu/api/v1/map_objects/464.geojson) barrel vault and [Walnut Street](https://map.wisc.edu/api/v1/map_objects/395.geojson) gables follow UW imagery. |',
    '| [Pres House Apartments](https://phapts.com/) and [Pres House](https://preshouse.org/) | [BWZ Architects](http://www.bwzarchitects.com/pres-house.html), 2026 Panoramax street panoramas and [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:University_Presbyterian_Church_and_Student_Center) informed the 7-story limestone arcade, curved balconies, canted bays, West gable, Fitch Court carport and chapel lantern tower. Dimensions and relief details are estimates. |',
    '| [Nicholas Recreation Center](https://recwell.wisc.edu/locations/nick/) | Rebuilt after the 2017 survey along Dayton and Lake streets ([way 1000383053](https://www.openstreetmap.org/way/1000383053)). Alternating double-height athletic curtain walls, ribbed zinc-grey metal and terracotta accent panels, continuous champagne-bronze horizontal fascia bands, recessed Dayton and Lake entries with cantilevered canopies, and stepped rooftop gymnasium clerestory and acoustic louver screens are estimated on the packed outline. |',
    '',
    '## Reproduce the inventory',
    '',
    '```sh',
    'node scripts/campus-buildings.mjs --check',
    'node scripts/campus-buildings.mjs --budget',
    'node scripts/campus-buildings.mjs --csv > campus.csv',
    'node scripts/campus-buildings.mjs --all --csv > all-buildings.csv',
    'node tests/district-geometry.mjs',
    '```',
    '',
    'The CSV includes OpenStreetMap and UW links, location in local metres, finish, profile, probe counts, model peaks and flags. A negative OSM ID indicates a relation. `all_matches` lists the UW map ID, fraction of that UW polygon covered and fraction of the packed footprint covered. A match requires over 9 m² of overlap and over 30% of either polygon. Compare a single mapped building against all its wings before interpreting a low score.',
    '',
    'The checked-in measurements make the audit offline. To remeasure, supply `campus.json` and `cloud.npz` from the map compilation inputs. With Python 3, NumPy and Shapely 2, run `python3 scripts/building-survey.py "$MENDOTA_DATA" --fetch` to cache the listed UW reference polygons, or use `--cache DIR` for an existing cache. Regenerate the traced plates with `python3 scripts/building-plates.py` and refresh this file with `node scripts/campus-buildings.mjs --write`. The traces are reviewed dimensions. New footprints require review before regenerating.',
    '',
    'Basemap and outlines © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Campus Map features and linked reference photos belong to their respective publishers. The models use original geometry. No images from these links are embedded.',
    ''
  ];
  return summary.join('\n')
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=new Set(process.argv.slice(2));
  const results=audit();
  if(args.has('--budget'))console.log(JSON.stringify(detailBudget(results),null,2));
  else if(args.has('--csv'))csv(args.has('--all')?results.rows:results.rows.filter(r=>r.source));
  else {
    const text=report(results),url=new URL('docs/campus-buildings.md',root);
    if(args.has('--write'))writeFileSync(url,text);
    else if(args.has('--check')){
      if(read('docs/campus-buildings.md').toString()!==text)
        throw Error('Building geometry or survey changed. Review and regenerate with --write.');
      console.log('Campus building inventory matches rendered geometry.');
      console.log('Near / middle / distant triangles',results.budget.join(' / '))
    }else process.stdout.write(text)
  }
}
