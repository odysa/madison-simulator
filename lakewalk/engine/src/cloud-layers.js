import * as T from 'three';

// Phase-independent single scattering. Integrate a curved 80 km shell
// in km, storing the three Rayleigh bands and an achromatic Mie term.
// The sun-path approximation ignores azimuth; the shader applies phase.
// Square-root encoding gives the twilight gradient more precision.
function scatterLUT(){
  const width=80,height=72,data=new Uint8Array(width*height*4);
  const R=6371,beta=[.0058,.0135,.0331],mie=.0036;
  for(let i=0;i<width;i++){
    const y=(i/(width-1))**2;
    const end=Math.sqrt(R*R*y*y+160*R+6400)-R*y;
    for(let j=0;j<height;j++){
      const sunY=1.2*j/(height-1)-.2;
      let depthR=0,depthM=0;
      const integral=[0,0,0,0];
      for(let s=0;s<24;s++){
        const step=end*(2*s+1)/576,t=end*(s*s+s+.5)/576;
        const h=Math.sqrt(R*R+t*t+2*R*t*y)-R;
        const r=Math.exp(-h/8),m=Math.exp(-h/1.2);
        // At negative solar angles only the upper atmosphere sees light.
        const tangent=Math.sqrt(2*h/R);
        if(sunY>-tangent){
          const elevation=sunY+.63*tangent;
          const pathR=depthR+r*(.5*step+8/Math.max(.014,Math.hypot(Math.max(elevation,0),.024)+Math.min(0,elevation)));
          const pathM=depthM+m*(.5*step+1.2/Math.max(.01,elevation));
          for(let c=0;c<3;c++){
            const tr=Math.exp(-beta[c]*pathR-mie*pathM);
            integral[c]+=beta[c]*tr*step*r;
            if(c===1)integral[3]+=mie*tr*step*m;
          }
        }
        depthR+=r*step;depthM+=m*step;
      }
      for(let c=0;c<4;c++)data[(j*width+i)*4+c]=Math.round(255*Math.sqrt(Math.min(1,integral[c])));
    }
  }
  const map=new T.DataTexture(data,width,height);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map
}

// Accumulate rounded lobes at two radii. Splat each seed only into its
// support, wrapping all three axes. The G channel is read with the original
// noise so erosion and self-shadowing need no extra sampler or upload.
function lobes(n,cells,weight,rng,scratch,data){
  const pitch=n/cells;
  scratch.fill(0);
  for(let z=0;z<cells;z++)for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
    const cx=(x+rng())*pitch,cy=(y+rng())*pitch,cz=(z+rng())*pitch;
    const r=pitch*(.68+.23*rng()),inv=1/(r*r);
    for(let k=Math.ceil(cz-r);k<cz+r;k++){
      const slice=n*((k+n)%n),v=1-(k-cz)**2*inv;
      for(let j=Math.ceil(cy-r);j<cy+r;j++){
        const row=n*(slice+(j+n)%n),h=v-(j-cy)**2*inv;
        if(h<=0)continue;
        for(let i=Math.ceil(cx-r);i<cx+r;i++){
          const at=row+(i+n)%n;
          scratch[at]=Math.max(scratch[at],h-(i-cx)**2*inv)
        }
      }
    }
  }
  for(let i=0;i<scratch.length;i++)data[2*i+1]+=Math.round(weight*scratch[i])
}

