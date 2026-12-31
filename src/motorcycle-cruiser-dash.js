// The round gauge of the chrome cruiser: a black dial from 0 to 130 mph with a
// red needle, and a window below its middle with the numbers that change.
// face() draws what stands still, gauge the needle and the row of revs.
const {cos,sin,PI}=Math,R=256;
// Clockwise from 0 at the lower left, 1.65 degrees for each mph.
const turn=mph=>(161+1.65*mph)*PI/180,at=(mph,r)=>[R+R*r*cos(turn(mph)),R+R*r*sin(turn(mph))];

export function face(c,{mph,gear,limit,time,trip},{W,H,text,box}){
  c.fillStyle='#1c1f23';c.fillRect(0,0,W,H);
  // The darker disc in the middle, inside the ticks.
  c.beginPath();c.arc(R,R,.605*R,0,2*PI);c.fillStyle='#111316';c.fill();
  for(let v=0;v<=130;v+=5){
    const long=v%10?.018:.05,[a,b]=[at(v,.635),at(v,.635+long)];
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=v%10?4:5;c.strokeStyle='#e8ebee';c.stroke();
    if(v%10)continue;
    const [x,y]=at(v,.815);text(v,x,y+11,32,'#f1f3f4',700,'center')
  }
  // Lamps round the hub. Only what is true is lit: neutral.
  const dim='#24282d';
  for(const [a,color] of [[-168,dim],[-146,dim],[-124,dim],[-101,dim],[-56,dim],[-34,dim],[-12,dim]]){
    const x=R+.44*R*cos(a*PI/180),y=R+.44*R*sin(a*PI/180);box(x-9,y-7,18,14,5,color)
  }
  text('N',R+.44*R*cos(-79*PI/180),R+.44*R*sin(-79*PI/180)+10,28,gear?dim:'#5fd28a',700,'center');
  // The window: a dark panel with an arched top.
  [[128,300],[384,300],[432,346],[420,440],[352,496],[160,496],[92,440],[80,346]].forEach((p,i)=>i?c.lineTo(...p):(c.beginPath(),c.moveTo(...p)));c.closePath();
  c.fillStyle='#08090b';c.fill();c.lineWidth=4;c.strokeStyle='#33383e';c.stroke();
  // The posted limit as the sign at the roadside, amber when over it.
  if(limit){
    const over=mph>limit+2;
    box(85,352,53,70,8,'#f4f4ef',over?'#f0a63a':'#16181b',over?8:4);
    text(limit,111.5,401,40,'#16181b',700,'center')
  }
  text(mph,353,439,mph>99?112:164,'#f4f6f7',700,'right');
  text('mph',361,354,25,'#c3cad0',600);
  text(gear||'N',391,438,64,gear?'#f4f6f7':'#5fd28a',700,'center');
  text(time,144,482,44,'#e4e8eb',600);
  text(trip.toFixed(1),368,482,44,'#e4e8eb',600,'right')
}
export const gauge=`
vec3 gauge(vec3 c,vec2 q){
  vec2 d=q-canvas*.5;
  // The needle stands at 0 a little below the level of its hub.
  float a=(161.+1.65*clamp(pace,0.,132.))*.0174533,e=max(.6,length(fwidth(q))*.6);
  vec2 way=vec2(cos(a),sin(a));
  float t=dot(d,way),s=abs(dot(d,vec2(-way.y,way.x))),r=length(d);
  // Engine speed: a row of cells along the top of the window, to six thousand.
  float k=(q.x-140.)/232.*24.,cell=(1.-smoothstep(.62,.78,abs(fract(k)-.5)*2.))*step(0.,k)*step(k,24.);
  cell*=smoothstep(306.-e,306.+e,q.y)*(1.-smoothstep(319.-e,319.+e,q.y));
  float on=step(floor(k)*.25,revs-.12);
  c=mix(c,mix(vec3(.10,.115,.13),mix(vec3(.80,.86,.90),vec3(.93,.25,.17),step(5.5,k*.25)),on),cell);
  float body=(1.-smoothstep(5.2-.016*t-e,5.2-.016*t+e,s))*step(0.,t)*(1.-smoothstep(160.-e,160.+e,t));
  c=mix(c,vec3(.93,.27,.17),body);
  // A black hub over it, lighter along its rim.
  float hub=1.-smoothstep(36.-e,36.+e,r);
  return mix(c,mix(vec3(.045,.048,.054),vec3(.17,.18,.20),smoothstep(26.,35.,r)*(.5-.5*d.y/36.)),hub);
}`;
