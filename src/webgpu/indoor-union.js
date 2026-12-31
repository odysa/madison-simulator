// Rathskeller — matches rathskeller-material.js, including its room-space
// lighting, finish codes, six parallax-corrected probes and glazing.
import {wgslFn} from 'three/tsl';
import {roomInputs,roomMath,live,pair,probeLight,masonry} from './indoor-shared.js';

const room=`
${roomMath}
${probeLight}
fn sampleSpecimen(q:vec2f,cell:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  let d=vec2f(.25,.5);
  let coord=(cell+vec2f(.0078125)+fract(q)*.984375)*d;
  return textureSampleGrad(specimens,specimensSampler,coord,dpdx(q)*d*.984375,dpdy(q)*d*.984375).rgb;
}

fn textile(q:vec2f,cell:vec2f,specimens:texture_2d<f32>,
  specimensSampler:sampler)->vec3f{return sampleSpecimen(q,cell,specimens,specimensSampler)*1.68874;}
// Trace the reflected sightline to the dominant walls of this room first.
// Using its hit rather than camera direction keeps a bright window or the
// light above a table anchored as the visitor moves around it.
fn reflection(p:vec3f,ray:vec3f,level:f32,probes:texture_2d<f32>,probesSampler:sampler)->vec3f{
  var center=vec3f(0.,1.52,7.17);var lo=vec3f(-8.663,0.,0.);var hi=vec3f(8.663,4.27,14.46);
  var tile=vec2f(0.);
  if(p.x>14.23&&p.z< -1.73){
    if(p.z < -14.99){
      lo=vec3f(14.2,0.,-25.51);hi=vec3f(54.99,3.5,-14.99);
      center=vec3f(34.642,1.52,-20.498);
      tile.x=2.;
    }else{
      lo=vec3f(14.32,0.,-14.99);hi=vec3f(23.696,3.5,-1.73);
      center=vec3f(18.959,1.54,-9.923);
      tile=vec2f(2.,1.);
    }
  }else if(p.x < -9.02){
    lo=vec3f(-17.38,0.,-1.52);hi=vec3f(-9.14,3.6,15.97);
    center=vec3f(-13.261,1.54,7.352);tile.x=1.;
  }else if(p.z<0.){
    lo=vec3f(-9.9,0.,-9.7);hi=vec3f(10.89,3.63,.1);
    center=vec3f(0.,1.66,-5.142);tile.y=1.;
  }else if(p.x>8.65){
    lo=vec3f(8.66,0.,0.);hi=vec3f(16.15,3.81,14.14);
    center=vec3f(11.405,1.54,7.321);tile=vec2f(1.);
  }
  return hitProbe(p,ray,level,probes,probesSampler,center,lo,hi,tile);
}
`;

const glass=wgslFn(`
fn unionGlass(point:vec3f,axis:vec3f,st:vec2f,eyePosition:vec3f,specimens:texture_2d<f32>,specimensSampler:sampler,
  probes:texture_2d<f32>,probesSampler:sampler)->vec4f{
  let n=normalize(axis);
  let v=normalize(eyePosition-point);
  let r=reflect(-v,n);
  let grazing=pow(1.-abs(dot(v,n)),4.);
  let reflected=reflection(point,r,1.17,probes,probesSampler);
  let dust=sampleSpecimen(st*vec2f(.72,.53),vec2f(1,0),specimens,specimensSampler).r;
  let camera=eyePosition;
  let hall=smoothstep(-5.1,4.,camera.z)*(1.-smoothstep(-1.32,1.14,point.z));
  let bloom=hall*smoothstep(4.,11.,length(camera-point));
  let alpha=min(.95,.109+.306*grazing+dust*.048+bloom*.635);
  var c=film(reflected*1.31)+vec3f(.038,.061,.086)*dust;
  c=mix(c,vec3f(.906,.966,1.),bloom*.97);
  return vec4f(c,alpha);
}
${room}
`);

