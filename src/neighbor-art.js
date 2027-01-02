// Custom 2D canvas artwork, maps, plaques, and illuminated displays for the
// eight public interiors around Memorial Union. Packed onto each venue's sign
// atlas by VenueBuilder.sign() at visit time (never called in Node).

const SANS='"DM Sans Variable",sans-serif';
const SERIF='"Fraunces Variable",Georgia,serif';

function rr(c,x,y,w,h,r){
  c.beginPath();
  c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);
  c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);
  c.closePath()
}

// Architectural university plaque with subtle metallic sheen & gold hairline rule.
export function plaque(text,sub,{bg='#5c1824',bg2='#3d0f18',fg='#fbf3e4',accent='#d8b068',serif=false}={}){
  return {text,sub,bg,fg,px:135,draw(c,w,h){
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,bg);g.addColorStop(1,bg2);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const pad=Math.max(4,Math.min(w,h)*.08);
    c.strokeStyle=accent;c.lineWidth=Math.max(1.5,h*.028);
    c.strokeRect(pad,pad,w-2*pad,h-2*pad);
    c.fillStyle=accent;
    for(const sx of [pad+5,w-pad-5])for(const sy of [pad+5,h-pad-5]){
      c.beginPath();c.arc(sx,sy,Math.max(1.5,h*.022),0,Math.PI*2);c.fill()
    }
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';
    const fam=serif?SERIF:SANS;
    c.font=`700 ${h*(sub?.38:.50)}px ${fam}`;
    c.fillText(text,w/2,h*(sub?.37:.52),w*.86);
    if(sub){
      c.strokeStyle=accent;c.globalAlpha=.55;c.lineWidth=1.2;
      c.beginPath();c.moveTo(w*.28,h*.58);c.lineTo(w*.72,h*.58);c.stroke();
      c.globalAlpha=1;
      c.fillStyle=accent;c.font=`600 ${h*.21}px ${SANS}`;
      c.fillText(sub.toUpperCase(),w/2,h*.75,w*.86)
    }
  }}
}

// Illuminated broadcast studio ON AIR lightbox.
export function onAirSign(){
  return {text:'ON AIR',bg:'#3a060b',fg:'#ffffff',px:160,draw(c,w,h){
    c.fillStyle='#191a1d';c.fillRect(0,0,w,h);
    const m=Math.max(4,h*.09);
    const g=c.createRadialGradient(w*.5,h*.5,h*.05,w*.5,h*.5,w*.62);
    g.addColorStop(0,'#ff3832');g.addColorStop(.55,'#d9161c');g.addColorStop(1,'#8c0910');
    c.fillStyle=g;rr(c,m,m,w-2*m,h-2*m,h*.08);c.fill();
    c.strokeStyle='rgba(255,210,200,.45)';c.lineWidth=Math.max(1.5,h*.03);c.stroke();
    // Subtle top specular highlight on acrylic diffuser
    const sheen=c.createLinearGradient(0,m,0,h*.48);
    sheen.addColorStop(0,'rgba(255,255,255,.26)');sheen.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=sheen;c.fillRect(m+2,m+2,w-2*m-4,h*.36);
    c.fillStyle='#fff6f0';c.textAlign='center';c.textBaseline='middle';
    c.font=`900 ${h*.56}px ${SANS}`;
    c.fillText('ON AIR',w/2,h*.53,w*.82)
  }}
}

