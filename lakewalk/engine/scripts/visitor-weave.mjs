// Original woven, quilted, screen-printed and stitched surfaces, authored
// in millimetres. This is an offline texture generator. Nothing in this
// module is imported by the game.
import {mix,clip,ease,tau} from './visitor-shape.mjs';
import {folds,drape,sleeveFrame} from './visitor-grain.mjs';
import {cut} from './visitor-cut.mjs';
import {quilt} from './visitor-outerwear.mjs';

const {sin,cos,abs,max,min,hypot,floor,round,PI}=Math;
const fringe=(t,scale)=>abs(t-scale*round(t/scale));
const edge=(a,d,w=1)=>1-ease(d-w,d+w,abs(a));
const nearest=(x,y,a,b,c,d)=>{
  const p=c-a,q=d-b;
  const k=clip(((x-a)*p+(y-b)*q)/(p*p+q*q));
  return hypot(x-a-k*p,y-b-k*q)
};
export function fiber(k){
  let a=Math.imul(k^0x941f4671,0xd168aae1);
  a=Math.imul(a^(a>>>14),0xaf723597);
  return ((a^(a>>>16))>>>0)/2147483648-1.
}

// A hand-drawn set of squared college letters. The wording is a place
// name and the image contains no university seal, mascot or wordmark.
const letters={
  M:[[0,0,0,10,3.4,4.8,6.8,10,6.8,0]],
  A:[[0,0,0,5.4,2.7,10,4.1,10,6.8,5.4,6.8,0],[0,4,6.8,4]],
  D:[[0,0,0,10,4.9,10,6.8,8.1,6.8,1.9,4.9,0,0,0]],
  I:[[.96,0,5.84,0],[3.4,0,3.4,10],[.96,10,5.84,10]],
  S:[[6.8,8,5.1,10,1.7,10,0,8.3,0,6.7,1.7,5,5.1,5,6.8,3.3,6.8,1.7,5.1,0,1.7,0,0,1.7]],
  O:[[1.7,0,0,1.7,0,8.3,1.7,10,5.1,10,6.8,8.3,6.8,1.7,5.1,0,1.7,0]],
  N:[[0,0,0,10,6.8,0,6.8,10]],
  E:[[6.8,0,0,0,0,10,6.8,10],[0,5,5.8,5]],
  T:[[3.4,0,3.4,10],[0,10,6.8,10]]
};
function campusPrint(p,name,scale,high,ink,under){
  if(p.z<72)return;
  const x=(p.x+.314*sin(p.y*.162))/scale;
  const arch=name==='MADISON'?.02184:.0147;
  const y=(p.y-high+x*x*arch+.81*sin(p.x*.071)+.21*p.grain)/scale;
  if(y< -2||y>12)return;
  const column=round(x/10.8),glyph=letters[name[column+3]];
  if(!glyph)return;
  const u=x-column*10.8+3.4;
  let distance=1e5;
  for(const path of glyph)for(let k=2;k<path.length;k+=2)
    distance=min(distance,nearest(u,y,path[k-2],path[k-1],path[k],path[k+1]));
  const border=edge(distance,1.643,.248),print=edge(distance,.862,.273);
  const wear=1.-.29*ease(.39,.98,p.grain+.063*p.speck);
  p.paint(under,p.crinkle,border*.871);
  p.paint(ink,p.crinkle*(.956+.029*p.speck),wear*print);
  p.high+=.224*print;p.rough=mix(p.rough,.648,print)
}

