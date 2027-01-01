import {ShaderMaterial,DoubleSide} from 'three';
import {tennisStand} from './rec-nielsen.js';

// Street-batch geometry. Meter-scale dimensions inferred from the RecWell
// south entrance photo and the 2024/26 field plans in tests/lakeshore-fields.md.
const black=0x262b32,rail=0x343c41,steel=0xa0a7a8,white=0xe5e6dd;

function mast(m,lod,{h,small,both}){
  const beam=h-.41,count=small?4:7,width=count*.8;
  m.cyl(0,(beam-.28)/2,0,.219,beam+.28,steel,lod===0?8:4,.101,0,false);
  if(lod!==2){
    m.cyl(0,.238,0,.337,.82,0xa5a299,6,.337);
    if(!lod){
      m.cyl(0,.697,0,.279,.13,0x7f888e,8);
      m.box(.239,1.68,0,.31,.74,.419,0x747e7f)
    }
  }
  m.box(0,beam,0,width,.173,.241,rail);
  if(lod===2){
    m.panel(0,beam-.13,.15,width,.337,0xc2c6c3);
    return
  }
  for(const side of both?[1,-1]:[1])for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*.8;
    if(!lod){
      m.tube([x,beam,0],[x,beam-.169,.41*side],.149,.348,steel,6);
      m.tube([x,beam-.169,.41*side],[x,beam-.194,.458*side],.348,.351,rail,6)
    }
    const p=(u,v)=>[x+u,beam-(lod?.106:.196)+v,(lod?.127:.457)*side+v*.418*side];
    m.quad(p(-.229,-.212),p(.229,-.212),p(.229,.212),p(-.229,.212),white)
  }
}

// Use a continuous top rail on the measured grade. Double-sided ribbons
// keep the very long fence runs light even when both fields are visible.
function boundary(m,w,o,lod,wire){
  const {length,height:h,end}=o.detail,n=Math.ceil(length/(lod===2?6.25:3.19));
  const c=Math.cos(o.a),s=Math.sin(o.a),grade=x=>w.altitude(o.x+x*c,o.z+x*s)-o.y;
  const step=length/n,screen=o.detail.finish==='wind',picket=o.detail.finish==='iron';
  const curtain=o.detail.finish==='tennis',cloth=curtain?h-.219:screen?1.985:0;
  if(wire)wire.at(o.x,o.y,o.z,o.a);
  let y=grade(-length/2);
  for(let i=0;i<n;i++){
    const a=i*step-length/2,b=a+step,Y=grade(b);
    const post=(x,z)=>{
      const top=z+h+.05,bottom=z-.163;
      m.quad([x-.049,bottom,0],[x+.049,bottom,0],[x+.049,top,0],[x-.049,top,0],rail);
      if(!lod)m.quad([x,bottom,.049],[x,bottom,-.049],[x,top,-.049],[x,top,.049],black)
    };
    post(a,y);
    if(end&&i===n-1)post(b,Y);
    const bar=(lo,hi,color)=>m.quad([a,y+lo,-.014],[b,Y+lo,-.014],[b,Y+hi,-.014],[a,y+hi,-.014],color);
    bar(h-.076,h,rail);
    if(o.detail.wall){
      bar(-.33,.365,0x938e7e);
      if(!lod)bar(.365,.412,0xb8af9c)
    }
    if(lod!==2){
      if(h>5)bar(2.22,2.297,rail);
      if(!o.detail.wall)bar(.11,.162,rail)
    }
    if(cloth){
      m.quad([a,y+.13,.027],[b,Y+.13,.027],[b,Y+cloth,.027],[a,y+cloth,.027],
        curtain?(i%2?0x202531:0x232934):i%2?0x333a3b:0x353c40);
      if(!lod)bar(cloth-.061,cloth+.009,black)
    }
    if(wire){
      const bottom=cloth||(o.detail.wall?.412:.162),top=h-.076;
      // Anchor UVs to the run so separate 52 m street tiles meet.
      const u=o.x*c+o.z*s+a;
      wire.quad([a,y+bottom,.009],[b,Y+bottom,.009],[b,Y+top,.009],[a,y+top,.009],
        rail,picket?-1:0,step,top-bottom,u,bottom)
    }
    y=Y
  }
}

