import * as T from 'three';
import {TAU,Grid,random,closest,inPolygon,clamp} from './geo.js';
import {waterline} from './waterfront.js';
import {common,material} from './light.js';
import {WaterHeight} from './ripples.js';

const range=8.85;
const specimens=[48,49,48,50,52,52,53,54,55,56,59,60];

// The campus water polygon runs clockwise on the map. Most flotsam
// collects in little groups against the wooded bank, with a few leaves
// against the stone steps and the sheltered side of the permanent pier.
function fallen(world){
  const grid=new Grid(10);
  if(!world.water?.length||!world.octoberPier)return grid;
  const rnd=random(83063),docks=new Grid(16);
  // Both configurations, including the swim deck when it is in storage.
  for(const poly of [world.swimPier,world.mooredPier,world.octoberPier,...world.otherPiers])
    docks.extent(poly,poly[0],.43);
  function drop(x,z){
    if(x<world.minX-range||z<world.minZ-range||world.altitude(x,z)>-.13)return;
    // Check the full extent of the curling leaf, including its drift.
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      if((i||j)&&world.altitude(x+.18*i,z+.18*j)>-.03)return;
    for(const p of docks.get(x,z))if(inPolygon(p,x,z)||closest(p[0],x,z,true).dist<.42)return;
    for(const a of grid.get(x,z))if((x-a.x)**2+(z-a.z)**2<.034)return;
    const leaf={x,z,phase:rnd()*TAU,angle:rnd()*TAU,width:.079+rnd()*.085,
      tile:specimens[Math.floor(rnd()*specimens.length)]};
    grid.insert(leaf,x-range,z-range,x+range,z+range)
  }
  for(let x=-22.73;x<140.6;x+=.805+2.644*rnd()){
    const z=waterline(x)-.265-rnd()**1.68*1.53;
    drop(x,z);
    if(rnd()<.39)drop(x+.22+rnd()*.42,z+.1-.48*rnd())
  }
  const pier=world.octoberPier[0];
  for(let i=0,j=pier.length-2;i<pier.length;j=i,i+=2){
    const x=pier[j],z=pier[j+1],u=pier[i]-x,v=pier[i+1]-z,L=Math.hypot(u,v);
    if(L<5)continue;
    for(let d=1+rnd()*3.75;d<L;d+=7+rnd()*8){
      const r=.47+rnd()*.85;
      drop(x+(d*u+r*v)/L,z+(d*v-r*u)/L)
    }
  }
  const bank=world.water[0][0];
  for(let i=2;i<bank.length;i+=2){
    const x=bank[i-2],z=bank[i-1],u=bank[i]-x,v=bank[i+1]-z,L=Math.hypot(u,v);
    if(x> -25||x<world.minX-10||z<world.minZ-10||L>150)continue;
    for(let d=1.7*rnd();d<L;d+=1.95+3.4*rnd()){
      const X=x+u*d/L,Z=z+v*d/L;
      if(!world.treesGrid.get(X,Z).some(a=>(a[0]-X)**2+(a[1]-Z)**2<144))continue;
      const m=1+Math.floor(5*rnd()),r=.47+rnd()*1.72;
      for(let k=0;k<m;k++){
        const t=k===0?0:rnd()*1.71-.85,h=r+rnd()*.72-.32;
        drop(X+(t*u-h*v)/L,Z+(t*v+h*u)/L)
      }
    }
  }
  return grid
}

const vert=`
attribute float tile;
varying float specimen;
varying vec2 st;
varying vec3 p;
void main(){
  specimen=tile;st=uv;
  p=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const frag=common+`
