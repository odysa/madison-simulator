export async function bake(sources){
  const size=512,ta=Math.PI*2;
  let seed=20260313;
  function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function canvas(w=size,h=w){let e=document.createElement('canvas');e.width=w;e.height=h;return e.getContext('2d',{willReadFrequently:true})}
  let c=canvas(),all=canvas(size*4,size*8),result={};
  const clamp=v=>Math.max(0,Math.min(1,v));
  const col=(ar,n=1)=>'rgb('+ar.map(v=>Math.round(v*n)).join(',')+')';
  const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
  const line=(x,y,X,Y,w,k)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=k;c.stroke()};
  function put(i){all.drawImage(c.canvas,(i%4)*size,(i>>2)*size);c=canvas()}
  function fill(k){rect(0,0,size,size,k)}
  function swatch(sx,sy=sx){
    const data=new Float32Array(sx*sy);for(let i=0;i<data.length;i++)data[i]=rnd()-.5;
    return (x,y)=>{
      let X=x*sx/size,Y=y*sy/size,i=Math.floor(X),j=Math.floor(Y);
      let a=X-i,b=Y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
      let u=(i%sx+sx)%sx,v=(u+1)%sx,k=(j%sy+sy)%sy*sx,l=(k+sx)%(sx*sy);
      return (data[k+u]*(1-a)+data[k+v]*a)*(1-b)+(data[l+u]*(1-a)+data[l+v]*a)*b
    };
  }
  const ns=[2,4,8,16,32,64,128,256].map(v=>swatch(v));
  function fbm(x,y){let sum=0,f=.54;for(const n of ns){sum+=f*n(x,y);f*=.73}return sum}
  function filter(fn){
    const img=c.getImageData(0,0,size,size),d=img.data;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let i=(y*size+x)*4;fn(d,i,x,y);
    }
    c.putImageData(img,0,0)
  }
  function grain(rough=12,clouds=34,grainy=20){
    filter((p,i,x,y)=>{
      if(!p[i+3])return;
      let v=fbm(x,y)*clouds+(rnd()+rnd()-1)*rough+ns[7](x,y)*grainy;
      p[i]+=v;p[i+1]+=v;p[i+2]+=v
    })
  }
  // One hand-drawn, lobed maple blade. The same silhouette is used in the
  // canopy, leaf litter and the individually moving leaves.
  const mapshape=new Path2D('M0 31 L-1 16 L-16 18 L-14 13 L-29 2 L-24 1 L-26 -7 L-19 -5 L-17 -11 L-10 -3 L-13 -20 L-7 -16 L0 -31 L6 -17 L12 -21 L10 -4 L17 -11 L18 -6 L27 -9 L24 0 L30 2 L14 13 L16 18 L1 16 L1 31 Z');
  const oval=new Path2D('M0 27 Q-29 9 0 -30 Q30 9 0 27 Z');
  function leaf(x,y,w,h,ang,co,shape=mapshape,veins=true){
    c.save();c.translate(x,y);c.rotate(ang);c.scale(w/60,h/60);
    c.fillStyle=co;c.fill(shape);
    if(veins){
      c.save();c.clip(shape);c.fillStyle='rgba(255,252,192,.13)';c.fillRect(-31,-31,31,62);
      line(0,27,0,-24,1.05,'rgba(255,251,162,.48)');
      for(let j of [-1,1]){
        line(0,7,j*20,-4,.84,'rgba(255,251,162,.42)');
        line(0,8,j*18,11,.5,'rgba(255,251,162,.4)');
        line(0,-4,j*7,-15,.5,'rgba(255,251,162,.5)')
      }
      c.restore()
    }
    c.restore()
  }
  function scatter(n,min,max,palette){
    for(let i=0;i<n;i++){
      let x=rnd()*size,y=rnd()*size,w=min+rnd()*(max-min),r=rnd()*ta,k=palette[Math.floor(rnd()*palette.length)];
      let co=col(k,.6+rnd()*.62),width=w*(.55+.5*rnd());
      let shape=rnd()<.6?mapshape:oval;
      for(let X of [x,x<size/2?x+size:x-size])for(let Y of [y,y<size/2?y+size:y-size]){
        if(X< -w||X>size+w||Y< -w||Y>size+w)continue;
        leaf(X+1,Y+1.4,width,w,r,'rgba(44,27,6,.44)',shape,false);
        leaf(X,Y,width,w,r,co,shape,w>9);
      }
    }
  }
  function bricks(cols,rows,colors,mortar,pad,bevel=1,stagger=true){
    const w=size/cols,h=size/rows;
    fill(mortar);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      let k=colors[Math.floor(rnd()*colors.length)],v=.88+rnd()*.24;
      let x=(i-(stagger?(j%2)*.5:0))*w,y=j*h;
      for(let a of x<0?[x,x+size]:[x]){
        rect(a+pad*.5,y+pad*.5,w-pad,h-pad,col(k,v));
        rect(a+pad*.5,y+pad*.5,w-pad,bevel,col(k,v*1.13));
        rect(a+pad*.5,y+h-bevel-pad*.5,w-pad,bevel,col(k,v*.72));
        rect(a+w-bevel-pad*.5,y+pad*.5,bevel,h-pad,col(k,v*.81));
      }
    }
  }
  // Surface layers 0–15. Material colors are calibrated for warm sun.
  const autumn=[[222,135,22],[210,172,54],[178,91,22],[209,91,12],[140,63,21],[152,122,32],[119,73,27],[164,53,13],[235,166,27]];
  fill('#fff');put(0);
  fill('#85843d');
  for(let i=0;i<142000;i++){
    let x=rnd()*size,y=rnd()*size,v=.36+rnd()*.96;
    let color=col([128+rnd()*42,143+rnd()*22,54+rnd()*25],v);
    line(x,y,x+rnd()*6-3,y-rnd()*9,rnd()*1.8+.65,color)
  }
  scatter(56,5,14,autumn);
  grain(20,50,45);put(1);
  fill('#c6bfae');grain(23,26,18);put(2);
  fill('#555450');grain(40,14,26);
  for(let i=0;i<4600;i++)rect(rnd()*size,rnd()*size,.8+rnd()*1.5,.8+rnd(),'rgba(238,228,212,.25)');
  put(3);
  bricks(7,14,[[168,89,61],[177,92,66],[183,95,68],[167,100,85]],'#918071',2.2,1.7);grain(19,32,24);put(4);
  fill('#c9ad82');grain(61,36,72);
  for(let i=0;i<9600;i++){
    let x=rnd()*size,y=rnd()*size,s=1+rnd()**4*5;
    rect(x-.3,y+.4,s,s*.85,'rgba(66,33,12,.40)');rect(x,y,s,s*.8,col([175,153,130],.65+.75*rnd()))
  }
  scatter(96,6,21,autumn);put(5);
  fill('#876432');scatter(11000,7,25,autumn);grain(23,45,26);put(6);
  bricks(7,20,[[163,78,52],[148,70,51],[157,65,43],[127,64,48],[174,86,63]],'#bcaa94',2.45,1.3);grain(24,32,20);put(7);
  bricks(5,11,[[203,169,114],[191,164,118],[197,159,108]],'#a49275',1.65,1);grain(17,37,25);put(8);
  bricks(4,8,[[216,201,176],[209,193,162]],'#a69881',1.65,1.6);grain(11,18,10);put(9);
  bricks(2,2,[[180,172,153]],'#665f51',1.6,1.4,false);grain(18,20,13);put(10);
  const slots=[swatch(22,4),swatch(37,8),swatch(94,16),swatch(155,56)],woodNoise=swatch(5,120);
  fill('#6b5844');
  filter((p,i,x,y)=>{
    x+=fbm(x,y)*21;
    const y1=slots[0](x,y),y2=slots[1](x+4*y1,y),y3=slots[2](x+3*y2,y),y4=slots[3](x,y);
    let v=(y1*58+y2*54+y3*46+y4*43)+Math.min((y1+y2+y3)*.45+.19,0)*220+(rnd()-.5)*41;
    p[i]+=v;p[i+1]+=v;p[i+2]+=v;
  });put(11);
  bricks(2,11,[[177,129,77],[163,116,66],[155,104,61]],'#4b2e17',2.5,1.85);
  filter((p,i,x,y)=>{let v=woodNoise(x,y+fbm(x,y)*9)*33+rnd()*10-5;p[i]+=v;p[i+1]+=v;p[i+2]+=v});put(12);
  bricks(10,18,[[82,85,83],[66,70,73],[79,75,73]],'#252625',1.75,1.75);grain(11,28,17);put(13);
  bricks(7,1,[[102,133,123],[107,132,120],[105,130,119]],'#415962',2,3);grain(11,34,9);put(14);
  bricks(4,7,[[153,143,123],[138,134,125],[137,127,110]],'#5c5249',3,3);grain(32,44,35);put(15);
  // Recessed window overlays. Alpha leaves the actual wall surface visible.
  function windowTile(kind){
    const arched=kind===3,modern=kind===2,white=kind===0||kind===1;
    let x=[127,95,17,110][kind],y=[90,72,54,48][kind],w=size-2*x,h=[312,337,360,381][kind];
    function pane(a,b,width,height,fill){
      const p=new Path2D();p.rect(a,b+(arched?width*.5:0),width,height-(arched?width*.5:0));
      if(arched)p.arc(a+width/2,b+width*.5,width*.5,Math.PI,ta);
      c.fillStyle=fill;c.fill(p);return p
    }
    c.shadowColor='#23190ed9';c.shadowOffsetX=4;c.shadowOffsetY=11;c.shadowBlur=13;
    pane(x-6,y-5,w+12,h+12,'#4b3927');c.shadowColor='transparent';
    if(!modern){
      pane(x-12,y-13,w+24,h+21,arched?'#a77157':'#bfab91');
      pane(x-8,y-6,w+16,h+12,'#382919');
      if(!arched){rect(x-23,y-19,w+46,14,'#cdbb9e');rect(x-23,y-20,w+46,4,'#eadcc8')}
    }
    pane(x,y,w,h,white?'#dfd7bf':'#383c39');
    let grad=c.createLinearGradient(0,y,0,y+h);
    for(const [s,k] of [[0,'#1b272d'],[.06,'#48606c'],[.34,'#758691'],[.58,'#4f6267'],[1,'#202a2c']])grad.addColorStop(s,k);
    c.save();c.clip(pane(x+11,y+11,w-22,h-22,grad));
    for(let j=0;j<20;j++){
      let Y=y+h*(.08+.036*j);
      rect(x,Y,w,3,'rgba(224,214,185,.067)')
    }
    for(let k=0;k<3;k++)for(let j=0;j<390;j++){
      let X=x+rnd()*w,U=(X-x)/w,H=(.44+.3*Math.sin(U*8)+rnd()*.36);
      c.fillStyle='rgba(22,25,22,.13)';c.beginPath();c.arc(X,y+h*(H*.53+.46+k*.09),2+rnd()*15,0,ta);c.fill()
    }
    rect(x+7,y+10,w,25,'rgba(5,9,12,.38)');rect(x+8,y,12,h,'rgba(6,10,15,.28)');
    const frame=white?'#d0c9b3':'#282b29',q=white?5:8;
    const split=[2,3,4,3][kind];
    for(let i=1;i<split;i++)rect(x+i*w/split-q/2,y,q,h,frame);
    for(const t of (kind===0?[.26,.5,.73]:kind===1?[.33,.64]:kind===3?[.4,.62,.8]:[.66]))rect(x,y+t*h,w,t===.5?11:q,frame);
    c.restore();
    if(!modern){
      c.shadowColor='#2e190ba6';c.shadowOffsetY=17;c.shadowBlur=11;
      rect(x-26,y+h+2,w+52,14,'#b49e82');c.shadowColor='transparent';
      rect(x-27,y+h,w+54,6,'#e1d5bc');rect(x-25,y+h+13,w+50,5,'#89725d');
    }
    grain(5,6,3)
  }
  for(let i=0;i<4;i++){windowTile(i);put(16+i)}
  function center(text,x,y,font,color='#fff'){
    c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=color;c.fillText(text,x,y)
  }
  const red='#bc1026';
  fill(red);rect(0,0,size,8,'#efcf86');rect(0,504,size,8,'#efcf86');
  c.save();c.translate(256,180);c.scale(1.2,.79);center('W',0,5,'900 306px "Liberation Serif"','#680e18');center('W',0,-4,'900 306px "Liberation Serif"','#fff9ef');c.restore();
  rect(61,294,390,2,'#ffffffa0');center('W I S C O N S I N',256,353,'bold 40px "Liberation Serif"');center('M A D I S O N',256,411,'29px "Liberation Sans"');put(20);
  fill('#f8f1dc');for(let i=0;i<13;i+=2)rect(0,i*size/13,size,size/13,'#b32239');
  rect(0,0,212,276,'#173157');
  for(let j=0;j<9;j++)for(let i=0;i<6-j%2;i++)center('★',19+(i+j%2*.5)*34,17+30*j,'20px "DejaVu Sans"');put(21);
  fill('#b00e20');c.save();c.translate(256,263);c.scale(.95,1.28);center('W',0,0,'bold 491px "Liberation Serif"','#fffaf5');c.restore();put(22);
  fill('#fff6de');rect(0,0,size,136,red);center('WISCONSIN',256,72,'bold 67px "Liberation Serif"');center('MEMORIAL',256,237,'bold 76px "Liberation Sans"','#2c2826');center('UNION',256,334,'bold 82px "Liberation Sans"','#2c2826');rect(65,414,382,5,'#99794b');center('T E R R A C E',256,460,'bold 37px "Liberation Sans"','#7f2918');put(23);
  // Neutral branch sprays are tinted per tree and lit in three dimensions.
  function spray(n,roundness,pine){
    let stems=[],points=[];
    for(let i=0;i<n;i++){
      let a=rnd()*ta,rr=Math.sqrt(rnd()),x=256+Math.cos(a)*rr*211,y=256+Math.sin(a)*rr*190;
      let px=245+(x-245)*.72,py=289+(y-289)*.74;
      stems.push([256,311,px,py,1.35,'#503b24']);
      stems.push([px,py,x,y,.91,'#694b2b']);
      let num=pine?90:11+Math.floor(rnd()*11);
      for(let j=0;j<num;j++){
        let angle=rnd()*ta,d=rnd()*(pine?30:35)+4;
        let X=x+d*Math.cos(angle),Y=y+d*Math.sin(angle);
        if(X<14||X>498||Y<14||Y>498)continue;
        let sz=pine?25+rnd()*19:14+rnd()*20;
        let brightness=.50+.45*rnd()+.065*(1-rr)+.1*Math.cos(a-4);
        points.push([X,Y,pine?4:sz*(.43+rnd()*.65),sz,angle+Math.PI/2,col([243,229,195],brightness),rnd()>roundness?mapshape:oval,!pine])
      }
    }
    for(let s of stems)line(...s);
    for(let p of points)leaf(...p)
    grain(22,44,14)
  }
  spray(91,.13,false);put(24);spray(72,.76,false);put(25);spray(66,1,true);put(26);
  leaf(256,256,468,484,0,'#fff1c0',mapshape);grain(17,36,13);put(27);
  // Sparse litter tile and a tuft for path borders.
  scatter(365,6,24,autumn);put(28);
  for(let i=0;i<420;i++){
    const x=rnd()*size,h=70+rnd()**1.5*425,w=1+rnd()*6,b=(rnd()-.5)*164;
    c.fillStyle=col([216,211,115],.38+.64*rnd());c.beginPath();c.moveTo(x,512);c.quadraticCurveTo(x-b*.2,512-h*.7,x+b,512-h);c.lineTo(x+w,512);c.fill()
  }
  put(29);
  // Stamped sunburst steel chair back, cut through to the lake.
  c.translate(256,256);
  c.strokeStyle='#fff';c.fillStyle='#fff';
  c.beginPath();c.arc(0,0,232,0,ta);c.lineWidth=30;c.stroke();
  c.beginPath();c.arc(0,0,86,0,ta);c.fill();
  for(let j=0;j<20;j++){
    c.rotate(ta/20);c.beginPath();
    c.moveTo(70,-12);c.lineTo(228,-20);c.lineTo(228,20);c.lineTo(70,10);c.closePath();c.fill()
  }
  put(30);
  fill('#888');filter((p,i,x,y)=>{
    p[i]=128+fbm(x,y)*190;p[i+1]=128+fbm(y+183,345-x)*183;p[i+2]=128+fbm(2*x,2*y)*125;p[i+3]=255
  });put(31);
  // Optional CC0 material inputs keep their original high-frequency detail.
  for(let [key,src] of Object.entries(sources)){
    const i=+key,img=new Image();img.src=src;await img.decode();
    const X=(i%4)*512,Y=(i>>2)*512;
    const p=all.getImageData(X,Y,512,512).data;
    c.drawImage(img,0,0,512,512);
    const t=c.getImageData(0,0,512,512).data;
    const a=[0,0,0],b=[0,0,0];for(let j=0;j<t.length;j+=4)for(let k=0;k<3;k++){a[k]+=p[j+k];b[k]+=t[j+k]}
    filter((q,j)=>{for(let k=0;k<3;k++)q[j+k]=q[j+k]*a[k]/b[k]});
    all.drawImage(c.canvas,X,Y)
  }
  // Separate color, alpha-tested and data tiles to keep lossless alpha and
  // high-frequency detail while avoiding a giant uncompressed download.
  for(const [name,offset,height] of [['materials',0,4],['objects',4,2],['plants',6,2]]){
    const pack=canvas(2048,height*512);
    pack.drawImage(all.canvas,0,-offset*512);result[name]=pack.canvas.toDataURL('image/webp',.905);
  }
  return result
}