// Tileable fBm in a single RG8 volume. Generate once instead of evaluating
// noise at every view step and light sample. No frame-to-frame jitter.
const volumeSize=80;
function densityVolume(){
  const n=volumeSize,field=new Float32Array(n**3);
  let seed=1063;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(const [cells,gain] of [[4,.51],[8,.25],[16,.14],[32,.07],[64,.03]]){
    const v=new Float32Array(cells**3),mask=cells-1;
    for(let i=0;i<v.length;i++)v[i]=rng();
    const base=[],t=[];
    for(let i=0;i<n;i++){
      const a=i*cells/n,b=Math.floor(a),f=a-b;
      base.push(b);t.push(f*f*(3-2*f))
    }
    const row=new Float64Array(cells);
    for(let z=0;z<n;z++)for(let y=0;y<n;y++){
      const a=base[z]*cells,b=((base[z]+1)&mask)*cells;
      const c=base[y],d=(c+1)&mask;
      for(let i=0;i<cells;i++){
        row[i]=((1-t[y])*v[(a+c)*cells+i]+t[y]*v[(a+d)*cells+i])*(1-t[z])+
                 ((1-t[y])*v[(b+c)*cells+i]+t[y]*v[(b+d)*cells+i])*t[z];
      }
      for(let x=0;x<n;x++)field[x+n*(y+n*z)]+=gain*((1-t[x])*row[base[x]]+t[x]*row[(base[x]+1)&mask]);
    }
  }
  const data=new Uint8Array(field.length*2);
  for(let i=0;i<field.length;i++)data[i*2]=Math.round(255*field[i]);
  lobes(n,7,177,rng,field,data);
  lobes(n,16,78,rng,field,data);
  const map=new T.Data3DTexture(data,n,n,n);
  map.format=T.RGFormat;map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map
}

export function skyUniforms(){
  return {scatterLUT:{value:scatterLUT()},cloudField:{value:densityVolume()}}
}

