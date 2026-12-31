import {Surface as S,bead,grain,mix,rim,strand,surface,tau,turn} from './snack-geometry.js';

const {sin,cos,abs,pow,sqrt,PI}=Math;
const power=(x,e)=>Math.sign(x)*pow(abs(x),e);

// Small, uneven rectangular ingredients with rounded edges. The irregular
// cross-section keeps a fry, an ice cube and a brownie distinct.
export function chunk(m,center,radii,color,id,sides=12,bend=.04,exponent=.35){
  bead(m,center,radii,color,id,sides,6,(p,x,y,z)=>{
    const f=1+bend*grain(x*2.37,y*2.61,z*1.14+center[0]);
    p[0]=center[0]+f*radii[0]*power(x,exponent);
    p[1]=center[1]+f*radii[1]*power(y,exponent);
    p[2]=center[2]+f*radii[2]*power(z,exponent);
    p[3]=(.912+.071*y)*f;
    return p
  })
}

export function herb(m,p,size,rotation,color=0x5d9226){
  m.place(p,rotation,()=>{
    const row=(u,v)=>{
      const t=2*u-1;
      const r=size*pow(Math.max(.001,sin(Math.PI*v)),.72);
      const x=t*r*.29;
      const y=size*(.088*sin(4*v)+.162*v*v+.084*abs(t)+.034*sin(7*v+t));
      return [x,y,size*(v-.21),.841+.132*v+.047*cos(t*7+v*2),t,v]
    };
    surface(m,6,4,color,S.leaf,row,false);
    const vein=[];
    for(let i=0;i<=5;i++){
      const q=row(.5,i*.18);vein.push([q[0],q[1]+.148,q[2],.31-.045*i])
    }
    strand(m,vein,0x99ad42,S.leaf,4)
  })
}

export function citrus(m,p,size,rotation,lemon=true){
  // Tapered half wheel. The cut side is angled towards the viewer.
  const skin=lemon?0xffc122:0x8caf27,flesh=lemon?0xffd976:0xd1d969;
  const r=size,split=lemon?8:7;
  m.place(p,rotation,()=>{
    const layer=(lo,hi,a,b,y,color)=>{
      surface(m,2,Math.ceil((b-a)*9),color,S.fruit,(u,v)=>{
        const t=mix(a,b,u),d=mix(hi,lo,v);
        return [r*d*cos(t),r*d*sin(t),y+.53*sin(t*3)*v,.94+.058*v]
      },false,true)
    };
    const a=-.062,b=Math.PI+.062;
    layer(.001,1,a,b,3.3,skin);
    layer(.001,.934,a,b,3.62,0xffedc3);
    for(let i=0;i<split;i++){
      const lo=mix(a,b,(i+.047)/split),hi=mix(a,b,(i+.951)/split);
      layer(.069,.883,lo,hi,4.22,flesh)
    }
    surface(m,3,27,skin,S.fruit,(u,v)=>{
      const t=mix(a,b,u),d=r*(.988+.02*sin(Math.PI*v));
      return [d*cos(t),d*sin(t),mix(-3.,3.54,v)]
    },false,true);
    surface(m,2,15,0xffe6a8,S.fruit,(u,v)=>[mix(-r,r,u),-1.025,mix(-3.,3.04,v)],false,true)
  })
}

export function strawberry(m,center,r=10,rotation=[0,0,0]){
  m.place(center,rotation,()=>{
    bead(m,[0,0,0],[r,1.13*r,r],0xe12821,S.fruit,16,10,(p,x,y,z)=>{
      p[0]*=1+.33*y;p[2]*=1+.33*y;p[3]=.941+.164*y;
      return p
    });
    for(let i=0;i<26;i++){
      const a=2.399*i,y=-.87+1.61*i/25,d=r*(1+.33*y)*sqrt(1-y*y);
      bead(m,[d*cos(a),r*1.13*y,d*sin(a)],[.372,.703,.371],0xffcf80,S.seed,4,3)
    }
    for(let i=0;i<4;i++)herb(m,[0,1.085*r,0],.621*r,[0,i*tau/4,.16],0x588b21)
  })
}

