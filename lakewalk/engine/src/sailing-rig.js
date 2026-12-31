import {Batch} from './mesh.js';
import {TAU} from './geo.js';
import {alloy,blue,bolt,boomLength,boomRise,braid,chrome,cord,graphite,headY,
  ink,ivory,line,loft,loop,mastZ,pinY,pinZ,rubber,scarlet,sides,steel,
  timber} from './sailing-forms.js';
import {sheer,width} from './sailing-hull.js';

export const sheetZ=1.354,vangZ=.678,bridleZ=2.72;
export const extension=[0,.645,-.631];
export const rake=.017;
export const pole=y=>mastZ+rake*(y-.47);
export const blockDrop=.119;

export function mast(m,remote){
  const base=sheer(mastZ)+.004;
  const mastBase=(y,h,r,c=steel,tile=alloy)=>{
    line(m,[0,y,pole(y)],[0,y+h,pole(y+h)],r,c,tile,remote?10:18,true)
  };
  const top=headY+.066;
  // Anodized extrusion, sheave box, plastic step, track and halyard.
  m.tube([0,base,mastZ],[0,top,pole(top)],.037,.027,0xabb5ba,remote?12:20,alloy,top-base,true);
  line(m,[0,base+.07,pole(base+.07)+.031],[0,top,pole(top)+.027],.008,graphite,rubber,6);
  mastBase(base-.008,.021,.092,0x282e30,rubber);
  mastBase(base+.012,.029,.071);
  mastBase(base+.039,.048,.052,0x4f585f);
  mastBase(pinY-.072,.151,.043,0x798186);
  mastBase(top-.063,.069,.031,0x363e45,rubber);
  mastBase(top,.012,.041);
  line(m,[0,top,pole(top)],[0,top+.183,pole(top)],.006,0x9ca4aa,alloy,7,true);
  line(m,[0,base+.23,pole(base+.23)-.04],[.002,top,pole(top)-.031],.0036,0xe1d7bf);
  for(const side of sides){
    const h=headY-.569;
    const bent=[side*.036,h,pole(h)];
    // Side stays land just forward of the mast. The boom must clear
    // them at full ease while the dinghy runs downwind.
    const z=-1.262,x=side*width(z)*.86,y=sheer(z)+.008;
    const eye=[x,y+.016,z],swage=[x*.972,y+.154,z+.006];
    line(m,swage,bent,.00235,0xc9cdd1,chrome,5);
    line(m,eye,swage,.0052,steel,chrome,7,true);
    m.box(x,y-.003,z,.038,.013,.096,0x75828c,alloy);
    if(remote)continue;
    loop(m,eye,.012,[1,0,0],.004,steel);
    line(m,[x*.993,y+.042,z],[x*.978,y+.116,z+.003],.009,0x777f82,chrome,7);
    line(m,[x*.97,y+.142,z+.006],[x*.949,y+.196,z+.011],.0052,graphite,rubber);
    for(const d of sides)bolt(m,[x,y+.004,z+d*.032]);
    const X=side*.048;
    m.box(X,.693,pole(.693),.025,.07,.022,0x91999e,alloy);
    line(m,[X*1.21,.637,pole(.693)-.011],[X*1.21,.747,pole(.693)+.024],.008,0x6d7980,chrome,8,true);
    for(let i=0;i<3;i++){
      line(m,[X*1.26,.66+i*.01,pole(.693)+.019],[X*1.08,.685+i*.009,pole(.693)-.019],.004,0xdcd2bf);
      line(m,[X*1.08,.685+i*.009,pole(.693)-.019],[X*1.26,.67+i*.01,pole(.693)+.019],.004,0xc5bca4)
    }
  }
  // Forestay and light painter over a stainless bow eye.
  const ring=[0,.566,-1.692];
  line(m,ring,[0,headY-.569,pole(headY-.569)-.033],.0026,0x9fabb7,chrome,5);
  loop(m,ring,.023,[1,0,0],.0056,steel);
  m.box(0,.542,-1.69,.047,.014,.112,0xa9b0b2,chrome);
  line(m,[0,.495,-1.344],ring,.0044,0xf4ebd3);
  if(remote)return;
  // Halyard over the sheave, secured to the reinforced headboard.
  mastBase(headY-.592,.043,.036,0x778189);
  const head=[0,headY-.042,pole(headY)+.046];
  loop(m,head,.013,[1,0,0],.0035,steel,chrome,10);
  line(m,[0,top+.002,pole(top)-.032],[0,top+.007,pole(top)+.05],.0043,ivory);
  line(m,[0,top+.007,pole(top)+.05],head,.0042,ivory);
  for(const h of [pinY-.045,pinY+.05]){
    m.box(0,h,pinZ+.002,.052,.011,.089,0x90969a,alloy);
    line(m,[0,h-.009,pinZ+.022],[0,h+.009,pinZ+.022],.013,0x919698,chrome,8,true)
  }
  for(const side of sides){
    for(const h of [.624,.77,.846,.97,1.285,1.32]){
      bolt(m,[side*(h>1.1?.036:.041),h,pole(h)],[side,0,0])
    }
  }
  for(const h of [1.438,1.451,3.64])mastBase(h,.009,.037,0x2b343a,rubber);
  for(let i=0;i<5;i++){
    const angle=TAU*(i+.5)/5;
    bolt(m,[.079*Math.cos(angle),base+.014,mastZ+.079*Math.sin(angle)])
  }
  line(m,[0,.724,pole(.724)-.041],[.052,.672,pole(.693)],.004,0xc7bca8);
  line(m,[-.058,.639,pole(.693)],[0,.494,-1.344],.004,0xe2d7c4);
  loop(m,[.003,.492,-1.35],.017,[1,0,0],.0043,steel)
}

