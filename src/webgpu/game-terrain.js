// The survey mask is a multilinear blend of eight materials. Its alpha
// already stores building and canopy contact shade, not transparency.
// Match ground.js and roadside-material.js in one evaluation per pixel.
import {cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,normalWorldGeometry,
  output,positionWorld,sampler,texture,uv,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {roads} from '../road-surface.js';
import {axis,stateHalfWidth} from '../state-street.js';
import {west,east,hoops,sand,witte,nielsen} from '../rec-courts.js';
import {daylight} from './campus-daylight.js';
import {scannedRelief} from './game-relief.js';
import {live} from './campus-uniforms.js';
function pair(w){
  const node=texture(w.value);
  return [node,sampler(node)]
}

// Keep related channels in a single value so Three's color, normal, AO,
// roughness and lighting nodes share the same samples and parallax search.
// The last column holds the terrain and grazing-light masks.
function finish(m,u,data,isGround=false){
  const channels=data.toVar(),base=channels.element(0),normal=channels.element(1);
  const surface=channels.element(2),mask=channels.element(3);
  m.normalNode=normal.xyz.transformDirection(cameraViewMatrix);
  m.roughnessNode=normal.w;
  m.aoNode=surface.x;
  m.exposedSurfaceNode=surface.z;
  m.outputNode=vec4(output.rgb,surface.w);
  if(isGround){
    m.puddles=color=>puddles(color,base.w,positionWorld,cameraPosition,live(u.climate),u.dusk?live(u.dusk):vec4(0));
  }
  m.visibilityNormal=normalWorldGeometry;
  daylight(m,u,surface.y,isGround?mask:null);
  return base.rgb
}

// Rain on plowed surfaces reflects the same sky as atmospheric haze.
// This runs between contact shade and the grazing grass glint.
const puddles=wgslFn(`
fn wetRoad(base:vec3f,cleared:f32,pos:vec3f,eyePos:vec3f,c:vec4f,dusk:vec4f)->vec3f{
  if(c.w<.004||cleared<=0.){return base;}
  let p=pos.xz;
  let weight=c.w*cleared*smoothstep(.47,.71,rainNoise(p*.37)*.6+rainNoise(p*1.7)*.4);
  if(weight<=.01){return base;}
  let eye=normalize(pos-eyePos);
  let skim=pow(1.-saturate(-eye.y),3.);
  var sky=mix(vec3f(.7,.75,.8),vec3f(.702,.735,.768),c.x);
  sky=mix(sky,mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),c.x),c.y);
  if(dusk.z>.001){
    let side=dot(normalize(eye.xz+vec2f(.00001)),dusk.xy)*.5+.5;
    let low=exp(-max(0.,-eye.y)*4.6);
    let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),side*side);
    sky=mix(sky,glow,dusk.z*low*(.18+.62*side*side)*(1.-.45*c.y));
  }
  return mix(base*(1.-.3*weight),sky,weight*(.1+.62*skim));
}
fn rainNoise(p:vec2f)->f32{
  let i=floor(p);
  let a=fract(p);
  let f=a*a*(3.-2.*a);
  return mix(mix(groundHash(i),groundHash(i+vec2f(1,0)),f.x),
    mix(groundHash(i+vec2f(0,1)),groundHash(i+1.),f.x),f.y);
}`);

const materialFunctions=`
fn groundHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}

fn seam(st:vec2f,dx:vec2f,w:f32)->f32{
  let d=abs(fract(st-.5)-.5);
  let edge=smoothstep(vec2f(w)-dx,vec2f(w)+dx,d);
  return 1.-edge.x*edge.y;
}

${scannedRelief}
`;

// Generated from road-surface.js so lane widths and surveyed bends stay
// coincident with the strips of road underneath painted markings.
function offset(name,axis='x'){
  const line=roads[name],n=v=>v.toFixed(7);
  let code=n(line[0][1]),prev=0;
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[X,Z]=line[i],k=(Z-z)/(X-x);
    const f='p.'+axis+'-('+n(x)+')';
    code+='+('+n(k-prev)+')*'+(i===1?'('+f+')':'max(0.,'+f+')');
    prev=k
  }
  return '('+code+')'
}
const asphalt=`
// Columns are the finished asphalt and the local wheel gloss / slab weight.
fn binderWear(p:vec2f,d:f32,dx:vec2f,dy:vec2f,detail:vec3f,fineStone:vec3f,grit:vec3f,
  base:vec3f,palette:texture_2d_array<f32>,tiles:sampler)->mat2x3f{
  let range=1.-smoothstep(47.,135.,d);
  var run=p.x;
  var off=0.;
  var radius=0.;
  var period=0.;
  var leftEdge=0.;
  var slab=0.;
  var age=.67;
  var bus=0.;
  var braking=0.;
  var bleached=0.;
  var bicycle=100.;
  var rightOnly=0.;
  var frameDx=dx;
  var frameDy=dy;
  if(p.y>390.&&p.y<428.&&p.x> -819.&&p.x<339.1){
    let narrow=step(76.9,p.x)*(1.-step(207.,p.x));
    off=${offset('university')}-p.y;
    radius=6.55-1.6*narrow;
    run+=.02*(p.y-412.);
    leftEdge=.33-radius;
    period=(2.*radius-4.859)/(3.-narrow);
    bus=step(radius-3.05,off);
    bicycle=radius-3.79;
    slab=select(0.,1.,(p.x>= -495.8&&p.x< -334.6)||(p.x>= -57.&&p.x<76.9)||p.x>=207.);
    braking=max(1.-smoothstep(2.,17.,abs(run+30.52)),1.-smoothstep(1.,16.,abs(run-92.1)));
    bleached=mix(.264,.616,smoothstep(-342.,-243.,p.x));
    age=.81-.18*bus+.12*braking;
  }else if(p.y>520.&&p.y<563.&&p.x> -579.&&p.x<432.6){
    let narrow=step(-54.5,p.x);
    off=p.y-${offset('johnson')};
    run+=.021*(p.y-543.);
    radius=6.55-1.6*narrow;
    leftEdge=.33-radius;
    period=(radius-.33)*2./(4.-narrow);
    braking=1.-smoothstep(2.,14.,abs(run+86.61));
    slab=1.;
  }else if(p.y>121.&&p.y<140.&&p.x> -49.4&&p.x<370.){
    off=${offset('langdon')}-p.y;
    radius=4.;run+=.022*(p.y-128.);
    leftEdge=0.;period=3.46;
    slab=1.-smoothstep(3.62,3.82,abs(run-51.82));
    age=.53;bleached=.112;
    braking=1.-smoothstep(1.,11.,abs(run+32.));
  }
  if(abs(off)>radius||radius==0.){
    radius=0.;slab=0.;bus=0.;braking=0.;bleached=0.;bicycle=100.;
    if(p.x> -83.&&p.x< -39.&&p.y>9.&&p.y<671.){
      run=p.y-.017*(p.x+51.);
      frameDx=dx.yx;frameDy=dy.yx;
      if(p.y<412.1){
        off=p.x-${offset('park','y')};
        radius=select(select(6.55,4.95,p.y<309.3),4.,p.y<226.35);
        period=select(select(select(2.54,3.23,p.y<309.3),2.53,p.y<226.4),3.45,p.y<126.);
        leftEdge=select(2.44,0.,p.y<309.3);
        if(p.y>125.9){
          bicycle=sign(off)*(radius-min(.99,.224*radius));
          if(p.y>=309.3&&off<0.){
            bicycle= -3.26;
            rightOnly=1.-step(-3.95,off);
          }
        }
        age=.78;
        bleached=.443*smoothstep(133.,182.,p.y);
        braking=1.-smoothstep(2.,13.,abs(run-395.));
      }else{
        let south=${offset('southbound','y')}-p.x;
        let north=p.x-${offset('northbound','y')};
        let west=abs(south)<abs(north);
        off=select(north,south,west);
        radius=select(4.,4.95,select(p.y>670.9,p.y>629.3,west));
        period=(2.*radius-1.99)*.5;
        bicycle=radius-min(.99,.224*radius);
        leftEdge=.33-radius;
        slab=1.;age=.65;
        braking=1.-smoothstep(2.,14.,abs(run-433.));
      }
    }
  }
  let rot=mat2x2f(.795,.607,-.607,.795)*.168;
  let binder=textureSampleGrad(palette,tiles,rot*p+detail.gr*.078,31,rot*dx,rot*dy).rgb-.579;
  let resurfaced=smoothstep(-.097,.097,binder.y+.43*detail.x);
  var asphalt=base+max(.342-base.g,0.)*(.241+.602*resurfaced);
  asphalt*=1.+(.264*binder.x+.187*binder.z)*range;
  var wheelGloss=0.;
  var castStone=0.;
  if(radius>0.&&abs(off)<radius+.08){
    let edge=radius-abs(off);
    let side=off+.056*binder.z+.04*detail.g;
    var lane=fract((side-leftEdge)/period)*period-.5*period;
    if(bus>.5){lane=side-(radius-1.54);}
    if(rightOnly>.5){lane=side+5.09;}
    let cycleGap=abs(side-bicycle);
    let cycle=1.-smoothstep(.675,.82,cycleGap);
    let frame=vec2f(run,off);
    let stretch=vec2f(.141,1.066);
    let drift=textureSampleGrad(palette,tiles,frame*stretch+.093*binder.xz,31,frameDx*stretch,frameDy*stretch).gb-.557;
    let distWheel=abs(abs(lane)-(.766+bus*.152+drift.x*.182));
    let track=1.-smoothstep(.037,.456,distWheel);
    let tread=1.-smoothstep(.015,.146,distWheel);
    let center=1.-smoothstep(.13,.732,abs(lane));
    let strength=age*smoothstep(.33,.91,edge)*range;
    let bikePath=1.-smoothstep(.019,.266,cycleGap);
    wheelGloss=strength*mix(track,.35*bikePath,cycle);
    var rubber=track*(.081+.159*drift.x)+tread*(.027+.134*drift.y);
    var oil=center*(.112+.192*binder.g+.127*drift.x);
    if(braking>.02&&d<28.){
      let scale=vec2f(.486,4.176);
      let scrub=textureSampleGrad(palette,tiles,frame*scale,31,frameDx*scale,frameDy*scale).rb-.533;
      let drops=smoothstep(.163,.284,scrub.g+.44*drift.r+.52*grit.g-.249);
      let local=braking*(1.-smoothstep(11.,28.,d));
      oil+=center*local*(.064+.43*drops);
      rubber+=local*tread*(.09+.18*scrub.r);
    }
    let line=1.-smoothstep(.18,.87,edge+.144*binder.r);
    let grime=1.-strength*mix(oil+rubber,.052*bikePath,cycle)-line*(.122+.139*binder.z);
    var tone=mix(asphalt,fineStone*vec3f(.905,.944,1.031),bleached);
    castStone=slab*range;
    let seamUV=vec2f(run+.121,off+radius);
    let pitch=vec2f(4.572,2.*radius/max(2.,floor(.5+radius*.61)));
    let panel=floor(seamUV/pitch);
    let width=max(vec2f(.003),(abs(frameDx)+abs(frameDy))*.613);
    var gap=seamUV-pitch*floor(seamUV/pitch+.5);
    let scuff=groundHash(panel);
    if(slab>.5){
      let stone=fineStone*vec3f(.877,.909,.974);
      tone=mix(mix(stone,grit*1.21,.214),vec3f(.633,.615,.59),.319);
      tone*=.946+.089*scuff+.105*detail.y+.108*binder.r;
      gap+=vec2f(.0123*(grit.r-.447)+.009*binder.r);
    }else{
      gap+=vec2f(.071*(grit.r-.432)+.235*binder.r+.039*drift.x);
      gap.x+=.114*sin(run*.714+off*.77);
    }
    gap=abs(gap);
    let seal=select(.0158,.0091,slab>.5);
    let joints=saturate(.5+(seal-gap)/(2.*width))*min(vec2f(1.),2.*seal/width);
    let nick=1.-smoothstep(.007,.047+width.x,min(gap.x,gap.y));
    let weight=select(.591*smoothstep(.023,.197,binder.g+.047*drift.y),.74,slab>.5);
    tone*=1.-weight*(.661*max(joints.x,joints.y)+.151*nick)*(1.-smoothstep(9.,44.,d));
    asphalt=mix(asphalt,tone*grime*(1.-.11*bus),range);
  }
  return mat2x3f(asphalt,vec3f(wheelGloss,castStone,0.));
}
`;
// State Street bus mall, loading cells and utility covers. The seam
// detector operates in metres and uses the width of one projected pixel.
const mall=`
fn mallAxis(x:f32)->f32{
${axis.slice(1).map(([x,z],i)=>{
  const [a,b]=axis[i];
  return '  if(x<='+x.toFixed(2)+'){return '+b.toFixed(2)+'+(x-'+a.toFixed(2)+')*('+((z-b)/(x-a)).toFixed(7)+');}'
}).join('\n')}
  return 249.9;
}
fn sawCut(t:f32,spacing:f32,px:f32)->f32{
  let cut=abs(fract(t/spacing+.5)-.5)*spacing;
  return (1.-smoothstep(.001,.005+px*.69,cut))*min(1.,.023/px);
}
fn mallConcrete(p:vec2f,across:f32,cement:vec3f,detail:vec3f,px:f32,size:vec2f)->vec3f{
  let a=vec2f(p.x+.022*(p.y-236.),across);
  let t=abs(a.y);
  let kerb=t-${stateHalfWidth};
  let apron=smoothstep(-px,px,kerb);
  let crack=sawCut(a.x,3.82,px);
  let grout=sawCut(a.x+.32,1.925,px);
  let center=sawCut(a.y,7.64,px);
  let pavement=sawCut(kerb-.427,1.83,px);
  let gutter=1.-smoothstep(.34-px,.37+px,abs(kerb));
  let groove=abs(abs(kerb)-.365);
  let crease=1.-smoothstep(.0,.01+px,groove);
  let sidewalk=cement*vec3f(1.066,.937,.871);
  let drive=cement*vec3f(.756,.777,.799);
  var c=mix(drive,sidewalk,apron);
  c*=1.-mix(.46*max(center,crack),.284*max(grout,pavement),apron);
  c=mix(c,cement*vec3f(1.01,1.,.98)*(1.-grout*.181),gutter);
  c*=1.-min(1.,.032/px)*crease*.32;
  if((abs(a.x-340.)<4.8||abs(a.x-554.5)<3.3)&&kerb>.25&&kerb<2.7){
    let stone=vec2f(a.x,kerb-.25)/.391;
    let k=groundHash(floor(stone));
    c=cement*mix(vec3f(.624,.581,.586),vec3f(1.033,1.045,1.082),k)
      *(1.-.235*seam(stone,size*(.6/.391),.01)*min(1.,.025/px));
  }
  if(px<.18&&t<3.23&&a.x<662.7){
    let cell=floor((a+vec2f(0.,3.23))/vec2f(1.21,1.077));
    let r=groundHash(cell+3.21);
    let h=groundHash(cell+71.95);
    let local=(a+vec2f(0.,3.23))-(cell+vec2f(.22+.54*r,.23+.55*h))*vec2f(1.21,1.077);
    let radius=.061+.135*groundHash(cell+34.52);
    let dotInk=(1.-smoothstep(radius-px,radius+px,length(local)))*step(.47,groundHash(cell+91.6));
    let ink=groundHash(cell*1.531);
    var paint=vec3f(.725,.51,.741);
    if(ink>.804){paint=vec3f(.227,.614,.795);}
    else if(ink>.605){paint=vec3f(.84,.316,.426);}
    else if(ink>.412){paint=vec3f(.893,.677,.276);}
    else if(ink>.183){paint=vec3f(.334,.701,.541);}
    let fade=(.23+.576*r)*select(1.,.59,a.x>541.);
    c=mix(c,paint*(.893+detail.r*.343),dotInk*fade*(1.-smoothstep(.076,.18,px)));
    let cover=vec2f(fract((a.x+10.61)/38.33)*38.33-19.165,a.y-1.78);
    let rIron=length(cover);
    if(rIron<.48){
      let k=select(.71,1.,rIron<.306);
      let ridges=cos(rIron*247.)*(1.-smoothstep(.002,.018,px));
      let iron=vec3f(.324,.261,.224)*(.833+detail.g*.495)*k*(1.+.233*ridges);
      c=mix(c,iron,1.-smoothstep(.341-px,.341+px,rIron));
    }
  }
  return c;
}
`;

