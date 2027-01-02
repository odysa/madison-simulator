// Clear screen, bars, mirrors and dash of the white sport motorcycle, for the
// view from outside and from its seat. Level 0 is the cheapest, 2 is for a
// machine close by and 3 for the parts right under the rider's eyes.
import {trimBand,shell,net,whole,solid,loft,block,both,rod,sweep,dial,plastic,metal,rubber,steel,shellPaint,mirror,clear,visor,amber} from './motorcycle-shape.js';
import {racer} from './motorcycle-racer.js';
import {skin,middle,coal} from './motorcycle-racer-fairing.js';

const {rake}=racer.size,tall=Math.cos(rake),slant=Math.sin(rake);
// The fork legs stand just ahead of the steering line.
export const {stem}=racer,fork=y=>stem(y)+.032;
const up=[0,tall,-slant];

// Rows from the point between the cowls up to the round top. The last three
// columns fold out into the ears that hang over the cowl.
const pane=[
  [[0,.868,.786],[.014,.873,.781],[.028,.882,.772],[.041,.892,.762],[.050,.899,.753],[.053,.898,.747],[.055,.897,.742],[.056,.895,.741]],
  [[0,.908,.768],[.028,.911,.762],[.054,.920,.744],[.075,.931,.720],[.090,.940,.699],[.094,.943,.692],[.097,.945,.687],[.098,.943,.686]],
  [[0,.955,.738],[.032,.956,.731],[.061,.960,.712],[.082,.966,.688],[.095,.973,.664],[.098,.976,.656],[.100,.979,.648],[.101,.977,.647]],
  [[0,1.010,.699],[.036,1.010,.690],[.067,1.010,.668],[.089,1.011,.638],[.102,1.014,.606],[.105,1.017,.594],[.107,1.020,.582],[.108,1.018,.581]],
  [[0,1.058,.661],[.041,1.057,.650],[.076,1.054,.624],[.099,1.052,.588],[.112,1.053,.546],[.135,1.052,.525],[.157,1.047,.505],[.160,1.041,.503]],
  [[0,1.104,.622],[.044,1.101,.609],[.081,1.094,.579],[.105,1.084,.536],[.120,1.078,.486],[.152,1.073,.454],[.184,1.063,.434],[.187,1.040,.430]],
  [[0,1.150,.582],[.044,1.147,.567],[.081,1.136,.534],[.105,1.119,.492],[.122,1.099,.442],[.160,1.090,.414],[.196,1.078,.394],[.197,1.029,.393]],
  [[0,1.186,.545],[.042,1.182,.531],[.076,1.169,.503],[.100,1.148,.471],[.117,1.118,.440],[.153,1.092,.412],[.194,1.073,.377],[.206,1.036,.366]],
  [[0,1.205,.512],[.041,1.200,.504],[.073,1.185,.488],[.096,1.161,.468],[.110,1.136,.445],[.145,1.099,.404],[.180,1.078,.369],[.208,1.046,.342]]];
export function screen(m,level=2){
  // The bend beside the bubble keeps its edge, the bubble itself is round.
  const fine=level>1,rows=whole(fine?pane:(level?[0,2,4,6,8]:[0,4,8]).map(i=>(level?[0,2,3,4,6,7]:[0,2,4,7]).map(j=>pane[i][j]))),half=rows[0].length-1;
  const across=Array.from({length:half},(_,i)=>{const k=i<half/2?half/2-1-i:i-half/2;return fine&&k<4?2:1}),along=fine?[1,1,1,1,1,1,2,1]:1;
  const n=across.reduce((a,b)=>a+b)+1,long=(along.length?along.reduce((a,b)=>a+b):(rows.length-1)*along);
  skin(m,rows,0xdde4e8,clear,[0,.95,.35],{across,along,crease:.8,uv:(p,i)=>[(i%n)/(n-1),Math.floor(i/n)/long]});
  if(level<3)return;
  // The rider sees that the sheet is 3 mm thick. v below 0 tells the shader.
  const [points]=net(rows,across,along),side=Array.from({length:long},(_,i)=>(i+1)*n),edge=[...side,...Array.from({length:n-1},(_,i)=>long*n+i+1),...side.map(i=>i-1).reverse()];
  const cut=edge.map(i=>points[i]),deep=cut.map(([x,y,z])=>[x*.985,y-.0024,z-.0014]),k=cut.length;
  shell(m,[...cut,...deep],cut.slice(1).map((_,i)=>[i,i+1,i+1+k,i+k]),0xdde4e8,clear,{crease:.9,about:[0,1.05,.60],uv:(_,i)=>[.5,i<k?-.1:-.2]})
}