// Framed gallery painting with cream linen mat and painterly campus/Wisconsin scenes.
export function painting(theme,caption=''){
  return {bg:'#f0e6d2',px:115,draw(c,w,h){
    // Linen mat
    c.fillStyle='#efe6d4';c.fillRect(0,0,w,h);
    const mx=w*.08,my=h*.09,iw=w-2*mx,ih=h-2*my-(caption?h*.07:0);
    c.strokeStyle='#b99c68';c.lineWidth=Math.max(1.2,w*.01);
    c.strokeRect(mx-2,my-2,iw+4,ih+4);
    c.save();c.beginPath();c.rect(mx,my,iw,ih);c.clip();c.translate(mx,my);
    if(theme==='mendota'){
      const sky=c.createLinearGradient(0,0,0,ih*.6);
      sky.addColorStop(0,'#2c4e78');sky.addColorStop(.55,'#d98454');sky.addColorStop(1,'#f6c97a');
      c.fillStyle=sky;c.fillRect(0,0,iw,ih*.6);
      // Warm sun disc
      c.fillStyle='#fff1b8';c.beginPath();c.arc(iw*.66,ih*.48,ih*.09,0,Math.PI*2);c.fill();
      // Picnic Point peninsula silhouette
      c.fillStyle='#2b3f36';c.beginPath();c.moveTo(0,ih*.58);c.lineTo(iw*.22,ih*.48);c.lineTo(iw*.46,ih*.54);
      c.lineTo(iw*.56,ih*.58);c.closePath();c.fill();
      // Lake water + shimmer
      const lake=c.createLinearGradient(0,ih*.58,0,ih);
      lake.addColorStop(0,'#c97b52');lake.addColorStop(.35,'#355a7e');lake.addColorStop(1,'#182d46');
      c.fillStyle=lake;c.fillRect(0,ih*.58,iw,ih*.42);
      c.fillStyle='rgba(255,228,150,.55)';
      for(let i=0;i<11;i++)c.fillRect(iw*(.58+((i*17)%10)*.014),ih*(.6+i*.032),iw*(.16-i*.008),ih*.014);
      // Sailboat
      c.fillStyle='#fff8ec';c.beginPath();c.moveTo(iw*.35,ih*.68);c.lineTo(iw*.38,ih*.4);c.lineTo(iw*.47,ih*.68);c.closePath();c.fill();
      c.fillStyle='#3d241b';c.fillRect(iw*.32,ih*.68,iw*.18,ih*.035)
    }else if(theme==='bascom'){
      const sky=c.createLinearGradient(0,0,0,ih*.55);
      sky.addColorStop(0,'#4f7ea8');sky.addColorStop(1,'#d8e6f0');
      c.fillStyle=sky;c.fillRect(0,0,iw,ih);
      // Green Bascom Hill slope
      const hill=c.createLinearGradient(0,ih*.55,0,ih);
      hill.addColorStop(0,'#5d8242');hill.addColorStop(1,'#38572a');
      c.fillStyle=hill;c.fillRect(0,ih*.56,iw,ih*.44);
      // Bascom Hall limestone facade + portico
      c.fillStyle='#dfd3ba';c.fillRect(iw*.22,ih*.32,iw*.56,ih*.28);
      c.fillStyle='#cbbba0';c.beginPath();c.moveTo(iw*.35,ih*.32);c.lineTo(iw*.5,ih*.2);c.lineTo(iw*.65,ih*.32);c.closePath();c.fill();
      c.fillStyle='#efe6d2';
      for(let i=0;i<6;i++)c.fillRect(iw*(.38+i*.046),ih*.33,iw*.018,ih*.25);
      // Autumn elms flanking
      for(const [cx,cy,r,col] of [[.14,.46,.14,'#c97b2c'],[.86,.44,.15,'#b85428'],[.08,.56,.11,'#d8a136'],[.91,.55,.12,'#8c3e22']]){
        c.fillStyle=col;c.beginPath();c.arc(iw*cx,ih*cy,ih*r,0,Math.PI*2);c.fill()
      }
      // Brick walkway
      c.fillStyle='#b8a894';c.beginPath();c.moveTo(iw*.46,ih*.6);c.lineTo(iw*.54,ih*.6);c.lineTo(iw*.66,ih);c.lineTo(iw*.34,ih);c.closePath();c.fill()
    }else if(theme==='capitol'){
      const sky=c.createLinearGradient(0,0,0,ih*.75);
      sky.addColorStop(0,'#1f3354');sky.addColorStop(.55,'#5d5878');sky.addColorStop(1,'#e2a173');
      c.fillStyle=sky;c.fillRect(0,0,iw,ih);
      // Capitol granite wings & glowing dome
      c.fillStyle='#e8e1d2';
      c.fillRect(iw*.18,ih*.6,iw*.64,ih*.22);
      c.fillRect(iw*.38,ih*.42,iw*.24,ih*.2);
      c.beginPath();c.arc(iw*.5,ih*.42,iw*.11,Math.PI,0);c.fill();
      c.fillRect(iw*.475,ih*.22,iw*.05,ih*.12);
      c.fillStyle='#f3c868';c.beginPath();c.arc(iw*.5,ih*.2,iw*.018,0,Math.PI*2);c.fill();
      // Foreground State Street treeline & lamps
      c.fillStyle='#242c38';c.fillRect(0,ih*.8,iw,ih*.2);
      c.fillStyle='#ffd88a';
      for(let i=0;i<6;i++){c.beginPath();c.arc(iw*(.15+i*.14),ih*.84,iw*.014,0,Math.PI*2);c.fill()}
    }else if(theme==='redgym'){
      const sky=c.createLinearGradient(0,0,0,ih*.55);
      sky.addColorStop(0,'#5d8cb5');sky.addColorStop(1,'#e8e2d4');
      c.fillStyle=sky;c.fillRect(0,0,iw,ih);
      c.fillStyle='#2c5875';c.fillRect(0,ih*.72,iw,ih*.28);
      c.fillStyle='#5c7d44';c.fillRect(0,ih*.62,iw,ih*.14);
      // Romanesque red brick castle + corner turrets
      c.fillStyle='#8c362c';c.fillRect(iw*.22,ih*.36,iw*.56,ih*.3);
      for(const tx of [.18,.74]){
        c.fillStyle='#993d32';c.fillRect(iw*tx,ih*.24,iw*.09,ih*.42);
        c.fillStyle='#3d3430';c.beginPath();c.moveTo(iw*(tx-.01),ih*.24);c.lineTo(iw*(tx+.045),ih*.1);c.lineTo(iw*(tx+.1),ih*.24);c.closePath();c.fill()
      }
      c.fillStyle='#403532';c.beginPath();c.moveTo(iw*.2,ih*.36);c.lineTo(iw*.5,ih*.18);c.lineTo(iw*.8,ih*.36);c.closePath();c.fill();
      c.fillStyle='#26282e';
      for(let i=0;i<5;i++)c.fillRect(iw*(.3+i*.09),ih*.44,iw*.045,ih*.12)
    }else if(theme==='terrace'){
      const sky=c.createLinearGradient(0,0,0,ih*.48);
      sky.addColorStop(0,'#3b78b8');sky.addColorStop(1,'#b5d7ef');
      c.fillStyle=sky;c.fillRect(0,0,iw,ih*.5);
      c.fillStyle='#245c8a';c.fillRect(0,ih*.48,iw,ih*.26);
      c.fillStyle='#c9beaa';c.fillRect(0,ih*.72,iw,ih*.28);
      // Iconic sunburst chairs (orange, yellow, green)
      const cols=['#e07a24','#eab834','#4b8c48','#e07a24','#eab834'];
      cols.forEach((col,i)=>{
        const cx=iw*(.16+i*.17),cy=ih*.78;
        c.fillStyle=col;c.beginPath();c.arc(cx,cy,ih*.09,0,Math.PI*2);c.fill();
        c.fillStyle='#fff6df';c.beginPath();c.arc(cx,cy,ih*.03,0,Math.PI*2);c.fill()
      });
      // Overhead tree canopy
      c.fillStyle='#3d6b34';
      for(const cx of [.1,.32,.7,.92]){c.beginPath();c.arc(iw*cx,ih*.08,ih*.18,0,Math.PI*2);c.fill()}
    }else if(theme==='botany'){
      c.fillStyle='#f6efe0';c.fillRect(0,0,iw,ih);
      // Botanical study stems & prairie coneflowers
      c.strokeStyle='#3d6338';c.lineWidth=Math.max(2,iw*.018);
      for(const [x0,x1,y1,col] of [[.35,.28,.3,'#9e3c5a'],[.5,.52,.22,'#d99a2b'],[.65,.72,.34,'#5374a8']]){
        c.beginPath();c.moveTo(iw*.5,ih*.88);c.quadraticCurveTo(iw*x0,ih*.58,iw*x1,ih*y1);c.stroke();
        c.fillStyle=col;
        for(let k=0;k<7;k++){
          const a=k*Math.PI*2/7;
          c.beginPath();c.ellipse(iw*x1+Math.cos(a)*iw*.06,ih*y1+Math.sin(a)*ih*.05,iw*.04,ih*.025,a,0,Math.PI*2);c.fill()
        }
        c.fillStyle='#4a2c1c';c.beginPath();c.arc(iw*x1,ih*y1,iw*.03,0,Math.PI*2);c.fill()
      }
      c.fillStyle='#4b7042';
      for(const [lx,ly,rot] of [[.42,.66,-.5],[.58,.6,.5],[.45,.52,-.4]]){
        c.beginPath();c.ellipse(iw*lx,ih*ly,iw*.09,ih*.03,rot,0,Math.PI*2);c.fill()
      }
    }else if(theme==='abstract-uw'){
      c.fillStyle='#f5ece0';c.fillRect(0,0,iw,ih);
      c.fillStyle='#9b1e2d';c.beginPath();c.arc(iw*.34,ih*.48,ih*.32,0,Math.PI*2);c.fill();
      c.fillStyle='#d6a244';c.fillRect(iw*.42,ih*.18,iw*.42,ih*.38);
      c.fillStyle='#24384f';c.beginPath();c.moveTo(iw*.18,ih*.84);c.lineTo(iw*.52,ih*.44);c.lineTo(iw*.86,ih*.84);c.closePath();c.fill();
      c.strokeStyle='#faf3e6';c.lineWidth=Math.max(2,iw*.02);
      c.beginPath();c.moveTo(iw*.14,ih*.34);c.lineTo(iw*.86,ih*.68);c.stroke()
    }else{
      // Historic Library Mall / Neoclassical colonnade sepia etching
      const g=c.createLinearGradient(0,0,0,ih);
      g.addColorStop(0,'#e8dcc4');g.addColorStop(1,'#c9b592');
      c.fillStyle=g;c.fillRect(0,0,iw,ih);
      c.fillStyle='#6b553b';c.fillRect(iw*.12,ih*.24,iw*.76,ih*.08);c.fillRect(iw*.1,ih*.76,iw*.8,ih*.08);
      for(let i=0;i<7;i++){
        c.fillStyle='#f2e8d4';c.fillRect(iw*(.16+i*.108),ih*.32,iw*.055,ih*.44);
        c.strokeStyle='#5a452e';c.lineWidth=1;c.strokeRect(iw*(.16+i*.108),ih*.32,iw*.055,ih*.44)
      }
      c.fillStyle='#4f3c28';c.fillRect(0,ih*.84,iw,ih*.16)
    }
    c.restore();
    if(caption){
      c.fillStyle='#4d3c28';c.textAlign='center';c.textBaseline='middle';
      c.font=`600 ${h*.055}px ${SERIF}`;
      c.fillText(caption,w/2,h-my*.55,w*.85)
    }
  }}
}

