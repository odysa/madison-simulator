// Reuse the catch mesh in both the world breach and first-person landing
// passes. Its body markings and scale relief use rest coordinates so they
// follow each tail beat without swimming across the skin.
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,
  mix,modelWorldMatrix,positionGeometry,sampler,texture,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorNormal,reflectionHash} from './actor-reflections.js';
import {actorSurface,litActor,live,lowSun} from './actor-lighting.js';
import {noise,reflectionSky} from './game-lake.js';
import {climateLit,fogged} from './campus-climate.js';
import {litAt} from './campus-daylight.js';

const body=wgslFn(`
fn fishPose(position:vec3f,normal:vec3f,tile:f32,uv:vec2f,motion:vec4f)->mat3x3f{
  var x=position.x+.5;
  let tail=smoothstep(.19,1.,x);
  let phase=motion.x-4.7*x;
  let wave=sin(phase);
  let bend=motion.y*tail;
  var p=position;
  var n=normal;
  // Travel the flex from shoulder to tail. The operculum rises and the
  // lower jaw opens a little during the much slower breathing cycle.
  // In the net the belly rests against the bag. The nose and tail
  // rise towards the curved rim, particularly on long pike and musky.
  let r=2.*abs(position.x);
  let arch=.186*motion.w;
  p.z+=bend*wave+.026*motion.w*tail+arch*pow(r,3.37);
  n.x-=6.74*arch*sign(position.x)*pow(r,2.37)*normal.z;
  p.y+=bend*.24*cos(phase-.56);
  p.x-=bend*bend*1.86;
  n.x-=bend*(1.82*wave-4.7*cos(phase))*normal.z;
  if(tile==1.||tile==2.){p.z+=sign(position.z)*.00164*motion.z;}
  if(tile==3.){p.y-=.00268*motion.z*(1.-smoothstep(.02,.16,x));}
  if(tile==8.){p.z+=sign(position.z)*.0081*uv.y*motion.z;}
  return mat3x3f(p,n,vec3f(0.));
}`);