varying float specimen;
varying vec2 st;
varying vec3 p;
void main(){
  vec4 leaf=tex(specimen,st);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  // A millimetre-scale wet margin follows the specimen's silhouette.
  // A coarser mip gives the meniscus a physical width on both atlases.
  float radius=log2(float(textureSize(palette,0).x)*.029);
  float edge=textureLod(palette,vec3(st,specimen),radius).a;
  vec2 grad=vec2(dFdx(edge),dFdy(edge));
  if(leaf.a<.036&&edge<.065)discard;
  if(n.y<0.)n=-n;
  vec3 view=normalize(cameraPosition-p);
  float sh=visibility(p,n);
  vec3 rgb=leaf.rgb/max(.21,leaf.a)*vec3(.816,.838,.807);
  vec3 color=litAt(rgb,n,sh,p);
  // Dark wetted margin and a little sky sheen on the curled tips.
  color*=.72+.28*smoothstep(.38,.87,leaf.a);
  color+=vec3(.074,.11,.13)*pow(1.-sat(dot(view,n)),2.);
  color+=vec3(.135,.115,.086)*sh*pow(sat(dot(normalize(view+sun),n)),109.);
  vec2 lightDir=(mat3(viewMatrix)*sun).xy;
  float face=dot(grad,lightDir)*inversesqrt(max(.000001,dot(grad,grad)));
  float sparkle=pow(sat(face),5.)*sh;
  vec3 rim=mix(vec3(.018,.061,.049),vec3(.84,.885,.914),sparkle);
  vec2 margin=min(st,1.-st);
  float lip=.189*smoothstep(.065,.38,edge)*smoothstep(.0,.017,min(margin.x,margin.y));
  float alpha=smoothstep(.11,.77,leaf.a);
  if(hash12(floor(vec2(specimen,p.x*.5)))<foliageYear.w)discard;
  gl_FragColor=vec4(climateLit(mix(rim,color,alpha),p),mix(lip,1.,alpha));
}`;

// At most one small, local batch. This is a child of the displaced water
// so it shares the same origin, and is always hidden from the mirror pass.
export class FloatingLeaves{
  constructor(water,world,light){
    this.grid=fallen(world);
    this.level=new WaterHeight(water.geometry);
    this.center=new T.Vector2();
    let capacity=0;
    for(const cell of this.grid.cells.values())capacity=Math.max(capacity,cell.length);
    const g=new T.BufferGeometry(),uv=[],ix=[];
    for(let k=0;k<capacity;k++)for(let y=0;y<=2;y++)for(let x=0;x<=2;x++){
      const i=uv.length/2;
      uv.push(x*.5,y*.5);
      if(y<2&&x<2)ix.push(i,i+1,i+3,i+1,i+4,i+3)
    }
    this.pos=new T.BufferAttribute(new Float32Array(capacity*27),3).setUsage(T.DynamicDrawUsage);
    this.tile=new T.BufferAttribute(new Uint8Array(capacity*9),1).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('tile',this.tile);g.setIndex(ix);g.setDrawRange(0,0);
    g.boundingSphere=new T.Sphere(new T.Vector3(),range+.2);
    const m=this.mesh=new T.Mesh(g,material(light.u,vert,frag,{transparent:true,side:T.FrontSide,depthWrite:false}));
    m.name='Floating autumn leaves';m.visible=false;m.renderOrder=46;
    water.add(m)
  }
  update(cx,cz,time){
    const leaves=this.grid.get(cx,cz);
    let i=0;
    for(const a of leaves){
      const d2=(a.x-cx)**2+(a.z-cz)**2;
      if(d2>=range*range)continue;
      if(i===0)this.level.frame(cx,cz,time);
      const phase=a.phase-time*.36;
      const spin=a.angle+.127*Math.sin(phase)+.024*Math.cos(phase+time*2.11);
      const c=Math.cos(spin),s=Math.sin(spin);
      this.level.orbit(a.x+.032*Math.cos(phase),a.z+.026*Math.sin(phase*.81),this.center);
      const {x:X,y:Z}=this.center;
      const width=a.width*clamp((range-Math.sqrt(d2))/2.31);
      for(let v=-.5;v<=.5;v+=.5)for(let u=-.5;u<=.5;u+=.5){
        const x=X+width*(c*u-s*v),z=Z-width*(s*u+c*v);
        const lift=.00123+width*(.044*u*u+.012*v*v+.024*u*v);
        this.pos.setXYZ(i,x-cx,this.level.at(x,z)+lift,z-cz);
        this.tile.setX(i++,a.tile)
      }
    }
    this.mesh.visible=i>0;
    this.mesh.geometry.setDrawRange(0,i/9*24);
    if(i)this.pos.needsUpdate=this.tile.needsUpdate=true
  }
}