// Resolve the beams of grass at grazing angles with explicit distance
// mipmaps. Only the lawn pixels near a receding patch need those taps.
const grass=`
fn lawnBlades(p:vec2f,pitch:f32,eye:vec3f,width:f32,growth:vec4f,fescue:vec4f,
  grass:texture_2d<f32>,filterGrass:sampler)->f32{
  let axes=mat2x2f(.9483,.3174,-.3174,.9483);
  let beam=axes*eye.xz;
  let face=abs(beam);
  let crown=axes*(p+eye.xz*(.029/pitch));
  let stride=vec2f(.218,.244);
  let strip=crown/stride;
  let row=floor(strip);
  let t=strip-row;
  let rowInv=1./max(vec2f(.38),face);
  var weight=smoothstep(vec2f(.38),vec2f(.81),face);
  weight*=inverseSqrt(max(.001,dot(weight,weight)));
  weight*=1.-smoothstep(vec2f(.412),vec2f(2.482),width*face/(pitch*stride));
  weight*=inverseSqrt(1.-2.*t*(1.-t));
  let lean=.107*fescue.gr+.065*growth.rg;
  let acrossRow=lean+stride*beam.yx*sign(beam)*rowInv;
  let anchor=crown.yx+.056*fescue.rg+.027*fescue.ba;
  let shift=vec2f(.07237,.03178);
  let rake=vec2f(.4578,.1463);
  var fiber=vec2f(0.);
  for(var k=0;k<2;k++){
    if(weight[k]>.001){
      let lod=log2(max(1.,48.*width*rowInv[k]));
      let uv0=row[k]*shift+anchor[k]*rake;
      let offset=acrossRow[k]*rake;
      let a0=textureSampleLevel(grass,filterGrass,uv0-t[k]*offset,lod).ba;
      let a1=textureSampleLevel(grass,filterGrass,uv0+(1.-t[k])*offset+shift,lod).ba;
      fiber+=(mix(a0,a1,t[k])-.5)*weight[k];
    }
  }
  return dot(fiber,vec2f(.149,.474));
}
`;