const markings=wgslFn(`
fn markings(color:vec3f,x:f32,h:f32,y:f32,pos:vec2f,grain:vec3f,
    rows:f32,shoulder:f32,species:f32,flecks:vec2f)->vec3f{
  var c=color;
  let low=lakeNoise(pos*vec2f(18.,29.));
  let high=lakeNoise(pos*vec2f(69.,92.));
  let distal=smoothstep(shoulder-.019,shoulder+.023,x);
  let upper=smoothstep(-.69,.13,h);
  let nose=1.-distal;
  let warp=(low-.5)*.014+(high-.5)*.009;
  let t=x+warp;
  if(species<5.){
    // Let the gold base show through sparse, irregular bronze pigment.
    // A second seam catches the light on the front of the gill cover.
    let dark=lakeNoise(pos*vec2f(111.,176.));
    let seam=x-shoulder+.072+.045*h*h-.016*h;
    let flap=nose*smoothstep(.086,.191,x)*(1.-smoothstep(.26,.62,h));
    let jaw=dab(h+.772-.087*sin(x*37.),.086,.081);
    c*=.867+.228*(high*.69+dark*.49);
    c*=1.-.153*smoothstep(.561,.824,dark)*upper;
    c*=1.-.367*dab(seam,.0028,.005)*flap;
    c+=vec3f(.11,.104,.103)*dab(seam+.006,.004,.005)*flap;
    c+=vec3f(.056,.072,.077)*flap*jaw;
    let collar=dab(x-shoulder+.097*h*h,.014,.017);
    c*=1.-.37*collar*(1.-smoothstep(-.49,-.03,h));
  }
  let wave=cos(6.28318*(t*10.77-.185-.746*y));
  if(species==0.){
    // Yellow perch, irregular bars tapering toward the white belly.
    let base=cos(6.28318*(t*10.96+.03-y*.67)+.27*low);
    var band=smoothstep(-.366+.519*low,.579,base)*distal;
    band*=.667+.393*high;
    let extent=smoothstep(-.63,-.08,h+.44*low-.20*high+.13*base);
    c*=1.-vec3f(.694,.581,.38)*band*extent;
    c+=vec3f(.086,.054,-.035)*upper*(1.-band);
  }else if(species==1.){
    let bars=smoothstep(.087,.864,wave);
    c*=1.-.391*bars*upper*distal;
    let pearl=spots(pos*vec2f(47.,76.));
    c+=vec3f(.04,.09,.138)*pearl*nose;
    let teal=dab(h+.13+.088*cos(t*83.)+.133*high,.037,.036);
    c=mix(c,vec3f(.35,.724,.769),.516*nose*teal);
    c*=1.-.197*smoothstep(.42,.72,high)*upper;
  }else if(species==2.){
    // Bronze bars and the three cheek stripes of the smallmouth.
    let broken=smoothstep(.24,.94,cos(t*83.-.86*sin(18.*y)+.79*low));
    c*=1.-.594*distal*broken*smoothstep(-.855,-.24,h)*(.47+.58*high);
    let d=vec2f(x-.112,y-.017);
    let stripes=smoothstep(.27,.898,cos(8.1*atan2(d.y,d.x)+2.66*low));
    c*=1.-.512*nose*stripes*smoothstep(.019,.062,length(d))*smoothstep(.104,.138,x);
    c*=1.-.177*smoothstep(.468,.737,high)*distal*(1.-smoothstep(-.94,-.226,-h));
  }else if(species==3.){
    var dash=smoothstep(.319,.686,high*.41+low*.74+.245*wave);
    let cheek=dab(h-.199+.874*(x-.146),.055,.107)+dab(h+.126+3.21*(x-.142),.075,.12);
    c*=1.-.436*cheek*nose*smoothstep(.104,.157,x);
    let core=dab(h-.029+.084*low,.114+.118*high,.105);
    c*=1.-vec3f(.72,.682,.55)*distal*core*(.493+.721*dash);
    c+=vec3f(.078,.075,.022)*distal*dab(h-.286,.038,.112);
    c*=1.-.36*upper*smoothstep(.254,.715,.49*low+.61*high);
  }else if(species==4.){
    let brass=lakeNoise(pos*vec2f(37.,63.));
    c*=1.-.609*upper*smoothstep(.314,.736,high*.38+brass*.546+low*.214);
    c*=1.-.258*upper*smoothstep(.316,.689,wave*.31+low*.68);
    c+=vec3f(.154,.137,.086)*dab(h+.768,.18,.12);
    c+=vec3f(.103,.057,.016)*(1.-abs(h));
  }else if(species==5.){
    let tail=smoothstep(.623,.808,x);
    let path=vec2f(x+.235*y+warp*.59,y-.005*cos(x*14.31));
    let p=path*vec2f(35.6,49.4)+vec2f(.194*high,.371*low)+flecks*.487;
    var dash=pikeDash(p,tail);
    let flank=smoothstep(-.96,-.681,h)*(1.-smoothstep(.489,.921,h));
    let back=lakeNoise(pos*vec2f(32.,93.));
    let marble=.6*low+.4*back;
    c*=mix(.823,1.177,marble);
    c+=vec3f(.038,.031,-.013)*upper;
    let ivory=mix(vec3f(.795,.721,.37),vec3f(.982,.923,.673),.21+.74*high);
    let mouth=smoothstep(.126,.192,x);
    let gill=pikeDash(1.319*p+vec2f(.17,.51),.42);
    let pattern=mix(gill*.66*mouth,dash,smoothstep(.228,.31,x));
    c=mix(c,ivory,pattern*flank*(.72+.22*marble));
    c*=1.-.138*back*smoothstep(.56,.919,h);
    // A slim dark seam and irregular silver edge follow the front
    // of the overlapping cheek plate, above the pale throat.
    let edge=x-.197+.065*h*h-.026*h;
    let mask=smoothstep(-.79,-.46,h)*(1.-smoothstep(.219,.641,h));
    c*=1.-.314*dab(edge-.002,.0028,.0024)*mask;
    c+=vec3f(.147,.126,.101)*dab(edge+.005,.003,.004)*mask;
    c+=vec3f(.153,.139,.123)*dab(h+.708-.096*cos(t*39.),.064,.078)*mouth*nose;
    let orbit=length(vec2f((x-.122)/.024,(h-.188)/.592));
    c*=1.-.314*dab(orbit-.782,.137,.204);
    c+=vec3f(.104,.102,.078)*dab(orbit-1.02,.09,.156)*(1.-smoothstep(-.12,.31,h));
    let fold=dab(h+.83-.046*sin(x*129.),.025,.047);
    c+=vec3f(.153,.142,.091)*fold*mouth*nose;
    let under=vec2f((x-.304)/.078,(h+.751)/.262);
    c*=1.-.236*(1.-smoothstep(.405,1.267,length(under)));
  }else{
    var band=cos(6.283*(t*17.-.73*abs(y)+.32*high));
    c*=1.-.523*distal*smoothstep(.2,.86,band)*upper;
    c+=vec3f(.025,.039,.049)*low;
  }
  let mottled=.61*high+.42*low;
  c*=.858+.246*mottled+.093*grain.g;
  c*=1.-.18*upper*smoothstep(.78,.935,high);
  // A pale chain of scales follows the lateral line.
  let lateral=dab(h-.063-.017*sin(x*12.),.011,.021);
  c+=vec3f(.112,.098,.062)*lateral*distal;
  let pores=smoothstep(.17,.86,cos(6.283185*x*rows));
  c*=1.-pores*.297*lateral*distal;
  return c;
}
fn dab(x:f32,width:f32,blur:f32)->f32{
  return 1.-smoothstep(width-blur,width+blur,abs(x));
}
fn spots(p:vec2f)->f32{
  let k=floor(p);
  let q=fract(p)-.5;
  let r=length(q+.35*(vec2f(windowHash(k),windowHash(k+1.612))-.5));
  return 1.-smoothstep(.12,.23+.114*windowHash(k-3.3),r);
}
// Irregular dashes follow the flank. Near the narrow tail they turn
// across it. Fine markings continue forward over the gill plates.
fn pikeDash(st:vec2f,tall:f32)->f32{
  var p=st;
  let aa=clamp(length(fwidth(p)),.01,.86);
  let row=floor(p.y);
  p.x+=.427*row+windowHash(vec2f(31.2,row))*.58;
  let cell=floor(p);
  let q=fract(p)-.5;
  let k=windowHash(cell+3.961);
  let jitter=vec2f(windowHash(cell),windowHash(cell+1.924))-.5;
  var d=q-.314*jitter;
  d.y+=d.x*(.733*jitter.x+.086);
  var radius=mix(vec2f(.291,.199),vec2f(.187,.31),tall);
  radius*=vec2f(.792+.432*k,.726+.443*windowHash(cell-2.11));
  let gap=length(d/radius);
  let chalk=(1.-smoothstep(.586-aa,1.191+aa,gap))*(.31+.69*smoothstep(.026,.37,k));
  let fade=1.-smoothstep(.373,.5,max(abs(q.x),abs(q.y)));
  return chalk*fade*(1.-smoothstep(.343,.86,aa));
}`,[noise,reflectionHash]);

