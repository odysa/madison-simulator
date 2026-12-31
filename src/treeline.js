import * as T from 'three';
import {common,cutoutMaterial} from './light.js';
import {radiance} from './irradiance.js';
import {uploadInstances} from './foliage-upload.js';
import {random,TAU,clamp} from './geo.js';
import {drooping,pineStart,baseHeight} from './twig-conifer.js';
import {crownShape,packShape} from './tree-far-form.js';
import profiles from './tree-far.json' with {type:'json'};

// Match the living tree's fork height, lean and breadth. The dimensions
// also let us align a pair of views at an actual branch junction, which
// keeps the lower trunk continuous while the observer moves.
function growth(s,species){
  const r=random(s),paint=random(s+5149);
  if(species===3){
    const x=.073*(r()-.5);
    const spruce=drooping(s);
    return {angle:0,x,z:-.2*x,h:1,breadth:1,split:pineStart(spruce,r),spruce,dye:[1,1,1]}
  }
  const angle=r()*TAU,lean=(r()-.51)*.131;
  const h=.946+.123*r(),breadth=.947+.18*r();
  r(); // Bark taper before the main fork, as in hardwood().
  const split=.18+.142*r();
  const dye=species===0?[1.054,.855+paint()*.325,.77+paint()*.314]:
    species===1?[1.165,.957+paint()*.361,.869+paint()*.263]:
    [.987+paint()*.19,1.055+paint()*.19,.946];
  return {angle,x:lean*Math.sin(angle),z:lean*Math.cos(angle),h,breadth,split,dye}
}
const examples=profiles.map(p=>growth(p.id*941+325,p.species));
const balances=profiles.map(p=>{
  if(p.species===3)return null;
  const s=p.id*941+325,r=random(s);
  r();r();
  return crownShape([0,0,15,0],0,{s,type:Math.floor(r()*3),species:p.species,wide:p.radius/p.w})
});
function match(a,species,live,h){
  let best=Infinity,index=0;
  for(let j=0;j<profiles.length;j++){
    if(profiles[j].species!==species)continue;
    const b=examples[j];
    if(species===3){
      if(a.spruce===b.spruce)return j;
      continue
    }
    // Compare the first scaffold's azimuth, average crown height and
    // autumn state as well as the shape of the trunk and fork below.
    // A low horizontal limb changes the outline much more than the
    // height of the fork. Compare its level and the vertical spread of
    // the sprays in both measured and growth-adjusted proportions.
    const fine=balances[j],height=h*a.h,sample=15*b.h;
    const score=1.43*Math.abs(a.h-b.h)+2.33*Math.abs(a.split-b.split)+
      .97*Math.abs(a.breadth-b.breadth)+.3*(Math.abs(a.x-b.x)+Math.abs(a.z-b.z))+
      .66*Math.abs(Math.sin(.5*(a.angle-b.angle)))+.16*Math.abs(a.dye[1]-b.dye[1])+
      3.08*Math.abs(live.y/height-fine.y/sample)+2.11*Math.abs(live.y/h-fine.y/15)+
      4.65*Math.abs(live.depth/height-fine.depth/sample)+
      1.88*Math.abs(live.floor/height-fine.floor/sample);
    if(score<best){best=score;index=j}
  }
  return index
}