// The upper yoke, a flat plate square to the steering line: right half as
// [x,z], from the point behind the nut round the fork to the front.
const half=[[0,.376],[.020,.382],[.052,.403],[.102,.384],[.127,.392],[.137,.412],[.1385,.440],[.127,.465],[.104,.475],[.089,.473],[.066,.464]];
const yoke=[...half,[.058,.466],[.055,.482],[.042,.496],[.020,.496],[.006,.486],[-.006,.481],[-.026,.466],...half.slice(1).reverse().map(([x,z])=>[-x,z])];
const well=[[.034,.441],[-.034,.441],[-.056,.417],[-.053,.407],[-.020,.387],[0,.381],[.020,.387],[.053,.407],[.056,.417]];
// A point of that plate, h above its middle.
export const plate=(x,z,h=0)=>[x,.950+.437*(z-.42)+h*tall,z-h*slant];
// `levers` collects [first vertex, last, side] of each lever, for the seat view.
export function handlebars(m,level=2,levers){
  const n=[4,6,10,16][level],fine=level>1,close=level>2,cut=v=>fine?v:0,on=([h,z,x])=>plate(x,z,h);
  // Turned edges that only the rider is close enough to see.
  const some=(rows,...keep)=>close?rows:keep.map(i=>rows[i]);
  if(fine)solid(m,close?yoke:yoke.filter((_,i)=>![1,5,7,11,13,15,20,22,26].includes(i)),-.016,.010,0x26272a,metal,{bevel:.003,crease:.45,place:on});
  else block(m,plate(0,.430),[.262,.026,.080],-.41,0x26272a,metal);
  if(fine){
    if(close)solid(m,well,.009,.0112,0x161719,metal,{bevel:.0012,crease:.45,place:on});
    // The steering nut, bored through, and the lock barrel left of it.
    dial(m,plate(0,.4095,.0105),up,some([[.0225,0],[.0225,.0062],[.0208,.0076],[.0150,.0076]],0,1,3),6,0xc6c8ca,steel);
    dial(m,plate(0,.4095,.0105),up,some([[.0152,.0070],[.0152,.0110],[.0104,.0114],[.0098,.0050],[0,.0050]],1,2,4),n,0xc6c8ca,steel);
    dial(m,plate(.031,.473,-.002),up,some([[.0245,0],[.0245,.0150],[.0228,.0180],[.0160,.0180],[.0092,.0162]],0,1,2,4),n,0x131416,plastic);
    dial(m,plate(.031,.473,-.002),up,[[.0094,.0150],[.0088,.0190],[0,.0194]],n,0xb4b7ba,steel)
  }
  both(s=>{
    const x=s*.103,cap=plate(x,.440,.010);
    if(fine){
      // Hexagon and ring of the fork cap, its colored disc and the screw in it.
      if(close)dial(m,cap,up,[[.0330,-.002],[.0330,.0034],[.0318,.0042],[.0280,.0042]],n,0x1a1b1d,metal);
      dial(m,cap,up,[[.0292,.0030],[.0292,.0070],[.0270,.0092],[.0240,.0092]].slice(close?0:1),6,0xb2b5b8,steel);
      dial(m,cap,up,some([[.0262,.0080],[.0262,.0104],[.0246,.0118],[.0156,.0118],[.0152,.0100]],0,1,3),n,0xb2b5b8,steel);
      dial(m,cap,up,[[.0156,.0103],[.0062,.0105]],n,s>0?0x9c9130:0x93281c,shellPaint);
      dial(m,cap,up,[[.0066,.0100],[.0062,.0150],[0,.0156]],close?10:6,s>0?0xb2b5b8:0x1a1b1d,metal);
      // Clip-ons below the yoke.
      rod(m,[x,.905,fork(.905)],[x,.935,fork(.935)],.034,0x1a1b1d,metal,n)
    }
    const [a,b]=racer.grips.map(([p,q,r])=>[s*p,q,r]);
    rod(m,[s*.108,.932,.452],a,.0135,0x1a1b1d,metal,n);
    rod(m,a,b,racer.gripRadius,0x17181a,rubber,n,racer.gripRadius,!close);
    if(fine){
      const axis=[s*.841,-.287,-.460];
      dial(m,b,axis,some([[.0190,-.002],[.0190,.010],[.0168,.0115],[.0168,.015],[.0190,.0165],[.0190,.029],[.0172,.032],[.0092,.031],[0,.028]],0,5,6,8),close?14:10,0x202124,metal)
    }else rod(m,b,[s*.345,.865,.333],.018,0x202124,metal,n);
    // The rider sees the keys on this housing: motorcycle-racer-seat.js.
    if(!close)block(m,[s*.180,.934,.429],[.070,.052,.054],-.3,0x1b1c1e,plastic,cut(.009));
    if(!level)return;
    if(level===2)rod(m,...(s>0?[[.216,.911,.408],[.236,.904,.397]]:[[-.202,.914,.4175],[-.217,.909,.4095]]),s>0?.031:.024,0x1f2023,plastic,12);
    // Lever, its perch, and the ball at its end.
    block(m,[s*.150,.944,.462],[.050,.026,.036],-.3,0x1a1b1d,metal,cut(.005));
    const from=m.tile.length;
    sweep(m,racer.lever.map(([p,q,r])=>[s*p,q,r]),t=>.0072-.0012*t,0x17181a,metal,[2,3,5,8][level],[4,4,6,8][level]);
    if(fine)m.oval(s*.353,.8495,.4377,.0105,.0105,.0105,0x17181a,close?10:5,close?7:3,metal);
    levers?.push([from,m.tile.length,s])
  });
  if(!level)return;
  // Smoked cup of the front brake, right of the display.
  const x=-.107,cup=[x,.984,.478],lean=[0,1,-.1];
  dial(m,cup,lean,fine?[[.012,-.014],[.0245,-.004],[.0262,.002],[.0262,.046]]:[[.026,0],[.026,.046]],n,0x3b3324,shellPaint);
  dial(m,cup,lean,close?[[.0262,.0445],[.0292,.0445],[.0292,.0630],[.0274,.0650],[0,.0650]]:[[.0290,.044],[.0290,.063],[.025,.066],[0,.066]],close?14:n,0x202124,plastic);
  if(close){
    // Fluid level through smoked plastic and a rolled edge on the cap.
    dial(m,cup,lean,[[.0265,.009],[.0265,.031]],n,0x79552a,shellPaint);
    dial(m,cup,lean,[[.0292,.048],[.030,.050],[.030,.052]],14,0x525457,metal)
  }
  if(fine)rod(m,[x+.004,.955,.462],[x,.974,.479],.009,0x17181a,metal,close?10:6)
}

