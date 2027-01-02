import {counters,displays,frontages,plates} from './shop-windows.js';

// Reuse the storefront survey from the GL facade. Signed plate indices
// select either the bar/bakery slot (-) or the other local display (+).
const vec=(...xs)=>'vec'+xs.length+'f('+xs.map(x=>x.toFixed(4)).join(',')+')';
// With 4x MSAA the nine-way switch in the shared facade shader caused
// a large slowdown on Chrome / Apple GPU, even on walls far from a shop.
// Select both fields using the same signed tag. Zero is the unknown plate.
function address([,name,x,z,y,d],tag){
  const plate=plates[name]??(name==='cookies'?-2:-1);
  return `  shop.centerDepth=select(shop.centerDepth,${vec(x,y,z,d)},tag== ${tag});
  shop.plate=select(shop.plate,${plate},tag== ${tag});`
}
const locations=[...displays.map((r,i)=>address(r,-1-i)).reverse(),
  ...counters.map((r,i)=>address(r,i+1))].join('\n');

export const windowWGSL=`
struct Tenant { centerDepth:vec4f, plate:i32 }

// Mirror the horizontal coordinate, clamp vertically and keep the same
// derivatives at either edge so oblique views do not bleed or shimmer.
fn tenantImage(point:vec2f,side:bool)->vec3f{
  let dx=dpdx(point);
  let dy=dpdy(point);
  let st=vec2f(1.-abs(fract(point.x*.5)*2.-1.),point.y);
  if(side){return textureSampleGrad(roomPrint,clamped,st,dx,dy).rgb;}
  return textureSampleGrad(roomProbe,clamped,st,dx,dy).rgb;
}

fn storefront(base:vec3f,world:vec3f,n:vec3f,V:vec3f,tag:i32,range:f32)->vec3f{
  let facing=abs(dot(V,n));
  let axis=vec2f(n.z,-n.x);
  let eye=-vec2f(dot(V.xz,axis),V.y);
  if(tag==0){
    // Library: a bounded box prevents a side wall sliding beyond the
    // eight door panes at the end of the vestibule.
    let offset=world-vec3f(-104.405,9.47,39.47);
    if(obj.extra.z!=${plates.library}.||abs(offset.z)>.14||abs(offset.x)>4.778||
       offset.y<.055||offset.y>3.279||n.z<.986){return base;}
    let pos=vec2f(dot(offset.xz,axis),offset.y-1.65);
    let slope=eye/max(.128,facing);
    let limits=(vec2f(4.75,1.611)-sign(slope)*(pos+vec2f(0.,.039)))/max(vec2f(.0001),abs(slope));
    let depth=clamp(min(limits.x,limits.y),.243,3.58);
    let uv=.5+(pos+slope*depth)/(max(2.13,depth)*vec2f(4.013,1.605));
    var wall=textureSample(roomProbe,clamped,clamp(uv,vec2f(.002),vec2f(.998))).rgb;
    wall=mix(wall,wall*wall,.22)*(.78+.22*smoothstep(.0,.28,1.-uv.y));
    return mix(base,wall*.74,1.-smoothstep(29.,49.,range));
  }
  var shop:Tenant;
${locations}
  if(shop.plate==0){return base;}
  let side=shop.plate<0;
  if(select(obj.extra.z,-obj.extra.y,side)!=f32(shop.plate)){return base;}
  let offset=world-shop.centerDepth.xyz;
  let pos=vec2f(dot(offset.xz,axis),offset.y);
  let slope=eye/max(select(.142,.153,tag<0),facing);
  var hit=pos+slope*shop.centerDepth.w;
  if(tag<0){
    let shirts=tag== -3;
    if(shirts){
      let bay=floor((pos.x+4.30)/8.60);
      hit.x=(hit.x-bay*8.60)*(.84+.09*bay)+bay*1.18;
      if(bay>.5){hit.x=-hit.x;}
    }else{hit.x*=select(.782,.988,side);}
    let st=hit/vec2f(8.5,3.4)+vec2f(.5,0.);
    var picture=tenantImage(st,side);
    picture=mix(picture,picture*picture,select(select(.32,.18,side),.24,shirts));
    picture*=.76+.24*smoothstep(.0,.26,1.-clamp(st.y,0.,1.));
    picture=mix(picture,vec3f(.22,.194,.175),smoothstep(3.33,3.42,hit.y));
    picture=mix(vec3f(.11,.098,.09),picture,smoothstep(0.,.12,hit.y));
    let fade=(1.-smoothstep(24.,select(48.,36.,shirts),range))*smoothstep(.08,.32,facing);
    return mix(base,picture*select(select(.70,.78,side),.76,shirts),fade);
  }
  // Intersect the recessed counter separately from the image plane.
  let st=hit/vec2f(8.5,3.4)+vec2f(.5,0.);
  var wall=tenantImage(st,side);
  wall=mix(wall,wall*wall,select(.28,.16,side));
  wall*=.78+.22*smoothstep(.0,.26,1.-clamp(st.y,0.,1.));
  let ceiling=smoothstep(3.36,3.465,hit.y);
  let reach=(3.4-pos.y)/max(.002,slope.y);
  let grid=vec2f(pos.x+reach*slope.x,reach)/vec2f(1.47,1.75);
  let lamp=1.-smoothstep(.042,.092,length(fract(grid)-.5));
  let paint=select(vec3f(.245,.221,.192),vec3f(.165,.102,.061),side);
  wall=mix(wall,paint+vec3f(.86,.714,.468)*lamp*ceiling*.82,ceiling);
  wall=mix(vec3f(.095,.081,.076),wall,smoothstep(-.05,.046,hit.y));
  let front=pos+slope*select(2.98,2.44,side);
  let band=smoothstep(.008,.058,abs(front.y-1.03));
  let timber=select(vec3f(.145,.074,.044),vec3f(.072,.047,.034),fract(front.x*2.271)>.94);
  wall=mix(mix(vec3f(.31,.198,.112),timber,band),wall,smoothstep(1.04,1.081,front.y));
  return mix(base,wall*select(.68,.76,side),1.-smoothstep(22.,46.,range));
}

// The five V22 interiors occupy three 340 px rows in the lower quarter
// of the original atlas. Only that quarter is uploaded to WebGPU.
const programs=array<vec3f,5>(${frontages.map(row=>vec(...row)).join(',')});
fn servicePlate(uv:vec2f,plate:f32)->vec3f{
  let scale=vec2f(.5,340./1024.);
  let dx=dpdx(uv)*scale;
  let dy=dpdy(uv)*scale;
  let st=vec2f(1.-abs(fract(uv.x*.5)*2.-1.),uv.y);
  let guard=clamp(1.2*(abs(dx)+abs(dy))/scale,vec2f(.004,.013),vec2f(.091,.19));
  let tile=vec2f(fract(plate*.5),1.-(1.+floor(.5*plate))*scale.y);
  let at=tile+scale*clamp(st,guard,1.-guard);
  return textureSampleGrad(roomFabric,clamped,at,dx,dy).rgb;
}
fn furnishedBay(plate:f32,entry:vec2f,slope:vec2f,range:f32)->vec3f{
  // True 3D architectural room volume matching campusRoomWGSL (side piers or
  // walls, oak/acoustic coffered ceiling with recessed warm fixtures, planked
  // floor, depth falloff and 3D corner AO) with the recessed back wall
  // enriched by the color-graded frontage atlas — no flat 2D SDF table
  // cutouts or bright repeating cartoon wallpaper.
  let lounge=1.-step(1.,plate);
  let book=1.-step(.1,abs(plate-3.));
  let bayW=mix(3.6,4.8,lounge);
  let halfW=bayW*.5;
  let rear=mix(4.9,7.2,lounge);
  let rise=mix(3.58,3.504,lounge);
  let up=clamp(entry.y,.01,rise-.01);

  let tVert=select(rear+1.,select(rise-up,up,slope.y>=0.)/max(.0001,abs(slope.y)),abs(slope.y)>.0001);
  let lx=(fract(entry.x/bayW+.5)-.5)*bayW;
  var tSide=rear+1.;
  var hitPier=false;
  if(abs(slope.x)>.0002){
    let dirX=-slope.x;
    let t0=(halfW-sign(dirX)*lx)/abs(dirX);
    if(t0>.04&&t0<rear){
      if(lounge<.5){
        tSide=t0;hitPier=true;
      }else{
        let stepT=bayW/abs(dirX);
        for(var k=0;k<3;k++){
          let tc=t0+f32(k)*stepT;
          if(tc>=rear){break;}
          if(fract(tc/2.85)<.24){tSide=tc;hitPier=true;break;}
        }
      }
    }
  }

  let tHit=min(rear,min(tVert,tSide));
  let isVert=tVert<=tSide&&tVert<rear;
  let isCeil=isVert&&slope.y<0.;
  let isFloor=isVert&&slope.y>=0.;
  let isSide=!isVert&&hitPier&&tSide<rear;

  let hit=vec2f(entry.x,up)-slope*tHit;
  let hx=(fract(hit.x/bayW+.5)-.5)*bayW;
  let aa=clamp(.0011*(range+tHit)*(1.+length(slope)),.004,.095);

  let oak=vec3f(.235,.156,.098);
  let darkOak=vec3f(.138,.092,.061);
  let warmWall=vec3f(.315,.282,.236);
  let iron=vec3f(.078,.084,.088);
  let lampWarm=vec3f(1.05,.86,.58);

  let lPitchX=mix(1.9,2.4,lounge);
  let lPitchZ=mix(1.85,2.35,lounge);
  let lCell=vec2f((fract(hit.x/lPitchX+.5)-.5)*lPitchX,(fract((tHit-1.15)/lPitchZ+.5)-.5)*lPitchZ);
  let lDist=length(lCell);
  let pool=exp(-lDist*lDist*.82)*(1.-smoothstep(18.,44.,range));

  // Always sample the plate with uniform control flow for textureSampleGrad.
  // On Lakeview (plate 0) frame the warm timber counter & shelving span of
  // the plate rather than the outer pastel-booth margins, so no bright pink
  // benches or cyan blob paintings repeat across the 35 m facade.
  let loungeTileU=.26+.48*(1.-abs(fract(hit.x/12.8+.25)*2.-1.));
  let plateX=select(.5+hit.x/9.6,loungeTileU,lounge>.5);
  let rawPlate=servicePlate(vec2f(plateX,clamp(hit.y/rise,0.,1.)),plate);
  // Compress bright chalky highlights and warm-grade into shaded architectural
  // lighting so the plate sits naturally deep behind reflective glass.
  let luma=dot(rawPlate,vec3f(.299,.587,.114));
  let graded=pow(max(vec3f(.001),mix(vec3f(luma),rawPlate,select(.78,.72,lounge>.5))),vec3f(select(1.42,1.22,lounge>.5)));
  let plateWall=graded*select(vec3f(.62,.58,.52),vec3f(.84,.74,.62),lounge>.5);

  var c=plateWall;
  if(isCeil){
    let grid=abs(vec2f((fract(hit.x/1.42+.5)-.5)*1.42,(fract(tHit/1.34+.5)-.5)*1.34));
    let beamW=mix(.036,.068,lounge);
    let beam=1.-smoothstep(beamW-aa,beamW+aa,min(grid.x,grid.y));
    let deck=mix(vec3f(.145,.148,.152),vec3f(.215,.184,.145),lounge);
    c=mix(deck,mix(vec3f(.125,.134,.142),darkOak,lounge),beam);
    let can=1.-smoothstep(.072-aa,.115+aa,lDist);
    let halo=exp(-lDist*3.8)*.16;
    c+=lampWarm*(can*.88+halo)*smoothstep(.35,.95,tHit)*(1.-smoothstep(18.,46.,range));
  }else if(isFloor){
    let plank=.86+.22*fract(sin(dot(floor(vec2f(hit.x*4.2,tHit*.65)),vec2f(12.9898,78.233)))*43758.5453);
    let seam=1.-smoothstep(.01,.04+aa,abs(fract(hit.x*4.2)-.5));
    let woodFloor=vec3f(.175,.124,.082)*plank*(1.-.18*seam);
    let stoneFloor=vec3f(.155,.152,.148);
    c=mix(woodFloor,stoneFloor,book*.35)*(.72+.36*pool);
  }else if(isSide){
    if(lounge>.5){
      let band=1.-smoothstep(.018,.045+aa,min(abs(hit.y-1.17),abs(hit.y-(rise-.32))));
      c=mix(oak,darkOak*.75,band*.65);
    }else{
      let wainscot=1.-smoothstep(1.12-aa,1.18+aa,hit.y);
      c=mix(mix(warmWall,oak,.28),darkOak,wainscot*.55);
    }
    c*=.68+.34*exp(-abs(hit.y-1.65)*.38)*(.75+.25*pool);
  }else{
    // Frame the recessed frontage plate with oak pilasters, wainscot & warm cove
    // lighting so Lakeview and State Street read as deep 3D architectural bays.
    let colPilaster=1.-smoothstep(.17-aa,.22+aa,halfW-abs(hx));
    let wainscot=1.-smoothstep(1.06-aa,1.14+aa,hit.y);
    let rail=1.-smoothstep(.018,.048+aa,abs(hit.y-1.12));
    let crown=smoothstep(rise-.26,rise-.16,hit.y);
    if(lounge>.5){
      // Frame the warm counter/shelving plate with oak pilasters and subtle
      // wainscot trim so Lakeview reads as a deep oak-framed architectural hall.
      c=mix(c,oak*(.88+.16*luma),wainscot*.22);
      c=mix(c,darkOak,rail*.35);
      c=mix(c,oak*.82,colPilaster);
    }else{
      c=mix(c,darkOak*.85,colPilaster*.85);
    }
    c=mix(c,darkOak*.72,crown*.65);
    let wash=exp(-lCell.x*lCell.x*1.1)*exp(-abs(hit.y-(rise-.75))*.95);
    c+=lampWarm*(wash*.16+exp(-abs(hit.y-(rise-.34))*6.5)*.16*lounge);
  }

  // Subtle recessed timber counter (no floating 2D chairs or stick-figure tables).
  if(tHit>3.15&&book<.5){
    let mid=vec2f(entry.x,up)-slope*3.15;
    if(mid.y<1.06){
      let mask=1.-smoothstep(1.02-aa,1.02+aa,mid.y);
      let slat=.9+.1*sin(mid.x*18.);
      let die=darkOak*slat*(.68+.32*smoothstep(0.,1.02,mid.y));
      let topEdge=1.-smoothstep(.008,.038+aa,abs(mid.y-1.02));
      c=mix(c,mix(die,oak*1.18+lampWarm*.08,topEdge),mask*mix(.84,.68,lounge));
    }
  }

  // Delicate warm suspended pendants (depth-tested cleanly against piers/ceiling).
  if(tHit>1.95&&book<.5){
    let pend=vec2f(entry.x,up)-slope*1.95;
    let pPitch=mix(2.8,3.4,lounge);
    let px=(fract(pend.x/pPitch+.5)-.5)*pPitch;
    let py=pend.y-(rise-.78);
    let rad=length(vec2f(px,py));
    let rod=1.-smoothstep(-aa,aa,max(abs(px)-.009,abs(pend.y-(rise-.38))-.38));
    let shadeCap=1.-smoothstep(-aa,aa,max(abs(px)-.075,abs(py-.055)-.024));
    let orb=1.-smoothstep(.042-aa,.062+aa,rad);
    let softGlow=exp(-rad*8.5)*.22;
    let nearFade=1.-smoothstep(16.,38.,range);
    c=mix(c,iron,max(rod*.65,shadeCap*.8)*nearFade);
    c+=lampWarm*(orb*.72+softGlow)*nearFade;
  }

  let aoY=smoothstep(0.,.38,hit.y)*smoothstep(0.,.38,rise-hit.y);
  let aoZ=select(1.,smoothstep(0.,.55,rear-tHit),isVert||isSide);
  let aoX=select(smoothstep(0.,.36,halfW-abs(hx)),1.,isSide);
  let ao=(.64+.36*aoY)*(.76+.24*aoZ)*(.82+.18*aoX);
  let depthFalloff=.44+.56*exp(-tHit*.19);
  return c*ao*depthFalloff;
}
`;