function layout(t,ground,traits,world){
  const h=t[2],{s,wide,species}=traits;
  const live=species===3?null:crownShape(t,ground,traits,world);
  const actual=growth(s,species),index=match(actual,species,live,h);
  const shape=profiles[index],model=examples[index];
  let width=wide*shape.w*clamp(Math.pow(actual.breadth/model.breadth,.66),.939,1.083);
  // The live terminal sprays saturate at a fixed size in metres. Scale
  // only the structural height, without enlarging the tips of tall trees.
  const buds=species===3?1.11:.83;
  let top=ground+shape.h*h*(actual.h/model.h)+buds*clamp(1-h/15,-.56,.27);
  const base=ground-.64;
  const fine=balances[index];
  let mid,density;
  if(live){
    // Compare crowns in physical metres. The profile contains the same
    // leading branches as the close tree at its own scale of 15 metres.
    const scale=live.radius/fine.radius*shape.radius;
    width+=.712*clamp(scale-width,-.147*width,.164*width);
    top+=.346*clamp(live.peak-fine.peak*h*actual.h/(15*model.h),-.105*h,.097*h);
    // Hold the measured centre at the exchange. A deeper crown exposes
    // more of its side branches. Preserve that projected area, adjusting
    // the outline and the gaps in the canopy separately. Bound the
    // deformation so a very young tree retains its own proportions.
    const offset=clamp((fine.y+.64)/(.64+15*shape.h)-(live.y+.64)/(top-base),-.18,.18);
    const maturity=clamp((h-15)/15,-.66,.883);
    const depth=live.depth/(h*actual.h)-fine.depth/(15*model.h);
    const crown=wide/h-shape.radius/(15*shape.w);
    const rise=(live.peak-live.y)/h-(fine.peak-fine.y)/15;
    top+=(top-base)*clamp(.022*maturity+.054*depth-.279*offset-.042*rise,-.034,.034);
    width*=1.+clamp(.565*depth-.167*crown-.065*Math.max(0,maturity),-.047,.047);
    mid=1.3*offset+.018*maturity-.03+.25*depth;
    density=clamp(1.22*maturity-.181+.36*crown-1.97*depth-.52*offset,-1,1);
  }else{
    const young=clamp((15-h)*.21);
    width*=1.-.079*young;
    // Pines by the steep shore have a much higher first whorl. Pin
    // its level as well as the root and leader at the skyline.
    const first=baseHeight(world,t[0],t[1],h,ground,wide,actual.split);
    const shift=(.64+15*model.split)/(.64+15*shape.h)-(.64+first)/(top-base);
    mid=.947*shift-.027;
    density=.337+.348*young;
  }
  const tint=random(s+510),sun=.907+.137*tint();
  const color=actual.dye.map((c,k)=>sun*(.963+.074*tint())*
    clamp(.376+.624*c/model.dye[k],.838,1.186));
  // normal.z and tile carry the lateral shift at the start of the crown
  // in texture units. All four vertices agree on the centre and the width.
  const factor=.295/width;
  const dx=live?live.leanX/.58:actual.x*h;
  const dz=factor*(live?live.leanZ/.58:actual.z*h);
  // A small turn towards the main scaffold keeps otherwise identical
  // neighbours distinct. Bound it to about half a baked view, so
  // backlighting stays close to the actual direction of the sun.
  const turn=Math.sin(model.angle-actual.angle);
  const row={base,top,width,index,dx:dx*factor,dz,turn,
    r:color[0],g:color[1],b:color[2],flanks:0,span:0};
  packShape(row,live,width,mid,density);
  return row
}

// The campus survey gives each tree a stable index. Fit each tree once
// when its 144 m cell enters view. Keep the shape in 36 bytes per tree,
// including colour and two words copied directly to the GPU attributes.
const books=new WeakMap();
function catalogue(world){
  const trees=world.trees,slots=trees?.length??0;
  let data=books.get(world);
  if(!data||data.slots!==slots||data.trees!==trees||data.street!==world.street){
    const rows=new Float32Array(9*(slots+1));
    data={slots,trees,street:world.street,rows,
      bits:new Int32Array(rows.buffer),paint:new Uint8Array(rows.buffer)};
    books.set(world,data)
  }
  return data
}

function cards(n){
  const positions=new Float32Array(12*n),normals=new Float32Array(12*n);
  const colors=new Int32Array(4*n),tiles=new Float32Array(4*n);
  const uv=new Uint8Array(8*n),words=new Int32Array(8*n);
  const Index=n*4<65536?Uint16Array:Uint32Array;
  const indices=new Index(6*n);
  // Only exact zero and one occur at the corners. Initialise all UVs
  // up front so a renderer can widen them to floats once per geometry.
  for(let a=0;a<uv.length;a+=8)uv[a+2]=uv[a+4]=uv[a+5]=uv[a+7]=1;
  const g=new T.BufferGeometry();
  const shape=new T.InterleavedBuffer(new Int8Array(words.buffer),8);
  g.setAttribute('position',new T.BufferAttribute(positions,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(colors.buffer),4,true));
  g.setAttribute('tile',new T.BufferAttribute(tiles,1));
  g.setAttribute('flanks',new T.InterleavedBufferAttribute(shape,4,0,true));
  g.setAttribute('span',new T.InterleavedBufferAttribute(shape,4,4,true));
  g.setIndex(new T.BufferAttribute(indices,1));
  return {g,positions,normals,tiles,colors,words}
}