// Science Hall cartographic maps: Wisconsin topographic relief & Great Lakes glacial geology.
export function wisconsinMap(kind='relief'){
  return {bg:'#f0e7d4',px:125,draw(c,w,h){
    c.fillStyle='#efe6d2';c.fillRect(0,0,w,h);
    const p=w*.05;
    c.strokeStyle='#4f3e2c';c.lineWidth=2.4;c.strokeRect(p,p,w-2*p,h-2*p);
    c.strokeStyle='#8c7456';c.lineWidth=1;c.strokeRect(p+5,p+5,w-2*p-10,h-2*p-10);
    // Water background (Lake Superior & Lake Michigan)
    c.fillStyle='#b8d0dc';c.fillRect(p+6,p+6,w-2*p-12,h-2*p-12);
    // Subtle lat/lon graticule
    c.strokeStyle='rgba(70,92,106,.22)';c.lineWidth=1;
    for(let i=1;i<6;i++){
      c.beginPath();c.moveTo(p+6,p+i*(h-2*p)/6);c.lineTo(w-p-6,p+i*(h-2*p)/6);c.stroke();
      c.beginPath();c.moveTo(p+i*(w-2*p)/6,p+6);c.lineTo(p+i*(w-2*p)/6,h-p-6);c.stroke()
    }
    if(kind==='relief'){
      // Stylized Wisconsin outline with physiographic elevation bands
      c.save();c.beginPath();
      c.moveTo(w*.30,h*.18);c.lineTo(w*.58,h*.22);c.lineTo(w*.74,h*.32);c.lineTo(w*.79,h*.42);
      c.lineTo(w*.72,h*.48);c.lineTo(w*.75,h*.64);c.lineTo(w*.73,h*.82);c.lineTo(w*.34,h*.82);
      c.lineTo(w*.24,h*.68);c.lineTo(w*.21,h*.46);c.lineTo(w*.25,h*.28);c.closePath();
      const grad=c.createLinearGradient(w*.25,h*.2,w*.75,h*.82);
      grad.addColorStop(0,'#7b9d68');grad.addColorStop(.4,'#b7c48a');grad.addColorStop(.7,'#d7c188');grad.addColorStop(1,'#8eb07c');
      c.fillStyle=grad;c.fill();
      c.strokeStyle='#3d3122';c.lineWidth=2;c.stroke();
      // Driftless area & Kettle Moraine contours
      c.strokeStyle='rgba(128,82,42,.55)';c.lineWidth=1.4;
      for(let r=1;r<=4;r++){
        c.beginPath();c.ellipse(w*.38,h*.64,w*.04*r,h*.035*r,-.3,0,Math.PI*2);c.stroke();
        c.beginPath();c.ellipse(w*.56,h*.34,w*.04*r,h*.028*r,.2,0,Math.PI*2);c.stroke()
      }
      // Madison red star + Four Lakes
      c.fillStyle='#2b688a';c.beginPath();c.ellipse(w*.55,h*.71,w*.022,h*.016,.3,0,Math.PI*2);c.fill();
      c.fillStyle='#a8202c';c.beginPath();c.arc(w*.55,h*.71,w*.016,0,Math.PI*2);c.fill();
      c.restore();
      // Title cartouche
      c.fillStyle='rgba(246,238,220,.92)';c.fillRect(w*.1,h*.85,w*.8,h*.09);
      c.fillStyle='#2e241a';c.textAlign='center';c.textBaseline='middle';
      c.font=`700 ${h*.042}px ${SERIF}`;c.fillText('STATE OF WISCONSIN · PHYSIOGRAPHIC RELIEF',w/2,h*.895,w*.76)
    }else{
      // Upper Great Lakes & Glacial Lobes
      c.fillStyle='#d4c9ab';c.fillRect(p+6,p+6,w-2*p-12,h-2*p-12);
      c.fillStyle='#5c93b5';
      // Superior, Michigan, Huron stylized basins
      c.beginPath();c.ellipse(w*.42,h*.28,w*.24,h*.08,-.15,0,Math.PI*2);c.fill();
      c.beginPath();c.ellipse(w*.56,h*.56,w*.07,h*.22,.12,0,Math.PI*2);c.fill();
      c.beginPath();c.ellipse(w*.74,h*.5,w*.12,h*.14,-.3,0,Math.PI*2);c.fill();
      // Glacial moraine arcs
      c.strokeStyle='#9a4734';c.lineWidth=2;c.setLineDash([5,3]);
      for(let i=0;i<4;i++){
        c.beginPath();c.arc(w*.48,h*.36,w*(.16+i*.08),.35,Math.PI-.35);c.stroke()
      }
      c.setLineDash([]);
      c.fillStyle='rgba(246,238,220,.92)';c.fillRect(w*.1,h*.85,w*.8,h*.09);
      c.fillStyle='#2e241a';c.textAlign='center';c.textBaseline='middle';
      c.font=`700 ${h*.042}px ${SERIF}`;c.fillText('GLACIAL GEOLOGY · UPPER GREAT LAKES',w/2,h*.895,w*.76)
    }
    // Compass rose
    const rx=w*.84,ry=h*.2,R=Math.min(w,h)*.065;
    c.strokeStyle='#3d3122';c.lineWidth=1.4;
    c.beginPath();c.moveTo(rx,ry-R);c.lineTo(rx,ry+R);c.moveTo(rx-R,ry);c.lineTo(rx+R,ry);c.stroke();
    c.fillStyle='#9b1e2d';c.beginPath();c.moveTo(rx,ry-R);c.lineTo(rx+R*.28,ry);c.lineTo(rx-R*.28,ry);c.closePath();c.fill()
  }}
}