// Ink through a coarse mesh. The sunset, headland and two little sails
// follow the weave of the sweatshirt rather than projecting on screen.
function regatta(p,cx,cy,scale=1){
  if(p.z<51)return;
  const x=(p.x-cx)/scale,y=(p.y-cy)/scale;
  const r=hypot(x,y);
  if(r>47)return;
  const age=(.826+.074*p.speck)*(1.-.343*ease(.54,1,p.grain));
  const stripe=ease(1.04,2.27,fringe(y,9.814));
  let color=y>18?0xed9d51:y>7?0xe88b47:y>-6?0xd35839:y>-17?0x90433a:0x3c6f7b;
  const bay=-5+9.4*sin(x*.063)+1.89*cos(x*.241)+1.01*p.grain;
  const land=y<bay&&y> -13;
  const sail=y> -17&&y<24&&x>6-.055*y&&x<6+(24-y)*.39;
  const jib=y> -17&&y<16&&x<4&&x>4-(16-y)*.31;
  if(land)color=0x203837;
  if(sail||jib)color=0xf2e6bd;
  const print=r<41?max(stripe,land||sail||jib?1:0):0;
  p.paint(color,p.crinkle,age*print);
  p.paint(0xdec29b,p.crinkle,edge(r-44,1.17)*age)
}

class Thread{
  constructor(id){this.id=id}
  read(panel,i,map,k){
    const x=this.x=panel.x[i],y=this.y=panel.y[i],z=this.z=panel.z[i];
    this.a=abs(x);
    this.cut=panel.cut[i];
    this.r=map[k];this.g=map[k+1];this.b=map[k+2];
    this.luma=.263*this.r+.648*this.g+.089*this.b;
    this.u=panel.u[i];this.v=panel.v[i];this.w=panel.w[i];
    this.ao=panel.ao[i];
    this.grain=fiber(i);
    this.speck=fiber(i*11+127);
    this.seam=sin(.216*y+.037*x-.098*z);
    this.crinkle=1.+.056*sin(.061*y+.048*x+.017*z)+.024*this.seam+
      .017*cos(.152*x+.019*y+.046*z)+.013*sin(.132*y+.046*x-.021*z);
    this.weft=cos(.893*x+1.341*z+.882*y+.357*this.seam)*.496+.5*this.grain;
    this.high=0;this.rough=0;this.normal=1.;this.mask=0
  }
  paint(color,gain=1,mixBy=1){
    const k=clip(mixBy);
    this.r=mix(this.r,(color>>16)*gain,k);
    this.g=mix(this.g,((color>>8)&255)*gain,k);
    this.b=mix(this.b,(color&255)*gain,k)
  }
  light(gain){
    this.r*=gain;this.g*=gain;this.b*=gain
  }
  seamLine(distance,width=1.61,depth=.591){
    const dark=edge(distance,width,1.26);
    const line=edge(distance-2.341*width,width*.656);
    this.high+=depth*(.28*line-dark);
    this.light(1.-.261*dark+.096*line)
  }
  stitch(distance,along,color=0xd1bd98,weight=.36){
    const d=edge(distance,.719,.917);
    if(!d)return;
    const spacing=edge(fringe(along+.21*this.grain,4.26),1.12,.313);
    this.paint(color,.91+.11*this.grain,d*weight*spacing);
    this.high+=d*spacing*.286
  }
  finish(panel,i,map,k,field){
    const active=clip(this.mask);
    const contrast=min(.474,this.ao*(.374+.191*active));
    const light=(1.-contrast)*(.998+.018*this.grain+.011*this.weft);
    map[k]=round(clip(mix(map[k],this.r,active)*light,0,255));
    map[k+1]=round(clip(mix(map[k+1],this.g,active)*light,0,255));
    map[k+2]=round(clip(mix(map[k+2],this.b,active)*light,0,255));
    field.height[i]=this.high*active;
    field.rough[i]=this.rough;field.cover[i]=active;
    field.normal[i]=mix(1.,this.normal,active)
  }
}