export function scoop(m,p,r,color,spots=0){
  // The small, torn terrace at the lower edge follows the entire scoop.
  const ice=(x,y,z)=>grain(x*4.3+7.9,y*4.181+p[0],z*4.351);
  bead(m,p,[r,.956*r,r],color,S.cream,28,17,(q,x,y,z,u)=>{
    const d=ice(x,y,z),lip=Math.exp(-((y+.415)**2)/.037);
    const a=tau*u;
    const f=1+.069*d+(.069+.049*sin(11*a)+.039*cos(19*a))*lip;
    q[0]=p[0]+x*r*f;q[2]=p[2]+z*r*f;
    q[1]+=.078*r*d+.047*r*sin(9*a)*lip;
    q[3]=.903+.086*y+.063*d;
    return q
  });
  // Broken folds collect where the scoop leaves the tub. Use one
  // continuous ribbon, with the larger torn pieces tucked into its edge.
  const lip=[[-.16,.93],[-.247,.992],[-.341,1.027],[-.394,1.056],
    [-.483,1.017],[-.516,.936],[-.575,.737]];
  surface(m,6,56,color,S.cream,(u,v,i)=>{
    const a=tau*u,[h,radius]=lip[i];
    const edge=sin(PI*v),ragged=grain(cos(a)*8.176,sin(a)*8.176,1.887*v+p[2]);
    const y=h+edge*(.126*ragged+.056*sin(13*a+1.94*v)+.049*cos(7*a));
    const d=radius+edge*(.074*ragged+.048*sin(19*a-.64*v)+.037*cos(11*a+.38));
    return [p[0]+r*d*cos(a),p[1]+r*y,p[2]+r*d*sin(a),.852+.099*ragged+.083*sin(tau*v)]
  },true,true);
  for(let i=0;i<5;i++){
    const a=tau*i/5+m.random(-.56,.49),d=r*m.random(.899,1.006),w=m.random(.052,.116)*r;
    bead(m,[p[0]+d*cos(a),p[1]-.463*r+m.random(-1.1,1.1),p[2]+d*sin(a)],
      [w,w*m.random(.782,1.216),w],color,S.cream,6,4)
  }
  for(let i=0;i<spots;i++){
    const a=i*2.399,y=m.random(-.568,.981),h=sqrt(1-y*y),x=h*cos(a),z=h*sin(a);
    const d=r*(.986+.054*ice(x,y,z)),w=m.random(.87,2.611);
    m.place([p[0]+x*d,p[1]+.963*y*d,p[2]+z*d],[a,i,a*.34],
      ()=>chunk(m,[0,0,0],[w,.61*w,.89*w],0x442116,S.chocolate,6))
  }
}

// Rolled paper edge and an overlapping kraft seam. The pattern follows
// the circumference in physical units, never screen-aligned.
export function cup(m,{bottom,r0,top,r1,tint=0xefe5cf,band=0xa41222}){
  const h=top-bottom,slope=(r1-r0)/h;
  const r=y=>r0+slope*(y-bottom);
  const profile=[[bottom,.1,.67],[bottom,r0-1.8,.72],[bottom+.6,r0-.21,.89],
    [bottom+1.73,r0+.09],[bottom+4,r(bottom+4)],[top-2.23,r1-.26],
    [top-.69,r1+.46],[top+.14,r1+.05],[top-.21,r1-1.09],
    [top-2.,r1-1.31,.959],[bottom+4.72,r0-.9,.416],[bottom+4.21,.11,.313]];
  turn(m,0,0,profile,tint,S.paper,44);
  rim(m,0,top-.613,0,r1+.31,1.49,0xfff4e2,S.paper,48,8);
  if(band){
    const z=top-6.2;
    turn(m,0,0,[[z-3.04,r(z-3.04)+.217],[z,r(z)+.217]],band,S.enamel,44);
    turn(m,0,0,[[z-5.28,r(z-5.28)+.223],[z-4.54,r(z-4.54)+.223]],band,S.enamel,44)
  }
  const a=2.328;
  strand(m,[[r0*cos(a),bottom+2.,r0*sin(a),.552],
    [r1*cos(a),top-1.31,r1*sin(a),.531]],0xd8c6aa,S.paper,5)
}