function block(m,z,remote){
  const y=z*boomRise;
  m.tube([0,y-.032,z-.008],[0,y-.065,z],.014,.009,steel,7,alloy);
  loop(m,[0,y-.063,z],.012,[1,0,0],.0041,steel,chrome,8);
  const h=y-.098;
  line(m,[-.016,h,z],[.016,h,z],.027,0xb8b5a5,alloy,10,true);
  for(const s of sides){
    const x=.017*s;
    m.oval(x,h+.005,z,.006,.036,.028,graphite,remote?5:8,remote?3:5,rubber);
    if(!remote)bolt(m,[s*.024,h,z],[s,0,0],.0071)
  }
}
export function boomGeometry(remote=false){
  const m=new Batch(),cap=boomLength;
  const tube=(start,end,r,c,tile=alloy,n=12)=>{
    line(m,[0,start*boomRise,start],[0,end*boomRise,end],r,c,tile,n,true)
  };
  tube(.047,cap,.04,0xb8c3c8,alloy,remote?10:18);
  tube(.009,.069,.032,0x6d757c,alloy);
  tube(.068,.1,.043,0x969fa7);
  tube(cap-.023,cap+.007,.044,graphite,rubber);
  for(const side of sides){
    line(m,[side*.021,-.041,.018],[side*.021,.054,.018],.008,0xb3b7b8,chrome,8,true)
  }
  block(m,sheetZ,remote);
  block(m,vangZ,remote);
  block(m,bridleZ,remote);
  // Outhaul and the sail's small bronze clew ring.
  const e=cap-.112,y=e*boomRise;
  loop(m,[0,y+.078,e],.02,[1,0,0],.0045,0xb99155,chrome,14);
  line(m,[0,y+.085,e],[0,y+.064,cap+.004],.0044,scarlet);
  line(m,[0,y+.064,cap+.004],[.016,y-.023,cap+.004],.004,scarlet);
  line(m,[.016,y-.023,cap+.004],[.023,y-.067,e-.176],.004,scarlet);
  if(!remote){
    // Tack cringle and pinned shackle at the gooseneck. The brass eye
    // turns with the sail so the lashing stays tight on both tacks.
    loop(m,[0,.113,.036],.016,[1,0,0],.0041,0xb4975f,chrome,12);
    for(const s of sides){
      line(m,[s*.021,.037,.018],[s*.0085,.113,.036],.0038,steel,chrome);
      // Clew tie over the boom and a short cleat for the outhaul.
      line(m,[s*.006,y+.08,e],[s*.041,y+.008,e-.01],.0044,ivory);
      line(m,[s*.041,y+.008,e-.01],[0,y-.046,e-.011],.0043,ivory)
    }
    line(m,[-.016,.113,.036],[.016,.113,.036],.0061,steel,chrome,8,true);
    line(m,[.023,y-.067,e-.176],[.023,y-.041,e-.171],.009,graphite,rubber);
    line(m,[.023,y-.075,e-.211],[.023,y-.058,e-.144],.005,graphite,rubber,7,true);
    line(m,[0,.086*boomRise+.042,.086],[0,y+.041,e],.0065,0x77746c,rubber);
    for(const z of [.151,.242,.559,1.044,1.474,2.084,2.48,cap-.063]){
      bolt(m,[.039,z*boomRise,z],[1,0,0],.0052);
      bolt(m,[-.039,z*boomRise,z],[-1,0,0],.0052)
    }
    for(const z of [.504,.521,1.884,1.905])tube(z,z+.008,.041,graphite,rubber,12);
    for(const z of [sheetZ,vangZ,bridleZ]){
      tube(z-.012,z+.012,.043,0x81898c);
      loop(m,[0,z*boomRise-.054,z+.02],.014,[1,0,0],.0033,steel)
    }
  }
  return m.geometry()
}

