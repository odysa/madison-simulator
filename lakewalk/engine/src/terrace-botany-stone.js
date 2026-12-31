// The Terrace planters have weathered, split-faced coping with much darker
// inclusions on the top. The end returns meet beneath clipped corners.
// https://news.wisc.edu/content/uploads/2026/11/Fall-central-campus-2026-10-23AD-3424.jpg
import {shade,unit} from './mesh.js';
import {PI,TAU,random} from './geo.js';
import {material,common,objVert,relief} from './light.js';
import {physicallyBased} from './surface.js';
import {packGardenGeometry} from './terrace-botany.js';

const stone=0xf2eee8,grout=0x898378;

// Existing coarse mineral and woodland textures supply the grain and the
// physical relief. The courses are scaled in metres, with fine mortar joints
// filtered to a single pixel as the observer backs away from the wall.
const planterFragment=common+physicallyBased+relief+`
uniform sampler2DArray closeTex;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
void main(){
  float id=floor(vTile+.5);
  vec3 n=normalize(vN),color=vColor;
  float d=distance(cameraPosition,vP);
  float detail=1.-smoothstep(6.,24.,d);
  float shade=visibility(vP,n);
  float cavity=.938,rough=.826;
  if(id==5.){
    // Brushed steel reflects a cool sky above and warm paving below.
    // Keep the highlight continuous across the return bends on the rails.
    vec3 view=normalize(cameraPosition-vP);
    vec3 env=reflect(-view,n);
    vec3 sky=skybox(normalize(env+vec3(.0,.0001,.0)));
    vec3 reflection=mix(vec3(.489,.411,.308),sky,smoothstep(-.47,.268,env.y));
    float edge=pow5(1.-abs(dot(n,view)));
    float brush=tex(45.,vP.zy*vec2(.86,5.73)+vP.x).g;
    color*=.853+.188*brush;
    vec3 lit=daylight(color,n,vP,shade,.341,.927,.884);
    float glint=pow(max(0.,dot(env,sun)),72.)*shade;
    lit=mix(lit,reflection,.231+.294*edge)+vec3(.49,.443,.314)*glint;
    gl_FragColor=vec4(fogged(lit,vP),1.);
    return;
  }
  if(id==4.){
    vec2 uv=mat2(.91,-.34,.34,.91)*vP.xz*1.411;
    vec4 bark=texture(closeTex,vec3(uv,4.));
    vec4 small=texture(closeTex,vec3(uv*1.588+.139,4.));
    color*=mix(bark.rgb,small.rgb,.287);
    color*=vec3(.956,.909,.846)*(.532+.753*bark.a);
    n=texturedNormal(vP,n,uv,properties(20.,uv).xy,detail*1.17);
    cavity=.683;rough=.92;
  }else if(id>=1.){
    bool face=id==2.;
    bool coping=id==1.;
    vec2 run=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
    vec2 uv=abs(n.y)>.53?vP.xz:run;
    uv*=coping?1.012:.708;
    vec4 block=texture(closeTex,vec3(uv,5.));
    vec4 fitted=properties(21.,uv);
    float dust=tex(37.,uv*2.418).g;
    float fleck=tex(2.,uv*1.747+.352).g;
    float grit=block.a-.612;
    vec3 mineral=mix(block.rgb,vec3(.634,.621,.556),.124);
    mineral*=.914+(dust-.59)*.353+(fleck-.62)*.405+clamp(grit,-.23,.23)*.774;
    vec3 bumped=texturedNormal(vP,n,uv,fitted.xy,detail*(coping?1.47:1.23));
    vec3 grain=surfaceNormal(vP,n,dust+.212*fleck,.00141*detail);
    n=normalize(bumped+clamp(grain-n,vec3(-.316),vec3(.316)));
    if(face){
      float row=floor(vUv.y);
      vec2 blockUv=vUv+vec2(.534*mod(row,2.),0.);
      float seam=.0026*(fleck-.63);
      vec2 edge=abs(fract(blockUv+.5+seam)-.5);
      vec2 px=min(vec2(.273),fwidth(vUv)*.596);
      vec2 joint=1.-smoothstep(-px,px+vec2(.0057,.029),edge);
      float mortar=max(joint.x,joint.y);
      float stain=tex(11.,run*vec2(.731,.208)).g;
      float variation=hash12(floor(blockUv));
      mineral*=.941+.151*variation+.146*(stain-.41)-.349*mortar;
      cavity*=1.-.33*mortar;
      // Cast-off beneath the drip and occasional darker runnels.
      float lip=1.-smoothstep(.0,.418,-vUv.y);
      mineral*=1.-lip*(.214+.256*stain);
    }else if(coping){
      // Fractures in the sawn surface reveal charcoal-grey aggregate.
      // The same traces drive the normal, gloss and skylight occlusion.
      float quartz=tex(45.,mat2(.618,.292,-.292,.618)*uv+.281).g;
      float cut=quartz+.612*(fleck-.714)+.941*grit+.166*(dust-.592);
      float pocket=1.-smoothstep(.213,.442,cut);
      vec3 silicate=mix(vec3(.461,.476,.49),vec3(1.03,1.024,1.016),1.-pocket);
      mineral=mix(mineral,vec3(.658,.647,.636),.485)*silicate;
      vec3 fractured=surfaceNormal(vP,n,quartz-.246*pocket,.00437*detail);
      n=normalize(n+clamp(fractured-n,vec3(-.372),vec3(.372)));
      cavity*=1.-.411*pocket;
      fitted.b+=.158*pocket;
    }
    color*=mineral;
    cavity*=.593+.426*fitted.a;rough=fitted.b;
  }
  vec3 result=daylight(color,n,vP,shade,rough,cavity,.317);
  gl_FragColor=vec4(fogged(result,vP),1.);
}`;