// A narrow welt with an inset tape and herringbone stitching.
function inset(p,cx,cy,span,slope,ink,slant=false){
  const d=p.y-cy;
  const u=slant?p.a-cx:d;
  const v=slant?d-(p.a-cx)*slope:p.a-cx-d*slope;
  if(abs(u)>span+11||abs(v)>17)return;
  const bound=abs(u)-span;
  const edgeDist=abs(v)+max(0,bound)*1.13;
  const opening=edge(edgeDist,3.61,.891);
  const seam=edge(edgeDist,8.42,1.18)*(1-opening);
  p.light(1.+.064*seam);
  p.paint(ink,.884+.104*p.grain,.947*opening);
  p.high+=1.06*seam-.51*opening;
  if(abs(u)<span+2.34){
    p.stitch(abs(v)-7,u);
    p.seamLine(abs(v)-9.7,.891,.47)
  }
  if(edge(u-span+3.67,6.)*edge(v,2.79)>.42)p.paint(0x8c908e,1.+.19*p.seam)
}

function baffle(p){
  const {id,x,y,z,a,w}=p;
  const long=id==='f09';
  // At the split in the knee-length shell a rib-knit waist is visible,
  // this area lies behind the two zip tapes and below the slider.
  if(long&&p.cut===cut.lining&&y<1127){
    const rib=cos(1.107*x+.041*y+.119*p.weft);
    const hem=y-957+.029*x;
    p.paint(0x27383f,.817*p.crinkle+.057*rib);
    p.paint(0x24272d,.833+.137*p.grain,ease(2,-2,hem));
    p.stitch(hem-4.75,x,0x596068,.31);
    p.seamLine(hem);
    p.high+=.124*rib;
    p.rough=.888;p.normal=.241;
    return
  }
  const sleeve=p.cut===cut.sleeve;
  const pucker=sleeve?1.417*sin(4.*p.turn+.061*p.reach)+1.13*cos(3.*p.turn):0;
  const q=sleeve?(-p.reach+42+pucker)/(long?78.:68.):quilt(id,x,y,z);
  const half=abs(q-round(q));
  const seam=ease(.032,.0,half);
  const puff=ease(.0,.196,half);
  const ridge=ease(.0,.036,half)*(1.-ease(.036,.106,half));
  const pull=sin(1.49*x+.267*z+.273*y+1.22*p.seam);
  const fill=.711+.261*puff+.089*ridge-.169*seam+.023*cos(tau*half);
  // Baffle height shapes the normal map. The down is free to gather
  // between the horizontal seams and puckers along the thread.
  const slope=sin(.059*y+.087*z+.022*x+.373*p.seam);
  p.high+=-4.26*(1-puff)-.813*seam+.361*pull*ridge+.403*slope;
  const tone=fill*p.crinkle+.036*pull*ridge+.029*slope+.023*p.weft;
  const color=long?0x426274:0xb23b39;
  const yoke=long?0x304354:0x8f3030;
  const hem=long?760:964;
  const front=ease(-27,11,z);
  const bar=sleeve?59.1-p.reach+3.727*sin(p.turn):y-(long?1347:1365)+.147*a-.082*z;
  const top=ease(-1.2,1.2,bar);
  const insetColor=long?0x263946:0x5c2629;
  // Lift inner folds hidden by the lining once the parka is zipped.
  // The old open seam can no longer cast a V-shaped shadow over it.
  const fillFront=front*ease(1191,1268,y)*ease(139,82,a);
  p.ao=mix(p.ao,.059+.362*ease(1331,1409,y),.964*fillFront);
  p.paint(color,tone);p.paint(yoke,tone,top);
  p.seamLine(bar,1.61,.698);p.stitch(bar-4,x,0xefe0c7,.27);
  if(a<172&&abs(w)<.57){
    const underarm=ease(18,63,z+67)*(1.-ease(28,98,z+67));
    p.light(1.-.17*underarm)
  }
  if(sleeve&&p.remaining<60){
    const cuff=p.remaining-(long?23:29);
    const rib=cos(p.turn*38.+.199*p.grain);
    p.paint(insetColor,.913+.11*rib,ease(3.,.89,cuff));
    p.seamLine(cuff);
    p.stitch(cuff-4.31,p.turn*37);
    p.high+=.181*rib*ease(4,0,cuff)
  }
  const length=y-hem-.018*x;
  if(a<185){
    p.paint(insetColor,.972+.079*cos(x*.944),ease(1.21,-2.13,length));
    p.seamLine(length);
    p.stitch(length+4,x,0xc8b49f,.27)
  }
  if(front>.5&&a<158){
    const gap=long?min(61,max(0,(1137.-y)*.245)):0;
    const bank=abs(x+1.17)-gap;
    const placket=edge(bank,12.71,2.);
    const tooth=edge(bank,2.65,.98);
    p.light(1.-.352*placket);
    p.paint(0x272b2e,.93+.26*sin(y*1.9),tooth);
    p.stitch(bank-9.84,y,long?0xa5b5b7:0xc8897e,.34);
    p.seamLine(bank-14.673,1.06,.617);
    inset(p,long?102:97,long?985:1081,long?73:57,-.316,insetColor);
    if(!long&&x>0)inset(p,89,1264,29,0.,0x62292d,true)
  }
  p.rough=.712+.044*p.grain;
  p.normal=mix(.284,.059,fillFront)
}

