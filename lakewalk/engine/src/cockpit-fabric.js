import * as T from 'three';

// A small mipmapped swatch lets the weave fade continuously into the
// material at phone resolution. Channels store knit, ripstop, suede and
// the irregular gaps in knitted yarn. The three fabrics share one fetch.
export function clothSwatch(){
  const n=128,data=new Uint8Array(n*n*4);
  const wave=u=>Math.cos(Math.PI*2*u);
  const frac=u=>u-Math.floor(u);
  let seed=31613;
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n,y=(j+.5)/n;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const nap=seed/4294967296-.5;
    // Interlocking slanted courses with darker gaps between the wales.
    const u=x*9,v=y*11;
    const arch=Math.abs(frac(u)-.5);
    const rib=wave(u+.057*wave(v));
    const course=wave(v+1.47*arch);
    const knit=.48-.214*rib+.175*course+.082*wave((v-1.16*arch)*2)+nap*.135;
    const gap=Math.max(.0,course*-.78+rib*.37);
    // Fine plain weave, periodically crossed by a heavier reinforcing yarn.
    const warp=wave(x*24),weft=wave(y*24);
    const interlace=wave(x*12)*wave(y*12);
    const check=Math.min(frac(x*4),frac(y*4))<.108?1:0;
    const weave=.418+.187*(warp+weft)*.5+.146*interlace+.197*check+nap*.168;
    const suede=.49+nap*.54+.086*wave(y*12+warp)+.091*wave(x*15+weft);
    data[k++]=Math.max(0,Math.min(255,Math.round(255*knit)));
    data[k++]=Math.round(255*weave);
    data[k++]=Math.round(255*suede);
    data[k++]=Math.min(255,Math.round(255*gap))
  }
  const texture=new T.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture
}

