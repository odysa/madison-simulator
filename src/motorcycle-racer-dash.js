// The dash of the white sport motorcycle: a wide screen, dark blue, with a rev
// band that starts flat at the lower left and climbs to the upper right. The
// layout follows the real one, drawn for this game.
// Where a thousand revs lie: from the left edge, and that much for each more.
const left=26,step=30.2,low=198,high=84;
// The upper edge of the band there, k is thousands of revs.
const top=k=>{const d=(k-3.1)/11.9,t=.5*(d+Math.sqrt(d*d+.004));return low-(low-high)*(1-Math.pow(Math.max(0,1-t),2.1))};
const at=k=>[left+step*k,top(k)];

// c is the canvas, q a place on it in pixels from the top left. The shader has
// revs in thousands a minute and pace in mph.
export const gauge=`
float bandTop(float k){
  float d=(k-3.1)/11.9,t=.5*(d+sqrt(d*d+.004));
  return ${low.toFixed(1)}-${(low-high).toFixed(1)}*(1.-pow(max(0.,1.-t),2.1));
}
vec3 gauge(vec3 c,vec2 q){
  const vec3 on=vec3(.42,.80,.93),hot=vec3(.90,.17,.13);
  // The band leans to the right, like its needle.
  float k=(q.x-${left.toFixed(1)})/${step.toFixed(1)},d=q.y-bandTop(k);
  k+=d*.0065;d=q.y-bandTop(k);
  float px=max(fwidth(q.y),.7),deep=15.+37.*smoothstep(1.6,9.,k);
  float inside=smoothstep(5.-px,5.+px,d)*(1.-smoothstep(deep-px,deep+px,d))*smoothstep(-.03,.03,k)*(1.-smoothstep(14.97,15.03,k));
  // Fine stripes that melt together where they are thinner than a pixel.
  float s=fract(k*6.),wide=fwidth(k*6.),line=mix(smoothstep(.12,.30,s)*(1.-smoothstep(.82,1.,s)),.72,smoothstep(.35,.8,wide));
  vec3 rest=k>13.98?hot*(.35+.65*line):vec3(.115,.150,.165);
  vec3 lit=k>13.98?hot*1.1:on*(.42+.58*line);
  c=mix(c,mix(rest,lit,1.-smoothstep(revs-.04,revs+.04,k)),inside);
  float needle=(1.-smoothstep(.035,.035+max(.03,fwidth(k)),abs(k-revs)))*smoothstep(2.,4.,d)*(1.-smoothstep(deep+3.,deep+5.,d));
  c=mix(c,vec3(1.),needle);
  // The blue line under the top row gets brighter up to the present speed. It is full at 200 mph.
  float row=1.-smoothstep(1.,1.+px,abs(q.y-41.));
  return mix(c,vec3(.36,.78,.96),row*(1.-smoothstep(pace/200.*484.-3.,pace/200.*484.+3.,q.x-14.))*step(.5,pace));
}`;
// text(words,x,y,size,color,weight,align) and box(x,y,w,h,r,fill,line,thick)
// draw on the canvas of W x H pixels. gear 0 is neutral, limit 0 shows no sign.
export function face(c,{mph,gear,limit,time,trip},{W,H,text,box}){
  const white='#f4f6f7',pale='#c3ccd3',blue='#6fc0e4',over=limit&&mph>limit+2;
  c.fillStyle='#0f1826';c.fillRect(0,0,W,H);
  c.fillStyle='#0b121d';c.fillRect(0,0,W,40);
  text('TRIP',120,30,23,white,700,'right');text(trip.toFixed(1)+' mi',134,30,23,white,500);text('ROAD',W-22,30,23,blue,600,'right');
  c.fillStyle='#1f4a66';c.fillRect(14,40,W-28,2);
  // The scale: a white line, dashed near its red end, with a number for every other thousand.
  const line=(a,b,color,thick)=>{c.beginPath();for(let k=a;k<=b+.001;k+=.25)c.lineTo(...at(k));c.lineWidth=thick;c.strokeStyle=color;c.stroke()};
  line(0,13,white,3.5);for(let k=13.25;k<15;k+=.5)line(k,k+.25,k<14?white:'#ee4a3d',3.5);
  for(let k=0;k<=14;k++){
    const [x,y]=at(k);
    c.fillStyle=k<14?white:'#ee4a3d';c.fillRect(x-1.5,y,3,k%2?5:8);
    if(k%2===0)text(k,x+(k?-7:2),y-9,21,k<14?white:'#ee4a3d',700,'center')
  }
  // The speed stands where the rider looks first, clear of the 6 on the scale.
  text(mph,189,133,mph<100?131:102,over?'#ffb648':white,700,'right');
  text('mph',198,72,24,pale,600);
  // The posted limit as the sign at the roadside, amber when over it.
  if(limit){
    box(318,160,68,84,8,'#f4f4ef',over?'#f0a63a':'#16181b',over?8:3);
    text('LIMIT',352,181,18,'#16181b',700,'center');text(limit,352,229,50,'#16181b',700,'center')
  }
  box(412,150,82,82,8,'#1d2935');
  text(gear||'N',453,218,80,gear?white:'#5fdc4e',700,'center');
  text(time,494,264,29,white,600,'right');
  text('x 1000 rpm',230,236,16,'#7f8c97',500)
}