function utility(p){
  const {x,y,z,a}=p;
  const front=z>4&&a<168;
  if(p.cut===cut.lining){
    const rib=cos(x*1.17+.029*y+.34*p.seam);
    p.paint(0xb77c39,p.crinkle*(.94+.072*abs(rib)+.026*p.grain));
    p.high=.369*rib;
    p.rough=.891;
    p.normal=.275;
    p.ao*=.71;
    return
  }
  const cuff=p.cut===cut.sleeve?p.remaining-38:126;
  const weather=.917+.085*clip((p.luma-23)/61);
  const canvas=(p.crinkle+.036*p.weft)*weather;
  p.paint(0x666d4d,canvas);
  p.high=.236*p.seam+.121*p.weft;
  const yoke=y-1327+abs(x)*.094-z*.013;
  p.paint(0x586249,canvas,ease(-1.63,1.41,yoke));
  p.stitch(yoke+5,x);
  p.seamLine(yoke,2.3);
  if(front){
    const v=x+1.832;
    p.paint(0x565f44,p.crinkle,ease(1240,1214,y)*edge(v,15.1));
    if(y<1233){
      p.stitch(abs(v)-10.96,y);p.seamLine(abs(v)-15.72,.996);
      p.high+=1.89*edge(v,15.32)
    }
    const snap=hypot(v-1.98,fringe(y-987,71));
    if(y<1225){
      p.paint(0x93896d,1.06+.21*cos(y*.647),edge(snap,4.734));
      p.high+=1.71*edge(snap,5.14)
    }
    // Two soft patch pockets with a false gusset at the sides and a
    // double row of topstitching. The jacket sits open above the belt.
    const u=a-92,v0=y-1034;
    if(abs(u)<61&&abs(v0)<72){
      const face=max(abs(u)-50,abs(v0)-61);
      const flap=v0-31+.119*abs(u);
      p.light(1.-.083*edge(face,1.82));
      p.seamLine(face,1.86);
      p.stitch(face+4.9,u+v0);
      if(face<0){
        p.seamLine(flap,2.11);
        p.stitch(flap-5.81,u);
        const lip=ease(-2,3,flap);
        p.light(.936+.117*lip);
        p.high+=1.58*lip;
        p.paint(0xa79a73,.811+.219*sin(y*.661),edge(hypot(u,flap-13.54),4.31))
      }
    }
    if(x>38)inset(p,92,1278,32,.036,0x2c3127,true);
    p.stitch(y-949,x)
  }
  if(cuff<30){
    p.paint(0x49523b,canvas,ease(4,-2,cuff));
    p.seamLine(cuff);p.stitch(cuff+5,p.turn*34)
  }
  p.normal=.391;p.rough=.839
}