// walkField is a single linear-filtered level. Use an explicit LOD to
// keep the 22 m distance and survey masks outside the texture fetch.
const walk=`
  let range=(1.-smoothstep(13.,22.,d))*walk.z;
  if(range>0.&&m.g+m.b<.432){
    let tile=(p-walk.xy)/64.;
    let stripInfo=textureSampleLevel(walkField,walkSampler,tile,0.);
    let rot=stripInfo.gb*2.-1.;
    let continuous=smoothstep(.429,.863,dot(rot,rot));
    let edgeSignal=stripInfo.r-.5;
    let foot=clamp(footprint,.0003,.169);
    let tolerance=.00271+foot*.557;
    let noMark=range*(1.-smoothstep(.072,.282,m.g+m.b));
    let fringe=(1.-smoothstep(.12,.471,abs(m.r-.5)))*noMark;
    let hasLine=smoothstep(.018,.147,stripInfo.r);
    if(fringe>0.){
      let wear=textureSampleLevel(palette,tiles,p*.831,31,clamp(log2(1.+143.*foot),0.,4.)).g-.5;
      let grassDistance=mix((m.r-.5)*.189,edgeSignal,hasLine)+wear*.014;
      let border=smoothstep(-tolerance,tolerance,grassDistance);
      m.r=mix(m.r,border,fringe);
      sideLip=(1.-smoothstep(.006,.018+foot,abs(grassDistance)))*fringe;
      soilRim=(1.-smoothstep(.013,.074+foot,-grassDistance))*fringe*(1.-border);
    }
    let influence=range*continuous*hasLine*smoothstep(-.096,.008,edgeSignal);
    sidewalk=influence*(1.-smoothstep(.12,.432,m.g+m.b));
    if(sidewalk>0.){
      let alongCut=select(.35,abs(rot.x)*.31,rot.y>.0);
      let widthCut=abs(stripInfo.a-.5);
      let cutDistance=min(widthCut,alongCut);
      sideCut=(1.-smoothstep(.0011-tolerance,.0048+tolerance,cutDistance))*min(1.,.015/tolerance)
        *(1.-smoothstep(.038,.152,foot));
      sideSeal=(1.-smoothstep(.006,.024+tolerance,cutDistance))*min(1.,.033/tolerance);
      if(foot<.016){
        let spread=vec2f(1.33,3.77);
        broom=(textureSampleGrad(palette,tiles,p*spread,31,dpx*spread,dpy*spread).r-.5)
          *(1.-smoothstep(.0017,.016,max(.001,foot)))*sidewalk;
      }
    }
  }
`;