// A slim shield with six corners, pointed at both ends, seen from behind. Its
// back rises to a ridge that runs from the arm to the outer point.
const rim=[[.2735,1.091],[.3005,1.131],[.388,1.148],[.4240,1.117],[.393,1.053],[.3215,1.040]],ridge=[[.302,1.092],[.392,1.104]];
export function mirrors(m,level=2){
  // Close by the corners are cut twice, so that they look round.
  const n=rim.length,line=level>1?rim.flatMap((p,i)=>{
    const [a,b]=[(i+n-1)%n,(i+1)%n].map(j=>p.map((v,k)=>k||i!==3?v+(rim[j][k]-v)*.15:v));
    return level>2?[a,p.map((v,k)=>v*.5+(a[k]+b[k])*.25),b]:[a,b]
  }):rim,per=line.length/n;
  both(s=>{
    // The glass looks up a little and its outer end is nearer the rider.
    const at=([x,y],k,d,out=0)=>{
      const [[a,b],[c,e]]=ridge,t=Math.min(1,Math.max(0,(x-a)/(c-a))),X=x+(a+t*(c-a)-x)*k,Y=y+(b+t*(e-b)-y)*k;
      return [s*X,Y-out,.502+d*(1.12-.34*t)+out-(X-.35)*.26+(Y-1.104)*.12]
    };
    const steps=level>1?[[0,0],[-.012,.008],[.16,.019],[.60,.034],[.97,.042]]:level?[[0,0],[.12,.018],[.92,.042]]:[[0,0],[.75,.038]];
    loft(m,steps.map(([k,d])=>line.map(p=>at(p,k,d))),0x1f2023,plastic,{crease:.5});
    const glass=line.map(([x,y])=>[.349+(x-.349)*.91,1.093+(y-1.093)*.82]),[l,r,o,u]=[0,0,1,1].map((k,i)=>Math[i%2?'max':'min'](...glass.map(p=>p[k])));
    shell(m,glass.map(p=>at(p,0,-.0006)),[glass.map((_,i)=>i)],0xb9c6cf,mirror,{about:[s*.35,1.09,.72],uv:(_,i)=>[s>0?(r-glass[i][0])/(r-l):(glass[i][0]-l)/(r-l),(glass[i][1]-o)/(u-o)]});
    if(level>2){
      const lip=glass.map(([x,y],i)=>at([x*.45+line[i][0]*.55,y*.45+line[i][1]*.55],0,-.002));
      trimBand(m,glass.map(p=>at(p,0,-.0006)),lip,[s*.35,1.09,.72],0x505356,metal)
    }
    // Slim turn signal along the lower edge of the back.
    if(level){
      const low=level>1?[line[5*per+per-1],line[5*per],line[4*per+per-1],line[4*per],line[3*per+per-1]]:[rim[5],rim[4]];
      const rise=level>1?[[.18,.0195],[.60,.034],[.84,.039]]:[[.18,.021],[.80,.038]];
      skin(m,low.map((p,i)=>rise.map(([k,d],j)=>{const q=i===low.length-1?.80:i?1:.75;return at(p,j?rise[0][0]+(k-rise[0][0])*q:k,j?rise[0][1]+(d-rise[0][1])*q:d,.0043)})),0xc3c8cb,amber,[s*.34,1.12,.44])
    }
    // A flat blade that comes out of a thicker foot on the cowl and widens into the shield.
    const e=[-.41,.22,-.885],q=[.55,-.71,-.43],six=[[1,0],[.5,1],[-.5,1],[-1,0],[-.5,-1],[.5,-1]].filter((_,i)=>level>1||i%3!==1);
    loft(m,[[.124,.974,.622,.050,.009],[.150,.999,.616,.038,.0095],[.188,1.024,.6065,.0265,.0115],[.193,1.027,.605,.0265,.0115],[.1955,1.029,.604,.0190,.0085],[.250,1.062,.580,.0150,.0085],[.296,1.089,.541,.024,.0150]].filter((_,i)=>level>2||(level>1?i!==3:[0,2,6].includes(i))).map(([x,y,z,h,w])=>six.map(([a,b])=>[s*(x+e[0]*h*a+q[0]*w*b),y+e[1]*h*a+q[1]*w*b,z+e[2]*h*a+q[2]*w*b])),0x1a1b1d,plastic,{crease:.6})
  })
}