function pack(batch,start,trees,world,identity){
  const {positions,normals,tiles,colors,words}=batch;
  const {rows,bits,paint}=catalogue(world);
  let maxWidth=0;
  for(let i=0;i<trees.length;i++){
    const t=trees[i],x=t[0],z=t[1],ground=world.altitude(x,z);
    // Slot zero is temporary for standalone unsurveyed specimens.
    const k=world.trees?.[t.id]===t?9*(t.id+1):0;
    if(!k||!rows[k+2]||rows[k]!==Math.fround(ground-.64)){
      const a=layout(t,ground,identity(t),world);
      rows[k]=a.base;rows[k+1]=a.top;rows[k+2]=a.width;rows[k+3]=a.index;
      rows[k+4]=a.dx;rows[k+5]=a.dz;
      // White is 192, leaving room for sunlit and highly saturated tips.
      const p=(k+6)*4;
      paint[p]=Math.round(a.r*192);
      paint[p+1]=Math.round(a.g*192);
      paint[p+2]=Math.round(a.b*192);
      paint[p+3]=127+Math.round(a.turn*127);
      bits[k+7]=a.flanks;bits[k+8]=a.span
    }
    const j=4*(start+i);
    maxWidth=Math.max(maxWidth,rows[k+2]);
    for(let v=j;v<j+4;v++){
      const p=v*3;
      positions[p]=x;positions[p+1]=rows[k+((v-j)>>1)];positions[p+2]=z;
      normals[p]=rows[k+2];normals[p+1]=rows[k+3];normals[p+2]=rows[k+4];
      tiles[v]=rows[k+5];
      colors[v]=bits[k+6];
      words[v*2]=bits[k+7];words[v*2+1]=bits[k+8]
    }
  }
  return maxWidth
}

function quads(indices,draw,start,n){
  for(let i=0;i<n;i++){
    const b=6*(draw+i),j=4*(start+i);
    indices[b]=j;indices[b+1]=j+1;indices[b+2]=j+2;
    indices[b+3]=j;indices[b+4]=j+2;indices[b+5]=j+3
  }
}

export function distantStand(trees,world,light,identity){
  const group=new T.Group(),n=trees.length;
  if(!n)return group;
  const batch=cards(n),{g}=batch;
  const maxWidth=pack(batch,0,trees,world,identity);
  quads(g.index.array,0,0,n);
  g.computeBoundingSphere();
  g.boundingSphere.radius+=maxWidth;
  group.add(new T.Mesh(g,light.crowns));
  return group
}

// A 144 m stand holds up to nine 48 m survey cells. Reserve its exact
// surveyed capacity once, then fit and upload a cell only on first use.
// Slots are stable even when a cell moves to branches and back. Only the
// index list is compacted, in the same Map order as distantStand().
export class StreamedStand{
  constructor(key,grid,x,z,light){
    this.key=key;this.tiles=new Map();this.slots=new Map();
    const size=grid.step*3,x0=Math.floor(x/size)*size,z0=Math.floor(z/size)*size;
    let n=0;
    for(let i=x0;i<x0+size;i+=grid.step)for(let j=z0;j<z0+size;j+=grid.step){
      const tile=grid.get(i,j);
      if(tile.length){
        this.slots.set(tile,{start:n,draw:-1});
        n+=tile.length
      }
    }
    this.batch=cards(n);
    const {g}=this.batch;
    g.boundingSphere=new T.Sphere();
    g.boundingBox=new T.Box3();
    this.node=new T.Group();
    this.node.name='Tree line '+key;
    this.node.add(new T.Mesh(g,light.crowns))
  }
  add(id,tile,world,identity){
    this.tiles.set(id,tile);
    const slot=this.slots.get(tile);
    if(slot.bounds)return;
    const {start}=slot,{g}=this.batch;
    slot.width=pack(this.batch,start,tile,world,identity);
    const a=g.attributes;
    // The two bottom and two top vertices share an x,z. Use the packed
    // floats here and in flush() to retain Three's original culling sphere.
    slot.bounds=new T.Box3();
    const point=new T.Vector3();
    for(let i=4*start;i<4*(start+tile.length);i+=2)
      slot.bounds.expandByPoint(point.fromBufferAttribute(a.position,i));
    if(this.node.parent){
      // Static usage avoids WebGPU resending untouched attributes on each
      // render pass. Pending ranges survive offscreen frames until drawn.
      for(const attr of [a.position,a.normal,a.tint,a.tile,a.flanks.data]){
        const stride=4*(attr.stride||attr.itemSize);
        attr.addUpdateRange(start*stride,tile.length*stride);
        attr.needsUpdate=true
      }
    }
  }
  remove(id){
    this.slots.get(this.tiles.get(id)).draw=-1;
    this.tiles.delete(id)
  }
  flush(){
    const {g,positions:p}=this.batch,{index,boundingBox:box,boundingSphere:sphere}=g;
    box.makeEmpty();
    let n=0,width=0,first=Infinity,last=0;
    for(const tile of this.tiles.values()){
      const slot=this.slots.get(tile);
      if(slot.draw!==n){
        quads(index.array,n,slot.start,tile.length);
        slot.draw=n;
        first=Math.min(first,n);last=n+tile.length
      }
      box.union(slot.bounds);width=Math.max(width,slot.width);
      n+=tile.length
    }
    // Both renderers respect index.count. No write for a pure tail drop.
    index.count=6*n;
    if(last&&this.node.parent)uploadInstances(index,6*first,6*last);
    const {x,y,z}=box.getCenter(sphere.center);
    let r2=0;
    for(const tile of this.tiles.values()){
      const start=this.slots.get(tile).start*12,end=start+12*tile.length;
      for(let i=start;i<end;i+=12){
        const dx=x-p[i],dz=z-p[i+2],dy=Math.max(Math.abs(y-p[i+1]),Math.abs(y-p[i+7]));
        r2=Math.max(r2,dx*dx+dy*dy+dz*dz)
      }
    }
    sphere.radius=Math.sqrt(r2)+width
  }
}