// At field <= .004 the verge weight vanishes and even the maximum
// combined noise leaves brink above 1.28 m (trail ends at .368 m).
// Keep the UV derivatives outside the branch for anisotropic filtering.
const temin=`
  let field=textureSample(shoulders,shoulderSampler,((p-tileOrigin)*4.+2.)/516.).r;
  let patchUV=p*.319+detail.xy*.071;
  let crumbUV=p/.941+detail.yx*.018;
  let patchX=dpdx(patchUV);
  let patchY=dpdy(patchUV);
  let crumbX=dpdx(crumbUV);
  let crumbY=dpdy(crumbUV);
  if(field>.004){
    let offset=(1.-field)*4.46-2.1;
    shoulder=saturate(1.+offset/2.1);
    let gravelPatch=textureSampleGrad(palette,tiles,patchUV,31,patchX,patchY).g-.5;
    let crumbs=textureSampleGrad(palette,tiles,crumbUV,37,crumbX,crumbY).b-.53;
    let windrow=.221*sin(.62*p.x-.966*p.y)+.18*sin(.821*p.y+1.492*p.x);
    let brink=offset+windrow*.413+detail.r*.748+gravelPatch*.632+crumbs*.368;
    let crossing=1.-smoothstep(.54,.93,m.r+m.g*.77)*(1.-m.b)*smoothstep(-1.07,.85,brink);
    trail=(1.-smoothstep(-.174,.368,brink))*crossing;
    let gust=sin(.823*p.x+.491*p.y+1.52*sin(.75*p.y))*.151+.16*cos(.451*p.x-.672*p.y);
    let pockets=smoothstep(-.158,.217,gust+gravelPatch*.912+detail.y*.726);
    let inside=smoothstep(-.807,.286,brink+.52*windrow+gravelPatch*1.36+.51*(pockets-.524));
    let outside=1.-smoothstep(.084,1.22,brink+windrow+.912*gravelPatch-.74*(pockets-.51));
    verge=inside*outside*crossing*smoothstep(.004,.169,field)*(.379+.621*pockets);
    m=vec4f(mix(m.rgb,vec3f(0.,0.,1.),trail),m.a);
  }
`;
// The template is specialized by available fields, never tile position.
// This avoids a material-dependent program per 128 m ground tile.
const cached=new Map();
function shader(flags){
  const key=Object.keys(flags).filter(k=>flags[k]).join('|');
  if(!cached.has(key))cached.set(key,wgslFn(groundProgram(flags)));
  return cached.get(key)
}
function groundProgram({trail,walking,state,fields,rec,tennis}){
  return `
fn campusGround(pos:vec3f,n:vec3f,eyePos:vec3f,lens:f32,mask:vec4f,year:vec4f,climate:vec4f,settings:vec2f,
  palette:texture_2d_array<f32>,tiles:sampler,grassMap:texture_2d<f32>,grassSampler:sampler,
  scans:texture_2d_array<f32>,scanFilter:sampler,relief:texture_2d_array<f32>,maps:sampler
  ${trail?',shoulders:texture_2d<f32>,shoulderSampler:sampler,tileOrigin:vec2f':''}
  ${walking?',walkField:texture_2d<f32>,walkSampler:sampler,walk:vec3f':''})->mat4x4f{
  var m=mask;
  let p=pos.xz;
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let dpx=dx.xz;
  let dpy=dy.xz;
  let footprint=max(length(dpx),length(dpy));
  let size=abs(dpx)+abs(dpy);
  let d=max(length(eyePos-pos),.0001);
  let eye=(eyePos-pos)/d;
  let eyeWidth=d*max(length(dpdx(eye)),length(dpdy(eye)));
  let detail=textureSample(palette,tiles,p*.026,31).rgb-.5;
  var trail=0.;
  var verge=0.;
  var shoulder=0.;
  ${trail?temin:''}
  var sidewalk=0.;
  var sideCut=0.;
  var sideSeal=0.;
  var sideLip=0.;
  var soilRim=0.;
  var broom=0.;
  ${walking?walk:''}
  m=vec4f(mix(m.rgb,smoothstep(vec3f(.132),vec3f(.868),m.rgb),.69*(1.-smoothstep(7.,34.,d))),m.a);
  let rotUV=mat2x2f(.99984,-.018,.018,.99984);
  let uv=rotUV*p;
  let duvx=rotUV*dpx;
  let duvy=rotUV*dpy;
  let stoneUV=uv/1.98;
  var joint=0.;
  let streetOffset=${state?'p.y-mallAxis(p.x)':'0.'};
  let onMall=${state?'p.x>=209.&&p.y>219.&&p.y<261.&&abs(streetOffset)<10.68':'false'};
  let bank=1.-smoothstep(.1,.78,pos.y);
  let woodland=(1.-smoothstep(.12,.479,m.r))*smoothstep(.483,.703,m.b)*smoothstep(.478,.713,m.g);
  let needPave=(m.r>.001&&(m.b<.999||m.g<.999))||onMall;
  let needAsphalt=${rec||tennis?'true':'m.g>.001&&m.b<.999'};
  let needGravel=${rec?'true':'m.b>.001&&m.r<.999&&m.g<.999'};
  let needBlocks=m.b>.001&&m.r>.001&&m.g<.999;
  let leafMask=saturate((1.-m.a)*4.1+detail.z*.72+.061)*(1.-year.w);
  let needForest=(m.b>.001&&m.g>.001)||verge>.001||(d<49.&&m.r<.999&&leafMask>.62);
  let needLawn=(m.r<.999&&m.g<.999&&m.b<.999)||woodland>.001;
  var fineStone=vec3f(0.);
  if(needPave||needGravel||bank>.001||(needAsphalt&&d<135.)){
    fineStone=textureSampleGrad(palette,tiles,p/1.94,37,dpx/1.94,dpy/1.94).rgb;
  }
  var pavement=vec3f(0.);
  if(needPave){
    let stoneDx=max(vec2f(.000001),(abs(duvx)+abs(duvy))*(.6/1.98));
    joint=seam(stoneUV,stoneDx,.0038)*.21+seam(stoneUV,stoneDx,.015)*.038;
    joint=mix(joint,.323*sideCut+.067*sideSeal,sidewalk);
    if(onMall){joint=0.;}
    let castColor=textureSampleGrad(palette,tiles,p/4.31,2,dpx/4.31,dpy/4.31).rgb;
    pavement=mix(castColor,fineStone,.81)*(1.-joint)*vec3f(1.027,1.032,1.064);
    pavement*=.956+.084*groundHash(floor(stoneUV));
  }
  let asphaltUV=(p+.277*detail.rg)/3.62;
  var grit=vec3f(0.);
  var asphalt=vec3f(0.);
  var wheelGloss=0.;
  var castStone=0.;
  if(needAsphalt){
    let gRot=mat2x2f(.862,.507,-.507,.862)*(1./1.93);
    grit=textureSampleGrad(palette,tiles,gRot*p+detail.rg*.036,45,gRot*dpx,gRot*dpy).rgb;
    asphalt=mix(textureSampleGrad(palette,tiles,asphaltUV,3,dpx/3.62,dpy/3.62).rgb,grit,.471);
    asphalt*=vec3f(.954,.966,.981)*(.995+.211*detail.y+.129*detail.x);
  }
  let sod=p+detail.yx*.137;
  var growth=vec4f(0.);
  var fescue=vec4f(0.);
  let stemRot=mat2x2f(.833,.553,-.553,.833);
  var stems=stemRot*sod;
  var lawn=vec3f(0.);
  var faded=0.;
  var roughGrass=0.;
  if(needLawn){
    let gM0=mat2x2f(.019078,.011358,-.011358,.019078);
    growth=textureSampleGrad(grassMap,grassSampler,gM0*p,gM0*dpx,gM0*dpy)-.5;
    let gM1=mat2x2f(.147231,-.085612,.085612,.147231);
    fescue=textureSampleGrad(grassMap,grassSampler,gM1*p+.107*growth.rg,gM1*dpx,gM1*dpy)-.5;
    stems=stemRot*(sod+.174*growth.rg+.023*fescue.rg);
    let shortGrass=textureSampleGrad(palette,tiles,stems/2.27,36,stemRot*dpx/2.27,stemRot*dpy/2.27).rgb-vec3f(.322,.379,.1);
    let fineGrass=textureSampleGrad(palette,tiles,p/2.863,1,dpx/2.863,dpy/2.863).rgb-vec3f(.514,.529,.238);
    lawn=shortGrass*.671+fineGrass*.43;
  }
  let dirt=m.b>.47;
  let hard=m.r>.47;
  let drive=m.g>.47;
  let detailId=select(select(select(2,5,hard),select(3,-1,hard),drive),select(select(6,4,drive),-1,hard),dirt);
  let grainUV=mat2x2f(.971,.239,-.239,.971)*p/1.848+detail.rg*.052;
  var closeUV=p/1.86;
  if(detailId==2){closeUV=stems/1.75;}
  else if(detailId==3){closeUV=asphaltUV;}
  else if(detailId==4){closeUV=p/1.698+detail.yx*.046;}
  else if(detailId==6){closeUV=grainUV;}
  let closeX=dpdx(closeUV);
  let closeY=dpdy(closeUV);
  let nearby=1.-smoothstep(11.,24.,d);
  let closeBy=settings.x>=0.&&nearby>0.&&detailId>1;
  var gravel=vec3f(0.);
  var blocks=vec3f(0.);
  var forest=vec3f(0.);
  if(needGravel){gravel=textureSampleGrad(palette,tiles,p/2.489,5,dpx/2.489,dpy/2.489).rgb;}
  if(needBlocks){blocks=textureSampleGrad(palette,tiles,uv/1.8,4,duvx/1.8,duvy/1.8).rgb;}
  if(needForest){
    forest=textureSampleGrad(palette,tiles,p/1.75+detail.yx*.127,38,dpx/1.75,dpy/1.75).rgb*vec3f(.87,.899,.864);
  }
  if(closeBy){
    let depth=select(select(select(select(.0025,.0082,detailId==6),.0048,detailId==3),.012,detailId==4),.011,detailId==2);
    let hit=closeHit(scans,scanFilter,detailId,closeUV,closeX,closeY,dx,dy,n,eye,d,depth,settings);
    closeUV=hit[1].xy;
    let rolled=hit[0].rgb*(.897+.168*hit[0].a);
    if(detailId==2){lawn=mix(lawn,(rolled-vec3f(.426,.493,.241))*1.117,.829*nearby);}
    else if(detailId==4){forest=mix(forest,rolled,.778*nearby);}
    else if(detailId==3){asphalt=mix(asphalt,rolled*vec3f(1.038,1.035,1.036)*(.983+.179*detail.y+.127*detail.r),.674*nearby);}
    else if(detailId==6){gravel=mix(gravel,rolled,.884*nearby);}
    else if(detailId==5){pavement=mix(pavement,rolled*(1.-joint)*(.961+.08*groundHash(floor(stoneUV))),.44*nearby);}
  }
  ${state?`if(onMall&&m.r>.01&&m.b<.36&&m.g<.99){
    pavement=mallConcrete(p,streetOffset,pavement,detail,clamp(footprint,.001,.47),size);
  }`:''}
  if(needLawn){
    let stress=dot(growth.rgb,vec3f(.765,.478,.227))+.413*fescue.r+.052*smoothstep(2.,14.,pos.y)-.039;
    let straw=.134*growth.g+.497*fescue.g+.911*fescue.b;
    faded=.091+.639*smoothstep(-.165,.374,stress)+.27*smoothstep(.013,.29,straw);
    let grassTone=mix(vec3f(.248,.418,.162),vec3f(.477,.48,.293),faded);
    let along=.9877*p.x+.1564*p.y;
    let across=.9877*p.y-.1564*p.x;
    let nap=sin(across*1.82+.931*growth.r+.057*sin(.186*along));
    let resolved=1.-smoothstep(.31,1.61,abs(.9877*dpx.y-.1564*dpx.x)+abs(.9877*dpy.y-.1564*dpy.x));
    let stripe=(smoothstep(-.36,.36,nap)-.5)*.031*(1.-.56*faded)*resolved;
    roughGrass=dot(growth.yzw,vec3f(.018,.069,.082))+dot(fescue,vec4f(.064,.148,.197,.238));
    lawn=max(vec3f(.023),grassTone+lawn)*(1.+stripe+roughGrass);
    let pitch=max(.025,dot(eye,n)/max(.4,n.y));
    let live=smoothstep(3.16,6.12,d)*(1.-smoothstep(.042,.094,eyeWidth))
      *(1.-smoothstep(.014,.17,max(max(m.r,m.g),m.b)))*(1.-smoothstep(.296,.521,pitch));
    if(live>.001){
      let curl=lawnBlades(p,pitch,eye,eyeWidth,growth,fescue,grassMap,grassSampler);
      lawn*=1.+live*clamp(curl,-.26,.37);
      lawn+=vec3f(.064,.037,.013)*live*smoothstep(.061,.196,curl);
    }
    ${fields?'lawn=turfAt(lawn,grassTone,p,size);':''}
    let value=dot(lawn,vec3f(.33,.56,.11));
    let lush=mix(vec3f(.62,1.12,.36),vec3f(.7,1.19,.37),year.z)*value;
    lawn=mix(mix(lawn,lush,.62*year.y),vec3f(1.12,1.,.7)*value,.85*year.x);
  }
  // Only woodland uses patchwork beyond the 26 m leaf fade. Road
  // and pavement interiors contribute zero to both nearby pile terms.
  let leafFloor=leafMask>0.&&max(max(m.r,m.g),m.b)<1.;
  let nearPiles=d<26.&&year.w<1.&&settings.x>=0.&&(verge>0.||woodland>0.||leafFloor);
  var patchwork=vec3f(0.);
  let needPatch=woodland>.001||verge>.001||d<26.;
  if(needPatch&&(woodland>0.||nearPiles)){
    let pr=mat2x2f(.864,.503,-.503,.864)*.186;
    patchwork=textureSampleGrad(palette,tiles,pr*p+detail.xy*.062,31,pr*dpx,pr*dpy).rgb-.5;
  }
  let corridor=step(p.x,-214.)*step(-999.,p.x)*(1.-smoothstep(-40.,65.,p.y));
  let clearing=smoothstep(.73,.998,m.a+patchwork.x*.292+detail.b*.226);
  let understory=mix(forest*vec3f(.963,1.041,.947),lawn*vec3f(1.078,.964,.911),clearing*(.618+corridor*.347));
  if(needGravel){gravel=mix(gravel,fineStone,.46-.362*nearby)*vec3f(.96,.998,1.03);}
  ${trail?`let trackUV=p*.329+detail.yz*.056;
  let trackX=dpdx(trackUV);
  let trackY=dpdy(trackUV);
  if(trail>.01){
    let mottling=textureSampleGrad(palette,tiles,trackUV,31,trackX,trackY).x-.5;
    let track=1.-smoothstep(.031,.169,abs(shoulder-.295));
    let fines=gravel*vec3f(1.223,1.147,1.026)*(1.061-.077*shoulder+.225*mottling+.048*track);
    gravel=mix(gravel,fines,trail);
  }`:''}
  if(detailId==3&&d<135.){
    let worn=binderWear(p,d,dpx,dpy,detail,fineStone,grit,asphalt,palette,tiles);
    asphalt=worn[0];wheelGloss=worn[1].x;castStone=worn[1].y;
  }
  var color0=mix(mix(lawn,pavement,m.r),mix(asphalt,vec3f(.928,.902,.83),m.r),m.g);
  if(onMall&&abs(m.r+m.g-1.)<.01){color0=mix(pavement,asphalt,m.g);}
  let color1=mix(mix(gravel,blocks,m.r),mix(forest,vec3f(.98,.69,.23),m.r),m.g);
  var base=mix(mix(color0,color1,m.b),understory,woodland);
  ${tennis?'base=nielsenSurface(base,asphalt,p,size);':rec?'base=recSurface(base,asphalt,gravel,p,d,detail,dpx,dpy,palette,tiles);':''}
  base=mix(base,vec3f(.322,.257,.174)*(.903+detail.b*.661),soilRim*.792);
  base*=1.-sideLip*.136+.163*broom;
  base=mix(base,forest*vec3f(.98,.876,.786),verge*.84*(1.-.68*year.w));
  var piles=0.f;
  if(nearPiles){
    let tr=mat2x2f(.677,.736,-.736,.677)*.813;
    let cutEnds=textureSampleGrad(palette,tiles,tr*sod+patchwork.xz*.11,31,tr*dpx,tr*dpy).rgb-.5;
    let rakeMask=smoothstep(-.057,.18,.577*patchwork.y+.313*cutEnds.z+detail.y*.48+.097*leafMask);
    piles=clamp((.163+.626*rakeMask)*max(verge,woodland*(1.-.73*clearing))+
      (.311+.319*rakeMask)*leafMask*(1.-m.r)*(1.-m.g)*(1.-m.b),0.,.946);
    piles=max(piles,verge*(.343+.504*rakeMask));
    piles*=(1.-smoothstep(10.,26.,d))*(1.-year.w);
  }
  var fallUV=mat2x2f(.489,-.872,.872,.489)*p/1.534+detail.gb*.075;
  let fallX=dpdx(fallUV);
  let fallY=dpdy(fallUV);
  if(piles>.032){
    let hit=closeHit(scans,scanFilter,7,fallUV,fallX,fallY,dx,dy,n,eye,d,.014,settings);
    fallUV=hit[1].xy;
    let fallen=hit[0];
    let slope=clamp(1.+(fallen.a-.612)*1.89,.28,1.843);
    piles=clamp(piles*slope,0.,.964);
    base=mix(base,fallen.rgb*(.619+fallen.a*.634),piles);
  }
  if(d<49.){
    let pile=leafMask*smoothstep(-.063,.151,detail.b)+woodland*(.24+.18*patchwork.z);
    var cover=saturate(max(pile,verge+.151*trail))*(1.-year.w)*(1.-smoothstep(23.,42.,d))*smoothstep(6.37,14.3,d/lens);
    if(cover>.001){
      let litRot=mat2x2f(.887,.462,-.462,.887)*(1./2.05);
      let litter=litRot*p;
      let leaves=textureSampleGrad(palette,tiles,litter,select(70,71,groundHash(floor(litter))>.834),litRot*dpx,litRot*dpy);
      base=mix(base,leaves.rgb/max(.26,leaves.a),smoothstep(.29,.66,leaves.a)*cover*.82);
    }
    let stain=smoothstep(.62,1.,leafMask)*smoothstep(.014,.27,detail.y);
    base=mix(base,forest,stain*.39*(1.-m.r));
  }
  base*=1.+detail.y*.17;
  if(bank>.001){
    let pebbles=textureSampleGrad(palette,tiles,p*.3,9,dpx*.3,dpy*.3).rgb;
    base=mix(base,mix(pebbles,fineStone,.73)*.738,bank);
  }
  base*=.78+.22*smoothstep(.04,.26,pos.y);
  var channel=select(select(select(1,0,hard),3,drive),select(select(5,6,drive),4,hard),dirt);
  if(verge>.55){channel=6;}
  let paved=select(select(p/2.863,p/1.94,hard),asphaltUV,drive);
  let loose=select(select(p/2.489,p/1.75,drive),uv/1.8,hard);
  let fineUV=select(paved,loose,dirt);
  let amount=1.-smoothstep(12.,55.,d);
  let gain=select(select(select(1.23,1.22,drive),.814,hard),.773,dirt);
  var micro=vec4f(.5,.5,.82,1.);
  var bumped=n;
  let fineX=dpdx(fineUV);
  let fineY=dpdy(fineUV);
  if(settings.x>=0.){
    micro=textureSampleGrad(relief,maps,fineUV,channel,fineX,fineY);
    bumped=tangentMap(n,dx,dy,fineX,fineY,micro.xy,gain*amount);
    if(closeBy){
      let layer=textureSampleGrad(relief,maps,closeUV,16+detailId,closeX,closeY);
      let coarse=select(select(select(select(.563,1.19,detailId==6),.857,detailId==3),.714,detailId==4),.604,detailId==2);
      let accented=tangentMap(n,dx,dy,closeX,closeY,layer.xy,coarse*amount);
      bumped=normalize(mix(bumped,accented,nearby*.842));
      micro=mix(micro,layer,nearby*.862);
    }
    if(piles>.032){
      let dryLayer=textureSampleGrad(relief,maps,fallUV,23,fallX,fallY);
      let curl=tangentMap(n,dx,dy,fallX,fallY,dryLayer.xy,.932*amount);
      bumped=normalize(mix(bumped,curl,piles));
      micro=mix(micro,dryLayer,piles);
    }
  }
  let amplitude=select(select(select(.00361,.0042,drive),.0052,hard),.0054,dirt);
  let height=dot(base,vec3f(.29,.59,.12))-select(0.,joint*.99,hard&&!drive&&!dirt);
  let normal=raised(bumped,dx,dy,height,amplitude*amount);
  let shine=select(select(select(.087,.52,hard),.8,drive),.32,dirt);
  var rough=select(micro.b,max(micro.b,.653),detailId==2);
  if(drive){rough=mix(rough*.827+.09*detail.r,.759,castStone)-.109*wheelGloss;}
  let occlusion=mix(.509+micro.a*.491,1.,.74*(1.-amount));
  let cleared=max(max(m.r,m.g),trail*.62)*(1.-woodland);
  let exposure=1.-cleared*select(.79,.52,climate.x>.94&&climate.w<.5);
  let turf=max((1.-m.r)*(1.-m.g)*(1.-m.b),woodland*clearing);
  let glint=(.039+.025*faded+.048*roughGrass)*turf;
  return mat4x4f(vec4f(base,cleared),vec4f(normal,rough),vec4f(occlusion,shine,exposure,1.-.767*turf),vec4f(1.-glint/.05,0.,0.,m.a));
}
${materialFunctions}
${asphalt}
${grass}
${state?mall:''}
${fields||rec||tennis?stripe:''}
${fields?athleticFields:''}
${rec||tennis?courtPaint(tennis):''}`
}

