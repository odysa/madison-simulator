// The room around the courts. See badminton-plan.js for sources.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {HALL,columns,crossColumns,spots} from './badminton-plan.js';
import {courtSign,exitSign,kickboard,padding,roofMap,skyline,texture,trackEdge,trackWall,wallMap}
  from './badminton-art.js';

const {north:N,south:S,east:E,west:W,top:H,deck:D}=HALL,RED=0xa81d2a,courts=[0,16.6];
export function buildHall(mirror){
  const g=new T.Group(),solids=new Map();
  // Geometry against the north, south and east walls sits in its own group.
  // face() hides a wall when the camera moves behind it.
  const zones=Object.fromEntries(['room','north','south','east'].map(n=>[n,new T.Group()]));
  g.add(...Object.values(zones));
  let zone='room';
  const colors={white:0xf5f4f1,red:RED,pad:0x77757a,black:0x26282d,steel:0xf1f2f2,
    wood:0xad7642,dark:0x565b63,bench:0xd49b62,navy:0x263859,blue:0x387cac,
    track:0x922434,trackGrey:0x8f9094,aluminum:0xa2a5ac,trim:0x373942,rim:0xcf4022};
  // Shade the fixed parts once per vertex and draw them unlit.
  const mats={
    solid:new T.MeshBasicMaterial({vertexColors:true}),
    glassy:new T.MeshBasicMaterial({color:0x7293a3,transparent:true,opacity:.42,depthWrite:false}),
    lit:new T.MeshBasicMaterial({color:new T.Color(4,3.8,3.55)})
  };
  const add=(m,geo)=>{
    const k=geo.index?geo.toNonIndexed():geo;
    for(const n of Object.keys(k.attributes))if(!['position','normal'].includes(n))k.deleteAttribute(n);
    if(m in colors){
      const p=k.attributes.position,n=k.attributes.normal,col=new T.Color(colors[m]),
        rgb=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),a=n.getY(i),b=n.getX(i),d=n.getZ(i);
        const light=.78+.34*a+.105*b+.075*d+(y>5?.09:0);
        const bounce=Math.max(0,1-y/1.8),ao=(1-.35*bounce)*(y>9.1?.85:1);
        const k=light*ao;
        rgb[3*i]=col.r*k*(1+.13*bounce);rgb[3*i+1]=col.g*k;rgb[3*i+2]=col.b*k*(1-.09*bounce)
      }
      k.setAttribute('color',new T.BufferAttribute(rgb,3));m='solid'
    }
    const key=zone+' '+m;
    if(!solids.has(key))solids.set(key,[]);
    solids.get(key).push(k)
  };
  const box=(m,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>{
    const b=new T.BoxGeometry(w,h,d);
    if(rx)b.rotateX(rx);
    if(rz)b.rotateZ(rz);
    if(ry)b.rotateY(ry);
    b.translate(x,y,z);add(m,b)
  };
  const rod=(m,a,b,r,n=6)=>{
    const p=new T.Vector3(...a),q=new T.Vector3(...b),c=new T.CylinderGeometry(r,r,p.distanceTo(q),n,1,
      true);
    c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),
      q.clone().sub(p).normalize()));
    c.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);add(m,c)
  };

  const surface=(geo,map,x,y,z)=>{
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({map}));m.position.set(x,y,z);zones[zone].add(m);return m
  };
  for(const side of ['north','south','east','west']){
    const along=side==='south'||side==='north',east=side==='east',north=side==='north';
    zone=side==='west'?'room':side;
    const parts=[];
    for(const [lo,hi] of east?[[0,3.9]]:north?[[0,H]]:[[0,5.5],[8.2,H]]){
      const p=new T.PlaneGeometry(along?W-E:S-N,hi-lo),uv=p.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,north||side==='west'?1-uv.getX(i):uv.getX(i),
        (lo+uv.getY(i)*(hi-lo))/(east?3.9:H));
      p.rotateY(along?(north?1:-1)*Math.PI/2:east?0:Math.PI);
      p.translate(along?(north?N:S):(N+S)/2,(hi+lo)/2,along?(E+W)/2:east?E:W);
      parts.push(p)
    }
    const face=surface(mergeGeometries(parts),wallMap(side),0,0,0);
    face.material.polygonOffset=true;face.material.polygonOffsetUnits=-2
  }
  zone='east';
  box('white',S+.15,H/2,E-2.2,.3,H,4.6);box('white',N-.15,H/2,E-2.2,.3,H,4.6);
  for(const z of columns)for(const x of [S-.12,N+.12]){
    zone=x>0?'south':'north';
    box('white',x,H/2,z,.5,H,.62);box('trim',x,.045,z,.51,.09,.64)
  }
  zone='room';
  for(const x of crossColumns)box('white',x,H/2,W-.12,.62,H,.5);
  const mullion=(x,z)=>box('trim',x,6.85,z,.07,2.7,.07);
  for(let x=N;x<=S;x+=1.243)mullion(x,W+.05);
  for(const y of [5.52,7,8.2])box('trim',(N+S)/2,y,W+.05,S-N,.07,.08);
  zone='south';
  for(let z=E;z<=W;z+=1.243)mullion(S+.05,z);
  for(const y of [5.52,7,8.2])box('trim',S+.05,y,(E+W)/2,.08,.07,W-E);
  const wood=kickboard();
  wood.wrapS=T.RepeatWrapping;
  for(const [side,x,z,w,d,angle] of [['south',S-.08,(E+W)/2,.16,W-E,-Math.PI/2],
    ['north',N+.08,(E+W)/2,.16,W-E,Math.PI/2],['room',(N+S)/2,W-.08,S-N,.16,Math.PI],
    ['east',(N+S)/2,E+.08,S-N,.16,0]]){
    zone=side;
    box('wood',x,.25,z,w,.42,d);box('red',x,.49,z,w+.03,.07,d+.03);box('black',x,.03,z,w+.04,.07,d+.04);
    const p=new T.PlaneGeometry(Math.max(w,d),.39),uv=p.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*Math.max(w,d)/3.2);
    surface(p.translate(0,0,.082).rotateY(angle).translate(x,.26,z),wood,0,0,0)
  }
  const padMap=padding();
  padMap.wrapS=T.RepeatWrapping;padMap.repeat.x=11;
  for(const z of courts)for(const s of [1,-1]){
    const x=s>0?S-.1:N+.1;
    zone=s>0?'south':'north';
    box('pad',x,1.12,z,.18,2.1,6.6);
    surface(new T.PlaneGeometry(6.6,2.1).rotateY(-s*Math.PI/2),padMap,x-s*.094,1.12,z);
    box('black',x,.064,z,.2,.086,6.6);
    if(s>0){
      box('red',S-.044,3.26,z,.09,2.15,6.6);
      surface(new T.PlaneGeometry(6.6,2.15).rotateY(-Math.PI/2),texture(courtSign(z?8:7)),S-.094,3.26,z)
    }
  }
  // The east wall carries the fourth-floor track.
  zone='east';
  box('red',(N+S)/2,4.25,E-.02,S-N,.78,.5);box('white',(N+S)/2,D-.08,E-2.2,S-N,.16,4.3);
  surface(new T.PlaneGeometry(S-N,.78),trackEdge(),(N+S)/2,4.25,E+.234);
  surface(new T.PlaneGeometry(S-N,H-D),trackWall(),(N+S)/2,(D+H)/2,E-4.3);
  for(let i=0;i<3;i++)box(i%2?'trackGrey':'track',(N+S)/2,D+.01,E-1.05-i*.92,S-N,.03,.9);
  for(let x=N;x<=S;x+=.125)box('steel',x,D+.55,E+.12,.014,1.0,.014);
  box('steel',(N+S)/2,D+1.08,E+.12,S-N,.05,.06);box('steel',(N+S)/2,D+.08,E+.12,S-N,.04,.04);
  for(let x=N+4.1;x<S;x+=8.27)box('white',x,(D+H)/2,E-.1,.5,H-D,.5);

  const exits=[];
  for(const x of [N+2.2,S-2.2]){
    box('trim',x,1.11,E+.112,1.99,2.24,.24);
    for(const s of [-1,1]){
      const a=x+s*.48;
      box('white',a,1.11,E+.23,.94,2.15,.045);
      box('aluminum',a,.2,E+.255,.92,.31,.012);
      box('dark',a,1,E+.286,.77,.066,.058);
      box('steel',a,1.02,E+.315,.72,.024,.014);
      box('aluminum',a+s*.21,2.09,E+.28,.31,.083,.055)
    }
    box('aluminum',x,2.55,E+.06,.455,.25,.11);
    exits.push(new T.PlaneGeometry(.42,.21).translate(x,2.55,E+.12));box('black',x+1.25,1.3,E+.03,.09,.14,.04)
  }
  surface(mergeGeometries(exits),exitSign(),0,0,0);
  for(let x=N+1.45;x<S;x+=2.75)box('lit',x,3.851,E+.138,.22,.018,.13);
  rod('red',[-6.9,1.02,E+.12],[-6.9,1.45,E+.12],.09,12);
  box('black',-6.86,1.49,E+.12,.16,.06,.08);box('white',-6.9,1.23,E+.204,.08,.16,.015);
  box('steel',4.2,1.45,E+.05,.24,.34,.08);box('steel',4.55,1.4,E+.03,.09,.14,.04);
  for(const x of [-4.3,.9,5.6]){
    for(let i=-1;i<=1;i++)box(i?'bench':'wood',x,.45,E+.62+i*.112,2.1,.05,.102);
    box('trim',x,.376,E+.62,1.84,.052,.075);
    for(const k of [-.85,.85]){
      box('black',x+k,.22,E+.62,.055,.42,.09);
      for(const y of [.031,.409])box('trim',x+k,y,E+.62,.11,.042,.32)
    }
  }
  const bag=(x,z,c,r)=>{
    const p=(u,y,v)=>[x+u*Math.cos(r)+v*Math.sin(r),y,z-u*Math.sin(r)+v*Math.cos(r)];
    const b=new T.CapsuleGeometry(.15,.46,3,10).rotateZ(Math.PI/2);b.scale(1,.85,.9);
    b.rotateY(r);b.translate(x,.13,z);add(c,b);
    box('black',x,.033,z,.57,.043,.185,r);
    for(const s of [-1,1]){
      const strap=new T.TorusGeometry(.136,.014,4,12).scale(1,.948,1).rotateY(Math.PI/2+r);
      strap.translate(...p(s*.172,.13,0));add('black',strap);
      rod('trim',p(s*.172,.238,.061),p(s*.092,.339,0),.012);
      box('dark',...p(s*.275,.125,.101),.093,.104,.036,r)
    }
    rod('black',p(-.1,.339,0),p(.1,.339,0),.016);
    rod('aluminum',p(-.235,.19,.116),p(.235,.19,.116),.005)
  };
  bag(-4.9,E+1.05,'navy',.2);bag(-3.7,E+.6,'dark',-.1);bag(1.5,E+1.0,'red',-.25);bag(5.2,E+1.05,'navy',.1);
  for(const [x,c] of [[-4.0,'blue'],[.4,'steel'],[.52,'blue'],[6.2,'navy']]){
    const b=new T.CylinderGeometry(.035,.035,.22,10);b.translate(x,.585,E+.6);add(c,b);
    rod('black',[x,.695,E+.6],[x,.737,E+.6],.029,8)
  }
  for(const [side,x] of [['north',N+.1],['south',S-.1]]){
    zone=side;box('white',x,5.38,(E+W)/2,.34,.22,W-E)
  }
  zone='room';
  box('white',(N+S)/2,5.38,W-.1,S-N,.22,.34);
  surface(new T.PlaneGeometry(S-N+1,W-E+5).rotateX(Math.PI/2),roofMap(spots),(N+S)/2,H,(E+W)/2-2);
  for(let z=E+1.2;z<W;z+=3.73){
    rod('steel',[N,8.25,z],[S,8.25,z],.05);rod('steel',[N,9.2,z],[S,9.2,z],.06);
    let up=true;for(let x=N;x<S-.6;x+=.92){rod('steel',[x,up?8.25:9.2,z],[x+.92,up?9.2:8.25,z],.022,5);up=!up}
  }
  for(let x=N+2;x<S;x+=2.9)box('steel',x,9.33,(E+W)/2,.09,.14,W-E);
  {
    const d=new T.CylinderGeometry(.46,.46,W-E-3,24,1,true).rotateX(Math.PI/2);
    d.translate(-11.4,8.55,(E+W)/2);add('steel',d);
    for(let z=E+3;z<W;z+=2.2){
      const r=new T.TorusGeometry(.47,.018,6,24);r.translate(-11.4,8.55,z);
      add('steel',r)
    }
  }
  // Basketball hoops, folded up under the roof.
  for(const z of courts)for(const s of [-1,1]){
    const x=s*9.6;
    box('aluminum',x,8,z,.13,.15,3.2);
    for(const k of [-1,1]){
      rod('steel',[x,9.32,z+k*1.45],[x,8,z+k*1.45],.046);
      box('trim',x,7.99,z+k,.22,.22,.18);
      rod('steel',[x,8,z+k],[s*12.61,7.12,z+k*.5],.072,8);
      rod('aluminum',[x,8,z+k],[s*11.73,7.42,z],.033);
      rod('dark',[x,8.87,z+k*.52],[s*12.82,7.14,z+k*.48],.014)
    }
    rod('steel',[x,8,z],[s*12.7,7.08,z],.087);
    box('glassy',s*12.75,7,z,1.05,.04,1.8,0,s*.12);
    for(const k of [-1,1]){
      box('trim',s*12.75,7,z+k*.89,1.11,.088,.057,0,s*.12);
      box('aluminum',s*(12.75+k*.528),7+k*.064,z,.067,.087,1.8);
      box('white',s*12.75,6.972,z+k*.82,.94,.012,.04,0,s*.12);
      box('steel',s*12.64,6.965,z+k*.29,.46,.018,.035,0,s*.12);
      box('white',s*(12.64+k*.22),6.954+k*.027,z,.04,.015,.6);
      rod('trim',[s*12.72,7.07,z+k*.48],[s*12.58,6.981,z],.036)
    }
    box('trim',s*12.21,6.922,z,.105,.106,1.86);box('trim',s*12.62,6.96,z,.22,.14,.24);
    box('rim',s*12.62,6.86,z,.16,.12,.15);
    const r=new T.TorusGeometry(.228,.016,6,20);r.rotateY(Math.PI/2);r.translate(s*12.62,6.61,z);add('rim',r);
    const knot=(a,k)=>[s*(12.62-.29*k),6.61+(.228-.094*k)*Math.cos(a)-.142*k,z+(.228-.094*k)*Math.sin(a)];
    for(let i=0;i<10;i++)for(const k of [-1,1])rod('white',knot(.628*i,0),knot(.628*i+k*.39,1),.005,3)
  }
  for(const [x,z] of spots)rod('aluminum',[x,8.1,z],[x,9.47,z],.018,4);
  for(const [key,list] of solids){
    const [zone,k]=key.split(' '),m=new T.Mesh(mergeGeometries(list),mats[k]);
    m.name='Hall '+key;zones[zone].add(m);
    for(const part of list)part.dispose()
  }
  // Daylight is brighter in the floor than in the windows themselves.
  const out=new T.MeshBasicMaterial({map:skyline()});
  const windows=mergeGeometries([
    new T.PlaneGeometry(W-E,2.75).rotateY(-Math.PI/2).translate(S+.12,6.85,(E+W)/2),
    new T.PlaneGeometry(S-N,2.75).rotateY(Math.PI).translate((N+S)/2,6.85,W+.12)
  ]);
  const glass=new T.Mesh(windows,out);
  glass.onBeforeRender=renderer=>out.color.setScalar(renderer.getRenderTarget()===mirror?12:1.74);
  g.add(glass);
  // Lamps
  const glow=new T.MeshBasicMaterial({color:new T.Color(26,25,23)}),
    shell=new T.InstancedMesh(new T.CylinderGeometry(.2,.33,.22,20,1,true),
    new T.MeshStandardMaterial({color:0xcfcdc7,side:T.DoubleSide,roughness:.5}),spots.length),
    disc=new T.InstancedMesh(new T.CircleGeometry(.29,24).rotateX(Math.PI/2),glow,spots.length),
    mm=new T.Matrix4();
  spots.forEach(([x,z],i)=>{
    shell.setMatrixAt(i,mm.makeTranslation(x,8.02,z));
    disc.setMatrixAt(i,mm.makeTranslation(x,7.93,z))
  });
  g.add(shell,disc);
  // The scoreboard over the south wall keeps the score of your match.
  const face=document.createElement('canvas');
  face.width=512;face.height=230;
  const map=texture(face),dark=new T.MeshStandardMaterial({color:0x101114});
  const board=new T.Mesh(new T.BoxGeometry(.12,1.35,3),
    [dark,new T.MeshBasicMaterial({map}),dark,dark,dark,dark]);
  board.position.set(S-.1,3.6,-6.9);zones.south.add(board);
  g.score=(home,guest)=>{
    const c=face.getContext('2d');
    c.fillStyle='#0d0e11';c.fillRect(0,0,512,230);
    c.textAlign='center';c.fillStyle='#e9e6df';c.font='600 30px "DM Sans Variable",sans-serif';
    c.fillText('HOME',130,48);c.fillText('GUEST',382,48);
    c.fillStyle='#ff4a36';c.font='700 132px "DM Sans Variable",sans-serif';
    c.fillText(home,130,180);c.fillText(guest,382,180);
    map.needsUpdate=true
  };
  g.face=eye=>{
    zones.north.visible=eye.x>N+.7;zones.south.visible=eye.x<S-.7;
    zones.east.visible=eye.z>E+.5
  };
  return g
}

// A small light map of the room, so lacquer and metal have something to
// reflect. The caller disposes the target.
export function environment(renderer){
  const s=new T.Scene(),box=(c,x,y,z,w,h,d,k=1)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),
      new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.BackSide}));
    m.position.set(x,y,z);s.add(m);
    return m
  };
  box(0xe4e0d8,0,3,0,34,9.5,36,.62);
  const slab=(c,x,y,z,w,h,d,k)=>{const m=box(c,x,y,z,w,h,d,k);m.material.side=T.FrontSide};
  slab(0xd3a066,0,-1.7,0,33,.1,35,.5);slab(0xdfeaf5,16.6,4.6,0,.1,2.7,34,7);
  slab(0xdfeaf5,0,4.6,17.6,32,2.7,.1,4.2);
  for(let x=-12;x<=12;x+=6)for(let z=-14;z<=14;z+=5.6)slab(0xfff6e8,x,7.4,z,.9,.1,.9,20);
  const g=new T.PMREMGenerator(renderer),e=g.fromScene(s,.03);
  g.dispose();
  s.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
  return e
}