// Make an individual profile available to the atlas measurement tools.
export function treetop(batch,t,ground,traits,world){
  const row=layout(t,ground,traits,world);
  const [x,z]=t,{base,top,width,index,dx,dz,r,g,b}=row;
  const i=batch.tile.length,n=[width,index,dx],color=[r,g,b];
  batch.v([x,base,z],n,color,0,0,dz);batch.v([x,base,z],n,color,1,0,dz);
  batch.v([x,top,z],n,color,1,1,dz);batch.v([x,top,z],n,color,0,1,dz);
  batch.idx.push(i,i+1,i+2,i,i+2,i+3);
  return width
}

// A rounded, wind-swept canopy. Reproject the nearest two azimuths at
// the fork and along the outer branches. At long range this avoids both
// duplicated stems and the rigid rotation of a flat card about its axis.
const vert=radiance+`
attribute vec4 tint;
attribute float tile;
uniform vec3 modelInfo[16];
uniform vec4 modelCenter[16];
uniform vec2 modelAxes[16];
attribute vec4 flanks,span;
uniform float time;
uniform vec3 sun;
float ellipse(vec2 shape,vec2 axis){
  return shape.x*(axis.x*axis.x-axis.y*axis.y)+shape.y*(2.*axis.x*axis.y);
}
varying vec3 vP,vColor;
varying vec2 vUv;
varying vec4 bearing;
varying vec4 parallax,registration;
varying vec4 opening,transfer;
void main(){
  vec2 delta=cameraPosition.xz-position.xz;
  vec2 front=delta/max(.0001,length(delta));
  vec2 right=vec2(front.y,-front.x);
  vec3 p=position;
  float width=normal.x;
  p.xz+=right*width*(uv.x*2.-1.);
  float phase=position.x*.378+position.z*.529+time*.787;
  p.xz+=vec2(.029,.017)*sin(phase)*uv.y;
  // Two measured probes at the rooted position approximate the local
  // sky fill. Interpolation keeps the understorey cool in a shaded grove
  // without a texture lookup per pixel or a change in the sunlit tops.
  vec3 probe=indirectLight(position,vec3(0.,1.,0.));
  vec3 fill=clamp(sqrt(max(probe,vec3(.01))),.62,1.094);
  vP=p;vColor=tint.rgb*(255./192.)*mix(vec3(1.),fill,.57-.21*uv.y);vUv=uv;
  float angle=atan(front.x,front.y)+.42*(tint.a*255./127.-1.);
  float side=angle*1.27323954+8.;
  float base=floor(side);
  float t=side-base;
  int id=int(normal.y+.5);
  vec3 shape=modelInfo[id];
  // The baked view has lost the colour and some of the density of the
  // transmitted light in small leaves. These falloff and colour terms
  // match sunlit, shaded and backlit views at the first exchange. The
  // layout in scripts/treeline.mjs fixes the four ranges of indices.
  float am=smoothstep(.275637,.601815,sun.y);
  vec3 balance;
  float density;
  if(id<5){
    balance=mix(vec3(1.057,1.013,.951),vec3(1.132,1.084,.985),am);
    density=-.024;
  }else if(id<10){
    balance=mix(vec3(.991,.973,.951),vec3(1.131,1.061,.991),am);
    density=-.112;
  }else if(id<14){
    balance=mix(vec3(1.018,1.006,.948),vec3(1.091,1.076,.982),am);
    density=-.087;
  }else{
    balance=mix(vec3(1.068,1.096,1.079),vec3(1.267,1.294,1.224),am);
    density=.027;
  }
  transfer=vec4(balance-1.,density);
  float actual=dot(vec2(normal.z,tile),right);
  float a=base*.78539816;
  vec2 along=vec2(cos(a),-sin(a));
  vec2 next=vec2(along.x+along.y,along.y-along.x)*.70710678;
  vec2 lean=vec2(dot(shape.xy,along),dot(shape.xy,next))-actual;
  // Place both neighbouring views about the true lower and upper branches,
  // then account for the varying span of the crown as the rider turns.
  vec4 source=modelCenter[id];
  vec2 centers=vec2(dot(flanks.xy,right),dot(flanks.zw,right))*.25;
  registration=vec4(dot(source.xy,along),dot(source.xy,next),
                     dot(source.zw,along),dot(source.zw,next))-centers.xxyy;
  // Keep the weight of a lopsided crown over the outer branches. A
  // leaning stem alone would otherwise draw it back towards the fork.
  vec2 overhang=.168*(registration.xy+registration.zw)-.42*lean;
  registration+=overhang.xyxy;
  vec2 axes=modelAxes[id];
  vec2 widthChange=vec2(ellipse(axes,along),ellipse(axes,next))-ellipse(span.xy,right);
  // A small tree carries comparatively large sprays on shorter arms.
  vec2 stretch=clamp(.379*widthChange,-.178,.199)+.049*span.w-.053;
  opening=vec4(clamp(stretch,-.249,.233),span.z*.125,span.w);
  parallax=vec4(lean,shape.z,sin(position.x*.837+position.z*1.734));
  float skirt=0.;
  if(id>=14){
    // Move the whole lower whorl with the crown, including its hanging
    // sprays. Only the bare shaft below it should gain in length.
    parallax.z=clamp(shape.z-span.z*.5,.124,.717);
    float low=max(.076,shape.z-.104);
    skirt=max(.064,1.-(1.-low)*(1.-parallax.z)/(1.-shape.z));
    opening.z=low-skirt;
  }
  float index=floor(normal.y*.5);
  bearing=vec4(mod(normal.y,2.)*8.+mod(base,8.),7.-index,t,skirt);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const frag=common+`