// The display faces the rider: an eight-sided unit whose lit part lies a little
// low and to the right. Its centre, its upward direction, half the lit part.
const display={at:[0,.957,.593],up:[0,.731,.682],w:.081,h:.0438,off:[-.004,-.0065]};
export function clocks(m,level=2){
  const {at:[,y,z],up:[,c,k],w,h,off:[p,q]}=display,on=(x,v,d=0)=>[x,y+c*v+k*d,z+k*v-c*d],around=r=>[...r,...[...r].reverse().map(([x,v])=>[-x,v])];
  const face=around([[.071,.057],[.0955,.028],[.0965,-.036],[.086,-.057]]);
  loft(m,(level>2?[[-.030,.97],[-.004,1],[-.0008,.992],[0,.975]]:[[-.030,1],[-.004,1],[0,.96]]).map(([d,f])=>face.map(([a,b])=>on(a*f,b*f,d))),0x0f1012,plastic,{crease:.5});
  if(!level)return;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  shell(m,corners.map(([a,b])=>on(a*w+p,b*h+q,.0006)),[[0,1,2,3]],0x6f8794,visor,{about:on(0,0,-.1),uv:(_,i)=>[.5-corners[i][0]/2,.5+corners[i][1]/2]});
  if(level>2){
    const rim=(f,d)=>face.map(([a,b])=>on(a*f,b*f,d));
    trimBand(m,rim(.975,.0001),rim(.992,-.0007),on(0,0,-.1),0x636568,metal)
  }
  // A low hood stands over it, dark in the foot of the screen.
  const hood=[[on(0,.055,-.004),on(.042,.055,-.004),on(.056,.055,-.004)],[on(0,.0655,-.006),on(.036,.0655,-.006),on(.039,.064,-.006)],[[0,.9945,.668],[.040,.9935,.664],[.054,.989,.658]],[[0,.972,.704],[.055,.965,.696],[.088,.938,.676]],[[0,.876,.721],[.030,.876,.720],[.052,.880,.712]]];
  for(const z of level>1?[.60,1]:[.60])middle(m,hood,coal,plastic,[0,.92,z],{crease:.9})
}
