import {TAU,PI,clamp,mix} from './geo.js';
import {rgb,shade,unit} from './mesh.js';
import {surface,sides,cord,skin,hair,eye,rubber,metal} from './life-tailor.js';
import {haircut,headwear} from './life-hair.js';

const tone=(a,b,f)=>rgb(a).map((x,i)=>mix(x,rgb(b)[i],f));
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
const fold=-16,lip=-17,lash=-18,faceSkin=-19;
const irises=[0x53372a,0x644434,0x4f646d,0x3c2b24,0x666342,0x4b555a];

// Cross sections in the head's local frame, in millimeters. Front and
// back extents are independent to place the jaw ahead of the throat.
const skull=[
  [11,18,86,43],[14,27,98,21],[19,37,104,3],[25,45,107,-12],
  [31,51,108,-24],[38,56,107,-39],[44,60,105,-52],[49,62,106,-63],
  [54,64,108,-73],[59,66,109,-79],[64,67,110,-85],[70,69,110,-91],
  [76,70,109,-95],[80,71,109,-98],[83,72,110,-100],[86,73,110,-101],
  [89,74,110,-102],[92,75,110,-103],[95,75,110,-104],[99,76,109,-105],
  [106,77,108,-106],[113,78,107,-106],[119,79,106,-106],[126,79,106,-105],
  [134,79,107,-104],[141,79,108,-104],[148,79,108,-103],[159,79,107,-102],
  [174,79,105,-101],[191,78,101,-99],[205,76,95,-96],[220,70,83,-88],
  [234,59,68,-77],[245,43,47,-59],[252,23,21,-33],[254,6,2,-13]
].map(row=>row.map(v=>v*.001));

// Jaw, cheeks, eye spacing/tilt/aperture, bridge, wings, mouth, lips,
// brow, tip height and forward projection of the chin (last two in mm).
const shapes=[
  [.823,1.002,.0337,.0032,.0106,.803,.891,.0249,.937,.0052,94,-3],
  [1.104,.982,.0315,-.0014,.0092,1.104,1.032,.0273,.773,.0005,89,4],
  [1.072,1.054,.0337,.0017,.0097,.696,1.284,.0291,1.348,.0016,94,3],
  [.899,.963,.0308,.0023,.0084,.955,1.019,.0242,1.112,.0041,92,-2],
  [1.086,.977,.0312,-.0011,.0096,1.141,1.138,.0255,1.031,-.002,91,1],
  [.929,1.024,.0338,.0017,.0101,.864,.925,.0276,1.165,.005,95,-1],
  [.977,.936,.0326,.0005,.0086,1.09,.954,.0238,.943,.0035,89,-2],
  [1.016,1.057,.0314,.0038,.0073,.775,1.056,.0262,.941,.0014,94,1]
];
const type=[1,0,4,2,3,5,7,5,4,1,0,6,4,3,7,2,3,5,6,0,1,6,5,4];
export const longHair=style=>[1,4,5,7,10,13,16,17,19,22].includes(style);
const whiskers=style=>[3,8,11,18,23].includes(style);