const finish=wgslFn(`
fn fishFinish(id:f32,world:vec3f,normal:vec3f,V:vec3f,color:vec3f,rest:vec3f,st:vec2f,
    rows:f32,shoulder:f32,species:f32,flecks:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->mat4x4f{
  var n=select(normal,-normal,dot(normal,V)<0.);
  var base=color;
  var x=rest.x+.5;
  let p=vec2f(x,rest.y);
  let spot=p+flecks;
  let grain=textureSample(palette,tiles,spot*vec2f(2.,3.71),31).rgb-vec3f(.59,.59,.55);
  let grit=lakeNoise(spot*vec2f(231.,322.))-.5;
  var coat=.079;
  var specular=.51;
  var shine=101.;
  var highlight=0.;
  var height=0.;
  var through=0.;
  var gleam=0.;
  if(id<1.5){
    let h=st.y;
    base=markings(base,x,h,p.y,spot,grain,rows,shoulder,species,flecks);
    // Curved overlapping scale margins in staggered rows. The relief
    // and the tiny highlights fade to zero at the edge of every plate.
    // Never vary a whole rectangular texel by one random colour.
    var body=smoothstep(shoulder-.045,shoulder+.07,x);
    let ridge=lakeNoise(spot*vec2f(13.4,42.8));
    let curve=sin(x*13.6+.24*ridge)*.0038;
    var q=vec2f(x-.011*h*h+.216*p.y,(p.y+curve)*1.37)*rows;
    q+=vec2f(.361*ridge,.218*lakeNoise(spot*vec2f(35.3,23.4)));
    let pixel=clamp(length(fwidth(q)),.003,1.);
    let amount=(1.-smoothstep(.311,.825,pixel))*(.123+.877*body);
    let row=floor(q.y+.5);
    q.x+=.5*(2.*fract(row*.5))+.067*sin(row*17.2);
    let cellIndex=floor(q+.5);
    let local=q-cellIndex;
    let cell=windowHash(cellIndex+flecks);
    let arc=local.x+.823*local.y*local.y;
    let taper=(1.-smoothstep(.318,.506,abs(local.y)))
      *(1.-smoothstep(.281,.505,abs(local.x)));
    let seam=dab(arc-.23,.039,.036+pixel*.277)*taper;
    let litEdge=dab(arc-.112,.071,.043+pixel*.288)*taper;
    let bevel=dab(arc,.175,.117)*taper;
    let spark=pow(cell,3.5)*litEdge;
    height+=amount*(.31*bevel-.26*seam+.24*litEdge+.17*cell*taper);
    base*=1.+amount*(.087*taper*(cell-.51)-.154*seam+.055*litEdge);
    base+=amount*spark*vec3f(.067,.077,.048);
    highlight+=amount*spark*.197;
    let cheek=1.-body;
    let streaks=.5+.5*cos(x*224.+h*6.77+grain.r*2.72+.82*ridge);
    let sheen=cheek*streaks*smoothstep(-.82,.26,h);
    base+=vec3f(.034,.052,.047)*sheen;
    height+=.136*sheen+.347*grain.r+.103*grit;
    let wet=spots((spot+grain.xy*.002)*72.)*smoothstep(.061,.32,grit);
    height+=.399*wet;coat+=wet*.127;
    n=actorNormal(world,n,height,select(.000476,.000384,species<5.));
    let glossBand=dot(reflect(-V,n),vec3f(-.072,.989,.126));
    let glint=smoothstep(.272,.772,glossBand)*(1.-smoothstep(.862,.991,glossBand));
    highlight+=glint*(.112+.467*amount*spark+.29*wet+.061*ridge);
    if(species<5.){highlight*=.836;}
    coat+=.069*glint+.033*body;
    specular=.748;shine=139.;
  }else if(id==4.){
    // The pupil is slightly forward of the iris centre. A dark limbus,
    // sparse radial amber striations and the hood over the eye break up
    // the ring. Catchlights follow the curvature of the clear cornea.
    let angle=6.283185*st.y;
    let iris=vec2f(cos(angle),sin(angle))*st.x;
    let offset=iris+vec2f(.063,.027);
    let r=length(offset*vec2f(.948,1.036));
    let radial=lakeNoise(vec2f(76.3*st.y,1.749*st.x));
    let pupil=1.-smoothstep(.478,.594,r);
    let globe=1.-smoothstep(.861,1.042,st.x);
    let rim=dab(r-.593,.036,.061);
    var body=base;
    var lens=base*(.682+.417*radial+.156*cos(11.*angle+radial*1.83));
    lens*=.634+.51*(1.-smoothstep(-.732,.67,iris.y));
    lens+=vec3f(.432,.373,.185)*rim;
    let inside=mix(vec3f(.023,.04,.038),vec3f(.125,.174,.124),select(0.,1.,species==4.));
    lens=mix(lens,inside,pupil);
    lens*=1.-.53*smoothstep(.691,1.043,st.x);
    base=mix(body,lens,globe);
    let glimmer=(iris-vec2f(-.257,.232))*vec2f(.834,1.37);
    let pin=exp(-58.*dot(glimmer,glimmer));
    let soft=exp(-8.77*dot(glimmer,glimmer));
    let horizon=iris.y+.17*iris.x+.133*iris.x*iris.x;
    let blue=smoothstep(.064,.173,horizon)*(1.-smoothstep(.19,.634,horizon));
    gleam=globe*(.654*pin+.162*soft+.113*blue);
    coat=.045+.083*globe;
    specular=.396+1.372*globe;shine=249.;
  }else if(id>=6.){
    // The membrane is thinner near the scalloped trailing edge. A fin
    // ray splits near its tip and transmits warm light between branches.
    let progress=st.y;
    let vein=st.x-.046*sin(st.x*1.73+.14)*sin(progress*3.14);
    let split=.249*smoothstep(.54,.867,progress);
    let edge=abs(abs(fract(vein+.5)-.5)-split);
    let aa=clamp(fwidth(vein),.009,.861);
    let ray=(1.-smoothstep(.037,.122+.37*aa,edge))*(1.-smoothstep(.36,.773,aa));
    let flick=cos(18.85*st.x)*(1.-smoothstep(.134,.564,aa));
    let veil=smoothstep(.18,.972,progress);
    let fringe=smoothstep(.914,.995,progress);
    let strain=lakeNoise(vec2f(vein*.79+flecks.x,progress*3.81+flecks.y));
    base*=.746+.217*progress+.201*ray+.056*flick+.078*grit+.059*grain.r;
    height=.397*ray+.08*flick+.136*grain.g;
    n=actorNormal(world,n,height,.000604);
    if(species<5.){
      // Narrow rays fan through translucent fins. Speckles darken the
      // tail and second dorsal of a walleye. The bluegill has a dark
      // patch at the trailing end of the dorsal fin.
      let v=vec2f(vein*.74,progress*6.81);
      let blot=lakeNoise(v+flecks);
      let dots=lakeNoise(v*vec2f(1.28,2.11));
      let fibrils=.77+.29*ray+.11*flick+.142*strain;
      base*=fibrils;
      if(species==4.){
        var fan=smoothstep(.513,.581,x);
        let streak=sin(progress*37.+strain*4.43+vein*.34);
        base*=1.-(.681-.27*ray)*fan*smoothstep(.389,.741,.364*blot+.663*dots+.25*streak);
        if(p.y>.09&&x<.546){base=mix(base,vec3f(.28,.345,.365),.49+.237*blot-.35*ray);}
      }else if(species==1.){
        let patchTail=length((p-vec2f(.681,.14))*vec2f(.79,1.));
        base*=1.-.742*(1.-smoothstep(.023,.063,patchTail+.018*(blot-.45)));
      }else if(species==2.||species==3.){
        base*=1.-(.373-.12*ray)*smoothstep(.352,.74,.493*blot+.613*dots);
        base*=1.-.178*smoothstep(.816,.979,progress);
      }
      if(id==8.){base*=1.+.231*ray;}
    }
    if(species==4.&&id==7.){base=mix(base,vec3f(.936,.937,.857),
      (1.-smoothstep(-.08,-.051,p.y))*smoothstep(.53,.88,progress));}
    if(species>=5.){
      // Broken streaks in the caudal fan follow the bones. The paired
      // fins are paler, especially the pectorals folded along the side.
      let tilt=.179*sin(progress*4.8+.753*vein)+.43*strain;
      var fan=vec2f(vein*1.247+tilt,progress*(select(5.32,2.44,id==7.)))+flecks;
      let pigment=lakeNoise(fan);
      let tear=lakeNoise(fan*vec2f(1.72,2.49));
      let mark=smoothstep(.473,.683,.69*pigment+.319*tear+.139*strain);
      var inky=select(select(.653,.226,id==8.),.817,id==7.);
      if(p.x<.615){inky*=.486;}
      base=mix(base,vec3f(.138,.108,.076),mark*inky*(1.-.426*ray));
      base+=vec3f(.083,.037,.014)*veil*(1.-mark);
      if(id==7.){
        let root=1.-smoothstep(.867,.932,p.x+.016*tear+.004*cos(4.*vein));
        let hinge=mix(vec3f(.267,.297,.148),vec3f(.681,.617,.346),pigment);
        base=mix(base,hinge,root*.782);
      }
    }
    let black=length((p-vec2f(.448,.155))*vec2f(1.,1.25));
    if(species==0.||species==4.){base*=.37+.63*smoothstep(.009,.043,black);}
    base=mix(base,vec3f(.607,.62,.546),.208*veil*(1.-ray)+.256*fringe);
    through=veil*(1.-.57*ray)*(.32+.74*strain);
    if(species<5.){through*=.689;}
    coat=.057+.073*fringe;specular=select(select(.309,.143,id==7.),.117,species<5.);shine=77.;
  }else{
    n=actorNormal(world,n,grit,.000373);
    base*=.963+.131*grit;coat=.077;
  }
  return mat4x4f(vec4f(base,0.),vec4f(n,0.),vec4f(coat,specular,shine,0.),vec4f(highlight,through,gleam,0.));
}`,[markings,noise,reflectionHash,actorNormal]);