// Scans stream after the palette. Before they arrive, keep the ordinary
// color samples and use flat micro normals. The material cache rebinds on
// texture identity changes, including the high-resolution photo upgrade.
function hasScans(u){
  return u.closeTex?.value?.isDataArrayTexture&&u.reliefMap?.value?.isDataArrayTexture
}
function scans(u){
  const ready=hasScans(u);
  return [...pair(ready?u.closeTex:u.palette),...pair(ready?u.reliefMap:u.palette)]
}
function settings(u){
  return vec2(hasScans(u)?live(u.highQuality):float(-1),u.microContrast?live(u.microContrast):float(1))
}

export function terrain(m,u,defines={}){
  const flags={trail:!!(defines.TEMIN&&u.shoulders?.value),walking:!!(defines.WALK_FIELD&&u.walkField?.value),
    state:!!defines.STATE_MALL,fields:!!defines.LAKESHORE_FIELDS,rec:!!defines.REC_COURTS,tennis:!!defines.NIELSEN_COURTS};
  const lens=cameraProjectionMatrix.element(1).y.mul(.625).clamp(1,8);
  const inputs=[positionWorld,normalWorldGeometry,cameraPosition,lens,texture(u.groundMap.value,uv()),
    live(u.foliageYear),live(u.climate),settings(u),...pair(u.palette),...pair(u.grassMap),...scans(u)];
  if(flags.trail)inputs.push(...pair(u.shoulders),live(u.tileOrigin));
  if(flags.walking)inputs.push(...pair(u.walkField),vec3(live(u.walkCorner),live(u.walkMix)));
  if(defines.GROUND_CLIP!==undefined){
    const p=positionWorld.xz,end=p.x.greaterThan(64).select(float(10.22),float(40));
    const cut=p.x.greaterThanEqual(-24).and(p.x.lessThanEqual(144))
      .and(p.y.greaterThanEqual(-20)).and(p.y.lessThan(end));
    m.maskNode=cut.or(positionWorld.y.lessThan(.001)).not()
  }
  return finish(m,u,shader(flags)(...inputs),true)
}

