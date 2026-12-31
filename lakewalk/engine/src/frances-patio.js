import {patio,westEdge} from './frances-site.js';
import {shade} from './mesh.js';
import {ENAMEL,BRONZE} from './landmark-surfaces.js';

const pipe=0x8b8c85,wine=0x8d2027,seat=0x292a2c,tin=0xa59d8b;
function parasol(m,y,open){
  m.cyl(0,y+1.64,0,.022,1.95,pipe,6,.024,BRONZE,false);
  const color=open?0xb72a32:0x9d242f;
  const vertex=(i,r,h)=>[r*Math.cos(i*Math.PI*.25+.19),y+h,r*Math.sin(i*Math.PI*.25+.19)];
  for(let i=0;i<8;i++){
    const a=vertex(i,.037,2.661),b=vertex(i+1,.037,2.661);
    if(open){
      const u=vertex(i,1.149,2.237),v=vertex(i+1,1.149,2.237);
      m.quad(a,u,v,b,shade(color,i%2?.963:1.069),ENAMEL);
      m.tri(u,[u[0],u[1]-.082,u[2]],v,0x81212a,ENAMEL)
    }else{
      const n=i+1,r=(i%2?.189:.146);
      m.quad(a,vertex(i,r,2.187),vertex(n,.335-r,2.187),b,shade(color,i%2?.75:1),ENAMEL);
      m.quad(vertex(i,r,2.187),vertex(i,.075,1.593),vertex(n,.075,1.593),vertex(n,.335-r,2.187),color,ENAMEL)
    }
  }
  m.cyl(0,y+2.68,0,.042,.074,seat,6,.029,ENAMEL)
}
function table(m,w,z,i){
  const x=westEdge(z)+patio.width*.54,y=w.floor(x,z);
  m.at(x,y,z,patio.angle+(i-2)*.115);
  m.cyl(0,.39,0,.061,.839,seat,6,.046,ENAMEL,false);
  m.cyl(0,.06,0,.28,.053,seat,8,.189,ENAMEL,false);
  m.cyl(0,.768,0,.466,.061,seat,12,.466,ENAMEL);
  m.cyl(0,.803,0,.453,.016,tin,12,.455,BRONZE);
  if(i===0||i===3)parasol(m,0,i===0);
  for(const side of [-1,1]){
    const a=side*(.809+i*.018);
    m.box(0,.464,a,.41,.055,.419,seat,ENAMEL);
    m.box(0,.78,a+side*.206,.41,.209,.043,seat,ENAMEL);
    for(const dx of [-.179,.179])for(const dz of [-1,1]){
      const end=side===dz?.777:.46;
      m.quad([dx-.017,-.039,a+dz*.227],[dx+.017,-.039,a+dz*.227],[dx+.017,end,a+dz*.189],[dx-.017,end,a+dz*.189],pipe,BRONZE)
    }
  }
}
export function grittyPatio(m,w,lod){
  if(lod)return;
  const {start,end,width,tables}=patio;
  const post=(z,d=0)=>{
    const x=westEdge(z)+d;
    return [x,w.floor(x,z),z]
  };
  const fence=(a,b)=>{
    const top=p=>[p[0],p[1]+.813,p[2]];
    const low=p=>[p[0],p[1]+.132,p[2]];
    m.quad(low(a),low(b),top(b),top(a),wine,ENAMEL);
    m.tube(top(a),top(b),.021,.021,pipe,4,BRONZE);
    for(const p of [a,b]){
      const [x,y,z]=p;
      m.box(x,y+.46,z,.054,.98,.054,pipe,BRONZE);
      m.cyl(x,y+.041,z,.156,.08,seat,6,.11,ENAMEL,false)
    }
  };
  m.at();
  for(let i=0;i<7;i++)fence(post(start+i*2+.038),post(start+i*2+1.963));
  for(const z of [start,end])fence(post(z,.051),post(z,width-.025));
  tables.forEach((z,i)=>table(m,w,z,i));
  m.at()
}