function checks(p){
  const {x,y,z,a,id}=p;
  const overshirt=id==='m07';
  if(overshirt&&(p.cut===cut.crew||p.cut===cut.lining&&y>1386)){
    const rib=cos(x*1.133);
    p.paint(0x585752,p.crinkle+.063*rib+.041*p.grain);
    p.high=.168*rib;
    p.normal=.293;p.rough=.842;
    return
  }
  const sleeve=p.cut===cut.sleeve;
  const repeat=overshirt?71.1:51.84;
  const u=sleeve?p.turn*repeat*(overshirt?5:7)/tau+1.71*sin(.044*p.reach):
    x*.971+.133*z+.013*y+1.01*p.seam;
  const v=sleeve?-p.reach+61+2.1*cos(2*p.turn)+p.seam:
    y+.148*z+.51*sin(.14*x+.091*y);
  const upright=edge(fringe(u,repeat),repeat*.251,1.23);
  const weft=edge(fringe(v,repeat),repeat*.251,1.23);
  const plaid=.5*(upright+weft);
  const light=(.871+.13*clip((p.luma-24)*.021))*p.crinkle;
  p.paint(overshirt?0x37292b:0x18272d,light);
  p.paint(overshirt?0xb74c39:0x396058,light,plaid);
  const warp=edge(fringe(u,repeat),1.43,.971);
  const trim=edge(fringe(v,repeat),1.326,.957);
  p.paint(overshirt?0xb88c61:0x96ad98,light,.57*max(warp,trim));
  const dark=max(edge(abs(fringe(v,repeat)-repeat*.357),2.37),edge(abs(fringe(u,repeat)-repeat*.357),2.26));
  p.light((1.-.26*dark)*(1.+.046*p.weft));
  p.high=.317*p.seam+.143*p.weft;
  if(z>38&&a<172||overshirt&&a<76&&y>1402&&z>8){
    const gap=overshirt?44.71+9.19*sin(.022*y)-12.4*ease(1264,1455,y)+
      38.311*ease(1358,1471,y):0;
    if(overshirt&&a<gap){
      const rib=.994+.031*sin(1.038*x)+.059*p.grain;
      p.paint(0x5b5854,rib*p.crinkle);
      p.high+=.19*p.grain
    }
    const shift=overshirt?a-gap:x+12;
    if(shift>0&&shift<25&&y<1487){
      p.light(.872);p.stitch(shift-3.211,y);
      p.stitch(shift-21.341,y);
      if(!overshirt||x>0){
        const button=hypot(shift-12.19,fringe(y-1149,92));
        p.paint(0xc4b393,p.crinkle+.117*sin(y*.714),edge(button,4.37));
        p.high+=1.133*edge(button,4.78)
      }
    }
    p.seamLine(shift,1.662);
    p.seamLine(shift-25,.992);
    if(x>0||overshirt){
      const side=a-(overshirt?116:102),hemi=y-(overshirt?1273:1309);
      const panel=max(abs(side)-40,hemi-52,-hemi-58+.274*abs(side));
      if(panel<8.051){
        p.seamLine(panel,1.77);
        p.stitch(panel+4,hemi+side,0xcab28f,.293);
        if(panel<0){
          p.light(.94+.114*ease(37,40,hemi));p.high+=1.36;
          p.seamLine(hemi-36+.105*abs(side))
        }
      }
    }
  }
  if(sleeve){
    const cuff=overshirt?p.remaining-41:p.reach-136;
    p.stitch(cuff-5,u,0xc1a582,.326);p.seamLine(cuff,1.56);
    p.light(.811+.189*ease(0,5,overshirt?cuff:-cuff))
  }
  p.normal=overshirt?.467:.613;p.rough=.884
}

