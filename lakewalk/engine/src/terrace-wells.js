import {Batch} from './mesh.js';
import {common,material,objVert,relief} from './light.js';
import {physicallyBased} from './surface.js';
import {flights,lowerStart,lowerFlight,topOfStairs} from './waterfront.js';

// The Terrace's grates are flush, square castings with radial vents.
// Local coordinates are in metres. Keeping the slots in the surface shader
// avoids a few thousand thin triangles per tree at pedestrian eye height.
const iron=common+physicallyBased+relief+`
uniform sampler2DArray closeTex;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
float filled(float distanceToEdge,float px){
  return 1.-smoothstep(-px,px,distanceToEdge);
}
void main(){
  vec2 p=vUv,q=abs(p);
  float root=vColor.x,halfWidth=vColor.y,age=vColor.z;
  float edge=halfWidth-max(q.x,q.y);
  float px=max(.00045,.42*length(fwidth(p)));
  vec3 N=normalize(vN);
  float r=length(p);
  float sh=visibility(vP,N);
  float closeBy=1.-smoothstep(8.,26.,length(vP-cameraPosition));
  vec2 mapUV=vP.xz*1.28;
  vec4 soil=texture(closeTex,vec3(mapUV,4.));
  vec4 pebble=properties(20.,mapUV);
  vec3 grain=tex(31.,vP.xz*1.961+vP.y*.458).rgb;
  float rust=smoothstep(.17,.86,grain.r*.64+soil.a*.38+age*.34);
  vec3 patina=mix(vec3(.267,.245,.212),vec3(.514,.328,.217),rust);
  vec3 albedo=patina*(.724+.536*grain.g);
  float rough=.591+rust*.247,cavity=.93,gloss=.721;
  float fine=grain.g*.42+soil.a*.247;

  {
    float cut=r-root;
    float corner=length(q-vec2(halfWidth-.074));
    float rim=abs(edge-.032)-.004;
    float joint=min(q.x,q.y)-.0036;
    float seam=min(rim,min(abs(cut-.026)-.003,joint));
    float angle=atan(p.y,p.x+.00001);
    // Two rows of slots separated by a cast hoop. The corner sections
    // continue to the square frame and leave space for recessed fasteners.
    float spoke=(abs(fract(angle*12.732395)-.5)*.07854)*r;
    float row=abs(cut-(halfWidth-root)*.5);
    float opening=max(.051-cut,max(.067-edge,max(.018-row,.076-corner)));
    vec2 slit=vec2(spoke,opening);
    float slot=length(max(slit,vec2(0.)))-.0107;
    float detail=1.-smoothstep(.008,.033,px);
    float vent=mix(.233*filled(opening,px),filled(slot,px),detail);
    float join=filled(seam,px)*detail;
    float bevel=filled(abs(slot)-.005,px)*detail;
    float bolt=filled(corner-.017,px);
    float socket=filled(corner-.025,px)-bolt;
    float wear=bevel*.57+filled(abs(cut-.012)-.007,px)*.423+bolt*.76;
    float shadow=max(max(vent,join),max(socket,filled(edge-.013,px)));
    albedo=mix(albedo,vec3(.526,.479,.403),wear);
    albedo=mix(albedo,vec3(.083,.062,.045),shadow);
    cavity*=1.-shadow*.697;
    gloss*=1.-shadow;
    rough-=.217*wear;
    fine+=.121*wear-.612*shadow;

    // Gravel and fallen leaves accumulate against the root flares. The
    // slightly domed soil is shaded by both the trunk and the metal lip.
    float dirt=filled(cut,px);
    float ao=(.614+.386*smoothstep(.306,root,r))*(.536+.464*smoothstep(.0,.059,-cut));
    albedo=mix(albedo,soil.rgb*vec3(.868,.761,.656)*ao,dirt);
    cavity=mix(cavity,.39+.524*pebble.a,dirt);
    rough=mix(rough,.96,dirt);
    gloss=mix(gloss,.162,dirt);
    N=texturedNormal(vP,N,mapUV,pebble.rg,dirt*closeBy*.926);
    fine=mix(fine,soil.a,dirt);
  }
  N=surfaceNormal(vP,N,fine,.0078*closeBy);
  vec3 color=daylight(albedo,N,vP,sh,rough,cavity,gloss);
  gl_FragColor=vec4(fogged(color,vP),1.);
}`;