export const cloudLayers=`
uniform sampler2D scatterLUT;
uniform highp sampler3D cloudField;
float cloudSample(vec3 p,float lod){return textureLod(cloudField,p,lod).r;}
// Compute footprints before any return or density branch. Both ice and
// cumulus get minified near the horizon, as do their higher octaves.
float cloudLod(vec2 p){
  vec2 dx=dFdx(p),dy=dFdy(p);
  float size=max(dot(dx,dx),dot(dy,dy));
  return .5*log2(max(1.e-6,size*${volumeSize*volumeSize}.));
}

// Ground view of a bounded cumulus layer. The coarse field controls coverage,
// cellular lobes round the silhouette, and high frequencies erode its rim.
// Use the same height falloff for both the eye and sun rays.
float puff(vec2 voxel,float h,float weather){
  float floorLoss=.26*(1.-smoothstep(-.08,.21,h));
  float crownLoss=.24*smoothstep(.46,1.05,h);
  return voxel.r+.32*(voxel.g-.54)+weather-floorLoss-crownLoss;
}

vec3 cloudSky(vec3 ray,vec3 origin,bool lake){
  float y=max(ray.y,0.);
  vec2 slope=ray.xz/max(.035,ray.y);
  vec2 farPos=(origin.xz+(2650.-origin.y)*slope-time*vec2(15.,-4.))*.00018;
  vec2 cirrus=mat2(.64,-.77,.77,.64)*farPos*vec2(.54,2.15);
  float farLod=cloudLod(cirrus);
  float lowLod=cloudLod((origin.xz+(610.-origin.y)*slope)/2150.);
  float pixel=max(length(dFdx(ray)),length(dFdy(ray)));
  float mu=clamp(dot(ray,celestialDir),-1.,1.);
  float forward=max(0.,mu);
  float moon=max(0.,-mu);
  float horizon=1.-smoothstep(.0,.44,y);
  float day=smoothstep(-.15,.17,celestialDir.y);
  vec2 uv=vec2(sqrt(y),sat((celestialDir.y+.2)/1.2));
  vec4 depth=texture2D(scatterLUT,(uv*vec2(79.,71.)+.5)/vec2(80.,72.));
  depth*=depth;
  float miePhase=.36/pow(1.64-1.6*mu,1.5);
  vec3 direct=mix(vec3(1.,.97,.92),vec3(1.,.56,.26),dusk);
  vec3 radiance=depth.rgb*(1.+mu*mu)*1.82+depth.a*direct*miePhase;
  vec3 sky=sqrt(max(vec3(0.),1.-exp(-radiance)));
  // Additional blue skylight fills the zenith after the direct beam
  // has reddened, while the lower haze remains warm.
  sky*=mix(vec3(1.),vec3(.86,1.01,1.24),day*(1.-horizon*.7));
  sky+=dusk*vec3(.045,.09,.26)*(1.-horizon);
  sky=mix(sky,vec3(.83,.893,.95),.73*day*horizon*horizon);
  sky+=dusk*vec3(.4,.15,.065)*horizon*(.25+.75*forward);
  // Sky and water both pass through airTint after this function.
  sky+=twilight*mix(vec3(.105,.15,.25),vec3(.47,.52,.63),horizon);
  if(!lake&&twilight>.1){
    vec2 s=ray.xz/(1.+y)*172.;
    vec2 cell=floor(s);
    float h=hash12(cell);
    vec2 delta=fract(s)-.32-.36*vec2(hash12(cell+3.),hash12(cell+7.));
    // Broaden small stars with the pixel cone while retaining their flux.
    float radius2=.009+.4*pow(pixel*172./(1.+y),2.);
    float point=exp(-dot(delta,delta)/radius2)*(.009/radius2);
    sky+=vec3(2.3,1.94,1.55)*point*smoothstep(.971,1.,h)*twilight*smoothstep(.04,.33,y);
  }
  float visible=smoothstep(-.004,.007,ray.y);
  // Compute chord distance rather than acos near the centre of the disc.
  float ds=length(ray-celestialDir),dm=length(ray+celestialDir);
  float edge=max(.00028,pixel*.75);
  float solarDisc=1.-smoothstep(.01025-edge,.01025+edge,ds);
  float lunarDisc=1.-smoothstep(.015-edge,.015+edge,dm);
  // A reflected pixel can span several sun diameters on a steep ripple.
  sky+=visible*direct*(3.7*solarDisc*min(1.,.000105/(edge*edge))+.45*exp(-ds*29.));
  lunarDisc*=min(1.,.000225/(edge*edge));
  float lunarRock=.95;
  if(lunarDisc>.001&&!lake)lunarRock=.65+.58*cloudSample(ray*27.,log2(max(1.,pixel*27.*${volumeSize}.)));
  sky+=visible*twilight*vec3(4.85,3.7,2.57)*(lunarRock*lunarDisc+.14*pow(moon,390.));
  float overcast=smoothstep(.25,.95,cloudCover);
  vec3 deck=mix(vec3(.68,.718,.775),vec3(.50,.545,.614),precipitation.x);
  deck+=.129*precipitation.y+.062*(1.-y);
  sky=mix(sky,deck,overcast);
  if(ray.y<.018)return sky;

  float minLod=lake?1.:0.;
  // High altitude, elongated ice filaments move independently of the
  // lower cloud bank. Stretch obliquely to avoid a horizon-aligned grid.
  vec2 grain=mat2(.84,.54,-.54,.84)*cirrus*3.7;
  float windShear=cloudSample(vec3(farPos*.27,.63),max(minLod,farLod-2.));
  float wisps=cloudSample(vec3(cirrus,.42+windShear*.42),max(minLod,farLod));
  wisps+=.23*(cloudSample(vec3(grain,.79),max(minLod,farLod+1.89))-.5);
  float veil=smoothstep(.46,.76,wisps+.08*cloudCover)*smoothstep(.018,.21,y);
  vec3 litCloud=mix(vec3(1.,.995,.99),vec3(1.23,.82,.58),dusk)*mix(1.,.66,twilight);
  sky=mix(sky,litCloud,.45*veil*(1.-.81*clearSky));
  if(y<.055)return sky;

  // Integrate a finite, semi-transparent layer from its base to the top.
  // A light-side density tap approximates occlusion within each puff.
  // The lake and low settings use a cheaper two-slice approximation.
  int steps=lake||highQuality<.5?2:4;
  float remain=1.;
  vec3 sum=vec3(0.);
  vec3 lamp=mix(celestialDir,-celestialDir,twilight);
  vec3 shade=mix(vec3(.48,.565,.695),vec3(.53,.42,.49),dusk)*mix(1.,.54,twilight);
  float fade=smoothstep(.055,.29,y);
  float lod=max(minLod,lowLod);
  // Advect the coarse volume through a broader, oblique weather field.
  // Avoid cloning the same silhouetted puff each time the volume wraps.
  vec2 drift=(origin.xz+(610.-origin.y)*slope-weatherTime*vec2(6.4,1.5))/2150.;
  float bank=cloudSample(vec3(mat2(.32,-.23,.23,.32)*drift,.11),max(minLod,lowLod-1.35))-.5;
  float detailLod=max(minLod,lowLod+2.04);
  if(!lake&&highQuality>1.5){
    // No temporal noise or screen-aligned ray offsets. Keep the support
    // centred on the cheaper water layer while raising fair-weather crowns.
    float thickness=mix(276.,186.,overcast);
    float weather=.22*bank+.168*cloudCover-.17*clearSky;
    vec3 lightStep=lamp*vec3(1.,1.6,1.)*(62./2150.);
    float rise=lamp.y*62./thickness;
    float rim=pow(forward,9.);
    vec3 ambient=mix(vec3(.405,.493,.635),vec3(.53,.435,.527),dusk)*mix(1.,.56,twilight);
    float opticalDepth=9.3/(8.*(.57+.43*y));
    for(int i=0;i<8;i++){
      if(remain<.004)break;
      float h=(float(i)+.5)/8.;
      float altitude=610.+thickness*(h-.5);
      vec2 pos=drift+(altitude-610.)*slope/2150.;
      vec3 p=vec3(pos.x,altitude*1.6/2150.+.18*bank,pos.y);
      float shape=puff(textureLod(cloudField,p,lod).rg,h,weather);
      if(shape<.435)continue;
      vec3 fine=p*4.1+time*vec3(.0007,0.,.001);
      fine.xz=mat2(.8,.6,-.6,.8)*fine.xz;
      vec2 whorl=textureLod(cloudField,fine,detailLod).rg;
      // Fade in from the empty-space cutoff as well as out in the core.
      // Otherwise a positive fine octave can expose the coarse voxel edge.
      float rimWeight=smoothstep(.435,.50,shape)*(1.-smoothstep(.57,.78,shape));
      shape+=(.32*(whorl.r-.5)+.13*(whorl.g-.54))*rimWeight;
      float rho=smoothstep(.52,.695,shape);
      if(rho<.001)continue;
      float alpha=1.-exp(-rho*opticalDepth);

      // Two expanding shadow-cone taps estimate optical depth, then a
      // soft powder term lifts the sunlit rim without whitening the base.
      float a=puff(textureLod(cloudField,p+lightStep,lod).rg,h+rise,weather);
      float b=puff(textureLod(cloudField,p+2.8*lightStep,lod+.9).rg,h+2.8*rise,weather);
      float tau=1.63*smoothstep(.50,.716,a)+1.29*smoothstep(.51,.72,b);
      float trans=exp(-tau);
      float scattered=.13+.34*h+.76*trans-.14*rho;
      vec3 color=mix(ambient,litCloud,sat(scattered));
      color+=direct*(.09+.55*rim)*trans*(1.-rho)*(1.-overcast);
      color=mix(color,deck*(.72+.37*sat(scattered)),.88*overcast);
      sum+=remain*alpha*color;
      remain*=1.-alpha;
    }
    return mix(sky,sky*remain+sum,fade);
  }
  for(int i=0;i<4;i++){
    if(i>=steps||remain<.018)break;
    float z=(float(i)+.5)/float(steps);
    float altitude=520.+180.*z;
    vec2 pos=origin.xz+(altitude-origin.y)*slope-weatherTime*vec2(6.4,1.5);
    vec3 p=vec3(pos.x,altitude*1.6,pos.y)/2150.;
    p.y+=.18*bank;
    float density=cloudSample(p,lod)+.18*bank;
    if(!lake){
      vec3 fine=p*4.1+time*vec3(.0007,0.,.001);
      fine.xz=mat2(.8,.6,-.6,.8)*fine.xz;
      density+=.28*(cloudSample(fine,detailLod)-.5);
    }
    density+=.125*cloudCover-.145*clearSky-.38*(z-.36)*(z-.36);
    float rho=smoothstep(.531,.72,density);
    if(rho<.001)continue;
    float alpha=1.-exp(-rho*6./(float(steps)*(.58+.42*y)));
    float toward=cloudSample(p+lamp*.076,lod);
    float light=sat(.57+z*.58+(density-toward)*2.1-rho*.36);
    vec3 color=mix(shade,litCloud,light);
    color=mix(color,deck*(.66+.44*light),.88*overcast);
    color+=direct*(1.-overcast)*(.05+.4*pow(forward,10.))*(1.-rho);
    sum+=remain*alpha*color;
    remain*=1.-alpha;
  }
  return mix(sky,sky*remain+sum,fade);
}
`;
