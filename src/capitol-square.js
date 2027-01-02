// State Street shares its western endpoint with the Henry routing graph.
// Preserve the limits of the unfinished blocks outside this pedestrian spur.
export const square={x:1289.55,z:256.45,y:23,angle:.018,reach:174};
export const district={north:128,south:384,east:874,capitol:true};
export const edge=[
  [874,128],[874,229],[1090,229],[1289.55,82.45],[1463.55,256.45],
  [1289.55,430.45],[1090,273],[874,273],[874,384]
];
export function onDistrict(e,x,z){
  if(!e)return false;
  if(x<=e.east)return z>=e.north&&z<=e.south;
  if(!e.capitol)return false;
  if(x<=1090)return z>=229&&z<=273;
  if(x>=square.x)return x-square.x+Math.abs(z-square.z)<=square.reach;
  const t=(x-1090)/(square.x-1090);
  return z>=229+(square.z-square.reach-229)*t&&z<=273+(square.z+square.reach-273)*t
}
export const stateAxis=x=>249.9+(x-1024)*.026;
export const squareStop={
  id:'capitol-square',name:'Wisconsin State Capitol',icon:'Landmark',
  osm:26720999,labelX:square.x,labelZ:square.z,x:1143,z:stateAxis(1143),yaw:91.4,pitch:16,radius:4,
  address:'2 E Main St',aliases:['Capitol','State Capitol','Capitol Square','Capital','Wisconsin State Capital','州议会大厦'],
  note:'Follow State Street to the Capitol grounds. The paths circle the four wings.'
};
const point=(i,u,v)=>{
  const a=i*Math.PI/2+square.angle;
  return [square.x+u*Math.cos(a)-v*Math.sin(a),square.z+u*Math.sin(a)+v*Math.cos(a)]
};
const row=[[1027,5.4,7],[1035,-6,5],[1041,5.2,8],[1048,-5.4,8],
  [1056,5.5,6],[1063,-5.3,6],[1070,5.4,8],[1082,-9,9]];
export function addSquare(w){
  const walk=(width,p,name='')=>w.roads.push([0,width,1,name,p]);
  const axis=x=>[x,stateAxis(x)];
  w.roads.push([4,3.5,1,'State Street',[...axis(1024),...axis(1088)]]);
  w.areas.push([1,[[1024,239,1088,240,1110,251.5,1088,263,1024,260.6]]]);
  for(const [x,d,h] of row)w.trees.push([x,stateAxis(x)+d,h,0]);
  for(const [x,d] of [[1033,5.4],[1043,-5.5],[1057,-5.4],[1073,5.5],[1096,8.7],[1100,-11]])
    w.props.push(['street_lamp',x,stateAxis(x)+d,-1]);
  // The diagonal streets and paths meet at each corner of the square.
  const loop=[],outer=[],curb=[];
  for(let i=0;i<4;i++){
    const at=(u,v)=>point(i,u,v);
    const entry=at(0,151),plaza=at(0,78);
    outer.push(...at(0,169));
    curb.push(...entry);
    loop.push(...plaza,...at(-27,78),...at(-53,53),...at(-78,27));
    walk(8,[...plaza,...entry]);
    walk(4,[...at(-53,53),...at(-78,78)]);
    // Perimeter apron, landing and recessed corner path.
    w.areas.push([1,[[...at(-23,81),...at(23,81),...at(23,57),...at(-23,57)]]]);
    walk(6,[...at(-27,78),...at(-28,43),...at(-43,28),...at(-78,27)]);
    for(const s of [-1,1]){
      for(const [d,v,h] of [[13,92,i===1?18:13],[18,112,i===1?19:14],[39,94,17],[46,81,12],[12,133,11],[60,75,13],[26,102,10]])
        w.trees.push([...at(s*d,v),h,0]);
      for(const v of [84,106,127,143])w.props.push(['street_lamp',...at(s*5.2,v),-1]);
      for(const v of [93,116])w.props.push(['bench',...at(s*5.7,v),-1])
    }
  }
  for(const p of [loop,outer,curb])p.push(p[0],p[1]);
  walk(6,loop);walk(4,curb);
  const perimeter=[2,11,2,'Capitol Square',outer];
  perimeter.estimated=true;
  w.roads.push(perimeter);
  walk(7,[...axis(1088),...axis(1107),...axis(1127),...point(1,0,151)]);
  const b=w.buildings.find(b=>b[0]===26720999);
  if(b)b[3]=square.y
}

// The plinth projects farther than the mapped walls. Block its four
// entrance faces and the two cheek walls of each shallow staircase.
export function squareFixtures(w){
  for(let i=0;i<4;i++){
    const rect=(l,r,a,b)=>{
      const p=[...point(i,l,a),...point(i,r,a),...point(i,r,b),...point(i,l,b)];
      w.solid.extent({type:'building',rings:[p]},p,.6)
    };
    for(const s of [-1,1])rect(s*8-3.14,s*8+3.14,71.7,73.35);
    if(i===1)for(const s of [-1,1]){
      const span=(a,b,v,d)=>rect(s>0?a:-b,s>0?b:-a,v,d);
      span(5.87,26.76,70.33,71.27);
      span(11.14,22.3,71.7,73.35);
      span(19.0,19.59,57.5,61.5);
      for(const v of [57.5,61.5])span(19.59,30.1,v-.34,v+.34)
    }
    rect(-12.1,12.1,61,67.45);
    for(const s of [-1,1])rect(s*9.7-.5,s*9.7+.5,67.45,70.3)
  }
}
export function squareStep(x,z,y){
  const c=Math.cos(square.angle),s=Math.sin(square.angle),a=x-square.x,b=z-square.z;
  const u=Math.abs(c*a+s*b),v=Math.abs(c*b-s*a),d=Math.max(u,v);
  const west=-c*a-s*b;
  if(west>57.5&&west<61.5&&v>=19.0&&v<29.75)
    return square.y+3.76-.145*Math.max(0,Math.floor((v-20.79)/.32));
  if(d<67.4||d>70.1||Math.min(u,v)>9.25)return y;
  return Math.max(y,square.y+.72-.145*Math.max(0,Math.ceil((d-68)/.3)))
}