export function rudderGeometry(remote=false){
  // Pivot around the pintles. A laminated tiller rises just above the
  // transom, with a hinged extension for the windward hiking position.
  const m=new Batch();
  const rows=[[-.571,.024,.283],[-.554,-.008,.317],[-.42,-.024,.326],
    [.013,.029,.329],[.184,.041,.255],[.27,.039,.173],[.433,.022,.15]];
  const profile=rows.map(([y,a,b])=>{
    const out=[];
    for(let i=0;i<10;i++){
      const angle=TAU*i/10;
      out.push([.021*Math.sin(angle),y,(a+b)*.5+(b-a)*.5*Math.cos(angle)])
    }
    return out
  });
  loft(m,profile,ivory,alloy,true);
  m.box(0,.366,.091,.064,.311,.132,0x9a9990,alloy);
  line(m,[0,.041,0],[0,.49,0],.01,steel,chrome,8,true);
  for(const y of [.167,.416])m.box(0,y,.051,.04,.03,.11,0x838d95,alloy);
  const wood=[[.17,.514,.047,.038],[.152,.531,.066,.053],
    [.064,.537,.069,.057],[-.042,.544,.064,.053],[-.27,.56,.057,.052],
    [-.451,.579,.053,.05],[-.636,.6,.048,.046],[-.721,.593,.047,.044],[-.732,.594,.031,.032]];
  loft(m,wood.map(([z,y,w,h])=>{
    const row=[];
    for(let j=0;j<10;j++){
      const a=TAU*j/10;
      row.push([.5*w*Math.sin(a),y+.5*h*Math.cos(a),z])
    }
    return row
  }),0xb9682d,timber,true);
  line(m,[0,.594,-.724],[0,.594,-.736],.018,0x874622,timber,10,true);
  line(m,[0,.619,extension[2]],extension,.017,ink,rubber,10,true);
  if(!remote){
    for(const s of sides){
      for(const h of [.237,.377,.472])bolt(m,[s*.032,h,.085],[s,0,0],.012);
      line(m,[s*.041,.257,.118],[s*.041,.379,.066],.006,steel,chrome);
      line(m,[s*.022,.506,.096],[s*.022,.539,.096],.007,steel,chrome);
      line(m,[s*.024,.566,-.331],[s*.022,.576,-.443],.0016,0x6a371c,cord,5)
    }
    m.box(0,.627,-.631,.051,.009,.094,0x8b979a,alloy);
    bolt(m,[0,.632,-.602]);
    bolt(m,[0,.632,-.661]);
    line(m,[0,.224,.171], [0,.458,.164],.004,blue,braid);
    line(m,[0,.458,.164],[0,.496,.071],.004,blue,braid)
  }
  return m.geometry()
}