// One Alumni Place backlit UW Alumni crest & heritage timeline murals.
export function alumniMural(panel='crest'){
  return {bg:'#8f1c2b',px:125,draw(c,w,h){
    if(panel==='crest'){
      const g=c.createRadialGradient(w*.5,h*.45,h*.05,w*.5,h*.5,w*.65);
      g.addColorStop(0,'#b82436');g.addColorStop(1,'#6b121e');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.strokeStyle='#e2be76';c.lineWidth=3;c.strokeRect(10,10,w-20,h-20);
      // Stylized Wisconsin shield crest
      const cx=w/2,cy=h*.4,r=Math.min(w,h)*.24;
      c.fillStyle='#faf3e4';
      c.beginPath();c.moveTo(cx-r,cy-r*.85);c.lineTo(cx+r,cy-r*.85);c.lineTo(cx+r,cy+r*.1);
      c.quadraticCurveTo(cx+r*.8,cy+r*.85,cx,cy+r*1.08);c.quadraticCurveTo(cx-r*.8,cy+r*.85,cx-r,cy+r*.1);c.closePath();c.fill();
      c.strokeStyle='#d6ab56';c.lineWidth=3;c.stroke();
      // Bold W inside shield
      c.fillStyle='#9b1b2b';c.textAlign='center';c.textBaseline='middle';
      c.font=`900 ${r*1.25}px ${SERIF}`;c.fillText('W',cx,cy+r*.06);
      c.fillStyle='#fff6e6';c.font=`700 ${h*.11}px ${SERIF}`;
      c.fillText('ONE ALUMNI PLACE',cx,h*.77,w*.88);
      c.fillStyle='#e8c67e';c.font=`600 ${h*.065}px ${SANS}`;
      c.fillText('EST. 1848  •  WELCOME BACK, BADGERS',cx,h*.89,w*.88)
    }else{
      c.fillStyle='#f4ecdc';c.fillRect(0,0,w,h);
      c.strokeStyle='#b89048';c.lineWidth=2.5;c.strokeRect(8,8,w-16,h-16);
      c.fillStyle='#8c1b29';c.fillRect(8,8,w-16,h*.16);
      c.fillStyle='#fff7ea';c.textAlign='center';c.textBaseline='middle';
      c.font=`700 ${h*.075}px ${SANS}`;
      c.fillText(panel==='left'?'HERITAGE  1848 – 1928':'TRADITION  1950 – TODAY',w/2,8+h*.08,w*.86);
      const items=panel==='left'
        ?[['1848','University of Wisconsin founded'],['1888','Science Hall opens on Park St'],['1900','Historical Society Reading Room'],['1928','Memorial Union & Terrace open']]
        :[['1953','Memorial Library opens on Mall'],['1972','Lakeshore path & Mendota piers'],['2017','Alumni Park & Welcome Center'],['TODAY','470,000+ Badgers worldwide']];
      c.strokeStyle='#c99d4a';c.lineWidth=2;
      c.beginPath();c.moveTo(w*.22,h*.26);c.lineTo(w*.22,h*.88);c.stroke();
      items.forEach(([yr,txt],i)=>{
        const y=h*(.31+i*.17);
        c.fillStyle='#9b1e2d';c.beginPath();c.arc(w*.22,y,h*.026,0,Math.PI*2);c.fill();
        c.fillStyle='#7c1925';c.textAlign='left';c.font=`800 ${h*.062}px ${SANS}`;c.fillText(yr,w*.28,y-h*.025);
        c.fillStyle='#3c3228';c.font=`500 ${h*.05}px ${SANS}`;c.fillText(txt,w*.28,y+h*.035,w*.66)
      })
    }
  }}
}