function cotton(p){
  const {id,x,y,z,a,luma,grain,weft,crinkle}=p;
  const hoodie=id==='m20';
  const shirt=id==='m16';
  const foreground=z>44&&a<192;
  const henley=id==='m06';
  const sleeve=p.cut===cut.thermal;
  const chestPrint=foreground&&a<126&&y>1033&&y<1408&&!henley;
  const pigment=chestPrint||sleeve?1:clip(.759+luma*.0041,.686,1.123);
  const tint=henley?0xb5302a:shirt?0xa83336:hoodie?0x325751:0x404755;
  const blend=crinkle*(.953+.036*grain+.064*weft+.073*(pigment-.8));
  p.paint(tint,blend);
  p.normal=chestPrint?.463:.889;
  p.high=(.211*weft+.121*grain+.19*p.seam);
  p.rough=.877-.021*weft;
  if(sleeve){
    const t=p.remaining;
    const wrist=ease(87,72,t);
    const rib=cos(.874*y+.917*a+.421*z+.16*p.grain);
    p.paint(shirt?0x5b5857:0x73717b,blend*(.964-.157*wrist+.09*wrist*rib));
    p.stitch(t-83,z+.76*x);
    p.seamLine(t-78);
    p.high+=rib*wrist*.271
  }
  if(foreground){
    if(shirt){
      campusPrint(p,'MADISON',3.87,1263,0xf1e3cb,0x732323);
      // Faded edge on a vintage athletic print.
      if(y>1171&&y<1310)p.light(.978+.031*grain)
    }
    if(hoodie){
      campusPrint(p,'MENDOTA',3.142,1268,0xe8e5d1,0x243b34);
      regatta(p,0,1192,.906);
      const hand=(y-1114)+.846*(a-84);
      if(y>952&&y<1119&&a<143){
        p.seamLine(y-1107,1.561);
        p.stitch(y-1101,x);
        if(a>63){
          p.seamLine(hand,1.52,.947);
          p.stitch(hand+6.41,y);
          p.high+=1.21*ease(11,-8,hand)
        }
        p.seamLine(a-133,1.161)
      }
    }
    if(id==='m09'){
      // Two crossed blades over the lake, with cream shafts and an
      // ochre band at the tips. Keep the print a little faded.
      const u=x-91,v=y-1281;
      if(abs(u)<45&&abs(v)<45){
        const k=max(.56,1.-.319*grain);
        for(const sign of [-1,1]){
          const a0=v*.738-u*.676*sign,b0=v*.676+u*.738*sign;
          p.paint(0xe3d3b2,k,edge(b0,1.67)*edge(a0,37));
          const blade=edge(b0+.051*a0,4.438)*edge(a0-27.1,9.8);
          p.paint(0xca7454,k,blade);
          p.paint(0xe6c88d,k,blade*edge(a0-25,1.57))
        }
        const wave=v+13+2.11*sin(.344*u);
        p.paint(0x95b4b5,k,.93*edge(wave,1.68)*edge(u,28.3))
      }
    }
    if(henley&&a<20&&y>1253&&y<1471){
      p.light(.921);
      p.seamLine(a-13.51);p.stitch(a-8.731,y,0xe57356,.44);
      p.seamLine(y-1267);
      const stud=hypot(x-1,fringe(y-1282,49.4));
      p.paint(0x432f28,1.03+.271*grain,edge(stud,4.944));
      p.paint(0xb79c78,1.,edge(stud-4.,.872,.661)*.69);
      p.high+=1.68*edge(stud,5.)
    }
  }
  if(a<196){
    const band=y-(hoodie?949:henley?920:907)-.064*x;
    if(band<16){
      const rib=cos(x*1.12+z*.68+.11*grain);
      p.light(.932+.06*rib);
      p.high+=.281*rib;
      p.stitch(band-4.,x+z,tint,.433);p.seamLine(band)
    }
    const raglan=y-(shirt?1487:1498)+.736*(a-134);
    if(a>93&&y>1256&&z>5){
      p.seamLine(raglan,1.12,.416);
      p.stitch(raglan-3.76,x,0xaba699,.136)
    }
  }
  if(p.cut===cut.sleeve&&shirt){
    const stripe=103-p.reach;
    p.paint(0xe7dfca,blend,max(edge(stripe,3.19),edge(stripe-14.11,5.81))*.869)
  }
}