const iridescence=wgslFn(`
fn fishLight(mat:mat4x4f,light:vec3f,V:vec3f,r:vec3f,world:vec3f,env:vec3f,
    sun:vec3f,late:f32,sh:f32,onWater:f32,immersion:f32)->vec3f{
  let base=mat[0].xyz;
  let n=mat[1].xyz;
  let coat=mat[2].x;
  let specular=mat[2].y;
  let shine=mat[2].z;
  let highlight=mat[3].x;
  let through=mat[3].y;
  let gleam=mat[3].z;
  let F=pow(1.-saturate(dot(n,V)),3.7);
  var c=light;
  let warm=mix(vec3f(1.,.932,.793),vec3f(1.,.812,.542),late);
  let fill=mix(vec3f(.181,.136,.092),vec3f(.107,.152,.164),saturate(.5+.5*n.y));
  c+=base*fill*(.86+.21*sh);
  let reflected=saturate(dot(r,sun));
  let sunGlint=(pow(reflected,shine)+.167*pow(reflected,18.37))*specular;
  let cool=mix(vec3f(.73,.864,.917),vec3f(.958,.843,.709),late);
  c=mix(c,env,coat+F*.256);
  c+=cool*highlight+vec3f(.89,.948,1.)*gleam;
  let transmitted=saturate(.31-.53*dot(n,sun)+.33*dot(-V,sun));
  c+=warm*base*through*(.123+.36*transmitted);
  c+=sh*warm*sunGlint;
  if(onWater>.5||immersion>.0){
    if(world.y<-.046&&immersion>.792){discard;}
    let lip=1.-smoothstep(.0,.023,abs(world.y));
    c=mix(vec3f(.112,.24,.29),c,1.-immersion*(1.-smoothstep(-.03,.033,world.y)));
    c+=vec3f(.198,.197,.172)*lip;
  }
  c/=1.+.87*max(vec3f(0.),c-.873);
  return c;
}`);