// Render the open diamonds in the nearest street tiles only. Integrate
// the wire coverage across a screen pixel before it becomes subpixel.
// The unlit mesh needs no image, sampler, animation or solid shadow.
export function fieldWire(batch){
  return batch.mesh(new ShaderMaterial({
    userData:{fieldWire:true},
    side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute float tile;
      varying vec2 grid;
      varying float fade;
      varying vec2 radius;
      void main(){
        float d=distance(position,cameraPosition);
        if(tile<0.){
          // Vertical iron bars. Hold coverage as they approach pixel size.
          grid=vec2(uv.x*7.,0.);
          radius=vec2(.092,0.);
          fade=1.-smoothstep(32.,76.,d);
        }else if(tile>0.){
          grid=uv*tile;
          radius=vec2(tile>15. ? .034 : .023);
          fade=1.-smoothstep(29.,65.,d);
        }else{
          grid=vec2(uv.x+uv.y,uv.x-uv.y)*12.5;
          radius=vec2(.028);
          fade=1.-smoothstep(18.,47.,d);
        }
        gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.));
      }`,
    fragmentShader:`
      varying vec2 grid;
      varying float fade;
      varying vec2 radius;
      void main(){
        vec2 w=max(fwidth(grid),vec2(.001));
        vec2 edge=abs(fract(grid+.5)-.5);
        vec2 line=clamp(.5+(radius-edge)/w,vec2(0.),min(vec2(1.),2.*radius/w));
        line=mix(line,2.*radius,smoothstep(.48,1.,w));
        gl_FragColor=vec4(.115,.142,.151,(1.-(1.-line.x)*(1.-line.y))*fade);
      }`
  }),false)
}

function goal(m,lod,{full}){
  if(lod===2)return;
  const u=full?3.66:1.922,h=full?2.44:1.84,z=full?.862:.57;
  const bar=(p,q)=>m.tube(p,q,.051,.051,white,lod===0?5:3);
  for(const x of [-u,u]){
    bar([x,-.138,z],[x,h,z]);
    bar([x,h,z],[x,.016,-z]);
    if(!lod)bar([x,.048,z],[x,.048,-z])
  }
  bar([-u-.02,h-.028,z],[u+.02,h-.028,z]);
  if(!lod)bar([-u-.02,.043,-z],[u+.02,.043,-z])
}

function board(m,lod){
  for(const x of [-.93,.93]){
    if(lod)m.panel(x,2.18,0,.148,4.94,rail);
    else m.box(x,2.18,0,.148,4.94,.148,rail)
  }
  if(lod===2){m.panel(0,3.8,.089,2.56,1.404,black);return}
  m.box(0,3.8,.089,2.56,1.404,.23,black);
  m.panel(0,4.35,.211,2.39,.19,0x853b33);
  if(!lod)for(const x of [-.853,0,.853])m.panel(x,3.716,.214,.697,.602,0x15191d)
}

function conductor(m,lod){
  const red=0x992523;
  m.box(0,.025,-.58,2.57,.42,3.81,0xada896,0,0,true);
  m.box(0,5.41,0,2.57,.26,2.34,rail);
  m.box(0,2.728,0,2.369,5.19,2.119,red,0,0,true);
  if(lod<2){
    // The north side has a small pale door under the steel ladder.
    m.box(0,1.253,-1.081,.897,2.11,.075,0xb5ada0)
  }
  for(const x of [-1.14,1.14]){
    m.box(x,6.53,0,.065,.069,2.2,steel);
    for(const z of [-.997,.997])m.box(x,6,z,.069,1.083,.069,steel)
  }
  m.box(0,6.53,1.05,2.295,.065,.063,steel);
  if(lod===2)return;
  for(const x of [-.43,.43])
    m.tube([x,.221,-2.33],[x,6.53,-1.055],.05,.05,steel,5);
  for(let i=1;i<=17;i++){
    const y=i*.302;
    m.panel(0,y+.219,-2.33+y*.202,.835,.068,steel)
  }
  if(!lod){
    m.box(0,6.04,1.05,2.295,.054,.064,steel);
    for(const s of [-1,1]){
      m.box(1.14*s,6.04,0,.054,.054,2.12,steel);
      m.box(.8*s,6.53,-1.002,.743,.065,.068,steel)
    }
  }
}

// The original March 2026 photo shows the full name on the curved
// south-facing header. Solid strokes share the existing street material.
function inscription(m,curve){
  const letters={
    A:'002840 1333',B:'00083847453404 3443413000',C:'381807011040',
    D:'00082846422000',E:'48080040 0434',F:'480800 0434',I:'2820',
    L:'080040',M:'0008244840',N:'00084048',O:'103041473818070110',
    R:'00083847453404 2440',S:'481807052443413000',T:'0848 2820',U:'080110304148',
    Y:'082448 2420'
  };
  const label='BRUCE FAMILY RECREATION FIELDS';
  for(let i=0;i<label.length;i++){
    const x=(i-(label.length-1)/2)*.146;
    for(const s of letters[label[i]]?.split(' ')??[]){
      const pt=(k,u,v)=>{
        const a=x+(s[k]-2)*.024+u;
        return [a,curve(a)+(s[k+1]-4)*.023+v,.094]
      };
      for(let j=2;j<s.length;j+=2){
        const a=s[j]-s[j-2],b=s[j+1]-s[j-1],f=.014/Math.hypot(a,b);
        const u=b*f,v=-a*f;
        m.quad(pt(j-2,u,v),pt(j,u,v),pt(j,-u,-v),pt(j-2,-u,-v),white)
      }
    }
  }
}

function entrance(m,lod){
  const stone=0xd1bb94;
  for(const s of [-1,1]){
    const x=2.56*s;
    m.box(x,1.36,0,.884,3.18,.86,stone,0,0,true);
    m.box(x,1.47,0,.921,1.395,.917,[.894,1.136,1.193],7,2.19);
    m.box(x,2.916,0,1.015,.117,.978,stone);
    m.box(x,3.255,0,.113,.643,.133,black);
    if(lod<2){
      m.box(x,.76,0,.962,.117,.95,stone);
      m.box(x,2.175,0,.962,.086,.95,stone);
      for(const y of [1.206,1.704])m.box(x,y,0,.944,.055,.94,0x744336);
      if(s<0)m.box(x,1.32,.472,.354,.384,.05,black);
      // Gate leaves folded back along the inside of the clear walk.
      const lane=2.032*s;
      for(const y of [.166,1.84])m.box(lane,y,-.932,.06,.067,2.022,black);
      const bars=lod?6:12;
      for(let j=0;j<=bars;j++)m.box(lane,1.002,-j*1.896/bars,.049,1.764,.033,black)
    }
  }
  const curve=x=>4.034-.109*x*x;
  const n=lod===2?6:14;
  for(let i=0;i<n;i++){
    const a=-2.555+5.11*i/n,b=a+5.11/n;
    const left=y=>[a,curve(a)+y,.052],right=y=>[b,curve(b)+y,.052];
    m.quad(left(-.203),right(-.203),right(.203),left(.203),rail);
    if(lod<2)m.quad(left(.203),right(.203),[b,curve(b)+.203,-.06],[a,curve(a)+.203,-.06],black)
  }
  if(!lod)inscription(m,curve)
}

export function fieldFixture(m,w,o,lod,wire){
  switch(o.model){
    case 'nielsen':return tennisStand(m,o,lod);
    case 'light':return mast(m,lod,o.detail);
    case 'rail':return boundary(m,w,o,lod,wire);
    case 'gate':return entrance(m,lod);
    case 'stand':return conductor(m,lod);
    case 'board':return board(m,lod);
    case 'goal':return goal(m,lod,o.detail)
  }
}