function jacket(p){
  const {id,x,y,z,a,luma,grain,weft,crinkle}=p;
  if(id==='m04'){
    if(p.cut===cut.lining){
      const band=y-1332+.126*x;
      p.paint(0xbb813f,crinkle+.037*weft);
      p.paint(0x653a2c,crinkle,edge(band,7.596));
      p.paint(0xe4c18b,crinkle,edge(abs(band)-13.,3.37));
      p.rough=.882;
      return
    }
    const open=a<72&&y>1101&&y<1467&&z>12&&p.b>p.r*1.279;
    if(open)p.paint(0xc18b46,crinkle+.031*weft);
    else if(luma>83&&a<211&&y>1299)p.paint(0x938e80,crinkle*.91+.06*weft,.421);
    else{
      p.paint(0x293237,clip(.374+luma*.018,.423,1.357)*crinkle,.769);
      p.seamLine(y-1391+.172*x-.065*z,1.31);
      if(z>32&&a<172&&a>33)inset(p,121,1057,83,-.267,0x1e2629)
    }
    p.rough=.781
  }else if(id==='m17'){
    const lower=y-987+.052*x;
    const seam=y-1201+.282*(a-117)-.047*z;
    const tape=a<217&&y>951&&z>21;
    const brightness=crinkle+.023*weft+.021*grain;
    p.paint(0x2c4358,brightness);
    p.paint(0xd4c8b7,brightness,ease(-9,-16,seam));
    p.paint(0x273645,brightness,ease(7,1,lower));
    p.paint(0xa23934,brightness,edge(seam+7,11.41));
    p.paint(0x263039,brightness,edge(seam+33,7.21));
    if(a>285){
      const rib=y-1139+.77*(a-514);
      p.paint(0x1e3541,brightness,ease(6,-6,rib))
    }
    const branch=y-1356+.128*a;
    p.seamLine(branch,1.613,.619);
    p.stitch(branch-6,x,0x9cacb1,.31);
    if(tape){
      p.paint(0x202128,brightness,edge(x,5.14));
      p.paint(0x736d64,brightness+.189*cos(y*1.94),edge(x,1.834));
      const slider=max(a-5.193,abs(y-1407)-17.41);
      p.paint(0x7b847d,brightness+.13*cos(x*.721),1-ease(-1.1,.27,slider));
      p.stitch(a-8.31,y,0xaba9a1,.54);
      p.seamLine(a-5.4,1.013);
      inset(p,112,1076,58,-.355,0x313735)
    }
    p.stitch(seam+8,x);
    p.rough=.754
  }else{
    // A lightly washed saddle-coloured flight jacket. Preserve the fine
    // seams and welt pockets already present on the source fabric.
    const satin=clip(.344+luma*.0116,.39,1.462);
    const sleeve=a>184;
    const band=sleeve?p.remaining-31.37:y-1068-.035*x;
    const rib=sleeve?p.turn*37:x*.87;
    const bib=sleeve?104.32-p.reach:y-1301+.169*a;
    const gain=satin*crinkle;
    p.paint(0x9a5631,gain);
    p.paint(0x542f27,gain+.05,ease(-4,4,bib));
    p.paint(0x392b28,.746+.079*sin(rib)+.29*satin,ease(2.1,-1.3,band));
    p.stitch(band-3.89,sleeve?p.turn*41:x,0xb09a82,.271);
    p.seamLine(band,1.91,.829);
    if(a<8&&z>31)p.paint(0x594435,1.+.21*grain);
    p.stitch(bib-6,x,0xe8b586,.33);p.seamLine(bib,1.41,.826);
    p.high+=.104*weft+.114*sin(rib)*ease(1,-.7,band);
    p.rough=.712
  }
}

