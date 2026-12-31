// Union South. Height breaks from 3DEP roof points. Each floor traces a
// different part of the curve around the plaza. All dimensions are metres.
import {GLASS,ENAMEL,IRON_SASH,LOUVRES,PAVING} from './landmark-surfaces.js';

const stone=0xe6dcc8,bronze=0x463a34,zinc=0x878784;
const third=[
  -715.46,535.46,-703.17,535.71,-691.63,536.92,-680.09,538.44,-670.57,540.64,
  -660.12,543.48,-648.65,547.63,-631.22,555.33,-631.79,558.72,-626.62,561.25,
  -626.44,562.35,-615.52,567.45,-615.69,600.37,-616.14,630.25,-633.77,630.13,
  -634.35,612.34,-635.64,602.74,-638.65,593.54,-642.48,587.57,-649.85,580.32,
  -659.47,574.89,-668.97,571.39,-684.82,566.41,-697.71,564.47,-709.67,563.51,
  -709.62,556.66,-715.19,556.63
];
const hotel=[
  -697.11,540.72,-685.88,541.96,-675.56,544.05,-665.58,547.85,-655.88,551.33,
  -646.65,556.78,-638.38,563.22,-631.22,571.61,-625.65,580.18,-621.28,589.37,
  -618.27,599.39,-616.98,609.85,-616.68,619.51,-634.17,619.29,-634.78,606.97,
  -637.72,595.59,-642.55,586.76,-649.32,579.39,-658.01,573.67,-666.79,569.37,
  -679.84,564.68,-696.73,561.15
];
const crown=[
  -639.79,585.44,-633.81,581.72,-625.61,578.88,-622.16,585.74,-619.47,593.21,
  -617.48,602.63,-616.73,612.86,-616.77,619.36,-630.84,619.17,-631.45,608.39,
  -633.14,600.33,-636.27,591.76
];

export function facade(m,p,k,y){
  const n=k*2,j=(n+2)%p.length,x=p[j],z=p[j+1],dx=p[n]-x,dz=p[n+1]-z;
  m.at(x,y,z,Math.atan2(dz,dx));
  return Math.hypot(dx,dz)
}

function slab(m,p,y,base,h,level,lod){
  m.at();
  m.flat([p],y+h,0xc8bdb0,10,5);
  const main=level===0,windows=level<2;
  const co=main?stone:level===1?zinc:0xa9a7a3;
  for(let i=0;i<p.length/2;i++){
    const span=facade(m,p,i,y),x=span*.5;
    const count=Math.max(1,Math.round(span/(main?3.76:4.154)));
    const side=main?(i>=10&&i<=14):i>=8&&i<=12;
    if(lod===2){
      if(windows&&span>3.24)m.panel(x,(h+base)/2,0,span,h-base,co,18,count,main?1:2);
      else m.panel(x,(h+base)/2,0,span,h-base,co);
      continue
    }
    const hall=(level===1&&i>=13&&i<=19)||(main&&i>=16&&i<=21);
    if(hall){
      // The two ballrooms above the plaza share a curtain wall and deep
      // vertical fins. Their window spacing differs from the hotel rooms.
      const high=level===1,rail=high?.391:.134;
      m.panel(x,(base+h)/2,0,span,h-base,0x806f5b,ENAMEL);
      m.panel(x,(base+h)/2,.037,span-(high?.229:.589),h-base-.471,
        high?0xe6e3dd:0xefebe6,IRON_SASH,count*3,high?4:3);
      if(!lod){
        for(let k=0;k<count;k++){
          const a=span*k/count;
          m.box(a,(base+h)/2,rail*.49,.316,h-base,rail,0x8b7961,ENAMEL);
        }
        m.box(x,h-.183,.163,span+.053,.353,.479,bronze,ENAMEL);
        m.panel(x,(base+h)*.5,.062,span,.071,0xd1b999,ENAMEL)
      }
      continue
    }
    const steps=main?3:10;
    m.panel(x,(h+base)/2,0,span,h-base,co,main?PAVING:ENAMEL,span/(main?2.014:1.021),steps/1.83);
    if(!lod&&!main){
      for(let y=base+.788;y<h-.4;y+=.791)m.panel(x,y,.021,span,.022,0x575657,ENAMEL);
      const sheets=Math.ceil(span/1.631);
      for(let k=0;k<sheets;k++)m.panel((k+.023)*span/sheets,(base+h)/2,.022,.023,h-base,0x555455,ENAMEL)
    }
    m.panel(x,h-.115,.024,span,.245,main?0x79685a:0x666869,ENAMEL);
    if(!windows){
      if(span>=4.35){
        m.panel(x,22.78,.032,span-.25,2.586,0x484a4a,LOUVRES);
        if(lod===0){
          m.box(x,24.101,.062,span-.16,.103,.194,0x787877,ENAMEL);
          for(let j=1;j<4;j++)m.panel(span*j/4,22.78,.061,.046,2.577,0x787976,ENAMEL);
        }
      }
      continue
    }
    if(span<2.141||main&&(i===7||i===9))continue;
    const pitch=span/count;
    for(let j=0;j<count;j++){
      const u=pitch*(j+.5);
      if(main){
        if((i===4||i===2)&&j===0)continue;
        const w=Math.min(pitch*.691,side?1.21:1.894),height=side?2.328:2.062;
        const v=side?11.559:11.477;
        m.panel(u,v,.06,w+.197,height+.198,bronze,ENAMEL);
        m.panel(u,v,.079,w,height,0xd7e5e7,GLASS);
        if(lod===0){
          m.box(u,v-height*.5-.068,.103,w+.218,.092,.234,0x917b62,ENAMEL);
          for(const s of [-1,1])m.panel(u+s*w*.5,v,.113,.049,height+.053,0x423933,ENAMEL);
          if(!side)m.panel(u-.223,v,.107,.046,height+.056,bronze,ENAMEL)
        }
      }else{
        for(const v of [15.208,18.221]){
          const width=Math.min(2.264,pitch*.606);
          m.panel(u-.231,v,.066,width,1.469,0xdde6e8,IRON_SASH,2,1);
          if(lod===0){
            m.panel(u+.399*pitch,v+.435,.059,.437,.307,0x363737,ENAMEL);
            m.panel(u-.231,v-.751,.078,width+.123,.067,0x434443,ENAMEL)
          }
        }
      }
    }
  }
}

export function southSkyline(m,y,lod){
  slab(m,third,y,9.362,13.809,0,lod);
  slab(m,hotel,y,13.807,20.097,1,lod);
  slab(m,crown,y,20.094,25.935,2,lod);
  m.at()
}