// Pixel coverage of the painted lines in metres, independent of the
// resolution of the survey textures. See rec-paint.js, lakeshore-paint.js.
const stripe=`
fn stripe(x:f32,r:f32,aa:f32)->f32{
  return clamp(.5+(r-abs(x))/aa,0.,min(1.,2.*r/aa));
}
`;
const athleticFields=`
fn fieldFrame(q:vec2f,span:vec2f,aa:vec2f)->f32{
  let e=q-span;
  return max(select(0.,stripe(e.x,.059,aa.x),e.y<.06),select(0.,stripe(e.y,.059,aa.y),e.x<.06));
}
fn turfAt(lawn:vec3f,tone:vec3f,p:vec2f,footprint:vec2f)->vec3f{
  let aa=max(footprint,vec2f(.003));
  let pile=clamp(1.+1.26*(lawn.g-tone.g)+.41*(lawn.r-tone.r),.55,1.4);
  let white=vec3f(.929,.935,.874);
  if(p.y< -128.){
    let q=abs(mat2x2f(1.,-.00659,.00659,1.)*(p+vec2f(1974.12,156.25)));
    if(q.x>45.69||q.y>25.95){return lawn;}
    var lines=0.;
    if(q.y<=24.52){
      let every=stripe(fract(q.x/4.556+.5)*4.556-2.278,.058,aa.x);
      let hash=stripe(fract(q.x/.9112+.5)*.9112-.4556,.048,aa.x)*stripe(q.y-6.43,.326,aa.y);
      lines=max(max(every,hash),stripe(q.y-24.45,.066,aa.y));
    }
    return mix(vec3f(.119,.312,.222),white,lines)*(.23+.77*pile);
  }
  if(p.x< -2020.8-.00533*(p.y+111.5)||p.y< -118.3||p.x+p.y< -2132.2||
     p.x< -2021.4+.83333*(p.y-1.1)||p.y>7.1+.00094*(p.x+2016.4)||p.x> -1798.-.9434*(p.y-2.)){return lawn;}
  if(p.y< -99.6+.00231*(p.x+1851.3)){
    if(p.x> -1860.2+max(0.,p.y+108.2)*1.035){return lawn;}
  }else if(p.y< -85.8+.03704*(p.x+1797.8)){
    if(p.x>min(-1797.8,-1808.+(p.y+99.5)*1.05155)){return lawn;}
  }else if(p.x>select(-1798.2+.005*(p.y+37.8),-1789.7-.0126*(p.y+85.5),p.y< -37.8)){return lawn;}
  var grid=0.;
  if(p.x> -2016.4&&p.x< -1803.9){
    let f=abs(vec2f(fract((p.x+2016.4)/42.5)*42.5-21.25,p.y+47.63));
    grid=fieldFrame(f,vec2f(18.29,45.72),aa);
    if(f.x<18.29&&f.y<40.){
      let line=abs(fract(f.y/18.288+.5)*18.288-9.144);
      grid=max(grid,stripe(line,.055,aa.y));
      grid=max(grid,stripe(f.x-4.57,.052,aa.x)*stripe(line,.24,aa.y));
      grid=max(grid,stripe(f.x,.174,aa.x)*stripe(f.y-23.78,.174,aa.y));
    }
  }
  let nw=p+vec2f(2013.44,111.7);
  let se= -p-vec2f(1806.26,1.91);
  let infield=(min(nw.x,nw.y)>0.&&length(nw-10.)<31.)||(min(se.x,se.y)>0.&&length(se-9.)<24.5);
  let bases=select(se,nw,nw.x<100.);
  let span=select(18.29,27.43,nw.x<100.);
  let mark=abs(abs(bases-.5*span)-.5*span);
  grid=max(grid,stripe(mark.x,.184,aa.x)*stripe(mark.y,.184,aa.y));
  let q=abs(p+vec2f(1900.,56.74));
  var yellow=fieldFrame(q,vec2f(34.2,54.98),aa);
  if(q.x<=34.2&&q.y<=54.98){
    let goal=vec2f(q.x,54.98-q.y);
    yellow=max(yellow,stripe(length(vec2f(34.2-q.x,goal.y))-.914,.056,max(aa.x,aa.y)));
    yellow=max(yellow,stripe(q.y,.059,aa.y));
    yellow=max(yellow,stripe(length(q)-9.15,.059,max(aa.x,aa.y)));
    yellow=max(yellow,fieldFrame(goal,vec2f(20.16,16.46),aa));
    yellow=max(yellow,fieldFrame(goal,vec2f(9.16,5.49),aa));
  }
  if(nw.x>= -.07&&nw.x<=68.3&&q.y<=55.05){
    yellow=max(yellow,stripe(nw.x-68.23,.059,aa.x));
    yellow=max(yellow,stripe(q.y,.059,aa.y));
    grid=max(grid,stripe(nw.y,.059,aa.y));
    grid=max(grid,stripe(nw.x,.059,aa.x));
  }
  let turf=mix(vec3f(.177,.406,.258)*select(1.,.843,infield),white,grid);
  return mix(turf,vec3f(.996,.767,.248),yellow)*(.23+.77*pile);
}
`;
function frame(o){
  const c=Math.cos(o.a).toFixed(7),s=Math.sin(o.a).toFixed(7);
  return 'mat2x2f('+c+',-'+s+','+s+','+c+')*(p-vec2f('+o.x+','+o.z+'))'
}
const extent=o=>'vec2f('+o.width/2+','+o.depth/2+')';
function courtPaint(tennis){
  return `
fn courtMask(q:vec2f,halfSize:vec2f,px:vec2f)->f32{
  let e=saturate(.5+(halfSize-abs(q))/px);
  return e.x*e.y;
}
fn hardCourt(asphalt:vec3f,q:vec2f,center:f32,aa:vec2f)->vec3f{
  let d=vec2f(abs(abs(q.x)-center),abs(q.y));
  let wear=clamp(dot(asphalt,vec3f(.753,1.164,.591)),.35,1.95);
  let tone=.61+.475*wear;
  let blue=vec3f(${tennis?'.204,.343,.518':'.278,.381,.475'});
  let green=vec3f(${tennis?'.322,.428,.343':'.374,.461,.377'});
  let coat=mix(green,blue,courtMask(d,vec2f(5.485,11.885),aa));
  let baseLine=stripe(d.y-11.851,.035,aa.y);
  let side=max(stripe(d.x-5.457,.028,aa.x),stripe(d.x-4.087,.026,aa.x));
  let service=stripe(d.y-6.4,.027,aa.y);
  var paint=max(baseLine*step(d.x,5.485),side*step(d.y,11.885));
  paint=max(paint,max(service*step(d.x,4.116),stripe(d.x,.027,aa.x)*step(d.y,6.4)));
  paint=max(paint,stripe(d.x,.028,aa.x)*step(11.716,d.y)*step(d.y,11.875));
  let traffic=1.-smoothstep(.37,1.8,abs(d.y-12.39)+max(0.,d.x-3.9));
  return mix(coat*(1.-.067*traffic)*tone,vec3f(.931,.923,.897)*(.78+.22*tone),paint);
}
`+(tennis?`
fn nielsenSurface(base:vec3f,asphalt:vec3f,p:vec2f,size:vec2f)->vec3f{
  let aa=max(size,vec2f(.002));
  let q=${frame(nielsen)};
  let slab=q-vec2f(0.,${nielsen.mid});
  if(any(abs(slab)>${extent(nielsen)}+1.)){return base;}
  let pitch=${nielsen.centres[4]*2};
  let centre=(min(floor(abs(q.x)/pitch),3.)+.5)*pitch;
  return mix(base,hardCourt(asphalt,q,centre,aa),courtMask(slab,${extent(nielsen)},aa));
}
`:`
fn basketball(asphalt:vec3f,q:vec2f,aa:vec2f)->vec3f{
  let d=abs(vec2f(abs(q.x)-${hoops.centres[1]},q.y-${hoops.mid}));
  let ring=${(hoops.post-1.52).toFixed(2)};
  let foul=ring-3.96;
  let edge=14.34;
  let side=7.68;
  var paint=max(stripe(d.x-side,.031,aa.x)*step(d.y,edge),
    max(stripe(d.y-edge,.031,aa.y),stripe(d.y,.034,aa.y))*step(d.x,side));
  let radius=length(vec2f(d.x,max(0.,ring-d.y)));
  let top=length(vec2f(d.x,max(0.,foul-d.y)));
  let px=max(aa.x,aa.y);
  let arc=max(stripe(radius-6.04,.032,px),stripe(radius-6.74,.032,px));
  var lane=max(stripe(top-1.83,.031,px),stripe(d.y-foul,.032,aa.y)*step(d.x,1.83));
  let gap=edge-d.y;
  let tick=min(min(abs(gap-2.14),abs(gap-3.04)),min(abs(gap-3.95),abs(gap-4.87)));
  lane=max(lane,stripe(tick,select(.042,.145,gap<2.49),aa.y)*stripe(d.x-1.94,.115,aa.x));
  paint=max(paint,max(lane,arc)*step(d.y,edge));
  paint=max(paint,stripe(length(d)-1.83,.033,px));
  let wear=clamp(dot(asphalt,vec3f(.734,1.214,.613)),.36,1.72);
  let traffic=1.-smoothstep(.76,2.38,radius);
  let grey=vec3f(.176,.202,.232)*(.57+.497*wear+.091*traffic);
  return mix(grey,vec3f(.957,.953,.909)*(.86+.143*wear),paint);
}
fn recSurface(base:vec3f,asphalt:vec3f,grit:vec3f,p:vec2f,d:f32,detail:vec3f,
  dpx:vec2f,dpy:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->vec3f{
  let aa=max(abs(dpx)+abs(dpy),vec2f(.002));
  var pit=vec2f(0.);
  var halfSize=vec2f(0.);
  if(p.x> -1182.&&p.x<0.){
    let q=${frame(east)};
    if(any(abs(q)>vec2f(24.,56.))){return base;}
    if(q.y< -${east.depth/2}){
      let b=${frame(hoops)};
      return mix(base,basketball(asphalt,b,aa),courtMask(b,${extent(hoops)},aa));
    }
    let middle=select(${east.centres[2]},0.,abs(q.x)<7.31);
    return mix(base,hardCourt(asphalt,q,middle,aa),courtMask(q,${extent(east)},aa));
  }
  if(p.x<0.){
    let q=${frame(west)};
    let side=abs(q);
    if(side.x<44.&&side.y<18.7){
      let middle=select(select(${west.centres[5]},${west.centres[4]},side.x<27.93),${west.centres[3]},side.x<14.29);
      return mix(base,hardCourt(asphalt,q,middle,aa),courtMask(q,${extent(west)},aa));
    }
    pit=${frame(sand)};
    halfSize=${extent(sand)};
  }else{
    pit=${frame(witte)};
    halfSize=${extent(witte)};
  }
  if(any(abs(pit)>halfSize+1.7)){return base;}
  let transform=mat2x2f(.83,.56,-.56,.83)*.574;
  let ripple=textureSampleGrad(palette,tiles,transform*pit+detail.xy*.537,31,transform*dpx,transform*dpy).rgb-.5;
  let light=dot(grit,vec3f(.25,.56,.19));
  var value=clamp(1.+(light-.573)*1.114+detail.x*.146,.498,1.208);
  let surface=sin(15.*pit.y-4.112*pit.x+18.*ripple.r+2.954*sin(3.*pit.x+4.13*pit.y));
  value+=.151*ripple.g+.049*surface*(1.-smoothstep(4.,21.,d));
  let edge=courtMask(pit,halfSize+.137*ripple.xy,aa);
  return mix(base,vec3f(.758,.686,.57)*value,edge);
}
`)
}