function cable(p){
  const {x,y,z,a,crinkle,grain}=p;
  const sleeve=p.cut===cut.sleeve;
  const across=sleeve?8*45*p.turn/tau:x+.17*z+.74*p.seam;
  const along=sleeve?p.reach:y+.027*z;
  const wave=along*.154+.13*grain;
  const u=fringe(across,45);
  const twist=fringe(across+4.27*sin(wave),45);
  const back=fringe(across-4.27*sin(wave),45);
  const cord=max(edge(twist,3.41),edge(back,3.41));
  const rope=cos(1.01*across+.713*sin(.87*along));
  const split=edge(u-9.73,.93)+edge(u-16.13,.96);
  const rib=.993+.064*rope+.031*grain+.059*cord-.117*split;
  const old=clip(p.luma/141,.343,1.257);
  const light=rib*(.412+.581*old)*crinkle;
  p.paint(0xd2bc9d,light,.877);
  p.high=.781*cord+.152*rope-.431*split;
  if(sleeve&&p.remaining<64){
    const t=p.remaining;
    p.paint(0xba9e80,light,ease(56,49,t));
    p.paint(0x893830,light,edge(t-34.,3.37));
    p.paint(0x6c4533,light,edge(t-23.,1.83));
    p.seamLine(t-53)
  }
  p.rough=.914
}

// Keep fingers, hands and exposed skin clear of the cloth treatment.
// The wider region below a long coat is still denim, not outerwear.
export function dye(model,panel,map,field){
  const {id}=model,p=new Thread(id);
  const arm=sleeveFrame(model),surface=folds(panel,map);
  for(let i=0;i<panel.active.length;i++)if(panel.active[i]){
    const k=i*4;
    p.read(panel,i,map,k);
    const {a,y,cut:piece}=p;
    const thermal=piece===cut.thermal;
    p.fold=surface[i];
    if(piece===cut.sleeve||thermal||id==='f04'&&a>179)arm(p);
    if(piece===cut.shell||piece===cut.sleeve||piece===cut.lining||piece===cut.crew||thermal){
      p.mask=thermal?ease(.619,.278,panel.skin[i]):1.;
      if(id==='f05'||id==='f09')baffle(p);
      else if(id==='f07')utility(p);
      else if(id==='m07'||id==='m11')checks(p);
      else if(id==='f14')cable(p);
      else if(id==='m06'||id==='m16'||id==='m20'||id==='m09')cotton(p);
      else jacket(p);
      drape(p)
    }else if(id==='m04'&&piece===cut.trim&&p.b>p.r*1.27){
      p.mask=1;p.paint(0xa47233,p.crinkle+.053*p.weft);p.rough=.84
    }else if(piece===cut.sock){
      p.mask=1;
      p.paint(0x60565a,.97+.082*cos(.723*p.x+.44*p.z)+.018*p.grain);
      p.rough=.838
    }else if(piece===cut.denim&&y>104&&a<219){
      const ink=.726+.139*clip((p.luma-48)*.0113);
      if(['f05','f07','m09','m11','m16'].includes(id)){
        // A dark indigo wash leaves the folds along the thighs and knees.
        p.mask=.651;p.r*=ink*.741;p.g*=ink*.867;p.b*=ink;
        p.rough=.885
      }else if(id==='f04'||id==='m04'){
        p.mask=.641;p.r*=.973;p.g*=.94;p.b*=.846;p.rough=.861
      }
    }else if(id==='f09'&&y<83){
      const toe=ease(-41,23,p.z);
      p.mask=.98;
      p.paint(0x272c30,p.crinkle+.033*p.seam);
      p.paint(0xb8b4a1,.733+.178*toe,edge(y-5.,10.97));
      p.rough=.812
    }
    p.finish(panel,i,map,k,field)
  }
}