export const textiles=`
uniform sampler2D swatch;
// True-width edges in millimetres, with coverage reduced for distant
// stitching so fine lines never flash on and off during steering.
float traceLine(float d,float halfWidth,float pixel){
  float coverage=clamp(.5+(halfWidth-abs(d))*.862/pixel,.0,1.);
  return coverage*min(1.,2.07*halfWidth/pixel);
}
float thread(float d,float along,float pixel){
  float dash=1.-smoothstep(.24,.426,abs(fract(along*.228)-.5));
  return traceLine(d,.454,pixel)*mix(dash,.667,smoothstep(1.4,3.2,pixel));
}
void clothSurface(float id,inout vec3 n,inout vec3 base,inout float ao,inout float gloss){
  vec2 p=vUv;
  vec2 du=fwidth(p);
  float pixel=clamp(.47*du.x+.53*du.y,.12,3.4);
  vec3 dye=tex(31.,p*.0091).rgb-vec3(.593,.589,.562);
  vec4 st=texture2D(swatch,(p+1.17*dye.xy)*(id==15.?.039:.03125));
  float brushed=st.b-.5;
  float wool=st.r-.486-.184*(st.a-.21);
  float weave=st.g-.454;
  float height=.387*brushed+.286*dye.b;
  float crease=0.,stitch=0.,piping=0.;
  gloss=.239;
  if(id==10.){
    // Weatherproof nylon with a double-stitched inset and a folded hem.
    float panel=abs(p.x+8.3*sin(.0162*p.y+.22)+.016*p.y+2.44*dye.b)-40.7;
    float hem=p.y-13.1+.041*p.x;
    float side=smoothstep(-.7,.7,panel);
    float join=traceLine(panel,1.24,pixel);
    float lip=traceLine(hem,.919,pixel);
    float seam=thread(panel-2.8,p.y,pixel);
    crease=max(join,lip);
    stitch=max(seam,thread(hem+2.41,p.x,pixel));
    piping=traceLine(panel+1.68,.661,pixel);
    float fold=cos(p.y*.149+.67*sin(p.x*.121)+1.47*dye.g);
    float puckers=(.5+.5*cos(p.x*.421-.031*p.y))*(1.-smoothstep(.0,39.,p.y));
    height+=.416*weave+.194*fold+.278*puckers;
    height+=.572*traceLine(hem+3.8,2.61,pixel);
    base*=vec3(1.)-vec3(.187,.176,.154)*side;
    base*=.976+.387*weave+.125*brushed+.098*puckers+.049*fold;
    base+=vec3(.11,.122,.137)*piping;
    gloss=.347;
  }else if(id==11.){
    float ridge=cos(p.x*1.182)*(1.-smoothstep(.84,4.14,du.x));
    height+=.757*wool+.33*ridge;
    base*=.991+.783*wool+.21*ridge;
    ao*=.73+.27*smoothstep(1.,7.,min(p.y-92.,117.-p.y));
  }else if(id==15.){
    // Warm stretch fabric over the knuckles, shaped leather gussets
    // toward the thumb and little finger, with bound and sewn edges.
    float side=abs(p.x+.113*p.y)+.117*p.y-38.6;
    float arc=p.y-16.4-.0048*p.x*p.x-.081*p.x;
    float inset=max(side,-arc)+max(.0,6.2-abs(side+arc))*.28;
    float pad=1.-smoothstep(-.46,.67,inset);
    float channel=abs(fract((p.x-.032*p.y+.15)/23.5+.5)-.5)*23.5;
    float slot=traceLine(channel,1.32,pixel)*(1.-smoothstep(4.,22.,p.y));
    float joint=smoothstep(32.,51.,p.y)*(1.-smoothstep(-44.,-23.,p.x));
    float pipingEnd=1.-smoothstep(54.,66.,p.y);
    crease=max(traceLine(inset,.896,pixel),.91*slot);
    stitch=thread(inset-2.16,p.x+p.y,pixel);
    piping=traceLine(side+1.88,.643,pixel)*smoothstep(.3,3.1,arc)*pipingEnd;
    float ribs=cos(.517*p.y+.0019*p.x*p.x)*(1.-smoothstep(-.5,2.6,arc));
    height+=.569*wool*pad-.551*slot+.149*ribs;
    base*=.817+.173*pad+.411*(pad*wool+(1.-pad)*brushed)+.07*ribs;
    base+=vec3(.173,.177,.184)*piping;
    base*=1.-.204*joint;
    gloss=.316-.16*pad;
    ao*=.891+.109*smoothstep(-12.,19.,p.y);
  }else if(id==17.){
    // Overlapping adjustable cuff tab and the seam around its rounded end.
    float v=p.y-80.62;
    float edge=length(vec2(max(0.,p.x-15.),v))-8.2;
    float tab=1.-smoothstep(-.24,.87,edge);
    crease=traceLine(edge,1.23,pixel);
    stitch=thread(edge+2.5,p.x+p.y,pixel);
    float grip=cos(.991*p.x-.429*v)*(1.-smoothstep(1.15,3.28,pixel));
    float tip=tab*smoothstep(1.,4.,p.x);
    height+=.492*tab+.243*grip*tip+.427*weave;
    base*=.872+.367*tab+.169*grip*tip+.498*weave;
    gloss=.294;
  }else{
    // Flexion pleats across the proximal joints, suede at the thumb.
    float d=abs(p.x)-(id==9.?10.8:14.2);
    float joint=abs(p.y-(id==9.?56.:40.))-.087*p.x;
    float welt=traceLine(joint-3.2,1.14,pixel);
    float onset=smoothstep(16.,43.,p.y);
    crease=max(traceLine(d,.96,pixel)*onset,welt*.616);
    stitch=thread(d+2.09,p.y,pixel)*onset;
    height+=.297*brushed;
    base*=.951+.43*brushed-.151*smoothstep(-.26,.72,d);
    ao*=.756+.244*smoothstep(-.205,-.14,vLocal.y);
    if(id==16.)base=mix(vec3(.154,.162,.173),base,onset);
    gloss=.342;
  }
  height+=.25*stitch-.53*crease+.28*piping;
  n=surfaceNormal(vPosition,n,height,.00094);
  base*=1.+.199*dye.r+.117*dye.g-.436*crease;
  base+=vec3(.131,.139,.147)*stitch;
}
`;