// Radio Hall broadcast plaques, glowing analog VU meters, and live studio waveform monitor.
export function broadcastDisplay(kind='wha'){
  return {bg:'#1b1d22',px:150,draw(c,w,h){
    if(kind==='vu'){
      c.fillStyle='#16181c';c.fillRect(0,0,w,h);
      for(let m=0;m<2;m++){
        const mx=m?w*.52:w*.04,mw=w*.44,my=h*.1,mh=h*.8;
        const g=c.createLinearGradient(mx,my,mx,my+mh);
        g.addColorStop(0,'#ffe8a6');g.addColorStop(1,'#e6b656');
        c.fillStyle=g;rr(c,mx,my,mw,mh,4);c.fill();
        c.strokeStyle='#2c261c';c.lineWidth=1.5;
        c.beginPath();c.arc(mx+mw/2,my+mh*1.05,mh*.78,Math.PI*1.18,Math.PI*1.82);c.stroke();
        c.strokeStyle='#c92222';c.lineWidth=2.5;
        c.beginPath();c.arc(mx+mw/2,my+mh*1.05,mh*.78,Math.PI*1.66,Math.PI*1.82);c.stroke();
        // Needle
        const ang=Math.PI*(m?1.58:1.48);
        c.strokeStyle='#181410';c.lineWidth=2;
        c.beginPath();c.moveTo(mx+mw/2,my+mh*1.02);
        c.lineTo(mx+mw/2+Math.cos(ang)*mh*.82,my+mh*1.02+Math.sin(ang)*mh*.82);c.stroke();
        c.fillStyle='#2a2016';c.textAlign='center';c.font=`800 ${mh*.22}px ${SANS}`;
        c.fillText(m?'VU  R':'VU  L',mx+mw/2,my+mh*.74)
      }
    }else if(kind==='waveform'){
      c.fillStyle='#0f1822';c.fillRect(0,0,w,h);
      c.fillStyle='#1c2b3a';c.fillRect(0,0,w,h*.2);
      c.fillStyle='#ff4d45';c.beginPath();c.arc(w*.08,h*.1,h*.045,0,Math.PI*2);c.fill();
      c.fillStyle='#e8f2f8';c.textAlign='left';c.textBaseline='middle';
      c.font=`700 ${h*.1}px ${SANS}`;c.fillText('LIVE  •  WHA 970 AM  •  STUDIO A',w*.14,h*.1,w*.8);
      // Multi-track waveforms
      const tracks=[['#3fd1a8',.42],['#52a8ff',.68],['#f2b84b',.86]];
      tracks.forEach(([col,cy],t)=>{
        c.strokeStyle=col;c.lineWidth=1.8;c.beginPath();
        for(let i=0;i<=48;i++){
          const x=w*(.04+i*.92/48),amp=Math.abs(Math.sin(i*.65+t*2.1)*Math.cos(i*.23+t))*h*.09;
          c.moveTo(x,h*cy-amp);c.lineTo(x,h*cy+amp)
        }
        c.stroke()
      })
    }else{
      // Historic WHA copper/cream plaque
      c.fillStyle='#2a221c';c.fillRect(0,0,w,h);
      c.strokeStyle='#c99352';c.lineWidth=3;c.strokeRect(8,8,w-16,h-16);
      // Broadcast tower icon
      c.strokeStyle='#e0ad6c';c.lineWidth=2;
      c.beginPath();c.moveTo(w*.14,h*.8);c.lineTo(w*.2,h*.24);c.lineTo(w*.26,h*.8);c.stroke();
      for(let r=1;r<=3;r++){
        c.beginPath();c.arc(w*.2,h*.24,r*h*.07,-.8,.8);c.stroke();
        c.beginPath();c.arc(w*.2,h*.24,r*h*.07,Math.PI-.8,Math.PI+.8);c.stroke()
      }
      c.fillStyle='#f8ebd2';c.textAlign='left';c.textBaseline='middle';
      c.font=`800 ${h*.18}px ${SERIF}`;c.fillText('9XM · WHA · 1917',w*.34,h*.3,w*.6);
      c.fillStyle='#dfb272';c.font=`700 ${h*.11}px ${SANS}`;c.fillText('OLDEST STATION IN THE NATION',w*.34,h*.54,w*.6);
      c.fillStyle='#d4c5ae';c.font=`500 ${h*.095}px ${SANS}`;c.fillText('Wisconsin Public Radio  •  Radio Hall',w*.34,h*.75,w*.6)
    }
  }}
}

