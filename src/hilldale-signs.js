/** Shop signs at Hilldale: letters cut from sheet, in the kind of face each
 * shop uses. The letters of the other streets are one alphabet of capitals in
 * a texture that has no room left, so these are outlines instead. They are
 * sharp from the sidewalk and cost about twenty triangles each. */
import * as T from 'three';
import {shade} from './mesh.js';
import {ENAMEL} from './landmark-surfaces.js';
import {letters} from './hilldale-letters.js';
import {simplify,shapes} from './hilldale-outline.js';

// Solids of one outline, near and far, each triangulated the first time it
// is used. A solid is its points, its triangles and its closed edges.
function solids(rings,tolerance){
  return shapes(tolerance?rings.map(r=>simplify(r,tolerance)).filter(r=>r.length>2):rings).map(({ring,holes})=>{
    const points=[ring,...holes].flat(),loops=[];
    let from=0;
    for(const r of [ring,...holes]){loops.push([from,r.length]);from+=r.length}
    const vectors=r=>r.map(([x,y])=>new T.Vector2(x,y));
    return {points,loops,triangles:T.ShapeUtils.triangulateShape(vectors(ring),holes.map(vectors))}
  })
}
const COARSE=34;
const cut=new Map();
function glyph(face,char,coarse){
  const key=face+char+(coarse?1:0);
  let g=cut.get(key);
  if(!g){
    const [advance,...rings]=letters[face][char];
    const parsed=rings.map(text=>{
      const n=text.split(' ').map(Number),ring=[];
      for(let i=0;i<n.length;i+=2)ring.push([n[i],n[i+1]]);
      return ring
    });
    cut.set(key,g={advance,solids:solids(parsed,coarse?COARSE:0)})
  }
  return g
}
// Flat shapes that face the street. `place` maps outline units to meters.
// With `deep` the edges go back to the wall, for letters that stand off it.
function emit(m,list,place,z,tint,tile,deep){
  for(const {points,loops,triangles} of list){
    const at=points.map(place),i=m.tile.length,front=[0,0,1];
    for(const [x,y] of at)m.v([x,y,z],front,tint,x,y,tile);
    for(const [a,b,c] of triangles)m.idx.push(i+a,i+b,i+c);
    if(!deep)continue;
    const side=shade(tint,.72);
    for(const [from,n] of loops)for(let k=0;k<n;k++){
      const [x,y]=at[from+k],[X,Y]=at[from+(k+1)%n];
      m.quad([x,y,z-deep],[X,Y,z-deep],[X,Y,z],[x,y,z],side,ENAMEL)
    }
  }
}
/** Outlines drawn by hand, in their own units, scaled into a box of height h. */
const drawn=new Map();
export function shape(m,rings,x,y,z,h,tint,{tile=ENAMEL,deep=0}={}){
  if(m.buildingLod===2)return;
  let s=drawn.get(rings);
  if(!s){
    const ys=rings.flat().map(p=>p[1]),xs=rings.flat().map(p=>p[0]),size=Math.max(...ys)-Math.min(...ys);
    const fit=rings.map(r=>r.map(([a,b])=>[(a-(Math.min(...xs)+Math.max(...xs))/2)/size*1000,(b-(Math.min(...ys)+Math.max(...ys))/2)/size*1000]));
    drawn.set(rings,s=[solids(fit,0),solids(fit,COARSE*.7)])
  }
  const k=h/1000;
  emit(m,s[m.buildingLod?1:0],([a,b])=>[x+a*k,y+b*k],z,rgb(tint),tile,m.buildingLod?0:deep)
}
const rgb=tint=>shade(tint,1);

// Where every letter of a line stands, and the box around the ink.
const lines=new Map();
function line(text,face,track,slant){
  const key=[face,track,slant,text].join();
  let l=lines.get(key);
  if(l)return l;
  const at=[];
  let pen=0,L=Infinity,R=-Infinity,B=Infinity,H=-Infinity;
  for(const char of text){
    if(char===' '){pen+=270+track;continue}
    if(!letters[face][char])throw Error(`No ${char} in the ${face} letters`);
    const g=glyph(face,char,false);
    at.push([char,pen]);
    for(const s of g.solids)for(const [x,y] of s.points){
      const u=pen+x+y*slant;
      L=Math.min(L,u);R=Math.max(R,u);B=Math.min(B,y);H=Math.max(H,y)
    }
    pen+=g.advance+track
  }
  lines.set(key,l={at,L,R,B,H});
  return l
}
export function measure(text,w,h,{face='sans',track=0,slant=0,squeeze=1}={}){
  const {L,R,B,H}=line(text,face,track,slant),k=Math.min(h/(H-B),w/((R-L)*squeeze));
  return [(R-L)*squeeze*k,(H-B)*k]
}
/** Set one line of letters inside a box w by h around (x,y). Returns the size
 * of the ink. Small lettering is left out at a distance. */
export function sign(m,text,x,y,z,w,h,tint,{face='sans',track=0,slant=0,squeeze=1,tile=ENAMEL,deep=0}={}){
  const {at,L,R,B,H}=line(text,face,track,slant);
  const k=Math.min(h/(H-B),w/((R-L)*squeeze)),W=(R-L)*squeeze*k;
  if(m.buildingLod===2||m.buildingLod===1&&(H-B)*k<.28)return [W,(H-B)*k];
  const ink=rgb(tint);
  m.uaveMetrics?.push({kind:'letters',text,l:x-W/2,r:x+W/2,bottom:y-(H-B)*k/2,top:y+(H-B)*k/2});
  for(const [char,pen] of at)
    emit(m,glyph(face,char,m.buildingLod>0).solids,([a,b])=>[x+(pen+a+b*slant-(L+R)/2)*squeeze*k,y+(b-(B+H)/2)*k],z,ink,tile,m.buildingLod?0:deep);
  return [W,(H-B)*k]
}
