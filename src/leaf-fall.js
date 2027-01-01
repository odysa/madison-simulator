import * as T from 'three';
import {random,clamp} from './geo.js';
import {rgb} from './mesh.js';
import {sodHeight} from './lawn-ground.js';
import {onTread,isShore} from './waterfront.js';
import {common,cutoutMaterial,material,relief} from './light.js';
import {physicallyBased} from './surface.js';

// Drying changes the twist along the midrib as well as the curl of each
// lobe. The texture and motion belong to the specimen, not to a camera tile.
const samples=[
  [48,48,52,52,52,53,53,56,60,60,55],
  [49,49,53,54,54,56,56,57,57,59,48],
  [50,50,58,58,58,59,59,55,55,51,60],
  [48,49,50,51,52,53,54,55,56,57,58,59,60]
];

const empty=new Float32Array(0);
export class Litter{
  // Reserve a footprint for the soft part of each blade. Thin stalks can
  // cross, but a folded maple cannot push through the middle of an oak.
  // The same deterministic offsets work when crossing a streaming seam.
  constructor(X,Z,side,older){
    this.buffer=empty;this.used=0;this.bounds=new T.Box3();
    if(!side)return;
    this.X=X;this.Z=Z;this.side=side;this.cols=4*side+2;
    this.space=new Array(this.cols*this.cols);
    if(older)for(let i=0;i<older.length;i+=16){
      const x=older[i],z=older[i+2];
      if(x>=X-.22&&x<X+side+.22&&z>=Z-.22&&z<Z+side+.22)
        this.reserve(x,z,.488*older[i+3])
    }
  }
  address(x,z){
    return 1+Math.floor(4*(x-this.X))+(1+Math.floor(4*(z-this.Z)))*this.cols
  }
  reserve(x,z,r){
    (this.space[this.address(x,z)]??=[]).push(x,z,r)
  }
  open(x,z,r){
    if(x<this.X+r||z<this.Z+r||x>this.X+this.side-r||z>this.Z+this.side-r)return false;
    const c=this.address(x,z);
    for(let di=-this.cols;di<=this.cols;di+=this.cols)for(let dj=-1;dj<=1;dj++){
      const cell=this.space[c+di+dj];
      if(!cell)continue;
      for(let k=0;k<cell.length;k+=3)if((cell[k]-x)**2+(cell[k+1]-z)**2<(r+cell[k+2])**2)return false
    }
    return true
  }
  add(w,x,z,a,size,col,species=3,cluster=false){
    if(onTread(x,z))return;
    let y=w.altitude(x,z);
    if(y<.264)return;
    const r=random(Math.round(104569*x+87253*z));
    const pool=samples[r()<.164?3:species]||samples[3];
    const tile=pool[Math.floor(pool.length*r())];
    const length=.046+size*.621+r()*.016;
    const ratio=(tile===58||tile===59?.784:tile===50?.853:.974)*(.915+.136*r());
    const t=rgb(col);
    const age=.19+.735*r();
    const dull=age*.131,bleach=.932+.136*r();
    const radius=length*.488;
    if(this.space&&!this.open(x,z,radius)){
      // Move just this leaf, using a golden-angle spiral out from its seed.
      // Constrain it to its original surface, including the Terrace rim.
      const shore=isShore(x,z);
      let accepted=false;
      for(let k=0;k<14;k++){
        const phi=a+k*2.39996323;
        const distance=(.05+radius*.62)*Math.sqrt(k+1);
        const A=x+Math.cos(phi)*distance,B=z+Math.sin(phi)*distance;
        if(!this.open(A,B,radius)||isShore(A,B)!==shore||onTread(A,B))continue;
        const Y=w.altitude(A,B);
        if(Y<.264||Math.abs(Y-y)>.04+distance*.6)continue;
        x=A;z=B;y=Y;accepted=true;break
      }
      if(!accepted)return
    }
    const d=length*.44;
    const samplesX=w.altitude(x+d,z)-w.altitude(x-d,z);
    const samplesZ=w.altitude(x,z+d)-w.altitude(x,z-d);
    if(Math.abs(samplesX)+Math.abs(samplesZ)>d*2.3)return;
    if(this.space)this.reserve(x,z,radius);
    const sx=samplesX/(2*d),sz=samplesZ/(2*d);
    const phase=r()*6.283185;
    const fold=.046+.129*age*r()+.031*r();
    // Each specimen goes to the GPU as 16 floats. Grow only when a
    // leaf survives placement, avoiding a temporary tint and double array.
    const i=this.used;
    if(i===this.buffer.length){
      const grown=new Float32Array(Math.max(16*32,2*i));
      grown.set(this.buffer);this.buffer=grown
    }
    const data=this.buffer;
    data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=length;
    data[i+4]=Math.cos(a);data[i+5]=Math.sin(a);data[i+6]=tile;data[i+7]=ratio;
    data[i+8]=sx;data[i+9]=sz;data[i+10]=phase;data[i+11]=fold;
    data[i+12]=(.768+t[0]*.279-dull*.41)*bleach;data[i+13]=.664+t[1]*.577-dull;
    data[i+14]=.597+t[2]*.725-dull*.59;data[i+15]=cluster?1+age:age;
    this.used+=16;
    this.bounds.expandByPoint({x,y,z});
  }
  get count(){return this.used/16}
  get data(){return this.buffer.subarray(0,this.used)}
  draw(styles,X,Z,size,q){
    if(!this.count)return null;
    const g=new T.InstancedBufferGeometry();
    // All levels share the same 5 by 5 template. A distant leaf visits
    // just six corner/rib vertices. Close inspection reveals curled ends.
    g.setAttribute('position',new T.Float32BufferAttribute(domain,3));
    g.setIndex(faces);
    const data=new T.InstancedInterleavedBuffer(this.buffer.slice(0,this.used),16,1);
    for(const [i,name] of ['leafOrigin','form','axis','leafColor'].entries()){
      g.setAttribute(name,new T.InterleavedBufferAttribute(data,4,4*i))
    }
    g.instanceCount=this.count;
    g.boundingBox=this.bounds.expandByScalar(.36);
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
    const group=new T.Group();
    group.name='Fallen leaves';
    const specimen=new T.Mesh(g,styles.blade);
    const shadow=new T.Mesh(g,styles.shadow);
    shadow.userData.shared=true;
    group.add(specimen,shadow);
    let primary=0,penumbra=0;
    const range=j=>g.setDrawRange(offsets[j],offsets[j+1]-offsets[j]);
    // Project only enough points to describe the soft silhouette.
    // Sharing both the index buffer and instance data avoids a second
    // attribute upload for contact shadows.
    shadow.onBeforeRender=()=>range(penumbra);
    shadow.onAfterRender=()=>range(primary);
    group.userData.detail=(x,z)=>{
      const d=Math.hypot(x-clamp(x,X,X+size),z-clamp(z,Z,Z+size));
      primary=d<(q===0?4.88:q===1?5.54:6.67)?(q===0?1:2):d<(q===0?6.41:10.32)?1:0;
      penumbra=q>0&&d<5.61?1:0;shadow.visible=d<18.75;
      range(primary)
    };
    return group
  }
}
const domain=[],faces=[],offsets=[];
for(let j=0;j<=4;j++)for(let i=0;i<=4;i++)domain.push(i*.5-1,j*.5-1,0);
for(const [dx,dy] of [[2,4],[2,2],[1,1]]){
  offsets.push(faces.length);
  for(let j=0;j<4;j+=dy)for(let i=0;i<4;i+=dx){
    const a=j*5+i,b=a+dx,c=b+dy*5,d=a+dy*5;
    faces.push(a,d,b,b,d,c)
  }
}
offsets.push(faces.length);