// Water Science & Engineering Laboratory displays: Lake Mendota bathymetry & water quality telemetry.
export function limnologyDisplay(kind='bathymetry'){
  return {bg:'#0d1e2b',px:135,draw(c,w,h){
    c.fillStyle='#0c1c28';c.fillRect(0,0,w,h);
    c.strokeStyle='#38708a';c.lineWidth=2;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='#133044';c.fillRect(4,4,w-8,h*.16);
    c.fillStyle='#d8f4ff';c.textAlign='left';c.textBaseline='middle';
    c.font=`700 ${h*.082}px ${SANS}`;
    if(kind==='bathymetry'){
      c.fillText('LAKE MENDOTA  •  BATHYMETRIC SURVEY (m)',w*.05,h*.1,w*.9);
      // Concentric depth contours
      const depths=[['#3589a8',.39,.32],['#246c8e',.32,.25],['#195070',.24,.18],['#103752',.15,.11],['#092338',.08,.06]];
      depths.forEach(([col,rx,ry])=>{
        c.fillStyle=col;c.beginPath();c.ellipse(w*.48,h*.56,w*rx,h*ry,-.18,0,Math.PI*2);c.fill();
        c.strokeStyle='rgba(160,230,255,.35)';c.lineWidth=1;c.stroke()
      });
      // Picnic Point spit
      c.fillStyle='#5c7d48';c.beginPath();c.moveTo(w*.14,h*.74);c.lineTo(w*.38,h*.64);c.lineTo(w*.4,h*.68);c.lineTo(w*.2,h*.82);c.closePath();c.fill();
      // Mendota buoy dot
      c.fillStyle='#ffcf48';c.beginPath();c.arc(w*.5,h*.54,h*.032,0,Math.PI*2);c.fill();
      c.fillStyle='#9ad8ee';c.font=`600 ${h*.055}px ${SANS}`;
      c.fillText('MAX DEPTH 25.3 m   •   BUOY STATION #1',w*.05,h*.91,w*.9)
    }else if(kind==='telemetry'){
      c.fillText('LIMNOLOGY TELEMETRY  •  REAL-TIME SENSORS',w*.05,h*.1,w*.9);
      const cards=[['TEMP','14.2 °C','#4ad8ff'],['DO','8.6 mg/L','#48e09e'],['SECCHI','3.9 m','#f5c654']];
      cards.forEach(([k,v,col],i)=>{
        const bx=w*(.04+i*.315),bw=w*.29;
        c.fillStyle='#132a3a';c.fillRect(bx,h*.22,bw,h*.24);
        c.fillStyle='#8ab4c8';c.font=`600 ${h*.055}px ${SANS}`;c.fillText(k,bx+6,h*.28);
        c.fillStyle=col;c.font=`800 ${h*.095}px ${SANS}`;c.fillText(v,bx+6,h*.39,bw-10)
      });
      // Two waveform graphs
      c.strokeStyle='rgba(120,180,210,.2)';c.lineWidth=1;
      for(let g=0;g<4;g++){c.beginPath();c.moveTo(w*.05,h*(.54+g*.11));c.lineTo(w*.95,h*(.54+g*.11));c.stroke()}
      for(const [col,off,amp] of [['#4ad8ff',.66,.09],['#48e09e',.78,.06]]){
        c.strokeStyle=col;c.lineWidth=2.2;c.beginPath();
        for(let i=0;i<=28;i++){
          const x=w*(.05+i*.9/28),y=h*(off+Math.sin(i*.45+off*8)*amp);
          i?c.lineTo(x,y):c.moveTo(x,y)
        }
        c.stroke()
      }
    }else{
      c.fillStyle='#f4f6f5';c.fillRect(0,0,w,h);
      c.fillStyle='#1a7846';c.fillRect(0,0,w,h*.24);
      c.fillStyle='#ffffff';c.textAlign='center';c.font=`800 ${h*.14}px ${SANS}`;
      c.fillText('LAB SAFETY',w/2,h*.12);
      c.fillStyle='#1e282d';c.textAlign='left';c.font=`600 ${h*.09}px ${SANS}`;
      ['• Eye protection required','• Emergency shower & eyewash','• Fume hood sash < 45 cm','• Water Quality Lab 104'].forEach((t,i)=>
        c.fillText(t,w*.08,h*(.38+i*.16),w*.86))
    }
  }}
}