export function dressStone(root,b,light){
  const masonry=b.mesh(material(light.u,objVert,planterFragment));
  packGardenGeometry(masonry.geometry);
  masonry.name='Limestone coping and mulched beds';
  root.add(masonry)
}

function curb(m,x,z,y,width,depth,angle,r){
  const count=Math.max(1,Math.round(width/1.38)),w=width/count;
  m.at(x,y,z,angle);
  // A dark bedding joint is visible just inside each cut.
  m.box(0,-.086,0,width-.007,.136,depth-.017,grout,3);
  for(let j=0;j<count;j++){
    const l=(j-.5*count)*w+.0045,u=l+w-.009,mid=l+(u-l)*(.222+.542*r());
    const h=(r()-.5)*.003;
    const shadeScale=.921+.152*r();
    const co=shade(stone,shadeScale);
    const chamfer=shade(co,1.067),edge=shade(co,.937);
    // Each cross section has distinct front and back spalls. The bevel is
    // cut into the block, including at its two short ends.
    const section=(a,t)=>{
      const e=t===0?.016:t===2?-.016:0;
      const top=h+(r()-.5)*.002;
      const side=s=>{
        const rough=(t===1?.014:.006)*r();
        const out=s*(.5*depth-(t===1?.003*r():0));
        const depthOfCut=.008+rough;
        return [[a,-.134,out],[a,top-depthOfCut,out],
          [a+e,top,out-s*depthOfCut]]
      };
      return [side(-1),side(1)]
    };
    let prev=section(l,0);
    for(let k=1;k<=2;k++){
      const next=section(k===1?mid:u,k);
      const [a,b]=prev,[c,d]=next;
      m.quad(a[2],b[2],d[2],c[2],co,1);
      for(let side=0;side<=1;side++){
        const p=prev[side],q=next[side],s=side*2-1;
        m.quad(p[0],q[0],q[1],p[1],edge,1,1,1,0,0,[0,0,s]);
        m.quad(p[1],q[1],q[2],p[2],chamfer,1,1,1,0,0,unit([0,1,s]))
      }
      const [a0,a1,a2]=k===1?a:c,[b0,b1,b2]=k===1?b:d;
      const sign=k===1?-1:1;
      m.quad(a0,a1,b1,b0,edge,1,1,1,0,0,[sign,0,0]);
      m.quad(a1,a2,b2,b1,chamfer,1,1,1,0,0,unit([sign,1,0]));
      prev=next
    }
  }
  m.at()
}

function retainingWall(m,x,z,y,width,depth,base){
  const h=y-base-.13;
  const panel=(len,alt)=>{
    const n=Math.max(1,Math.round(len/1.119));
    m.quad([-len/2,-h-.13,0],[len/2,-h-.13,0],[len/2,-.13,0],[-len/2,-.13,0],
      0xe5dece,2,n,h/.278,alt,-h/.278)
  };
  for(const s of [-1,1]){
    m.at(x,y,z+s*depth/2,s===1?0:PI);
    panel(width,.314);
    m.at(x+s*width/2,y,z,-s*PI/2);
    panel(depth,.557)
  }
  m.at();
  m.quad([x-width/2,y-.132,z-depth/2],[x-width/2,y-.132,z+depth/2],
    [x+width/2,y-.132,z+depth/2],[x+width/2,y-.132,z-depth/2],grout,3)
}