const vertex=sodHeight+`
uniform float time,highQuality;
uniform vec3 sun;
uniform vec4 foliageYear;
uniform vec4 leafWake[6];
uniform vec2 leafVel;
attribute vec4 leafOrigin,form,axis,leafColor;
varying vec3 vP,vN,vTint;
varying vec2 vUv,contactUV;
varying float kind,aging,rise;
float rest(vec2 p){
  vec2 d=p-leafOrigin.xz;
  float h=leafOrigin.y+dot(d,axis.xy);
  // Inside the close terrain field, follow the same triangle diagonal
  // as the grass. Terrace steps have a separate analytical height profile.
  vec2 inside=abs(p-(sodCorner+24.));
  if(max(inside.x,inside.y)<23.97&&!(p.x> -24.&&p.x<144.&&p.y<40.&&p.y> -20.)){
    float ground=groundY(p);
    if(abs(ground-h)<.058)h=ground;
  }
  return h;
}
void main(){
  // Raked, rotted or under the snow outside fall.
  if(fract(axis.z*7.137)<foliageYear.w){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 q=position.xy;
  vec2 right=form.xy,along=vec2(-right.y,right.x);
  float phase=axis.z,fold=axis.w;
  float len=leafOrigin.w;
  float d=length(cameraPosition-leafOrigin.xyz);
  if(leafColor.w>1.){
    len*=1.-smoothstep(5.31,9.53,d);
  }else{
    // The loose scatter streams in 16 m cells out to 19 / 31 m and only
    // refreshes every 2.45 m. Grow each leaf in before that edge.
    float reach=highQuality<.5?16.5:28.5;
    len*=1.-smoothstep(reach-7.,reach,d);
  }
  if(len<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  float fine=1.-smoothstep(2.76,5.12,d);
  float curve=1.-smoothstep(5.16,9.23,d);
  float tilt=.45*sin(phase);
  float twist=.37*cos(phase*2.683);
  float breath=1.+.043*sin(2.237*time+phase);
  float u=abs(q.x),v=q.y;
  float wing=mix(u,u*u*.76+u*.24,fine);
  float asym=1.+sign(q.x)*(tilt+twist*v);
  float rim=fold*wing*asym*breath;
  float spine=.018+(.023+.062*abs(tilt))*v*v+.071*max(0.,v)*max(0.,v);
  rise=len*(rim+mix(.028,spine,curve));
  float scale=len*.5,span=scale*form.w;
  vec2 base=leafOrigin.xz+right*q.x*span+along*v*scale;
  float grad=2.*fold*(q.x*(1.41+fine*.57)+tilt+twist*v)/form.w;
  float slope=2.*(fold*q.x*twist+.132*v+.03);
  vec2 g=axis.xy+grad*right+slope*along;
  vec3 localN=normalize(vec3(-g.x,1.,-g.y));
  if(d<24.){
    float wakeLift=0.,flankBias=0.;
    vec2 push=vec2(0.);
    vec2 side=vec2(-leafVel.y,leafVel.x);
    for(int i=0;i<6;i++){
      vec4 w=leafWake[i];
      float age=time-w.z;
      if(age<0.||age>2.2||w.w<.5)continue;
      vec2 rel=leafOrigin.xz-w.xy;
      float r2=dot(rel,rel);
      float reach=1.35+min(2.1,w.w*.15);
      if(r2>reach*reach*2.6)continue;
      float env=smoothstep(0.,.08,age)*(1.-smoothstep(.36,2.15,age))*
        exp(-r2/(reach*reach*.48))*clamp(w.w*.16,0.,1.25);
      float lat=dot(rel,side);
      float sgn=abs(lat)>.06?(lat>0.?1.:-1.):(fract(phase*3.17)>.5?1.:-1.);
      float outward=smoothstep(.12,.85,abs(lat));
      wakeLift+=env;
      flankBias+=env*outward;
      vec2 dir=rel*inversesqrt(max(.002,r2));
      push+=(side*(sgn*(1.15+.65*(1.-outward)))+dir*.32-leafVel*.38)*env;
    }
    if(wakeLift>.002){
      float groundY=rest(leafOrigin.xz);
      float eyeH=max(.85,cameraPosition.y-groundY);
      float flank=clamp(flankBias/wakeLift,0.,1.);
      float cap=min(.78,eyeH*.54)*mix(.58,1.,flank);
      float lift=min(cap,wakeLift*(.36+.56*fract(phase*1.732)));
      float spin=phase+time*(10.+7.5*fract(phase*.83));
      vec2 vortex=vec2(cos(spin),sin(spin));
      vec2 drift=push*.78+vortex*(lift*.34);
      float roll=sin(spin)*min(1.65,lift*3.8);
      float pitch=cos(spin*.79+phase)*min(1.35,lift*3.0);
      float cr=cos(roll),sr=sin(roll),cp=cos(pitch),sp=sin(pitch);
      vec2 rot=right*(q.x*span*cr)+along*(v*scale*cp);
      float vert=q.x*span*sr+v*scale*sp;
      base=leafOrigin.xz+drift+rot;
      rise+=lift+max(0.,vert*.55);
      localN=normalize(localN+vec3(right.x*sr+along.x*sp,cr*cp-1.,right.y*sr+along.y*sp));
    }
  }
  vP=vec3(base.x,rest(base)+rise,base.y);
  vUv=q*.5+.5;kind=form.z;aging=fract(leafColor.w);
  vTint=leafColor.rgb;
  vN=localN;
  #ifdef LEAF_CONTACT
    // Project the curled silhouette along the current sun. A second
    // smaller shadow sits immediately under the paper-thin blade.
    vec2 thrown=-sun.xz*(rise*.77/max(.27,sun.y+dot(-sun.xz,axis.xy)));
    contactUV=vUv+vec2(dot(thrown,right)/form.w,dot(thrown,along))/len;
    vec2 under=base+thrown;
    vP=vec3(under.x,rest(under)+.00118,under.y);
    if(d>17.28){gl_Position=vec4(2.,2.,2.,1.);return;}
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const blade=common+physicallyBased+relief+`
varying vec3 vP,vN,vTint;
varying vec2 vUv;
varying float kind,aging,rise;
void main(){
  vec4 sampleCol=tex(kind,vUv);
  float distanceToEye=length(cameraPosition-vP);
  float cover=maskEdge(sampleCol.a,.418-.106*smoothstep(5.,25.,distanceToEye));
  if(cover<.018)discard;
  vec3 albedo=vTint*sampleCol.rgb/max(.167,sampleCol.a);
  // Reduce the chroma of older dry tissue. Break up uniform yellows
  // with the colour of the petiole and the raised central vein.
  float value=dot(albedo,vec3(.314,.584,.102));
  vec3 dry=vec3(1.113,.787,.492)*value;
  albedo=mix(albedo,dry,aging*.344);
  float ridge=exp(-abs(vUv.x-.5)*87.)*(1.-smoothstep(.31,.983,vUv.y));
  float vein=value+.307*ridge;
  vec3 normal=normalize(vN);
  normal=surfaceNormal(vP,normal,vein,.00139*(1.-smoothstep(1.37,5.82,distanceToEye)));
  float direct=visibility(vP,normal);
  float occlusion=.89+.11*smoothstep(.0009,.021,rise);
  vec3 lit=daylight(albedo,normal,vP,direct,.49+.237*aging,occlusion,.36-.153*aging);
  // Warm backlit translucency flash as kicked ground leaves tumble in sunlight.
  float airborne=smoothstep(.04,.24,rise);
  if(airborne>.01){
    vec3 vDir=normalize(cameraPosition-vP);
    float fwd=pow(max(0.,-dot(vDir,sun)),2.2);
    lit+=albedo*vec3(1.18,.82,.28)*direct*(.12+.55*fwd)*airborne;
  }
  gl_FragColor=vec4(fogged(lit,vP),cover);
}`;
const shade=common+`
varying vec3 vP;
varying vec2 vUv,contactUV;
varying float kind,rise;
void main(){
  float d=distance(vP,cameraPosition);
  float level=(textureSize(palette,0).x>256?3.81:2.81)+smoothstep(.002,.021,rise)*.962;
  float projected=textureLod(palette,vec3(vUv,kind),level).a;
  float contact=textureLod(palette,vec3(clamp(contactUV,.007,.993),kind),level+.615).a;
  float visible=1.-smoothstep(9.41,17.28,d);
  if((projected+contact)*visible<.014)discard;
  float sh=visibility(vP,vec3(0.,1.,0.));
  float mask=(.152+.299*sh)*projected+.316*contact;
  gl_FragColor=vec4(vec3(1.)-vec3(.973,1.,1.039)*min(.713,mask*visible),1.);
}`;

export function fallMaterial(light,grade){
  const uniforms={...light.u,...grade.uniforms};
  const leaf=cutoutMaterial(uniforms,vertex,blade);
  const shadow=material(uniforms,vertex,shade,{
    defines:{LEAF_CONTACT:1},transparent:true,premultipliedAlpha:true,depthWrite:false,blending:T.MultiplyBlending
  });
  return {blade:leaf,shadow}
}

// A few denser pockets replace the baked leaf patches in the walking
// foreground. The two-metre seeds are world locked. A cluster can extend
// past a streaming cell boundary, but each specimen has a single owner.
export function leafPockets(w,X,Z,size,q,trees,emit){
  const side=2;
  for(let i=X-side;i<X+size+side;i+=side)for(let j=Z-side;j<Z+size+side;j+=side){
    const r=random(973157*i+318139*j+181);
    const x=i+side*r(),z=j+side*r();
    if(w.altitude(x,z)<.31||isShore(x,z))continue;
    const route=w.roadway(x,z);
    if(route&&route[0]<4)continue;
    const trail=route?.[3]==='Howard Temin Lakeshore Path';
    let cover=0,parent;
    for(const t of trees){
      if(t[3])continue;
      const dx=x-t[0],dz=z-t[1];
      const score=1.-(dx*dx+dz*dz)/(.33*t[2]*t[2]);
      if(score>cover){cover=score;parent=t}
    }
    if(cover<.148&&!trail)continue;
    const depth=trail?.39+.53*cover:cover*(route?.65:1.);
    if(r()>.327+.542*depth)continue;
    const n=Math.round((q===0?14:q===1?21:26)*depth*(.37+1.43*r()));
    const spread=.29+.57*r(),angle=r()*6.2832;
    const u=Math.cos(angle),v=Math.sin(angle);
    for(let k=0;k<n;k++){
      const a=r()*6.2832,rho=spread*Math.sqrt(r());
      const along=rho*Math.cos(a),across=.648*rho*Math.sin(a);
      const A=x+u*along-v*across,B=z+v*along+u*across;
      const width=.034+.124*r(),rotation=angle+(r()-.5)*4.731;
      const light=.504+.539*r();
      if(A<X||B<Z||A>=X+size||B>=Z+size||isShore(A,B))continue;
      emit(A,B,rotation,width,[.87*light,.637*light,.29*light],parent)
    }
  }
}