// Glowing computer monitor screen for reception, library reference, and advising desks.
export function deskScreen(title='UW–MADISON',accent='#b02030'){
  return {bg:'#132436',px:140,draw(c,w,h){
    c.fillStyle='#112233';c.fillRect(0,0,w,h);
    c.fillStyle=accent;c.fillRect(0,0,w,h*.22);
    c.fillStyle='#ffffff';c.textAlign='left';c.textBaseline='middle';
    c.font=`700 ${h*.11}px ${SANS}`;c.fillText(title,w*.06,h*.11,w*.88);
    c.fillStyle='#1d364d';c.fillRect(w*.06,h*.3,w*.56,h*.58);c.fillRect(w*.66,h*.3,w*.28,h*.58);
    c.fillStyle='#7fc6e8';
    for(let i=0;i<4;i++)c.fillRect(w*.1,h*(.38+i*.12),w*(.44-(i%2)*.12),h*.05);
    c.fillStyle='#e8c068';c.fillRect(w*.7,h*.38,w*.2,h*.14);
    c.fillStyle='#4cd29b';c.fillRect(w*.7,h*.58,w*.2,h*.2)
  }}
}

// Architectural building directory board.
export function directory(title,rows){
  return {bg:'#24201c',px:135,draw(c,w,h){
    c.fillStyle='#24201c';c.fillRect(0,0,w,h);
    c.strokeStyle='#c99e56';c.lineWidth=2.5;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle='#6c1b28';c.fillRect(8,8,w-16,h*.18);
    c.fillStyle='#fbf2e0';c.textAlign='center';c.textBaseline='middle';
    c.font=`700 ${h*.09}px ${SERIF}`;c.fillText(title,w/2,8+h*.09,w*.88);
    rows.forEach(([num,label],i)=>{
      const y=h*(.28+i*.135);
      c.fillStyle='#d8ae62';c.textAlign='left';c.font=`700 ${h*.068}px ${SANS}`;c.fillText(num,w*.08,y);
      c.fillStyle='#f2eadb';c.font=`500 ${h*.065}px ${SANS}`;c.fillText(label,w*.28,y,w*.66);
      if(i<rows.length-1){
        c.strokeStyle='rgba(201,158,86,.22)';c.lineWidth=1;
        c.beginPath();c.moveTo(w*.08,y+h*.068);c.lineTo(w*.92,y+h*.068);c.stroke()
      }
    })
  }}
}