// The apertures are fitted to the individual root flares. Widths range
// from a standard six foot frame to a wider surround at the older trees.
// Two trees in the elevated flower beds already have planting soil.
const apertures=new Map([
  [7.7,.735],[11.8,.723],[19.5,.602],[21.1,.815],[3.8,.835],
  [29.3,.676],[34.2,.744],[47.8,.665],[51.5,.663],[53.3,.366],[59,.607]
]);
const up=[0,1,0];

function well(b,w,t,root,m){
  const [x,z]=t;
  const bank=z<flights[0].z;
  const angle=bank?Math.atan(lowerStart(x+1)-lowerStart(x)):.018;
  const W=Math.max(.907,root+.247),params=[root,W,.5+.5*Math.sin(125.23*x)];
  const y=bank?topOfStairs:w.altitude(x,z);
  b.at(x,0,z,angle);
  // Terminate the north side of a grate inside the planter's stone face
  // rather than continuing through it and out over the stairs below.
  const bed=flights.find(f=>f.z+f.n*f.run<z&&z-.441<f.z+f.n*f.run);
  const from=bank?(lowerStart(x)+(lowerFlight.n-1)*lowerFlight.run-z)*Math.cos(angle)+.012:
    bed?bed.z+bed.n*bed.run-z-.117:-W;
  function point(u,v){
    let level=y;
    const d=Math.hypot(u,v)/root;
    const mound=Math.max(0,1-d*d)*(.084+.029*Math.cos(35*u+21*v));
    const rim=Math.min(W-Math.max(Math.abs(u),Math.abs(v)),.012);
    const lift=.0034+rim*.319+mound;
    // Only the west edge crosses from the new apron to the terrain mesh.
    if(x<8){
      const [X,,Z]=b.point(u,0,v);
      level=w.altitude(X,Z)
    }
    return [u,level+lift,v]
  }
  const rows=Math.ceil((W-from)*7),columns=14,radius=.424;
  // Match all four radial strips at the seam with the rounded step.
  const column=i=>bank&&Math.abs(i-7)<=4?(i-7)*radius/4:(2*i/columns-1)*W;
  for(let i=0;i<columns;i++){
    const u=column(i),U=column(i+1);
    for(let k=0;k<rows;k++){
      const v=from+(W-from)*k/rows,V=v+(W-from)/rows;
      b.quad(point(u,v),point(U,v),point(U,V),point(u,V),
        params,0,U-u,V-v,u,v,up)
    }
  }
  if(!bank)return;
  // Turn the top step around the trunk, inside the tree's existing walking
  // clearance (.443 m). The base flares over the exposed root tips to meet
  // the lower tread at the pavement line.
  m.at(x,0,z,angle);
  const n=24;
  const arc=(i,r)=>point(Math.cos(Math.PI*i/n)*r,from-Math.sin(Math.PI*i/n)*r);
  const vertex=p=>b.v(p,up,params,p[0],p[2],0);
  const profile=[[.531,-.344],[.431,-.152],[.431,-.011],[radius,.0072]];
  for(let j=0;j<n;j++){
    const section=(i,[r,h])=>[Math.cos(Math.PI*i/n)*r,y+h,from-Math.sin(Math.PI*i/n)*r];
    for(let k=1;k<profile.length;k++){
      const a=profile[k-1],c=profile[k];
      m.quad(section(j,a),section(j+1,a),section(j+1,c),section(j,c),
        k===1?0xcac6bb:0xdfdacf,37,.047,c[1]-a[1],j*.047,a[1])
    }
    for(let k=0;k<4;k++){
      const r=k*radius/4,R=r+radius/4,i=b.tile.length;
      vertex(arc(j,r));vertex(arc(j,R));vertex(arc(j+1,R));vertex(arc(j+1,r));
      b.idx.push(i,i+1,i+2);
      if(k)b.idx.push(i,i+2,i+3)
    }
  }
  m.at()
}

export function terraceWells(group,w,light,masonry){
  const b=new Batch();
  for(const t of w.treesGrid.near(32,32,34)){
    const [x,z]=t;
    if(z<11||z>53||!apertures.has(x))continue;
    well(b,w,t,apertures.get(x),masonry)
  }
  if(!b.idx.length)return;
  const shader=material(light.u,objVert,iron,{polygonOffset:true,polygonOffsetUnits:-1});
  const m=b.mesh(shader,false);
  m.name='Terrace tree wells and cast iron grates';
  group.add(m)
}
