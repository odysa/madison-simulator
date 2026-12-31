// Alumni Park and the outside of the old rotunda are both visible from
// the Lakeview windows. Keep these in the outdoor batch, out of the
// visitor's collisions and out of the interior light bake.
import {contains,bbox,random,TAU} from './geo.js';
import {shade} from './mesh.js';
import {origin,angle,floor,bow,shoulders} from './rathskeller-plan.js';

// The unused alpha channel of the outdoor contact map describes land
// cover to the east of the Union. Fill the surveyed walk polygons and
// their holes in plan view, so no strip has to sit on top of the terrain.
export function parkMask(data,w,h,scale,areas){
  const low=Math.ceil(96.25*scale);
  // The narrow seams between the independently mapped beds and walks
  // are stone edging, never slivers of grass a few centimetres across.
  for(let y=11*scale;y<72*scale;y++){
    for(let x=low;x<118*scale;x++)data[4*(y*w+x)+3]=0
  }
  const scan=(rings,value)=>{
    const [x,z,u,v]=bbox(rings[0]);
    if(u<71.35||x>135||v<10.1||z>=76)return;
    const first=Math.max(0,Math.ceil(z*scale-.5)),end=Math.min(h,Math.ceil(v*scale-.5));
    const cross=[];
    for(let j=first;j<end;j++){
      const y=(j+.5)/scale;
      cross.length=0;
      for(const p of rings){
        for(let i=0,k=p.length-2;i<p.length;k=i,i+=2){
          if((p[k+1]>y)===(p[i+1]>y))continue;
          cross.push(p[k]+(p[i]-p[k])*(y-p[k+1])/(p[i+1]-p[k+1]))
        }
      }
      cross.sort((a,b)=>a-b);
      for(let k=1;k<cross.length;k+=2){
        const a=Math.max(low,Math.ceil((cross[k-1]+25)*scale-.5));
        const b=Math.min(w,Math.ceil((cross[k]+25)*scale-.5));
        for(let i=a;i<b;i++)data[4*(j*w+i)+3]=value
      }
    }
  };
  for(const [k,rings] of areas)if(k===1)scan(rings,0);
  for(const [k,rings] of areas)if(k===0||k===5)scan(rings,k===5?126:255)
}

function planting(m,w,compact){
  const r=random(463957);
  const colors=[0xc5cb98,0xbfbf91,0xe0b57e,0xe1a970];
  for(const p of w.gardens||[]){
    const [l,top,a,b]=bbox(p);
    if(l<71.35||l>117.4||top>62||b<11.4)continue;
    const step=(l<92?.854:l<102?1.356:1.83)*(compact?1.268:1);
    for(let v=top;v<b&&v<67;v+=step)for(let u=l;u<a&&u<124;u+=step){
      const x=u+step*(.18+.638*r()),z=v+step*(.166+.683*r());
      if(!contains(p,x,z))continue;
      const y=w.altitude(x,z)-.169;
      const clump=Math.sin(x*.756+z*.548)+Math.cos(x*.233-z*.553);
      const golden=clump>.13;
      const H=.599+r()*.376+clump*.134,spin=r()*TAU;
      const color=colors[(golden?2:0)+Math.floor(2*r())];
      const tile=golden?74:40;
      const n=compact||x>100?1:2;
      for(let i=0;i<n;i++){
        const t=n===1?1.258+.552*r():spin+i*1.561;
        m.at(x,y,z,t);
        m.panel(0,H*.5,0,step*(1.235+.509*r()),H,shade(color,.921+.206*r()),tile)
      }
      if(x<94&&r()<.239){
        m.at(x-.076,y,z+.017,spin+.686);
        m.panel(0,.275,.141,.862,.555,clump>1.16?0xdb9978:0xac886c,clump>1.16?75:41)
      }
    }
  }
  m.at()
}

export function park(m,w,compact){
  planting(m,w,compact);
  for(const [kind,p] of w.walls||[]){
    if(kind!==0||p[0]<70||p[0]>141||p[1]>46)continue;
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],u=p[i],v=p[i+1];
      const len=Math.hypot(x-u,z-v);
      const a=w.altitude(x,z)+.486,b=w.altitude(u,v)+.486;
      const c=(x+u)*.5,d=(z+v)*.5;
      m.at(c,(a+b)*.5,d,Math.atan2(v-z,u-x));
      m.box(0,-.354,0,len+.042,.483,.418,0xb5a996,46,1.439,true);
      m.box(0,-.058,0,len+.028,.12,.493,0xdfd3bd,37,1.384,true)
    }
  }
  m.at()
}

// The main outdoor mesh deliberately omits this level to leave every
// window open. Reuse the exact interior chords for the external piers,
// limestone courses and projecting lip of the balcony.
export function balcony(m){
  const stone=0xcabda4,base=0xb4a58c,coping=0xe2d4ba;
  const points=Array.from({length:10},(_,j)=>{
    const a=(2*j-9)/9;
    return [bow.r*Math.sin(a),bow.z-bow.r*Math.cos(a)]
  });
  const path=[...shoulders.slice(0,2),...points,...shoulders.slice(4)];
  for(let j=1;j<path.length;j++){
    const [a,b]=path[j-1],[u,v]=path[j];
    const w=Math.hypot(u-a,v-b),light=j>=3&&j<=11;
    m.at(origin.x,floor,origin.z,angle);
    m.at(...m.point(.5*(a+u),0,.5*(b+v)),angle+Math.atan2(v-b,u-a));
    const course=(x,y,z,W,H,D,c)=>m.box(x,y,-z,W,H,D,c,46,1.284);
    if(light){
      const cheek=(w-1.27)*.5;
      for(const s of [-1,1]){
        course(s*(w-cheek)*.5,1.812,.049,cheek+.024,3.625,.088,stone);
        course(s*.652,1.876,.041,.054,2.283,.123,0x5d6452)
      }
      course(0,.302,.054,w+.031,.986,.183,base);
      course(0,.759,.075,w+.026,.105,.223,coping);
      course(0,3.202,.054,w+.035,.44,.149,stone)
    }else{
      course(0,1.691,.081,w+.045,3.744,.142,stone);
      course(0,.438,.151,w+.059,.068,.048,base);
      for(const y of [.965,1.532,2.121,2.703,3.243])
        m.panel(0,y,-.156,w,.016,0x837967)
    }
    course(0,.047,.136,w+.06,.093,.119,base);
    course(0,3.422,.113,w+.06,.158,.172,base);
    course(0,3.556,.179,w+.105,.164,.358,stone);
    course(0,3.666,.229,w+.12,.076,.457,base);
    course(0,3.884,.185,w+.133,.378,.421,coping);
    course(0,4.127,.266,w+.171,.127,.538,stone);
    course(0,4.241,.183,w+.122,.112,.37,coping)
  }
  m.at()
}