// A ribbon shares its edge vertices with the next strip, allowing smooth
// shading around the lids, lip contour and ear without dozens of tubes.
function ribbon(m,steps,rows,sample,tile){
  const first=m.tile.length;
  for(let i=0;i<=steps;i++)for(let k=0;k<rows;k++){
    const {p,n,color,uv,id}=sample(i/steps,k);
    m.v(p,unit(n),rgb(color),uv?.[0]??i/steps,uv?.[1]??k/(rows-1),id??tile);
    if(i&&k){
      const v=first+i*rows+k;
      m.idx.push(v-rows-1,v-1,v,v-rows-1,v,v-rows)
    }
  }
}
function shapeFor(style){
  const [jaw,breadth,spacing,tilt,opening,length,wing,mouth,lip,brow,tipY,chin]=shapes[type[style]];
  const phase=style*1.31;
  const width=y=>1+(breadth-1)*bell(y,.098,.041)+(jaw-1)*bell(y,.044,.039)
    -.029*bell(y,.064,.014)*Math.cos(phase);
  const eyeY=.122+.00237*Math.sin(phase);
  const nose=.001*tipY+.00088*Math.sin(phase);
  const mouthY=.061+.00168*Math.cos(phase)+(nose-.092)*.384;
  const cheek=.0041+.0025*Math.cos(phase+.81);
  const align=.00128*Math.cos(1.4*phase);
  const temple=.00154+.00122*Math.sin(phase+.48);
  function proportions(y){
    for(let i=1;i<skull.length;i++){
      const a=skull[i-1],b=skull[i];
      if(y<=b[0]){
        const t=clamp((y-a[0])/(b[0]-a[0]));
        return [mix(a[1],b[1],t)*width(y),mix(a[2],b[2],t),mix(a[3],b[3],t)]
      }
    }
    return [.006,.002,-.013]
  }
  function sculpt(x,y){
    // Soft tissue with a recessed eye socket, continuous bridge and
    // separate alar wings, philtrum columns and a raised chin pad.
    const a=Math.abs(x);
    const u=(x-align*bell(y,nose,.022))/wing;
    const ax=Math.abs(u);
    const eyelid=bell(a,spacing,.024)*bell(y,eyeY+.001,.013);
    const ridge=bell(a,spacing-.003,.028)*bell(y,eyeY+.018+brow,.008);
    const cheekbone=bell(a,.046,.022)*bell(y,.097,.017);
    const eyeBag=bell(a,spacing,.019)*bell(y,eyeY-.009,.006);
    // The bony bridge narrows into cartilage. The rim of each nostril
    // sits proud of the alar groove, especially in three-quarter view.
    const bridge=.0146*bell(u,0,.0118)*bell(y,nose+.016,.021);
    const root=.0041*bell(u,0,.0136)*bell(y,.133,.015);
    const tip=.0149*bell(u,0,.0102)*bell(y,nose+.0009,.0088);
    const ala=.0129*bell(ax,.0122,.00585)*bell(y,nose-.0036,.00572);
    const rim=.0027*bell(ax,.0081,.0058)*bell(y,nose-.0047,.00285);
    const hollow=.0043*bell(ax,.008,.0037)*bell(y,nose-.0077,.0028);
    const septum=.0068*bell(u,0,.00345)*bell(y,nose-.0081,.00456);
    const philtrum=.00255*bell(a,.0038,.0029)*bell(y,mouthY+.013,.0077);
    const muzzle=.0074*bell(x,0,.024)*bell(y,mouthY+.001,.017);
    const crease=.00183*bell(a,.0168+(nose-y)*.346,.0039)*bell(y,mouthY+.011,.015);
    const chinPad=(.0041+chin*.001)*bell(x,0,.021)*bell(y,.031,.012);
    const hollowCheek=temple*bell(a,.052,.015)*bell(y,.067,.017);
    const temples=.00294*bell(a,.066,.012)*bell(y,.124,.021);
    const cleft=.00176*bell(x,0,.0128)*bell(y,mouthY-.011,.0045);
    return -.0108*eyelid+.0058*ridge+cheek*cheekbone+.00178*eyeBag-
      temples-hollowCheek+length*(bridge+root)+(.56+.44*length)*tip+
      rim+ala+septum-hollow+philtrum+muzzle-crease+chinPad-cleft
  }
  function depth(x,y,front,back,c){
    const cheek=1+(.17+.035*Math.sin(phase))*(1-c*c)*clamp((.19-y)/.07);
    return .5*(front+back)+.5*(front-back)*c*cheek+sculpt(x,y)*clamp(c*2.1)
  }
  function point(x,y,r=0){
    const [w,front,back]=proportions(y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    return [x,y,depth(x,y,front,back,c)+r]
  }
  return {width,eyeY,opening,mouth,mouthY,lip,spacing,brow,tilt,point,depth,wing,align,nose}
}
function face(m,base,hue,style,high,f){
  const {width,depth,eyeY,spacing}=f;
  const beard=whiskers(style),slim=longHair(style);
  const tint=tone(base,0xb65246,.16);
  const rows=high?skull:skull.filter((_,i)=>[0,2,4,6,9,11,13,15,16,18,20,22,24,25,27,29,31,33,35].includes(i));
  const n=high?44:24;
  surface(m,rows.length,n,(i,u)=>{
    const [y,w,front,back]=rows[i],a=u-.638*Math.sin(u),c=Math.cos(a);
    const x=w*width(y)*Math.sin(a),abs=Math.abs(x);
    const z=c<0?.5*(front+back+(front-back)*c):depth(x,y,front,back,c);
    const frontal=clamp(c*2.25);
    const blush=frontal*bell(abs,.049,.028)*bell(y,.092,.032);
    const eye=bell(abs,spacing,.023)*bell(y,eyeY+.002,.015);
    const chin=bell(y,.021,.014),temple=bell(abs,.07,.013)*bell(y,.131,.026);
    const sideburn=.04+.063*(abs/.076)**2+.0021*Math.sin(166*x)+.0009*Math.sin(293*y+x*117);
    const moustache=.361*bell(y,f.mouthY+.01-.002*abs/.018,.00483)*bell(x,.002,.024);
    const beardLine=clamp((sideburn-y+.002)*79)*(.76+.24*clamp((abs-.011)/.027));
    const scruff=beard?clamp((.693*beardLine+moustache)*clamp((z+.013)*39)):0;
    const color=tone(tone(base,tint,blush),hue,scruff*.838);
    const shadow=1-.137*temple-.159*chin-.187*eye*frontal-.138*(1-frontal);
    const warm=bell(abs,.018,.013)*bell(y,.085,.014)+.62*eye;
    const dye=color.map((v,k)=>v*shadow*(1+warm*[.035,-.039,-.023][k]));
    return {p:[x,y,z],tint:dye,uv:[scruff,slim?1:0]}
  },faceSkin)
}
function ear(m,base,s,high,f,style){
  // Helix, rim and concha. Tilt the upper ear toward the nape.
  const layers=high?[[1,-.001,.71],[.943,.0086,1.012],[.87,.0113,1.146],
    [.739,.0063,.752],[.532,.0084,.938],[.339,.004,.573],[.045,.003,.622]]:
    [[1,.001,.71],[.829,.01,1],[.129,.004,.61]];
  const blush=tone(base,0xbf604b,.279),x=.0766*f.width(.11);
  surface(m,layers.length,high?16:8,(i,a)=>{
    const [r,offset,t]=layers[i],k=Math.cos(a),j=s*Math.sin(a);
    const lobe=bell(k,-.892,.21),tragus=bell(k,-.19,.39)*Math.max(0,j);
    const z=.003+.0174*r*j*(1+.129*k)-.0053*k-.00193*lobe-.005*tragus;
    const out=x+offset+.0048*k-.226*z+.0022*lobe+.0049*tragus;
    const y=.108+.0312*r*k+.0014*j+.001*bell(j,.811,.22);
    return {p:[s*out,y,z],tint:shade(blush,t*(.921+.129*tragus+.07*k))}
  },skin);
  if(high&&[1,4,10,19].includes(style))m.oval(s*(x+.006),.086,.007,.0035,.0035,.0035,0xe8d9ba,7,4,metal)
}
function gaze(m,s,base,hue,style,f,high){
  const {point,spacing,eyeY,opening,brow,tilt}=f;
  const half=.01475+.00115*Math.sin(style+.25);
  const rise=s*.00079*Math.cos(style*2.075);
  const count=high?12:6;
  const iris=irises[[1,2,3,0,4,5,3,1,0,2,4,1,0,3,3,1,3,0,5,4,2,1,2,3][style]];
  const pos=t=>{
    const x=spacing+(t*2-1)*half,w=Math.sin(t*PI)**.776;
    const y=eyeY+rise+tilt*(t-.5)+.00064*Math.sin(2.1*PI*t);
    const upper=w*opening*(.57-.155*t),lower=-w*opening*(.291+.048*t);
    return {x,y,upper,lower,w}
  };
  ribbon(m,count,3,(t,k)=>{
    const {x,y,upper,lower,w}=pos(t);
    const offset=[lower,0,upper][k];
    const p=point(s*x,y+offset,.0018+.0049*w+(k===1?.00155:0));
    const uv=[s*(x-spacing)/.00582,(y+offset-eyeY-rise)/.00582];
    return {p,n:[s*(.12+(t-.5)*1.46),.27*(k-1),1],color:iris,uv}
  },eye);
  const ink=tone(hue,0x241c19,.66);
  for(const side of [-1,1]){
    ribbon(m,count,3,(t,k)=>{
      const {x,y,upper,lower,w}=pos(t);
      const edge=side>0?upper:lower;
      const line=side>0?.00116:.00086;
      const v=edge+side*[0,line,line+.00164][k]*w;
      const d=.0021+.00504*w-[0,0,.0033][k]*w;
      const color=k===2?shade(base,side>0?.843:1.064):side===1?ink:tone(base,0x943f39,.438);
      return {p:point(x*s,y+v,d),n:[s*(.21+.7*(t-.5)),-side*(.11+.41*(k%2)),1],
        color,uv:[side,v/.00582]}
    },lash)
  }
  if(high)ribbon(m,count,2,(t,k)=>{
    const {x,y,upper,w}=pos(t);
    const h=upper+.00225+(.00191+.0013*k)*w;
    return {p:point(x*s,y+h,.00286*w),n:[s*.31,.39,1],color:shade(base,k?.97:.693)}
  },skin);
  // A brow widens toward the bridge and feathers out toward the temple.
  const dark=tone(hue,0x322116,.288);
  ribbon(m,count,3,(t,k)=>{
    const x=.0126+.044*t,r=Math.sin((.088+t*.912)*PI)**.57;
    const y=eyeY+.011+brow+rise+.0049*r-.00188*t+.00182*Math.sin(style+t*4.9)+.00083*s*(t-.5);
    const h=r*(.00377-.00201*t)*(longHair(style)?.839:1);
    const color=tone(dark,base,k===1?.119:.338);
    return {p:point(x*s,y+h*(k-1),.0014+(k===1?.00186:0)),n:[s*x*11,.027,1],color}
  },fold)
}
function mouth(m,base,f,high){
  const {point,mouth,mouthY}=f;
  const lips=tone(base,0xaf4446,.262),outline=shade(base,.306);
  const contour=[
    [-.0064,.0009,.966],[-.0033,.0034,1.092],[-.00078,.0023,.683],
    [0,.00245,.246],[.00069,.0024,.56],[.0036,.00321,.812],[.00574,.001,.886]
  ];
  ribbon(m,high?17:8,contour.length,(t,k)=>{
    const q=t*2-1,x=q*mouth,r=Math.max(0,1-q*q);
    const [h,b,light]=contour[k],bow=bell(Math.abs(x),.007,.0043);
    const y=mouthY+.00036*q*q+.00041*q+.00063*bow-.00026*bell(x,0,.003);
    const f1=h<0?1:.81+.42*bow;
    const color=k===3?outline:shade(lips,light);
    return {p:point(x,y+h*r*f.lip*f1,.00108+b*r),n:[x*13,[.61,.19,-.21,0,.17,-.29,-.11][k],1],color}
  },lip)
}
function neck(m,base,f,high){
  const size=f.width(.069);
  const lines=[[-.068,.076,.074,-.014,.56],[-.022,.061,.06,-.011,.72],
    [.009,.055,.056,-.009,.942],[.031,.052,.054,-.008,.86],
    [.058,.051,.051,-.005,.873],[.085,.052,.049,-.004,.844]];
  surface(m,lines.length,high?15:9,(i,u)=>{
    const [y,a,b,z,ao]=lines[i],ridge=bell(Math.cos(u),.627-.071*i,.193);
    return {p:[size*(a+.0019*ridge)*Math.sin(u),y,z+(b+.0016*ridge)*Math.cos(u)],
      tint:shade(base,ao*(.96+.063*ridge))}
  },skin)
}
function glasses(m,high){
  const count=high?17:10,black=0x2b2826;
  for(const s of sides){
    const rim=[];
    const at=(t,r=1)=>{
      const u=Math.cos(t),v=Math.sin(t);
      const x=.034+.0298*r*Math.sign(u)*Math.abs(u)**.826;
      const y=.121+.0206*r*Math.sign(v)*Math.abs(v)**.825+.0022*u;
      return [s*x,y,.1209-.0164*(x/.065)**2-.0026*r]
    };
    for(let i=0;i<count;i++){
      const a=at(i/count*TAU),b=at((i+1)/count*TAU);
      const start=m.tile.length;
      for(const p of [a,b,at(0,0)])m.v(p,unit([p[0]*8,(p[1]-.121)*12.6,1]),rgb(0x293030),0,0,-7);
      m.idx.push(start,start+1,start+2);rim.push(a)
    }
    rim.push(rim[0]);
    cord(m,rim,.0018,black,rubber,4);
    cord(m,[[s*.062,.132,.102],[s*.074,.132,.092],[s*.084,.13,.012],[s*.082,.115,-.004]],.00281,black,rubber,5)
  }
  cord(m,[[-.011,.124,.119],[0,.129,.12],[.011,.124,.119]],.00224,black,rubber,5)
}
const forms=type.map((_,style)=>shapeFor(style));
export function faceAnchors(style){
  const {nose,wing,mouthY,eyeY}=forms[style];
  return [nose,wing,mouthY,eyeY]
}
export function portrait(m,base,hue,hat,style,ride,high){
  const f=forms[style];
  neck(m,base,f,high);
  face(m,base,hue,style,high,f);
  for(const s of sides){
    ear(m,base,s,high,f,style);
    gaze(m,s,base,hue,style,f,high);
  }
  mouth(m,base,f,high);
  haircut(m,hue,style,ride,high,longHair(style),base);
  headwear(m,hat,style,ride,high);
  if(ride||style%4===0)glasses(m,high)
}
