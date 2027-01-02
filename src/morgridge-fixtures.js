import {drawGear} from './venue-gear.js';
import {furnishPeople} from './morgridge-people.js';
import {rows,plants,well,plan} from './morgridge-plan.js';

const oak=0xd9b578,steel=0x505158,ivory=0xe8e4d8;
const sign=(b,x,z,yaw,text,sub,w=2.25)=>b.sign(x,2.98,z,w,.54,yaw,{text,sub,px:108,bg:'#352d27',fg:'#fbf6ed'});

function desks(b){
  for(const {u,v,level,turn,n} of rows){
    b.in('floor'+level,level);
    const a=turn*Math.PI/180;
    function part(p,x,y,z,w,h,d,sides){
      b.box(p,u+x*Math.cos(a)-z*Math.sin(a),y,v+x*Math.sin(a)+z*Math.cos(a),w,h,d,{turn,sides})
    }
    part(oak,0,.74,-.24,n*.69,.065,.55);
    part(steel,0,.53,-.39,n*.69-.1,.37,.04,'ns');
    for(const x of [-1,1])part(steel,x*(n*.345-.21),.36,-.25,.07,.72,.42);
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*.69;
      part(steel,x,.46,.24,.48,.08,.45,'news+');
      part(steel,x,.73,.46,.48,.47,.055,'news+');
      part(steel,x,.21,.24,.07,.42,.07,'news')
    }
  }
}

function balustrade(b,p,q,y,h=1.07){
  const l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=[(q[0]-p[0])/l,0,(q[1]-p[1])/l];
  for(const k of [1,-1]){
    const [x,z]=k>0?p:q;
    b.face('battens',null,[x-a[2]*k*.04,y-.32,z+a[0]*k*.04],a.map(t=>t*k),[0,1,0],
      Array.from({length:Math.ceil(l)+1},(_,i)=>i*l/Math.ceil(l)),[0,.32,h+.3])
  }
}
function atrium(b){
  for(const {zone,path,level} of plan.rails){
    if(path.length===2)balustrade(b.in(zone,level),...path,0)
  }
  // Warm screen returns on both sides of the rising flights.
  for(const s of plan.stairs)for(const {a,b:q,y0,y1} of s.runs){
    b.at(s.zone);
    const x=q[0]-a[0],z=q[1]-a[1],l=Math.hypot(x,z),turn=Math.atan2(z,x)*180/Math.PI;
    const tilt=Math.atan2(y1-y0,l)*180/Math.PI;
    for(const d of [-1.29,1.29]){
      b.box(null,a[0]+x*.5-d*z/l,(y0+y1)*.5+.41,a[1]+z*.5+d*x/l,
        Math.hypot(l,y1-y0),1.13,.068,{turn,tilt,mat:'battens',sides:'ns+'})
    }
  }
  // The glazed roof has a triangular space frame over the central void.
  b.in('floor7',7);
  b.sheet('glass',0xc6dbe9,{poly:well,y:5.35,step:2},false);
  for(let i=0;i<=6;i++){
    const x=16+i*19/6;
    b.rod(ivory,[x,5.18,23],[x,5.18,42],.067);
    b.rod(ivory,[16,5.18,x+7],[35,5.18,x+7],.067);
    if(i<6)for(let j=0;j<6;j++){
      const z=23+j*19/6;
      b.rod(ivory,[x,5.2,z],[x+19/6,5.2,z+19/6],.049)
    }
  }
}

export function furnish(b){
  furnishPeople(b);desks(b);atrium(b);
  drawGear(b,plants);
  b.in('floor0');
  b.box(ivory,24,.33,30.8,12,.66,1.5);
  sign(b,8,19.13,180,'B2550','Classroom');
  sign(b,29,19.13,180,'B2556','Classroom');
  sign(b,36,33.87,0,'B2590','Classroom');
  b.in('floor1',1);
  sign(b,3,72.87,0,'1524','Classroom');
  sign(b,22,72.87,0,'1524','Classroom');
  sign(b,8,31.84,170,'1570   Hello World Auditorium','Morgridge Hall',3.7);
  b.box(steel,12,3.3,6.08,14,.05,.12,{turn:-35});
  b.box(0xd5e3ea,12,2.75,6.35,14,4.4,.12,{turn:-35});
  b.box(null,23,.55,42,8,1.1,1.1,{turn:-55,mat:'slats'});
  b.box(ivory,23,1.12,42,8.1,.08,1.2,{turn:-55});
  b.box(oak,23,3.26,42,8.4,.54,1.4,{turn:-55});
  b.sign(23.59,3.26,42.4,3,.5,125,{text:'GROUND TRUTH',sub:'WISCONSIN UNION CAFÉ',px:160,bg:'#c69468',fg:'#17334b'});
  b.in('floor2',2);
  sign(b,8,22.13,180,'Learning Center','Student support',3.6);
  b.in('floor7',7);
  sign(b,27,22.13,180,'WARF Centennial Seminar Hub','Floor 7',4);
  for(const u of [11,24])b.box(ivory,u,2.45,6.1,10,3.6,.15);
  b.in('terrace',7);
  for(const u of [5.2,14.8])for(let v=54;v<80;v+=6.25){
    b.box(steel,u,1.82,v,.16,3.64,.16);
    b.box(steel,u,3.65,v-2,.16,.22,6.3)
  }
  for(let i=0;i<20;i++)b.box(steel,10,3.84,50+i*1.5,11.6,.14,1.39);
  for(const [i,level] of plan.levels.entries()){
    b.in('floor'+i,i);
    for(const x of [18.5,20.5,22.5,24.5]){
      b.box(steel,x,1.29,49.84,1.75,2.58,.14);
      for(const k of [-1,1])b.box(0xb2b0a7,x+k*.388,1.23,49.75,.759,2.46,.08,{mat:'metal'})
    }
    sign(b,21.5,49.77,0,level.name+'    Elevators','Morgridge Hall')
  }
}