uniform sampler2D crowns;
varying vec3 vP,vColor;
varying vec2 vUv;
varying vec4 bearing;
varying vec4 parallax,registration;
varying vec4 opening,transfer;
vec4 sampleTree(vec2 cell,vec2 uv,float bias){
  // Keep the sample centre inside its own cell on both atlases.
  vec2 st=(cell+clamp(uv,vec2(.009,.005),vec2(.991,.995)))*vec2(.0625,.125);
  return texture2D(crowns,st,bias);
}
void main(){
  float t=bearing.z;
  vec2 cell=floor(bearing.xy+.5);
  vec2 next=cell+vec2(mod(cell.x,8.)>6.5?-7.:1.,0.);
  float junction=smoothstep(.01,parallax.z,vUv.y);
  float canopy=smoothstep(parallax.z-.01,parallax.z+.33,vUv.y);
  float bound=1.-abs(vUv.x*2.-1.);
  float depth=canopy*bound*(.029+.012*parallax.w);
  float upper=smoothstep(.404,.817,vUv.y);
  vec2 base=clamp(parallax.xy,-.057,.057)*junction;
  vec2 head=mix(registration.xy,registration.zw,upper)+opening.xy*(vUv.x-.5);
  vec2 bend=mix(base,clamp(head,-.124,.124),canopy)*smoothstep(.014,.237,bound);
  vec2 dx=bend+depth*vec2(t,t-1.);
  float dy=opening.z*canopy*(1.-smoothstep(.754,.983,vUv.y));
  if(bearing.w>.01){
    float slope=min((vUv.y-.05)/(bearing.w-.05),(1.-vUv.y)/(1.-bearing.w));
    dy=opening.z*max(0.,slope);
  }
  float d=distance(cameraPosition,vP);
  float distanceFade=smoothstep(98.,431.,d);
  // At the first transition preserve the frequencies of the small
  // illuminated shoots. Use the full mip footprint on the horizon.
  float bias=mix(-.852,-.214,distanceFade);
  vec4 a=sampleTree(cell,vUv+vec2(dx.x,dy),bias);
  vec4 b=sampleTree(next,vUv+vec2(dx.y,dy),bias);
  // Interpolate overlapping leaves while allowing the sky gaps and
  // twigs to move through the turn in different parts of the crown.
  float region=sin(dot(vUv,vec2(31.,14.))+parallax.w*4.)*sin(vUv.y*27.-parallax.w);
  float blend=mix(t,smoothstep(0.,1.,t),.311)+.641*region*canopy*t*(1.-t);
  vec4 tree=mix(a,b,blend);
  float rim=min(bound,2.-2.*vUv.y);
  tree*=smoothstep(0.,.033,rim);
  // Larger crowns disperse the same number of shoots over more sky.
  // Ease toward a common threshold halfway through the turn, when half
  // the outlying branch pixels come from either neighbouring view.
  float spread=clamp(.194*opening.w-.03,-.134,.161);
  float density=spread*(1.-3.85*blend*(1.-blend))+.119*opening.w-.056+transfer.w;
  float cutoff=mix(.531,.309,distanceFade)+canopy*density*(1.-distanceFade);
  // Different azimuths rarely agree at the edge of a branch. Balance
  // their union against the covered area of either complete view.
  cutoff+=(.016+.034*distanceFade)*(1.-abs(blend*2.-1.))*abs(a.a-b.a);
  cutoff*=mix(.519,1.,canopy);
  vec3 color=tree.rgb/max(tree.a,.089);
  float y=dot(color,vec3(.242,.67,.088));
  // Fine, shaded wood carries the outer shoots. Give those dark,
  // nearly neutral texels more weight at subpixel widths.
  float chroma=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b));
  float wood=(1.-smoothstep(.091,.211,chroma))*(1.-smoothstep(.192,.363,y));
  cutoff*=1.-.682*wood*canopy*(1.-.8*distanceFade);
  // The last models in the atlas are conifers and keep their needles.
  float broadleaf=1.-step(14.,floor(bearing.x/8.+.01)+2.*(7.-floor(bearing.y+.5)));
  float bare=foliageYear.x*broadleaf;
  if(bare>.01)cutoff+=bare*canopy*(1.-.8*wood)*(.05+.62*smoothstep(.28,.6,softNoise(vUv*vec2(118.,96.)+parallax.w*9.)));
  float alpha=maskEdge(tree.a,cutoff);
  if(alpha<.018)discard;
  float saturation=mix(.952,1.031,smoothstep(.189,.702,y));
  color=mix(vec3(y),color,saturation);
  color*=mix(vec3(.936,.945,.959),vColor,.65+.35*canopy);
  if(broadleaf>.5)color=bareTwigs(seasonLeaf(color));
  color*=1.+transfer.rgb*canopy*(1.-.817*distanceFade);
  float sky=.875+.169*smoothstep(.14,.814,vUv.y);
  float tips=canopy*smoothstep(.32,.711,y);
  sky+=.078*tips*(1.-.731*distanceFade);
  if(d<188.){
    float local=visibility(vP,vec3(0.,1.,0.));
    sky*=1.-.236*(1.-local)*(1.-smoothstep(143.,188.,d));
  }
  gl_FragColor=vec4(fogged(color*sky,vP),alpha);
}`;

export function loadCrowns(light,img){
  const t=new T.Texture(img);
  t.premultiplyAlpha=true;t.needsUpdate=true;
  const data=new Float32Array(profiles.length*3);
  for(let i=0;i<profiles.length;i++){
    const p=profiles[i],shape=examples[i];
    const k=.295*15/p.radius;
    data.set([shape.x*k,shape.z*k,(.64+15*shape.h*shape.split)/(.64+15*p.h)],3*i)
  }
  const centers=new Float32Array(profiles.length*4),axes=new Float32Array(profiles.length*2);
  for(let i=0;i<profiles.length;i++){
    const b=balances[i];if(!b)continue;
    const k=.5/profiles[i].radius;
    centers.set([b.x*k,b.z*k,b.u*k,b.v*k],4*i);
    axes.set([b.a,b.b],2*i)
  }
  return cutoutMaterial({...light.u,crowns:{value:t},modelInfo:{value:data},
    modelCenter:{value:centers},modelAxes:{value:axes}},vert,frag)
}
