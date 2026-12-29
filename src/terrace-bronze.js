// A single opaque pass for the sculpture. Use the campus light probes, sky,
// shadow maps and existing noise layers even on the compact texture set.
import {FrontSide} from 'three';
import {common,material,objVert,relief} from './light.js';
import {physicallyBased} from './surface.js';

export const METAL=0,FUR=1,GLASS=2,PAGES=3,STONE=4,LEATHER=5,RIM=6,FACE=7;

export function sculptureMaterial(light){
  return material(light.u,objVert,common+relief+physicallyBased+`
    varying vec3 vP,vN,vColor;
    varying vec2 vUv;
    varying float vTile;

    // Evaluate a brushed relief field in the local flow of the cast.
    // The long and short cuts fade at different distances.
    vec2 chasing(vec2 uv,float grain){
      float bend=.006*sin(32.*uv.y+29.*uv.x)+.009*grain;
      vec2 q=vec2(uv.x+bend,uv.y*.21);
      float rake=tex(37.,q*.81).r-.445;
      float nick=tex(37.,q*2.7).g-.445;
      float a=(q.x+.012*rake)*410.;
      float fade=1.-smoothstep(.22,.6,fwidth(q.x)*65.);
      return vec2(.083*sin(a)+.046*cos(1.63*a),.028*sin(a*.33))*fade+
        vec2(1.39*rake+.98*nick,.58*nick-.31*rake);
    }

    void main(){
      vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
      vec3 albedo=vColor;
      vec2 p=vP.xy+vP.z*vec2(.48,-.71);
      float stain=tex(37.,p*.37).r;
      float grain=tex(37.,p*1.79).r;
      float reliefHeight=(stain-.45)*.002+(grain-.45)*.0011;
      vec3 N=n;
      float rough=.39,metal=.83;
      float nearby=1.-smoothstep(6.,19.,length(cameraPosition-vP));
      float id=floor(vTile+.5);
      if(id==${GLASS}. || id==${RIM}.){
        // UVs count glass squares. Filter the stripes separately so the
        // coloured bands survive long after the lead lines disappear.
        vec2 f=fract(vUv),cell=min(f,1.-f);
        vec2 fw=max(fwidth(vUv),vec2(.001));
        float aa=max(fw.x,fw.y);
        float joint=min(cell.x,cell.y);
        float stripe=1.-abs(mod(vUv.x,4.)-2.);
        float blend=smoothstep(-fw.x*.55,fw.x*.55,stripe);
        blend=mix(blend,.5,smoothstep(1.,3.,fw.x));
        float edge=(1.-smoothstep(.024,.075+.11*aa,joint))*(1.-smoothstep(.19,.85,aa));
        float tile=hash12(floor(vUv))-.5;
        vec3 paint=mix(vec3(.827,.039,.089),vec3(1.,.965,.883),blend);
        if(id==${RIM}.)paint=vec3(.63,.064,.091);
        paint*=.97+tile*.16*(1.-smoothstep(.3,.8,aa));
        albedo=albedo.r*mix(paint,vec3(.38,.335,.296),edge*.79);
        reliefHeight=.0011*smoothstep(.0,.17,joint)+.00053*tile+.00018*grain;
        reliefHeight*=1.-smoothstep(.18,.66,aa);
        metal=.095;
        rough=.24+edge*.45;
      }else if(id==${STONE}.){
        metal=0.;rough=.83;
        albedo*=.77+.24*grain+.16*stain;
      }else if(id==${PAGES}.){
        float lines=vUv.y*15.+.22*stain;
        float seam=pow(.5+.5*cos(lines*6.283),3.)*(1.-smoothstep(.2,.55,fwidth(lines)));
        reliefHeight-=.00075*seam;
        albedo*=(1.-.48*seam)*(.48+.52*smoothstep(0.,.14,min(vUv.y,1.-vUv.y)));
      }else if(id==${FUR}. || id==${FACE}.){
        // Follow the cast's tool marks along the cheek, crest and limbs.
        vec2 uv=id==${FACE}.?vUv.yx:vUv;
        vec2 slope=chasing(uv,stain);
        N=texturedNormal(vP,n,uv,.5+nearby*clamp(slope,vec2(-.235),vec2(.235)),1.);
        albedo*=1.+nearby*.78*slope.x;
        rough=.44;
      }else if(id==${LEATHER}.){
        metal=.41;rough=.55;
      }
      vec3 bumped=surfaceNormal(vP,N,reliefHeight,nearby);
      N=normalize(N+clamp(bumped-N,vec3(-.25),vec3(.25)));
      float shadow=visibility(vP,n);
      float patina=smoothstep(.15,.58,grain)*.15+.85;
      vec3 reflection=reflect(-v,N);
      float fres=pow5(1.-sat(dot(v,N)));
      float variation=stain+.5*grain-.66;
      albedo*=1.+.56*variation;
      vec3 base=daylight(albedo,N,vP,shadow,rough+.13*variation,.93,1.04);
      vec3 ground=vec3(.28,.203,.134)*(.87+.22*reflection.y);
      vec3 env=mix(ground,skybox(reflection),smoothstep(-.1,.38,reflection.y));
      vec3 tint=mix(vec3(1.),normalize(albedo+.001)*1.67,metal*.75);
      float sheen=smoothstep(.024,.42,max(albedo.r,albedo.b));
      vec3 polish=env*tint*(.38*metal+.40*fres+.023)*(1.-rough*.56)*patina*(.43+.57*sheen);
      vec3 result=base+polish*(.68+.32*nearby);
      // Roll off specular peaks on the steel in afternoon light.
      vec3 excess=max(result-.74,vec3(0.));
      result-=excess-excess/(1.+3.85*excess);
      gl_FragColor=vec4(fogged(result,vP),1.);
    }
  `,{side:FrontSide})
}
