// The 200–600 blocks of State Street have a continuous concrete bus
// mall. OSM centerline widths describe the through path, not the full
// width of the sidewalks, tree wells and furniture strips.
// See tests/street-references.md for the open panorama references.
const axis=[
  [208.3,231.3],[213.5,231.8],[225,232.6],[278.2,233.5],[344.3,234.8],
  [378,235.7],[437.6,237.2],[477.6,238.2],[524.1,239.4],[543.3,239.9],
  [554.5,239.8],[662.7,242.1],[677.4,242],[689.1,242.6],[716.6,243],[768,244.5],
  [794.2,245.2],[820.3,246.4],[842.4,245.3],[959.5,247.5],[1024,249.9]
];
export function streetCenter(x){
  for(let i=1;i<axis.length;i++){
    const [b,v]=axis[i];
    if(x<=b){
      const [a,u]=axis[i-1];
      return u+(v-u)*(x-a)/(b-a)
    }
  }
  return axis.at(-1)[1]
}
export function onStateMall(x,z){
  return z>219&&z<261&&x>=209&&x<=1024&&Math.abs(z-streetCenter(x))<10.68
}
export function mallBase(ctx,x,z){
  if((z!==128&&!(z===256&&x>=768))||x<128||x>=1024)return;
  ctx.beginPath();
  ctx.moveTo(axis[0][0],axis[0][1]);
  for(let i=1;i<axis.length;i++)ctx.lineTo(...axis[i]);
  ctx.lineJoin='round';ctx.lineCap='butt';
  ctx.lineWidth=21.36;ctx.strokeStyle='#ff0000';ctx.stroke()
}
export function treeWells(ctx,w,x,z){
  if((z!==128&&!(z===256&&x>=768))||x<128||x>=1024)return;
  // Do this after sidewalk strokes so the path cannot pave over a trunk.
  for(const [a,b,h] of w.treesGrid.near(x+64,z+64,92)){
    if(!onStateMall(a,b)||Math.abs(b-streetCenter(a))<3.7)continue;
    ctx.beginPath();ctx.arc(a,b,.6+Math.min(.31,h*.016),0,Math.PI*2);
    ctx.fillStyle='#00f4fe';ctx.fill()
  }
}

// Generate the shader's centreline from the very same control points.
// A tile with no part of the bus mall has no extra shader work.
const trace=axis.slice(1).map(([x,z],i)=>{
  const [a,b]=axis[i];
  return '  if(x<='+x.toFixed(2)+')return '+b.toFixed(2)+'+(x-'+a.toFixed(2)+')*('+((z-b)/(x-a)).toFixed(7)+');'
}).join('\n');
export const mallFunctions=`
#ifdef STATE_MALL
float mallAxis(float x){
${trace}
  return 249.9;
}
float sawCut(float t,float spacing,float px){
  float cut=abs(fract(t/spacing+.5)-.5)*spacing;
  return (1.-smoothstep(.001,.005+px*.69,cut))*min(1.,.023/px);
}
// Dot colours and spacing are an interpretation of Madison's temporary
// pedestrian-mall paint. Keep wear tied to position, including in photos.
vec3 mallConcrete(vec2 p,vec3 cement,vec3 detail,float px){
  vec2 a=vec2(p.x+.022*(p.y-236.),p.y-mallAxis(p.x));
  float t=abs(a.y),kerb=t-3.42;
  float apron=smoothstep(-px,px,kerb);
  float crack=sawCut(a.x,3.82,px);
  float grout=sawCut(a.x+.32,1.925,px);
  float center=sawCut(a.y,7.64,px);
  float pavement=sawCut(kerb-.427,1.83,px);
  float gutter=1.-smoothstep(.34-px,.37+px,abs(kerb));
  float groove=abs(abs(kerb)-.365);
  float crease=1.-smoothstep(.0,.01+px,groove);
  float bevel=smoothstep(-.122-px,-.027+px,kerb)*(1.-smoothstep(-.03-px,.027+px,kerb));
  vec3 sidewalk=cement*vec3(1.066,.937,.871);
  vec3 drive=cement*vec3(1.112,1.068,.976);
  vec3 c=mix(drive,sidewalk,apron);
  c*=1.-.284*mix(max(center,crack),max(grout,pavement),apron);
  c=mix(c,cement*vec3(1.128,1.112,1.072)*(1.-grout*.181),gutter);
  c*=1.-min(1.,.032/px)*crease*.32-.31*min(1.,.135/px)*bevel;
  // The little granite squares across the Frances Street crossing.
  if(abs(a.x-340.)<4.8&&t>3.78&&t<6.13){
    vec2 stone=vec2(a.x,abs(a.y)-3.78)/.391;
    float k=hash12(floor(stone));
    c=cement*mix(vec3(.624,.581,.586),vec3(1.033,1.045,1.082),k)*
      (1.-.235*seam(stone,.01)*min(1.,.025/px));
  }
  if(px<.18&&t<3.23&&a.x<541.){
    vec2 cell=floor((a+vec2(0.,3.23))/vec2(1.21,1.077));
    float r=hash12(cell+3.21),h=hash12(cell+71.95);
    vec2 local=(a+vec2(0.,3.23))-(cell+vec2(.22+.54*r,.23+.55*h))*vec2(1.21,1.077);
    float size=.061+.135*hash12(cell+34.52);
    float dotInk=(1.-smoothstep(size-px,size+px,length(local)))*step(.47,hash12(cell+91.6));
    float ink=hash12(cell*1.531);
    vec3 paint=ink>.804?vec3(.227,.614,.795):ink>.605?vec3(.84,.316,.426):
      ink>.412?vec3(.893,.677,.276):ink>.183?vec3(.334,.701,.541):vec3(.725,.51,.741);
    float fade=.23+.576*r;
    c=mix(c,paint*(.893+detail.r*.343),dotInk*fade*(1.-smoothstep(.076,.18,px)));
    // Cast iron utility covers set flush into the concrete.
    vec2 cover=vec2(mod(a.x+10.61,38.33)-19.165,a.y-1.78);
    float radius=length(cover);
    if(radius<.48){
      float k=radius<.306?1.:.71;
      float ridges=cos(radius*247.)*(1.-smoothstep(.002,.018,px));
      vec3 iron=vec3(.324,.261,.224)*(.833+detail.g*.495)*k*(1.+.233*ridges);
      c=mix(c,iron,1.-smoothstep(.341-px,.341+px,radius));
    }
  }
  return c;
}
#endif`;
export const mallJoints=`
  #ifdef STATE_MALL
    float mallPixel=clamp(max(length(dFdx(p)),length(dFdy(p))),.001,.47);
    bool onMall=p.x>=209.&&p.y>219.&&p.y<261.&&abs(p.y-mallAxis(p.x))<10.68;
    if(onMall)joint=0.;
  #endif
`;
export const mallFinish=`
  #ifdef STATE_MALL
    if(onMall&&m.r>.51&&m.b<.36&&m.g<.24)
      pavement=mallConcrete(p,pavement,detail.rgb,mallPixel);
  #endif
`;
