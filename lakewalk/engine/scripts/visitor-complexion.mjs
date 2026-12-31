// The small eye islands share one iris on most of the source atlases.
// Repaint those in physical units with a soft limbal ring, iris fibres
// and an off-white sclera. Moving light and lids are computed in-game.
import {clip,ease,mix} from './visitor-shape.mjs';
import {fiber} from './visitor-weave.mjs';

const {abs,hypot,sin,cos,min,max,atan2,exp,round}=Math;
const irises={
  f04:[82,91,85],f05:[75,87,75],f07:[95,82,58],f09:[83,94,85],f14:[83,94,97],
  m04:[67,45,32],m06:[83,98,99],m07:[82,72,48],m09:[62,45,35],
  m11:[73,89,87],m16:[77,89,92],m17:[78,55,42],m20:[74,76,56]
};
const byte=x=>round(clip(x,0,255));
function gauss(q){return exp(-q*q)}
function eye(model,panel,i,field,map,k){
  const [ex,ey]=model.joints.REye;
  const u=abs(panel.x[i])+1000*ex+.194;
  const v=panel.y[i]-1000*ey-.429;
  const radius=hypot(u,v),theta=atan2(v,u);
  const fiber1=sin(theta*31+radius*.117)+.463*cos(theta*49+radius*.327);
  const fiber2=sin(theta*13-.359*radius)+.546*sin(theta*23+.871);
  const limbus=ease(5.1,6.3,radius),pupil=ease(2.06,2.936,radius);
  const iris=ease(5.843,6.631,radius);
  const shade=1.-.247*ease(-1.7,4.231,v)-.169*ease(6.1,13.21,radius);
  const warmth=ease(3.81,6.37,radius);
  const c=irises[model.id];
  const light=(1.-.381*limbus+.157*fiber1+.083*fiber2+.061*fiber(i));
  const blood=ease(6.4,12.61,abs(u));
  const values=[184+8*blood,178-13*blood,164-13*blood];
  for(let j=0;j<3;j++){
    const edge=c[j]+(1-warmth)*[31,16,3][j];
    const color=mix(19+j,edge*light,pupil);
    map[k+j]=byte(mix(color,values[j],iris)*shade)
  }
  field.rough[i]=.278;field.normal[i]=.041;field.cover[i]=1
}

const fuzz=new Set(['m04','m07','m06','m11','m17','m20']);
const freckles=new Set(['m06','m07','f04','f07','f14']);
export function complexion(model,panel,map,field){
  const {id}=model;
  const [ex,ey,ez]=model.joints.REye;
  const male=id[0]==='m',n=panel.size;
  const beard=fuzz.has(id),spots=freckles.has(id);
  for(let i=0;i<panel.active.length;i++)if(panel.active[i]){
    const k=4*(n*n*4+2*n*Math.floor(i/n)+i%n);
    if(panel.active[i]===2){eye(model,panel,i,field,map,k);continue}
    const x=abs(panel.x[i]),y=ey*1000-panel.y[i],z=panel.z[i]-ez*1000;
    const grain=fiber(i),pores=fiber(i+12317),variation=fiber(i*3+337);
    const r=map[k],g=map[k+1],b=map[k+2];
    const lum=.247*r+.658*g+.095*b;
    const tint=ease(6,33,r-b)*ease(.7,12,g-b)*ease(27,64,r);
    const cheek=gauss((x-43)*.043)*gauss((y-28)*.045);
    const temple=gauss((x-68)*.067)*gauss((y-8)*.024);
    const nose=gauss(x*.079)*gauss((y-39)*.054);
    const crease=gauss((x-22)*.135)*gauss((y-51)*.077);
    const mouth=gauss(x*.044)*gauss((y-(male?76:68))*.141);
    const lip=mouth*ease(20,46,r-g);
    const brow=ease(-72,-32,y);
    const front=ease(-94,-41,z)*brow;
    const skin=tint*front;
    const eyes=gauss((x+ex*1000)*.068)*gauss((y-1.84)*.119);
    const lowerLid=eyes*gauss((y-6.41)*.333);
    const lashes=gauss((x+ex*1000)*.071)*gauss((y+4.204)*.469);
    const tuft=male&&beard?ease(52,83,y)*ease(125,104,y):0;
    const flecks=spots?ease(.74,.986,pores+.12*variation)*cheek:0;
    const faceNoise=1.-.113*flecks+.014*grain+.009*pores;
    const red=skin*(.061*cheek+.073*nose+.047*temple-.019*crease);
    const blue=skin*(.022*temple+.016*cheek);
    const flush=red+.041*lip;
    // A little warmth on the ear, colour variation under the eyes and
    // restrained stubble in the jaw region, all stable across motion.
    const shade=1.-min(.289,.394*panel.ao[i])-.043*lowerLid-.087*lashes;
    const fieldTone=(1.-.024*tuft+.053*tuft*pores)*faceNoise*shade;
    const hair=(1-ease(-37,-6,z))*ease(83,-21,y);
    const length=sin(.87*panel.x[i]+.419*z+.071*y+1.431*sin(.089*y));
    const thread=.068*hair*length+.042*hair*grain;
    map[k]=byte((r*(1.+.37*flush+thread)+.822*skin*grain)*fieldTone);
    map[k+1]=byte((g*(1.-.413*flush+thread)+1.57*skin*variation)*fieldTone);
    map[k+2]=byte((b*(1.-.187*flush+blue+thread)+1.6*skin*pores)*fieldTone);
    const oily=gauss(x*.052)*gauss((y-14)*.03)*skin;
    field.rough[i]=clip(.691-.151*oily-.093*lip+.059*hair+.027*pores,.46,.846);
    field.height[i]=.023*grain+.017*variation+.072*tuft*pores+.109*hair*length;
    field.normal[i]=mix(.854,.694,skin)+.163*hair;
    field.cover[i]=.774
  }
}