const solid=wgslFn(`
fn unionSolid(point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,chart:vec2f,eyePosition:vec3f,late:f32,
  seconds:f32,compact:bool,
  specimens:texture_2d<f32>,specimensSampler:sampler,probes:texture_2d<f32>,probesSampler:sampler,
  baked:texture_2d<f32>,bakedSampler:sampler,glazing:texture_2d<f32>,glazingSampler:sampler,
  paintings:texture_2d<f32>,paintingsSampler:sampler)->vec4f{
  let code=i32(tint.a*255.+.5);
  if(code>=23&&code<=27){
    return vec4f(film(emission(code,point,axis,st,tint,eyePosition,specimens,specimensSampler,paintings,
      paintingsSampler)),1.);
  }
  var n=normalize(axis);
  let v=normalize(eyePosition-point);
  if(dot(n,v)<0.){n=-n;}
  let mat=finish(code,tint.rgb,n,point,st,specimens,specimensSampler,paintings,paintingsSampler);
  if(!compact){
    n=embossed(point,n,mat.relief);
  }
  // RGB stores two diffuse bounces and direct lamp energy. The other
  // sheet stores solar visibility at each of the outdoor sun directions
  // and the amount of skylight admitted through the glass.
  let ambient=square(textureSample(baked,bakedSampler,chart).rgb)*6.5;
  let daylight=square(textureSample(glazing,glazingSampler,chart).rgb);
  let glass=sat(daylight.b*2.69);
  let solar=mix(daylight.r,daylight.g,late);
  let sun=mix(vec3f(4.83,4.506,3.87),vec3f(4.933,3.289,1.767),late);
  var white=mix(vec3f(.896,1.015,1.216),vec3f(.978,1.018,1.091),glass);
  white*=mix(vec3f(1.),vec3f(.794,.704,.58),glass*late);
  var shade=white*ambient+solar*sun;
  let hearth=step(10.4,point.z)*(1.-smoothstep(.32,3.25,length(vec3f(abs(point.x)-6.364,point.y-.484,point.z-15.42))));
  let moving=sin(7.612*seconds)+.612*sin(13.412*seconds+.65)+.432*sin(22.672*seconds);
  shade*=1.+hearth*moving*.1162;
  let old=(1.-smoothstep(8.33,9.51,abs(point.x)))*smoothstep(-2.251,.566,point.z);
  let pool=1.-smoothstep(-9.45,-8.69,point.x);
  let lounge=smoothstep(13.74,14.64,point.x)*(1.-smoothstep(-2.272,-.636,point.z));
  // The old room is dark even at mid-day. The long counter sees a
  // much cooler reflection of the Terrace through the glass opposite.
  let service=smoothstep(8.49,10.01,point.x)*smoothstep(-.65,1.21,point.z);
  let exposure=1.04-old*.238+pool*.221-lounge*.338+service*.397;
  shade*=mix(vec3f(1.),vec3f(1.241,1.143,1.095),pool*smoothstep(3.,7.33,point.z));
  let niche=smoothstep(11.41,15.,point.z)*smoothstep(3.67,5.72,abs(point.x))*(1.-smoothstep(7.71,8.68,abs(point.x)));
  // There is a pronounced pool of cool daylight on the inside faces
  // of the stage arches. Use the baked fraction of visible glass to
  // return some blue skylight in the deepest yellow ochre reveals.
  let bay=1.-smoothstep(8.63,9.236,abs(point.x));
  let apron=1.-smoothstep(.73,1.41,point.z);
  let reveal=1.-smoothstep(.804,.938,abs(point.z));
  let backlight=bay*apron*(1.-.412*late);
  // The casements already supply most of the light directly under
  // their sills. Preserve the feet and the shadows beneath each table.
  let windowBay=bay*(1.-smoothstep(-6.11,-.796,point.z));
  let varnish=select(select(.104,.764,code==29),1.,code==4);
  shade+=backlight*vec3f(.791,1.062,1.479)*glass*(2.315-1.694*windowBay);
  shade*=1.-windowBay*(.073+.143*varnish);
  if(code==0&&reveal>0.&&point.y>1.079){
    let curve=(1.-smoothstep(.52,.92,abs(n.z)))*smoothstep(1.079,1.47,point.y);
    // Pale reflected light at the top of the reveal softens across
    // the cylinder. The adjoining vertical plaster remains in shade.
    let arc=curve*reveal*backlight*(.61+.392*max(0.,-n.y));
    shade+=vec3f(.673,1.297,2.841)*arc*(.608+.956*glass);
  }
  if((code==0||code==5)&&point.y>2.95&&old>.1){
    // Warm light grazes the rib above each W capital. Both shoulders
    // reflect a tighter, brighter strip than the surrounding cork.
    let r=vec2f(abs(point.x)-4.064,point.z-(select(9.552,5.188,point.z<7.37)));
    let edge=min(abs(r.x),abs(r.y));
    let bulb=exp2(-2.32*dot(r,r));
    let cap=smoothstep(2.987,3.378,point.y);
    let band=exp2(-56.*edge*edge);
    shade+=vec3f(1.,.761,.512)*bulb*cap*(2.233+3.089*band);
  }
  shade*=exposure*(.978-.048*late)*(1.-niche*.369);
  let base=square(mat.base)*mix(vec3f(1.),mat.base,.136);
  var color=base*max(shade,vec3f(.011))*(1.-mat.metal*.471);
  let vDot=sat(dot(n,v));
  let grazing=pow(1.-vDot,4.1);
  if(mat.polish>.02||grazing>.28){
    let ray=reflect(-v,n);
    let level=clamp(mat.rough*6.721+.302,1.,4.);
    var env=reflection(point,ray,level,probes,probesSampler);
    env*=mix(vec3f(1.),vec3f(1.,.847,.69),.562*late);
    let fresnel=mat.polish+grazing*(1.-mat.rough)*.317;
    let shadow=smoothstep(.075,1.46,luma(shade));
    var sheen=env*fresnel*mix(vec3f(1.),mat.base,mat.metal);
    if(mat.metal>.99){
      // A low diffuse fraction leaves dark stripes below the rail
      // between the bright window strips reflected by the chrome.
      color*=.212;
      sheen/=1.+.346*env;
    }
    if(!compact){
      sheen+=glints(code,point,ray)*(select(select(.824,.184,code==29),.912,code==5));
    }
    color+=sheen*(.276+.724*shadow)*(1.-.567*windowBay*varnish);
  }
  color+=vec3f(.012,.0021,0.)*hearth*(.5+.25*moving);
  var print=film(color);
  let lum=luma(print);
  let contrast=.152+.278*old+.135*lounge;
  let fade=smoothstep(.09,.579,lum);
  print=mix(vec3f(lum),print,1.-old*.068-lounge*.062);
  print*=1.-contrast*(1.-fade);
  return vec4f(print,1.);
}
${room}
${masonry}

fn stripe(u:f32)->vec3f{
  let t=fract(u*5.);
  let yellow=vec3f(.947,.697,.197);let olive=vec3f(.565,.553,.226);
  let hot=vec3f(.814,.367,.167);let sand=vec3f(.906,.746,.442);
  var c=sand;
  if(t<.2){c=yellow;}
  else if(t<.309){c=olive;}
  else if(t<.412){c=hot;}
  else if(t<.531){c=sand;}
  else if(t<.588){c=vec3f(.968,.832,.526);}
  else if(t<.763){c=yellow;}
  else if(t<.866){c=olive;}
  let edge=min(abs(t-.5),min(abs(t-.88),abs(t-.223)));
  c=mix(c,vec3f(.961,.871,.714),1.-smoothstep(.014,.022,edge));
  return mix(c,sand,smoothstep(.135,.628,fwidth(u)*5.));
}

fn stein(q:vec2f,c:vec3f)->vec3f{
  let k=floor(q.y);let v=fract(q.y);
  let t=vec2f(fract(q.x*2.5)-.5,v-.5);
  let z=length(t*vec2f(1.13,1.21));
  let dye=select(vec3f(.141,.252,.347),vec3f(.323,.229,.122),k>4.);
  let bands=abs(abs(t.y)-.36);
  let a=atan2(t.y,t.x);
  let d=abs(z-.189-.052*cos(a*7.));
  let paint=max(1.-smoothstep(.013,.031,bands),
  max(1.-smoothstep(.017,.043,d),1.-smoothstep(.013,.036,abs(z-.312))));
  return mix(c,dye,paint*(1.-smoothstep(.08,.27,fwidth(q.y))));
}

fn finish(code:i32,cIn:vec3f,n:vec3f,point:vec3f,st:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler,
  paintings:texture_2d<f32>,paintingsSampler:sampler)->Surface{
  var c=cIn;
  let q=wall(point,n);
  var height=0.;var rough=.746;var glaze=.012;var metal=0.;
  if(code==0||code==15||code==20||code==38){
    // Fine trowel marks stay subordinate to the ochre wash, even below
    // a wall lamp. A broad second pass breaks up the repeated plaster.
    var a=textile(q*vec2f(.768,.831),vec2f(1,0),specimens,specimensSampler);
    let b=textile(q.yx*vec2f(.171,.143)+.326,vec2f(1,0),specimens,specimensSampler);
    a=mix(vec3f(1.),a,select(.236,.457,code==15));
    if(code==0){c*=vec3f(1.054,1.018,.844);}
    if(code==20){
      let paint=textureSample(paintings,paintingsSampler,st/2048.);
      if(c.r<.31){c=vec3f(.838,.721,.499);}
      c=mix(c,paint.rgb,paint.a);
      a=mix(vec3f(1.),a,.766);
      glaze=.018;
    }
    c*=a*mix(vec3f(1.),b,select(.174,.148,code==20));
    height=(a.g-1.)*.00076;
    if(code==38){
      var block=q/vec2f(.427,.207);let w=fwidth(block);
      block.x+=.5*period(floor(block.y),2.);
      let j=max(joint(block.x,.0074,w.x),joint(block.y,.016,w.y));
      c*=.88+.201*hash12(floor(block));
      c=mix(c,vec3f(.392,.352,.29),.593*j);
      height-=.003*j;
    }else if(code==15){
      c*=.842+.153*textile(q*3.437,vec2f(1,0),specimens,specimensSampler);
      glaze=.046;rough=.322;
      if(abs(point.x)>9.18&&point.y>.83&&point.y<1.216){
        // Polished composite counter with fine, flush mineral flecks.
        let stone=sampleSpecimen(q*1.876,vec2f(3,0),specimens,specimensSampler);
        c*=vec3f(.997,1.052,1.096)*(.721+.378*stone);
        height=height*.384+(stone.r-.606)*.000049;
        glaze=.102;rough=.178;
      }
    }
  }else if(code==4){
    let speck=sampleSpecimen(point.xz*1.327,vec2f(3,0),specimens,specimensSampler);
    let field=sampleSpecimen(point.zx*.31,vec2f(1,0),specimens,specimensSampler);
    c=mix(vec3f(.639,.636,.533),speck,.843)*vec3f(1.089,1.293,1.308)*(.852+.289*field);
    height=.000054*(speck.g-.524)+.000357*(field.g-.51);
    glaze=.126;
    rough=.118;
  }else if(code==5){
    let z=textile(st*.822,vec2f(2,0),specimens,specimensSampler);
    let j=panel(st,vec2f(.3048));
    // Square varnished cork tiles retain a subtle difference in sheen.
    let tile=hash12(floor(st/.3048));
    c*=mix(vec3f(.947),z,.836)*(1.-.379*j)*(.716+.131*tile)*vec3f(.889,.91,.936);
    height=(z.g-1.)*.000876-j*.00143;
    rough=.201+.089*tile;glaze=.055;
  }else if(code==13){
    let a=textile(q*2.76,vec2f(1,0),specimens,specimensSampler);
    let j=panel(q,vec2f(.61));
    c*=mix(vec3f(1.),a,.163)*(1.-.271*j);
    height=(a.b-1.)*.00051-j*.00106;
  }else if(code==31){
    let u=point.xz;
    let row=floor(u.x/.146);
    let cell=vec2f(u.x/.146,u.y*.773+row*.541);
    let w=fwidth(u)*vec2f(6.849,.773);
    let j=max(joint(cell.x,.0052,w.x),joint(cell.y,.0008,w.y));
    let seed=hash12(floor(cell));
    let z=textile(u.yx*vec2f(.819,1.782)+vec2f(.197,.439)*row,vec2f(2,1),specimens,specimensSampler);
    // Darker runners separate the food counter apron from the pale
    // maple at the windows and reconnect to the return by the booths.
    let bar=abs(u.x-36.89)<5.044&&u.y> -20.844;
    let aisle=u.x>19.668&&u.x<23.696&&u.y> -14.99;
    let wood=select(vec3f(.772,.635,.436),vec3f(.506,.372,.248),bar||aisle);
    c=z*wood*(.901+.164*seed)*(1.-.281*j);
    height=(z.g-1.)*.000731-j*.000916;
    rough=.236;glaze=.065;
  }else if(code==28){
    c=sampleSpecimen(st/vec2f(.748),vec2f(3,1),specimens,specimensSampler);
    height=.00239*(c.g-.612);
    rough=.25;glaze=.079;
  }else if(code==1||code==2||code==11||code==12||code==30||code==29){
    var a=select(st,st.yx,(code==2||code==30||code==11));
    if(code==29){a=vec2f(fract(st.x/576.),(st.y-1536.)/512.)*vec2f(1.44,.932);}
    let grain=textile(a*vec2f(.71,1.42),vec2f(0,0),specimens,specimensSampler);
    let b=textile(a*vec2f(1.14,2.822)+.163,vec2f(2,1),specimens,specimensSampler);
    let wood=grain.g-1.;
    c*=grain*(.6+.398*b);
    if(point.x<8.67&&point.z> -.82&&point.y<2.04){
      c*=select(vec3f(.914,.907,.902),vec3f(.982,.721,.657),code==11);
    }
    height=wood*.00102;
    rough=.34;glaze=.036;
    if(code==11){
      let j=joint(a.y/.126,.0061,fwidth(a.y)/.126);
      height-=j*.00193;c*=1.-.24*j;
      rough=.565;glaze=.022;
    }
    if(code==12||code==30||code==29){
      c*=vec3f(.956,.918,.902);
      rough=.197;glaze=.092;
    }
    if(code==29){
      let mark=textureSample(paintings,paintingsSampler,st/2048.);
      let j=joint(a.y/.193,.0041,fwidth(a.y)/.193);
      c=mix(c,mark.rgb,mark.a)*(1.-.387*j);
      height-=(mark.a*.83+j)*.00108;
      rough+=.23*mark.a;
    }
  }else if(code==6||code==19||code==32||code==35||code==39||code==7){
    var weave=textile(st*5.172,vec2f(1,0),specimens,specimensSampler);
    if(code==39){c=sampleSpecimen(st*1.023,vec2f(0,1),specimens,specimensSampler);}
    if(code==35){c=stripe(st.x);}
    if(code==19){
      let nap=textile(st*1.143,vec2f(1,0),specimens,specimensSampler);
      c*=mix(vec3f(1.),nap,.265)*vec3f(.908,.737,.765);
    }
    if(code==7){
      weave=textile(st*vec2f(2.36,2.17),vec2f(1,1),specimens,specimensSampler);
      rough=.417;glaze=.065;
    }
    c*=mix(vec3f(1.),weave,select(.847,.628,code==19));
    height=(weave.b-1.)*.000823;
  }else{
    if(code==37){c=stein(st,c);}
    if(code==17||code==8||code==37){
      rough=.169;glaze=.073;
    }else if(code==3||code==9||code==16||code==18||code==34){
      let v=sampleSpecimen(st*vec2f(1.97,4.62),vec2f(1,1),specimens,specimensSampler).r-.59;
      c*=1.+v*.766;
      rough=select(select(select(.156,.236,code==3),.439,code==34),.391,code==18);
      metal=select(.817,.3,code==34);
      glaze=select(select(.379,.138,code==16),.079,code==34);
      if(point.x>14.14&&point.z< -4.84&&(point.x<14.504||point.x>54.712||point.z< -25.28)){
        // The gallery mullions are anodised aluminium. They face the
        // room and should sit below the brightness of white sky.
        c*=vec3f(.623,.652,.68);glaze*=.461;
      }
      height=v*.000251;
      // Two propped swing doors at the food line. The narrow rails
      // and the reflective safety panes occupy one inset on each leaf.
      if(code==3&&abs(abs(point.x-12.606)-1.48)<.051&&abs(n.x)>.987&&
      abs(point.z+.55)<.469&&abs(point.y-1.655)<.412){
        let p=point.zy+vec2f(.55,-1.655);
        let inset=vec2f(.468,.4105)-abs(p);
        let depth=min(inset.x,inset.y);
        let edge=1.-smoothstep(.038,.047,depth);
        let bevel=smoothstep(.018,.025,depth)*(1.-smoothstep(.024,.034,depth));
        let cell=abs(fract(p/vec2f(.282,.244))-.5);
        let lead=1.-smoothstep(.022,.046,min(cell.x,cell.y));
        let rail=max(edge,lead);
        let ribs=sin(p.x*438.)*(1.-smoothstep(.003,.016,fwidth(p.x)));
        c=mix(vec3f(.267,.312,.282),vec3f(.493,.353,.217),rail);
        c*=1.+bevel*.51+.056*ribs;
        height=(rail*.007+bevel*.0031)+ribs*.000073;
        glaze=mix(.207,.119,rail);
        metal=.212+.532*rail;rough=.183+.092*rail;
      }
      // Polished plated tube reads quite differently from the brushed
      // aluminium in the canopy, housings, long stems and chair bases.
      if(code==3&&point.y>.982&&point.y<1.921){
        let bar=abs(point.x-36.89)<1.21&&abs(point.z+17.128)<.461;
        let stift=abs(point.x+13.52)<.768&&abs(point.z-1.796)<.334;
        let counter=abs(point.x-15.014)<.35&&abs(point.z-4.94)<.433;
        if(bar||stift||counter){
          metal=1.;glaze=.771;rough=.146;
          height*=.412;
        }
      }
    }
  }
  return Surface(c,height,rough,glaze,metal);
}
// Small light filaments and the bowed bank of casements are narrower
// than a coarsely filtered probe. Project their highlights onto the old
// polished floor and curved cork surfaces in room space.
fn glints(code:i32,p:vec3f,d:vec3f)->vec3f{
  if((code!=4&&code!=5&&code!=29)||p.x< -8.64||p.x>8.64||p.z< -9.84||p.z>14.21){return vec3f(0.);}
  let lamp=(3.243-p.y)/(d.y+1e-6);
  var c=vec3f(0.);
  if(lamp>0.&&lamp<14.){
    let u=p.xz+d.xz*lamp;
    let x=clamp(floor(u.x/6.364+.5),-1.,1.)*6.364;
    let z=select(select(11.734,7.37,u.y<9.54),2.594,u.y<5.17);
    let r=u-vec2f(x,z);
    // Resolve the downward light of the diffusers and the softer
    // coloured shine of their outer shades as two concentric lobes.
    let width=(select(.127,.189,code==5))+lamp*(select(.018,.025,code==5));
    let t=length(r)/width;
    let inner=exp2(-1.72*t*t);
    let outer=exp2(-.89*(t-.934)*(t-.934));
    let spot=inner*vec3f(1.181,1.02,.885)+outer*vec3f(.766,.434,.412);
    c+=spot*min(1.,6.5/(1.+.52*lamp));
  }
  if(d.z> -.115){return c;}
  var aperture=1.;
  if(p.z>0.){
    let a=p-d*p.z/d.z;
    let u=abs(a.x);
    let A=vec2f(u,max(a.y-1.29,0.))/vec2f(3.39,2.26);
    let B=vec2f(u-6.36,max(a.y-1.21,0.))/vec2f(1.71,1.84);
    aperture=1.-smoothstep(.72,1.22,min(dot(A,A),dot(B,B)));
  }
  // Intersection with the nine-window drum, in plan.
  let q=p.xz-vec2f(0.,-2.288);
  let D=max(dot(d.xz,d.xz),.001);let b=dot(q,d.xz);
  let h=b*b-D*(dot(q,q)-7.8*7.8);
  let hit=p+d*(sqrt(max(0.,h))-b)/D;
  if(h<=0.||hit.z> -6.3){return c;}
  let sky=smoothstep(.354,.968,hit.y)*(1.-smoothstep(2.72,3.46,hit.y));
  let f=atan2(hit.x,-hit.z-2.288)*4.5;
  let bar=1.-smoothstep(.218,.52,abs(fract(f+.5)-.5));
  c+=vec3f(.536,.728,1.072)*sky*(.24+.76*bar)*aperture;
  return c;
}

fn emission(code:i32,point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,eyePosition:vec3f,specimens:texture_2d<f32>,
  specimensSampler:sampler,paintings:texture_2d<f32>,paintingsSampler:sampler)->vec3f{
  var c=tint.rgb;
  if(code==27){
    let signFace=textureSample(paintings,paintingsSampler,st/2048.);
    return square(mix(c,signFace.rgb,signFace.a))*1.276;
  }
  if(code==24){
    // The translucent red cloth of the small drum shades.
    let rim=.5+.5*dot(normalize(axis),normalize(eyePosition-point));
    let silk=textile(st*vec2f(2.1,2.75),vec2f(1,0),specimens,specimensSampler);
    c=mix(vec3f(1.,.658,.274),c,.914);
    return square(c)*(1.61+.626*rim)*mix(vec3f(1.),silk,.457);
  }
  if(code==25&&point.y>2.4&&point.y<2.66&&point.x>35.5&&point.x<38.3){
    // Bone-white opal glass has a soft shaded shoulder and a white core.
    let rim=sat(abs(dot(normalize(axis),normalize(eyePosition-point))));
    let neck=smoothstep(2.541,2.631,point.y);
    return square(c)*(.527+.886*rim-.237*neck);
  }
  if(code==23&&st.y< -7.99){
    let edge=sat(-8.-st.y);
    let lens=1.-smoothstep(.321,.997,edge);
    return square(c)*(.895+.99*lens);
  }
  return square(c)*(select(2.49,4.1,code==23));
}
`);

export function unionSurface(src){
  const {u,point,axis,st,tint,chart,eyePosition,compact}=roomInputs(src);
  if(src.transparent)return glass(point,axis,st,eyePosition,...pair(u.specimens),...pair(u.probes))
  return solid(point,axis,st,tint,chart,eyePosition,live(u.late),live(u.seconds),compact,
    ...pair(u.specimens),...pair(u.probes),...pair(u.baked),...pair(u.glazing),
    ...pair(u.paintings))
}