// A small crease under a caught leaf lifts a single tip. All four original
// atlas species keep their cutout in both the colour and the depth pass.
function litter(b,x,y,z,s,r){
  const a=r()*TAU,dx=Math.cos(a)*s,dz=Math.sin(a)*s,start=b.tile.length;
  const kind=48+Math.floor(r()*4),c=shade(0xdcc9aa,.714+.361*r());
  for(let j=0;j<2;j++){
    const sign=j?1:-1;
    for(let i=-1;i<=1;i++){
      const y0=y+((i?-.009:.058)+(j&&i===1?.168:.018)+r()*.061)*s;
      const p=[x+dx*i+dz*sign,y0,z+dz*i-dx*sign];
      b.v(p,unit([-.17*i,.98,.066*sign]),c,.5+i*.5,j,kind)
    }
  }
  b.idx.push(start,start+1,start+3,start+1,start+4,start+3,
    start+1,start+2,start+4,start+2,start+5,start+4)
}

function mulch(m,b,x,z,y,width,depth,r,roots){
  const u=width/2-.254,v=depth/2-.245;
  const soil=(a,c)=>y-.081+.011*Math.sin(a*6.26+z)+.009*Math.cos(x-c*9.04)
    -.031*((a/u)**8+(c/v)**6);
  const nx=Math.ceil(width/.231),nz=5,start=m.tile.length;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const a=(i/nx*2-1)*u,c=(j/nz*2-1)*v;
    // Occluded skylight is strongest beneath the crown and against the
    // retaining stone. Bake it into the ground grid once for both suns.
    let cover=1.;
    for(const [X,Z,R] of roots){
      const falloff=((x+a-X)**2+(z+c-Z)**2)/(R*R);
      cover=Math.min(cover,.481+.519*falloff)
    }
    const ao=cover*(1.-.317*((a/u)**8+(c/v)**6));
    const n=unit([-.069*Math.cos(a*6.26+z),1,-.088*Math.sin(x-c*9.04)]);
    m.v([x+a,soil(a,c),z+c],n,shade(0xd8c9aa,ao*(.844+.263*r())),a,c,4);
    if(i&&j){
      const k=start+i*(nz+1)+j;
      m.idx.push(k-nz-2,k-nz-1,k,k-nz-2,k,k-1)
    }
  }
  for(let j=0;j<Math.ceil(width*2.176);j++){
    const a=(r()*2-1)*(u-.097),c=(j%2?-1:1)*(v-.078-.17*r());
    litter(b,x+a,soil(a,c)+.008,z+c,.03+.039*r(),r)
  }
  // Fine, angular bark chips cast short shadows at the edge of the soil.
  for(let j=0;j<Math.ceil(width*4.633);j++){
    const a=(r()*2-1)*(u-.067),c=(r()*2-1)*(v-.062);
    const X=x+a,Z=z+c,h=soil(a,c),length=.016+.037*r(),w=.326*length;
    const co=shade(r()>.54?0x65432c:0x443221,.608+.467*r());
    const t=r()*TAU,dx=Math.sin(t),dz=Math.cos(t);
    const p=(l,s,H)=>[X+l*dx+s*dz,h+H,Z+l*dz-s*dx];
    const a0=p(-length,-w*.629,-.003),a1=p(-length*.65,w,.004);
    const a2=p(length*.486,w*.633,.011),a3=p(length,-w*.582,.004);
    const k=m.tile.length;
    const ridge=unit([.224*dx,1,.224*dz]),side=unit([-.351*dz,.71,.351*dx]);
    m.v(a0,ridge,shade(co,.571),0,0,0);m.v(a1,ridge,co,0,1,0);
    m.v(a2,side,shade(co,1.31),1,1,0);m.v(a3,side,shade(co,.683),1,0,0);
    m.idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  // A few leaves have collected in the lee of the open grass clumps.
  // Keep both folded tips inside the bed, below the lip of the stone.
  for(const [X,Z,R,grass] of roots){
    if(!grass)continue;
    const a=X-x-R*(.459+.315*r());
    const c=Z-z+(r()>.5?1:-1)*(.136+.105*r());
    if(Math.abs(a)>=u-.113||Math.abs(c)>=v-.103)continue;
    litter(b,x+a,soil(a,c)+.006,z+c,.047+.026*r(),r);
    if(r()>.57)litter(b,x+a+.061,soil(a+.061,c)+.009,z+c-.023,.031+.026*r(),r)
  }
}

export function stonePlanter(m,b,x,z,y,width,depth,base,seed,roots){
  const r=random(seed);
  retainingWall(m,x,z,y,width,depth,base);
  for(const s of [-1,1]){
    curb(m,x,z+s*(depth*.5-.114),y,width+.092,.336,0,r);
    curb(m,x+s*(width*.5-.127),z,y,depth-.57,.343,PI*.5,r);
    // Leaves left by the lake wind. The broad cap is otherwise clear.
    if(r()<.77)litter(b,x+(r()-.5)*(width-.491),y+.004,z+s*(depth*.5-.137),.041+.021*r(),r)
  }
  mulch(m,b,x,z,y,width,depth,r,roots)
}