export function caughtFish(src){
  const u=src.uniforms,m=actorSurface(src);
  const tile=attribute('tile','float'),id=tile.add(.5).floor(),eyePose=live(u.eyePose);
  const pose=body(positionGeometry,attribute('normal','vec3'),tile,uv(),live(u.motion));
  const q=modelWorldMatrix.mul(vec4(pose.element(0),1));
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(q);
  const normal=modelWorldMatrix.mul(vec4(pose.element(1),0)).xyz.normalize();
  const afloat=live(u.onWater).greaterThan(.5);
  const world=varying(afloat.select(q.xyz,eyePose.mul(q).xyz));
  const eye=afloat.select(cameraPosition,eyePose.element(3).xyz);
  const axis=varying(afloat.select(normal,eyePose.mul(vec4(normal,0)).xyz)).normalize();
  const view=eye.sub(world).normalize(),palette=texture(u.palette.value);
  const mat=finish(id,world,axis,view,attribute('tint','vec3'),positionGeometry,uv(),live(u.rows),
    live(u.shoulder),live(u.species),live(u.flecks),palette,sampler(palette)).toVar();
  const n=mat.element(1).xyz,r=view.negate().reflect(n);
  const sky=mix(vec3(.178,.303,.359),reflectionSky(u,r),r.y.smoothstep(-.049,.084));
  // The same model migrates to the landing net under an independent
  // projection. The engine already writes display RGB into both targets.
  m.campusDisplay=true;
  return litActor(m,u,n,sh=>{
    const direct=litAt(u,mat.element(0).xyz,n,sh,world,float(0));
    const c=iridescence(mat,direct,view,r,world,sky,live(u.sun),lowSun(u),sh,live(u.onWater),live(u.immersion));
    return afloat.select(fogged(u,c,n,vec3(0),world),climateLit(u,c,n,vec3(0),world))
  },false,world,eye)
}
