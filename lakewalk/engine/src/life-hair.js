import {TAU,PI,clamp,mix} from './geo.js';
import {shade,unit,rgb} from './mesh.js';
import {surface,sides,cord,hair,cloth,rubber,leather,helmet} from './life-tailor.js';

const curls=-14,rib=-15;
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
function fringe(m,sample,dye,style,long){
  // Thin overlapping locks follow the direction of the part. Taper to
  // fine, irregular ends instead of a regular row of pointed triangles.
  const wave=style%2?-1:1;
  const n=long?25:33;
  for(let j=0;j<n;j++){
    const u=(j/n-.5)*3.44+.021*Math.sin(j*8);
    const side=long?Math.sign(u-.123):wave;
    const len=(long?.002:.004)+(long?.004:.008)*Math.cos(3*u+j)**2;
    const spread=.078+.034*Math.cos(71*j);
    const sweep=(long?.062:.124)+.107*Math.sin(2*u+j*.918)**2;
    const first=m.tile.length;
    for(let i=0;i<4;i++){
      const t=i/3,k=.33*(1-t);
      const a=u+side*(sweep*t+.073*Math.sin(PI*t));
      for(const h of [-1,0,1]){
        const angle=a+spread*h*(1-.941*t*t);
        const p=sample(angle,k);
        const swell=.0013+(h?.0003:.00111)+.0023*Math.sin(PI*t);
        p[0]+=Math.sin(angle)*swell;
        p[2]+=Math.cos(angle)*swell;
        p[1]-=len*t*t;
        const normal=unit([Math.sin(angle+h*.179),.183-k,Math.cos(angle+h*.179)]);
        m.v(p,normal,shade(dye,.822+.321*Math.cos(j+u)**2+(h>0?.012:.12)),(j+h*.377)/n,t,hair);
        const v=first+i*3+h+1;
        if(i&&h>=0)m.idx.push(v-4,v-3,v,v-4,v,v-1)
      }
    }
  }
}
function tail(m,dye,style,high,covered){
  const tied=[4,10,13,16].includes(style);
  const roots=covered?.139:.196;
  const knots=tied?[
    [roots,.038,.016,-.093],[.11,.046,.035,-.104],[.095,.036,.029,-.117],
    [.076,.029,.026,-.131],[.055,.039,.031,-.146],[.007,.044,.038,-.168],
    [-.052,.042,.043,-.196],[-.121,.035,.036,-.212],[-.176,.018,.025,-.217],[-.193,.005,.009,-.21]
  ]:[
    [roots,.069,.036,-.069],[.116,.083,.044,-.067],[.067,.09,.055,-.072],
    [.013,.097,.055,-.091],[-.036,.099,.056,-.12],[-.086,.098,.052,-.161],
    [-.14,.084,.047,-.19],[-.192,.076,.036,-.209],[-.212,.047,.017,-.21]
  ];
  const n=high?23:12;
  const cutoff=style===13||style===16;
  if(cutoff)knots.splice(5,6,[.038,.045,.032,-.146],[.026,.018,.016,-.139]);
  surface(m,knots.length,n,(i,u)=>{
    const [y,a,b,z]=knots[knots.length-i-1],r=i/(knots.length-1);
    const phi=u+.069*Math.sin(7.1*r+style);
    const t=1+.061*Math.cos(7*u+.74*i)+.059*Math.sin(11*u+.41*i);
    const drift=(tied?.018:.007)*Math.sin(r*5+style)*(1-r);
    const wobble=.006*Math.sin(4.3*u+7*r)*(1-r);
    const p=[a*Math.sin(phi)*t+drift,y+(i?0:.022*Math.sin(7*u)),z+b*Math.cos(phi)*t+wobble];
    return {p,tint:shade(dye,.875+.13*Math.sin(phi*7)+.121*Math.sin(i*.3+13*u)),uv:[u/TAU,r]}
  },hair);
  if(tied){
    m.oval(0,.077,-.13,.037,.011,.033,0x2e2828,11,4,rubber)
  }else{
    for(const s of sides){
      if(style===5||s>0&&(style===17||style===1))continue;
      // Blend the front locks into the temple before they fall over
      // the coat. A few people tuck one side behind the ear.
      const path=[[covered?.166:.192,.078,.021,.012],[.142,.081,.024,.013],
        [.111,.085,.027,.015],[.074,.088,.039,.017],
        [.029,.082,.056,.021],[-.008,.088,.091,.019],[-.037,.103,.122,.018],
        [-.079,.113,.14,.011],[-.103,.111,.149,.002]];
      surface(m,path.length,high?9:6,(i,u)=>{
        const [y,x,z,w]=path[path.length-1-i];
        const phi=u+i*.187;
        const p=[s*x+w*Math.sin(phi),y-.016*(1-i/(path.length-1))*Math.sin(s*style),z+.739*w*Math.cos(phi)];
        return {p,tint:shade(dye,1.04+.181*Math.sin(5*u+.594)),uv:[u/TAU,i/path.length]}
      },hair)
    }
  }
}
export function haircut(m,dye,style,ride,high,long,base){
  const covered=ride||style%4===1||style%4===2;
  const coil=style===3||style===15||style===8;
  const crop=style===0||style===20;
  const part=style%2?-1:1;
  const n=high?(coil?46:30):(coil?17:14),rows=high?(covered?6:coil?17:12):(covered?4:7);
  const sample=(u,t)=>{
    const c=Math.cos(u);
    const sideburn=bell(c,.276,.107);
    const temple=bell(c,.536,.22);
    const ear=bell(c,.02,.164);
    const edge=.061+.125*clamp((c+.52)*.825)-.029*sideburn-.01*temple+.018*ear;
    const line=edge+.004*Math.sin(7*u+style)+.0026*Math.sin(17*u)+(long?.005:0);
    const root=covered?Math.min(.157+.012*c,line):line;
    const crown=covered?.19:coil?.279:crop?.269:long?.276:.282;
    const y=mix(root,crown,t)+.0017*Math.cos(22*u+4*t)*(1-.72*t);
    const r=clamp((y-.188)/(crown-.187));
    const dome=covered?1-.038*t*t:Math.sqrt(Math.max(.0004,1-r*r));
    const top=clamp((y-.133)*18.1);
    const volume=covered?.009:coil?.008+.009*top:crop?.009:.011;
    const wave=(covered?.0009:.0019)*(Math.sin(7*u+t*3.7)+.77*Math.sin(18*u+t*5.2+.63*style));
    const nape=clamp((.137-y)*13)*clamp(.62-c);
    const frizz=coil&&!covered?.00383*top*Math.sin(13*u+3.2*Math.cos(t*23.1+u*7))*Math.sin(t*17.+5.*u):0;
    const tuck=covered?.005*clamp((y-.15)/.021)*clamp(c*1.492):0;
    const thin=clamp((.162-y)*12)*clamp(.83-c);
    const radius=volume+wave+frizz-.0057*nape-.005*thin-tuck;
    // Leave a little volume over the occipital ridge, especially under
    // close-fitting caps where the scalp can show through a flat taper.
    const taper=.021-.0067*bell(y,.085,.026);
    const w=.081+radius,h=.107+radius-taper*nape*clamp(-c*1.36);
    const flow=covered?u:u+part*(long?Math.sin(u)*.124:.218)*t;
    return [w*dome*Math.sin(flow)+.003*part*r,y+frizz,-.004+h*dome*Math.cos(flow)-.003*nape]
  };
  surface(m,rows,n,(i,u)=>{
    const t=Math.max(0,(i-1)/(rows-2)),p=sample(u,t);
    if(!i){p[0]*=.832;p[2]*=.869;p[1]+=.001}
    const tone=.93+.073*Math.sin(9*u-t)+.078*Math.cos(16*u+t*4.91+style)+.077*t;
    // A short fade leaves some scalp visible around the nape and ears.
    const temple=clamp((.173-p[1])/.072)*clamp(1.1-Math.cos(u));
    const fade=(coil?.586:crop?.46:.112)*temple*(1.-.34*t);
    const tint=shade(dye,tone).map((v,k)=>mix(v,.844*rgb(base)[k],fade));
    return {p,tint,uv:[u/TAU,t]}
  },coil?curls:hair);
  if(high&&!covered&&!coil&&!crop)fringe(m,sample,dye,style,long);
  if(long&&!ride)tail(m,dye,style,high,covered)
}
export function headwear(m,color,style,ride,high,fit=null){
  const n=high?24:13;
  if(ride){
    // Foam lip underneath the hardshell. Recessed vent masks follow the
    // helmet's crown and leave an unbroken protective brow over the eyes.
    const profile=[
      [.148,.083,.116,-.014,.53],[.156,.103,.132,-.016,.61],
      [.169,.113,.142,-.019,.84],[.178,.116,.143,-.019,1.02],
      [.204,.115,.139,-.021,.962],[.235,.104,.126,-.023,1.052],
      [.26,.085,.109,-.022,1.079],[.277,.061,.079,-.02,1.028],
      [.288,.033,.048,-.017,1.038],[.291,.009,.01,-.015,1.018]
    ];
    const point=(x,y,z)=>fit?[x*fit.width,.95*y+fit.height,z*fit.depth+.031]:[x,y,z];
    surface(m,profile.length,n,(i,u)=>{
      const [h,x,z,d,k]=profile[i],c=Math.cos(u);
      const tilt=.021*c*(1.-i/9);
      return {p:point(x*Math.sin(u),h+tilt,z*c+d),tint:shade(i<2?0x2b3032:color,k),uv:[u/TAU,i/9]}
    },helmet);
    if(fit){
      // Route the webbing around the ear and meet under the chin.
      m.oval(...point(0,.174,.083),.09,.006,.072,0x343835,n,3,rubber);
      if(high)for(const s of sides){
        const ear=[s*fit.ear,.042,.027];
        cord(m,[point(s*.099,.179,.048),ear,[s*.067,.004,.054],
          [s*.036,fit.chin+.007,.072],[0,fit.chin,.076]],.0049,0x22282c,cloth,4);
        cord(m,[point(s*.092,.166,-.066),ear],.0046,0x22282c,cloth,4);
        m.oval(...ear,.007,.009,.012,0x292f34,6,3,rubber)
      }
      return
    }
    m.oval(0,.179,.089,.092,.007,.079,0x343835,n,3,rubber);
    if(high)for(const s of sides){
      cord(m,[[s*.104,.193,.046],[s*.084,.063,.02],[s*.041,.018,.026],[0,.015,.028]],.005,0x2d3033,cloth,4);
      cord(m,[[s*.098,.17,-.068],[s*.084,.063,.02]],.004,0x383837,cloth,4)
    }
  }else if(style%4===1){
    const rows=[[.138,.091,.112,-.007,.7],[.144,.099,.123,-.007,.88],[.154,.1,.125,-.008,.999],
      [.178,.102,.126,-.007,1.042],[.184,.101,.126,-.007,.89],[.187,.097,.12,-.007,.77],
      [.201,.097,.119,-.008,.927],[.224,.096,.116,-.009,.989],[.246,.088,.107,-.014,1.05],
      [.267,.069,.082,-.021,1.04],[.286,.047,.058,-.031,1.07],[.299,.009,.014,-.04,.98]];
    surface(m,rows.length,n,(i,u)=>{
      const [y,a,b,z,f]=rows[i],s=Math.sin(u),c=Math.cos(u);
      const w=1+.019*Math.sin(7*u+i*.217)+.011*Math.cos(u*4+i*.25);
      const rise=.021*c*(1-.053*i);
      return {p:[a*s*w,y+rise+.002*Math.sin(4*u),z+b*c*w],tint:shade(color,f),uv:[u/TAU,y]}
    },rib);
    if(high){
      m.at(.053,.18,.102,-.666);
      m.box(0,0,0,.022,.019,.004,0xba8559,leather);
      m.box(0,0,.002,.013,.005,.002,0x684530,leather);
      m.at()
    }
  }else if(style%4===2){
    const rows=[[.147,.096,.125,.73],[.152,.096,.126,.957],[.161,.096,.126,.99],
      [.18,.095,.126,1],[.212,.092,.118,1.012],[.239,.084,.105,1],
      [.257,.068,.082,1],[.273,.034,.041,.969],[.276,.007,.01,.893]];
    surface(m,rows.length,n,(i,u)=>{
      const [y,a,b,k]=rows[i],w=1+.009*Math.sin(u*6+.118*i);
      return {p:[a*Math.sin(u)*w,y+.016*Math.cos(u)*(1-i*.064),b*Math.cos(u)*w-.009],tint:shade(color,k)}
    },cloth);
    m.oval(0,.278,-.008,.009,.006,.009,shade(color,.84),7,4,cloth);
    const brim=(u,t)=>{
      const x=.087*u,y=.169-.014*u*u-.013*t;
      const back=.102-.077*u*u,front=.194-.07*u*u-.085*u**6;
      return [x,y,mix(back,front,t)]
    };
    const edge=[];
    for(let i=-9;i<=9;i++){
      if(i<9)m.quad(brim(i/9,0),brim((i+1)/9,0),brim((i+1)/9,1),brim(i/9,1),shade(color,.867),cloth,1,1,0,0,[i*.044,1,.092]);
      edge.push(brim(i/9,1))
    }
    if(high){
      cord(m,edge,.00226,shade(color,.711),cloth,4);
      for(let k=0;k<6;k++){
        const path=rows.slice(2).map(([y,a,b],i)=>{
          const u=(k+.5)*PI/3;
          return [(a+.0011)*Math.sin(u),y+.016*Math.cos(u)*(1-(i+2)*.064),b*Math.cos(u)-.009]
        });
        cord(m,path,.00081,shade(color,.813),cloth,3)
      }
    }
    // Follow the curve of the crown so the little emblem cannot detach.
    const patch=(x,y)=>[x,y,.1178-.167*(y-.189)-6.71*x*x];
    for(let i=-2;i<2;i++){
      const x=i*.009;
      m.quad(patch(x,.19),patch(x+.009,.19),patch(x+.009,.224),patch(x,.224),0xffffff,22,.25,1,.5+i*.25,0,[x*12,.139,.98])
    }
  }
}