// roadside-material.js packs signed finish codes in the same mesh as the
// ordinary palette swatches. Keep heights in metres until the final shared
// derivative so parallel sections of road and curb are continuous.
const streetShader=wgslFn(`
fn campusStreet(pos:vec3f,n:vec3f,eyePos:vec3f,id:f32,tint:vec3f,st:vec2f,year:vec4f,climate:vec4f,settings:vec2f,
  palette:texture_2d_array<f32>,tiles:sampler,scans:texture_2d_array<f32>,scanFilter:sampler,
  relief:texture_2d_array<f32>,maps:sampler)->mat4x4f{
  let p=pos.xz;
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let sx=dpdx(st);
  let sy=dpdy(st);
  let size=abs(sx)+abs(sy);
  let span=length(size);
  let d=max(length(eyePos-pos),.0001);
  let eye=(eyePos-pos)/d;
  let kind= -id;
  var base=tint;
  var bump=n;
  var rough=.8;
  var cavity=1.;
  var gloss=0.;
  var height=0.;
  var amount=0.;
  var cutout=false;
  if(id==3.){
    let detail=textureSampleGrad(palette,tiles,p*.026,31,dx.xz*.026,dy.xz*.026).rgb-.5;
    let fineStone=textureSampleGrad(palette,tiles,p/1.94,37,dx.xz/1.94,dy.xz/1.94).rgb;
    let asphaltUV=(p+.277*detail.rg)/3.62;
    let ax=dx.xz/3.62;
    let ay=dy.xz/3.62;
    let gRot=mat2x2f(.862,.507,-.507,.862)*(1./1.93);
    let grit=textureSampleGrad(palette,tiles,gRot*p+detail.rg*.036,45,gRot*dx.xz,gRot*dy.xz).rgb;
    var asphalt=mix(textureSampleGrad(palette,tiles,asphaltUV,3,ax,ay).rgb,grit,.471);
    asphalt*=vec3f(.954,.966,.981)*(.995+.211*detail.y+.129*detail.x);
    let nearby=1.-smoothstep(11.,24.,d);
    var closeUV=asphaltUV;
    if(nearby>0.&&settings.x>=0.){
      let hit=closeHit(scans,scanFilter,3,asphaltUV,ax,ay,dx,dy,n,eye,d,.0048,settings);
      closeUV=hit[1].xy;
      let rolled=hit[0].rgb*(.897+.168*hit[0].a);
      asphalt=mix(asphalt,rolled*vec3f(1.038,1.035,1.036)*(.983+.179*detail.y+.127*detail.r),.674*nearby);
    }
    var wheelGloss=0.;
    var castStone=0.;
    if(d<135.){
      let worn=binderWear(p,d,dx.xz,dy.xz,detail,fineStone,grit,asphalt,palette,tiles);
      asphalt=worn[0];wheelGloss=worn[1].x;castStone=worn[1].y;
    }
    base=asphalt*(1.+detail.y*.17);
    let weight=1.-smoothstep(12.,55.,d);
    var data=vec4f(.5,.5,.82,1.);
    if(settings.x>=0.){
      data=textureSampleGrad(relief,maps,asphaltUV,3,ax,ay);
      bump=tangentMap(n,dx,dy,ax,ay,data.xy,1.22*weight);
      if(nearby>0.){
        let layer=textureSampleGrad(relief,maps,closeUV,19,ax,ay);
        let accented=tangentMap(n,dx,dy,ax,ay,layer.xy,.857*weight);
        bump=normalize(mix(bump,accented,.842*nearby));
        data=mix(data,layer,nearby*.862);
      }
    }
    height=dot(base,vec3f(.29,.59,.12));
    amount=.0042*weight;
    rough=mix(data.b*.827+.09*detail.r,.759,castStone)-.109*wheelGloss;
    cavity=mix(.509+.491*data.a,1.,.74*(1.-weight));
    gloss=.8;
  }else if(id>=48.){
    let t=textureSampleGrad(palette,tiles,st,i32(id),sx,sy);
    cutout=(year.w>.01&&groundHash(floor(p*4.))<year.w)||t.a<.405;
    base=tint*t.rgb/max(t.a,.406);
    base=mix(base,vec3f(dot(base,vec3f(.317,.551,.132))),.131);
    base*=.704+.283*abs(st.x-.5)+.16*st.y;
    height=dot(base,vec3f(.32,.58,.1));
    amount=.00143;rough=.661;cavity=.798;gloss=.216;
  }else if(id>=0.){
    if(id>0.){base*=textureSampleGrad(palette,tiles,st,i32(id),sx,sy).rgb;}
  }else if(kind<=2.){
    let stone=textureSampleGrad(palette,tiles,p/1.93,45,dx.xz/1.93,dy.xz/1.93).rgb-.425;
    let grains=textureSampleGrad(palette,tiles,p*.916,37,dx.xz*.916,dy.xz*.916).rgb-.627;
    let close=1.-smoothstep(7.,24.,d);
    let area=textureSampleGrad(palette,tiles,p*.32,31,dx.xz*.32,dy.xz*.32).rg-.581;
    let grit=textureSampleGrad(palette,tiles,p*2.916,31,dx.xz*2.916,dy.xz*2.916).rg-.581;
    let edge=select(0.,smoothstep(.43,1.02,abs(st.y)),kind==2.);
    let holes=.188*area.g+.426*grit.r+.736*stone.r+.207*grains.g-.019+edge*(.099+.343*grit.g+.142*area.r);
    let scar=smoothstep(.084,.273,holes)*close;
    cutout=holes*close>.247;
    let dirt=.049+max(0.,.096*area.x+.154*area.y+.113*grit.r);
    base=min(vec3f(.862,.855,.836),tint*vec3f(.748,.734,.705));
    if(tint.g<.54||tint.r<.61){base=mix(base,tint,.61);}
    base*=(1.-dirt-.337*scar-.091*edge)*(1.+.214*grains.y+.156*stone.x);
    height=stone.g+.56*grains.z-scar*.275;
    amount=.002*close;rough=.745;cavity=.902;gloss=.382;
  }else if(kind<=5.){
    let s=st.y;
    let uv=curbUV(n,pos);
    let cx=curbUV(n,dx);
    let cy=curbUV(n,dy);
    let rock=textureSampleGrad(palette,tiles,uv/1.38,37,cx/1.38,cy/1.38).rgb;
    let grit=textureSampleGrad(palette,tiles,uv*3.867,31,cx*3.867,cy*3.867).gb-.557;
    let age=textureSampleGrad(palette,tiles,p*.697,31,dx.xz*.697,dy.xz*.697).rgb-.572;
    let close=1.-smoothstep(8.,27.,d);
    base=rock*tint*vec3f(.987,1.014,1.051);
    let pits=saturate((.561-rock.r)*4.16+.491*grit.x);
    height=rock.r+.49*grit.x-.213*pits;
    if(kind==5.){
      let gap=border(.314,.177,abs(st.x-.5)+.23*grit.y);
      base*=mix(vec3f(.81,.821,.82),vec3f(.348,.343,.346),gap);
      height-=gap*1.09;
    }else{
      let silt=1.-smoothstep(-.053,.178,abs(s+.043)+.049*grit.x);
      let abrasion=smoothstep(.03,.271,age.x+.443*grit.y+.072);
      base*=1.+.239*age.g+.142*age.b-.101*pits-.092*abrasion;
      base*=1.-(.229+.24*age.x)*silt;
      if(kind==4.){
        let wheel=border(.04,.034,abs(s-.041+.031*grit.x));
        let damage=smoothstep(.206,.346,.34*age.x+.51*grit.y+.257*pits+.228*wheel);
        base=mix(mix(base,vec3f(.942,.638,.119),.57),rock*.893,damage);
        base*=1.-.44*wheel*abrasion;
        height-=damage*.27;
      }
      if(s<0.){
        let pocket=smoothstep(-.159,.066,age.b+.49*age.g+.37*age.r);
        let edge=smoothstep(-.378,-.064,s+.043*grit.x);
        let dark=saturate((.29+.66*pocket)*edge+.454*silt);
        let fines=textureSampleGrad(palette,tiles,uv/.794,38,cx/.794,cy/.794).rgb;
        base=mix(base,fines*vec3f(.798,.725,.689),.394*dark);
        height+=dark*(fines.x-.46)*.68;
        if(d<32.&&pocket>.037){
          let turn=mat2x2f(.683,.73,-.73,.683)*(1./1.41);
          let fall=textureSampleGrad(palette,tiles,turn*p,71,turn*dx.xz,turn*dy.xz);
          let cover=smoothstep(.23,.716,fall.a)*(.67+.3*edge)*pocket*(1.-year.w);
          let leaves=fall.rgb/max(.36,fall.a)*vec3f(.814,.778,.731);
          base=mix(base,leaves,cover*close);
          height+=cover;
        }
      }
    }
    if(s>.091&&s<.128&&abs(n.y-.713)<.136){
      let turn=smoothstep(.086,.132,s+.0021*grit.x);
      bump=normalize(vec3f(n.x*(1.-turn),.176+.661*turn,n.z*(1.-turn)));
    }
    amount=.00264*close;rough=.769;cavity=.881;gloss=.411;
  }else if(kind<=9.||kind==13.){
    let age=textureSampleGrad(palette,tiles,p*3.97,31,dx.xz*3.97,dy.xz*3.97).rgb-.551;
    let fleck=textureSampleGrad(palette,tiles,p*2.938,37,dx.xz*2.938,dy.xz*2.938).rgb-.629;
    let a=abs(st);
    let pixel=max(.00035,span*.416);
    var hollow=0.;
    var ridge=0.;
    var groove=0.;
    var rim=0.;
    if(kind==8.||kind==13.){
      let x=st.x+.017*step(0.,st.y);
      let cell=vec2f(.051,.073);
      let q=fract(vec2f(x,a.y)/cell)*cell-cell*.5;
      let slot=rectangle(q,vec2f(.014,.026),.008);
      let recess=select(.164,.348,kind==13.);
      let area=border(0.,pixel,rectangle(a,vec2f(.325,recess-.022),.011));
      let joint=rectangle(a,vec2f(.351,recess),.007);
      rim=border(.006,pixel,abs(joint-.012));
      groove=border(.004,pixel,abs(joint));
      let apertures=border(0.,pixel,slot);
      hollow=mix(.327,apertures,1.-smoothstep(.011,.034,pixel))*area;
      ridge=border(.004,pixel,abs(slot-.0036))*area*(1.-smoothstep(.009,.029,pixel));
      let bolt=length(a-vec2f(.331,recess-.016));
      ridge=max(ridge,border(.009,pixel,bolt));
      groove=max(groove,border(.003,pixel,abs(bolt-.009)));
    }else if(kind==9.){
      let r=length(st);
      cutout=r>.417+.013*age.y;
      let grooves=min(abs(r-.283),abs(r-.365));
      let w=border(.222,pixel,r);
      let diamond=mat2x2f(.7071,.7071,-.7071,.7071)*st;
      let q=abs(fract(diamond/.041)*.041-.0205);
      let bars=border(.0045,pixel,min(q.x,q.y));
      ridge=w*mix(.277,bars,1.-smoothstep(.007,.024,pixel));
      let rings=min(abs(r-.233),min(abs(r-.261),abs(r-.305)));
      ridge=max(ridge,border(.0038,pixel,rings));
      let key=rectangle(a-vec2f(.242,0.),vec2f(.018,.012),.008);
      hollow=border(0.,pixel,key);
      groove=max(border(.006,pixel,grooves),.72*smoothstep(.368,.411,r));
      let bolt=abs(length(a-vec2f(.234))-.01);
      rim=border(.004,pixel,bolt)+.47*border(.007,pixel,abs(r-.351));
    }else if(kind==6.){
      let w=rectangle(st-vec2f(0.,.022),vec2f(.31,.038),.009);
      hollow=border(0.,pixel,w);
      ridge=border(.008,pixel,abs(w-.012));
    }
    let oxide=smoothstep(.004,.273,age.r+.592*fleck.b+.046-.143*ridge);
    base=mix(vec3f(.281,.279,.271),vec3f(.348,.246,.179),oxide)*tint;
    base*=1.+.157*age.r+.371*fleck.g+.278*ridge+.294*rim;
    base*=1.-.721*groove;
    base=mix(base,vec3f(.038,.032,.026),hollow);
    height=.582*ridge+.456*rim-groove-hollow+.171*fleck.y;
    amount=.00376*(1.-smoothstep(7.,19.,d));
    gloss=(.794+.87*ridge+.645*rim)*(1.-.924*hollow-.04*groove);
    rough=.639-.117*ridge+.19*hollow+.087*oxide;cavity=.913;
  }else if(kind==10.){
    let a=abs(st);
    let q=fract(st/.051+.5)*.051-.0255;
    let bound=vec2f(.47,.3125);
    let pixel=span*.41;
    let edge=min(bound.x-a.x,bound.y-a.y);
    let frame=1.-smoothstep(.003,.011,edge);
    let bolt=length(bound-a-.026);
    let fastener=border(.0085,pixel,bolt);
    let inside=step(.021,edge)*smoothstep(.014,.021,bolt);
    let lump=inside*border(.01,pixel+.0017,length(q));
    let detail=1.-smoothstep(.007,.016,pixel);
    let strength=detail*(1.-smoothstep(6.,18.,d));
    let grain=textureSampleGrad(palette,tiles,p*1.271,37,dx.xz*1.271,dy.xz*1.271).rgb-.624;
    let grit=textureSampleGrad(palette,tiles,p*.719,31,dx.xz*.719,dy.xz*.719).rgb-.535;
    let faded=smoothstep(-.067,.197,grain.r+.274*grit.r);
    base=tint*vec3f(.711,.789,.824)*(.81+.26*faded+.181*grit.g);
    base*=1.+.129*lump-.23*frame;
    base=mix(base,vec3f(.182,.177,.151),fastener);
    height=lump-.44*frame-.318*fastener+.277*grain.x;
    amount=.00517*strength;rough=.677;cavity=.848;gloss=.467;
  }else if(kind==11.){
    let q=abs(st);
    let age=textureSampleGrad(palette,tiles,p*.911,31,dx.xz*.911,dy.xz*.911).rgb-.561;
    let grit=textureSampleGrad(palette,tiles,p/.92,45,dx.xz/.92,dy.xz/.92).rgb-.421;
    let pixel=max(.001,span*.473);
    let r=rectangle(q,vec2f(.93),.053)+.037*age.y+.079*grit.b;
    cutout=r>.011;
    let line=border(.026,pixel,abs(r+.032));
    let seal=border(.054,pixel,abs(r+.038));
    let rot=mat2x2f(.892,.452,-.452,.892)*(1./1.953);
    let rolled=textureSampleGrad(palette,tiles,rot*p,3,rot*dx.xz,rot*dy.xz).rgb;
    base=mix(rolled,.363+grit,.572)*tint;
    base*=1.+.235*age.x-.278*line-.123*seal;
    height=.556*grit.y+.741*rolled.r-.192*line;
    amount=.0048*(1.-smoothstep(5.,17.,d));rough=.793-.187*line;cavity=.928;gloss=.684;
  }else{
    let stone=textureSampleGrad(palette,tiles,p/1.923,37,dx.xz/1.923,dy.xz/1.923).rgb*tint;
    let line=abs(fract(st.x+.5)-.5);
    let width=clamp(size.x,.001,.047);
    let cut=border(.005,width,line)*min(1.,.007/width);
    base=stone*(1.-.221*cut);rough=.782;cavity=.938;gloss=.313;
  }
  let normal=raised(bump,dx,dy,height,amount);
  let plowed=id==3.||kind==1.||kind==2.||(kind>=6.&&kind<=9.)||kind==11.||kind==13.;
  let exposure=select(1.,1.-select(.79,.52,climate.x>.94&&climate.w<.5),plowed);
  if(cutout){discard;}
  return mat4x4f(vec4f(base,1.),vec4f(normal,rough),vec4f(cavity,gloss,exposure,1.),vec4f(1.,0.,0.,1.));
}
fn curbUV(n:vec3f,v:vec3f)->vec2f{
  return select(select(v.xy,v.zy,abs(n.x)>.66),v.xz,abs(n.y)>.7);
}
fn border(width:f32,aa:f32,x:f32)->f32{
  return 1.-smoothstep(width-aa,width+aa,x);
}
fn rectangle(p:vec2f,radius:vec2f,curve:f32)->f32{
  let b=abs(p)-radius+curve;
  return length(max(b,vec2f(0.)))+min(0.,max(b.x,b.y))-curve;
}
${materialFunctions}
${asphalt}`);

export function street(m,u,id,base){
  m.litAtNode=id.greaterThanEqual(0).and(id.lessThan(48)).and(id.notEqual(3));
  return finish(m,u,streetShader(positionWorld,normalWorldGeometry,cameraPosition,id,base,uv(),
    live(u.foliageYear),live(u.climate),settings(u),...pair(u.palette),...scans(u)))
}
