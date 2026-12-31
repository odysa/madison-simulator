import {Batch,rgb,shade,unit,vec,cross,plus} from './mesh.js';
import {PI,TAU,clamp,mix} from './geo.js';

// Original profiles in fractions of total length. Each transverse
// station is [distance from snout, dorsal, ventral, half breadth].
// The perch and walleye carry two dorsals. The esocids have a long
// bill, a narrow tail stock and a single dorsal set well aft.
const perches=[
  [0,-.021,-.073,.041],[.006,.078,-.158,.18],[.018,.193,-.249,.269],
  [.061,.446,-.493,.543],[.128,.614,-.663,.743],[.195,.756,-.792,.857],
  [.285,.931,-.927,.958],[.373,1,-.989,1],[.461,.934,-1,.96],[.568,.821,-.817,.816],
  [.684,.557,-.524,.532],[.768,.334,-.317,.30],[.817,.298,-.276,.253],[.86,.27,-.24,.08]
];
const bass=[
  [0,.078,-.086,.104],[.007,.194,-.227,.253],[.023,.258,-.353,.41],
  [.061,.396,-.537,.592],[.128,.623,-.759,.769],[.221,.845,-.938,.927],[.338,.976,-.988,1],
  [.43,.984,-.976,.962],[.555,.847,-.834,.791],[.667,.613,-.556,.541],
  [.753,.407,-.367,.348],[.801,.347,-.327,.292],[.852,.289,-.274,.104]
];
const sunfish=[
  [0,.018,-.078,.067],[.01,.132,-.216,.187],[.04,.26,-.354,.338],
  [.088,.39,-.471,.538],[.17,.68,-.733,.767],[.266,.921,-.889,.938],
  [.372,.997,-1,1],[.449,.989,-.979,.986],[.557,.918,-.859,.87],
  [.65,.721,-.633,.658],[.728,.418,-.371,.417],[.795,.257,-.225,.256],[.84,.193,-.169,.128]
];
const pike=[
  // The lower jaw projects a little beyond the blunt, flat upper bill.
  // Behind the eyes the skull rises steeply to a long, level back.
  [0,.016,-.084,.097],[.0028,.074,-.172,.292],[.009,.132,-.211,.42],
  [.018,.156,-.237,.466],[.043,.184,-.324,.512],[.077,.242,-.43,.545],
  [.103,.329,-.511,.586],[.125,.471,-.571,.664],[.168,.627,-.659,.777],
  [.222,.772,-.711,.888],[.281,.901,-.813,.941],[.384,.982,-.947,1],
  [.522,.987,-1,.99],[.669,.954,-.917,.868],[.731,.832,-.728,.688],
  [.781,.568,-.568,.462],[.827,.423,-.449,.328],
  [.864,.405,-.433,.298],[.893,.372,-.409,.091]
];

// Eye position includes its height as a fraction of the local section.
// Fin colours, irises and flank iridescence vary independently.
export const forms={
  perch:{shape:perches,height:.128,width:.064,head:.249,jaw:.096,eye:[.101,.308,.0218],
    tail:.104,fork:.029,palette:[0x252c1d,0x716e30,0xcb9d3f,0xe9d69f,0xd2ceac],
    fin:0x736533,pelvic:0xd2672d,iris:0xe2ad48,scale:74},
  gill:{shape:sunfish,height:.187,width:.061,head:.271,jaw:.079,eye:[.105,.27,.0257],
    tail:.13,fork:.026,palette:[0x292d22,0x535735,0x82843f,0xcc8c37,0xeac979],
    fin:0x696136,pelvic:0x977642,iris:0xc69245,scale:58},
  small:{shape:bass,height:.139,width:.076,head:.276,jaw:.113,eye:[.112,.239,.0188],
    tail:.121,fork:.022,palette:[0x24261b,0x584525,0x94713c,0xb39d71,0xddd1b3],
    fin:0x6d532e,pelvic:0x8d653a,iris:0xae4419,scale:81},
  large:{shape:bass,height:.146,width:.081,head:.292,jaw:.153,eye:[.116,.248,.0214],
    tail:.113,fork:.02,palette:[0x1d2c21,0x42582d,0x7e8842,0xb8b87d,0xdddac6],
    fin:0x646331,pelvic:0x867944,iris:0x9e742d,scale:73},
  walleye:{shape:perches,height:.102,width:.061,head:.237,jaw:.115,eye:[.098,.271,.0218],
    tail:.11,fork:.034,palette:[0x252819,0x5f562c,0xab8941,0xd9bd77,0xe8dcbf],
    fin:0x85713b,pelvic:0xae985e,iris:0xe4c277,scale:98},
  pike:{shape:pike,height:.078,width:.06,head:.26,jaw:.126,eye:[.122,.176,.0138],
    tail:.097,fork:.046,palette:[0x252b1a,0x494f31,0x6b693c,0xb1a569,0xeee4ca],
    fin:0xb87734,pelvic:0xc78742,iris:0xc08d43,scale:138},
  musky:{shape:pike,height:.086,width:.059,head:.259,jaw:.132,eye:[.121,.182,.0143],
    tail:.101,fork:.058,palette:[0x313c2e,0x68744a,0x9c9b67,0xc8b782,0xeee8d2],
    fin:0x94613b,pelvic:0xb87944,iris:0xac7748,scale:148}
};

const {sin,cos,abs,pow,max,min,sqrt}=Math;
function mixColor(a,b,k){const x=rgb(a),y=rgb(b);return x.map((f,i)=>mix(f,y[i],k))}
const fade=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
function shape(form,t){
  const p=form.shape;
  let i=1;
  while(i<p.length-1&&t>p[i][0])i++;
  const a=p[max(0,i-2)],b=p[i-1],c=p[i],d=p[min(i+1,p.length-1)];
  const delta=c[0]-b[0],f=clamp((t-b[0])/delta);
  const spline=k=>{
    const from=(c[k]-a[k])*delta/(c[0]-a[0]);
    const to=(d[k]-b[k])*delta/(d[0]-b[0]);
    return mix(b[k],c[k],f*f*(3-2*f))+f*(1-f)*((1-f)*from-f*to)
  };
  return [form.height*spline(1),form.height*spline(2),form.width*spline(3)]
}
function position(form,t,h,side=1,lift=0){
  const [d,b,r]=shape(form,t);
  const bill=form.shape===pike?1-fade(.069,.156,t):0;
  const z=r*pow(max(0,1-h*h),.5-.187*bill)*(1-.064*h)+lift;
  return [t-.5,mix(b,d,.5+.5*h),side*z]
}
function skin(form,t,h){
  const [dorsal,upper,flank,belly,throat]=form.palette;
  let color=mixColor(dorsal,upper,fade(.966,.41,h));
  color=mixColor(color,flank,fade(.64,-.11,h));
  color=mixColor(color,belly,fade(.01,-.73,h));
  color=mixColor(color,throat,fade(-.57,-.98,h));
  const front=fade(form.head+.04,form.head-.062,t);
  if(form.shape===sunfish){
    const blue=fade(-.74,-.43,h)*fade(.43,.17,h)*front;
    color=mixColor(color,0x418286,.85*blue);
    color=mixColor(color,0xdb751b,fade(-.27,-.64,h)*fade(.56,.21,t))
  }else{
    const cheek=front*fade(.489,.08,h)*fade(-.96,-.36,h);
    color=mixColor(color,0xd2b870,.227*cheek)
  }
  if(form.shape===pike){
    const throat=front*fade(-.19,-.866,h);
    color=mixColor(color,0xede3c3,.717*throat)
  }
  return color
}
function surface(m,rows,cols,id,sample,reverse=false){
  const first=m.tile.length,points=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    points.push(sample(i/rows,j/cols))
  }
  const next=cols+1;
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const a=i*next+j;
    const [p,color,u,v]=points[a];
    // The gill slit tapers to a point at each end. Borrow the adjacent
    // tangent there and average across the body and eye seams.
    const k=id===2&&!j?a+1:id===2&&j===cols?a-1:a;
    const closed=id===0||id===4;
    const left=j?a-1:closed?a+cols-1:a;
    const right=j<cols?a+1:closed?a-cols+1:a;
    const axis=vec(points[i?k-next:k][0],points[i<rows?k+next:k][0]);
    const edge=vec(points[left][0],points[right][0]);
    const n=unit(reverse?cross(edge,axis):cross(axis,edge));
    m.v(p,n,rgb(color),u,v,id);
    if(i&&j){
      const k=a+first;
      if(reverse)m.idx.push(k-next-1,k-next,k,k-next-1,k,k-1);
      else m.idx.push(k-next-1,k-1,k,k-next-1,k,k-next)
    }
  }
}
function body(m,form){
  const p=form.shape,end=p[p.length-1][0];
  const long=form.shape===pike;
  surface(m,long?88:72,32,0,(s,f)=>{
    // Concentrate transverse sections around the curved front lip.
    const t=end*s*(long?.186+1.522*s-.708*s*s:.59+.41*s);
    const a=TAU*f-PI,h=sin(a);
    const q=position(form,t,h,cos(a)<0?-1:1);
    q[0]-=(long?.017:.029)*h*h*fade(long?.825:.743,end,t);
    q[2]*=1-.946*fade(long?.843:.792,end,t);
    return [q,skin(form,t,h),t,h]
  })
}
// The maxilla runs from the rounded front of the bill to below the
// eye. The lower margin is paler and fuller than the upper lip.
function bill(m,form,side){
  const colors=[0xd7d0b0,0xe5d9bd,0xb4a381,0x665443,0x342d24,
    0x27231f,0x574732,0xa19b6a,0x797749,0x62613e,0x63613c];
  surface(m,28,10,3,(u,v)=>{
    const x=.002+u*form.jaw;
    const gape=.121-.536*fade(.018,.894,u)+.071*fade(.761,1,u);
    const depth=.251-.143*u+.044*sin(u*PI);
    const wedge=.337+.663*fade(.99,.789,u);
    const h=gape+depth*(v-.49)*2*wedge;
    const bulge=.0013+.0039*abs(cos(PI*v))*(.71+.27*sin(PI*u));
    const lip=position(form,x,h,side,bulge);
    lip[0]+=(.0017-.0068*fade(.54,.219,v))*fade(.176,0,u);
    return [lip,colors[Math.round(v*10)],x,h]
  },side<0);
  if(side>0){
    m.oval(-.498,-.0051,0,.0062,.0069,.0182,0xd1c09b,16,8,3);
    m.oval(-.49,.0041,0,.0067,.0043,.0211,0x6c6849,16,8,3)
  }
  // Raised maxilla below the orbit. It tapers over the hinge and
  // catches a thin band of reflected light along its upper edge.
  surface(m,17,5,1,(u,v)=>{
    const x=.048+.101*u;
    const y=.303-.453*fade(.054,.88,u)-.089*u;
    const h=y+(v-.43)*(.038+.129*sin(u*PI));
    const d=.0012+.0046*sin(PI*u)*sin(PI*v);
    const k=shade(skin(form,x,h),.794+.347*v);
    return [position(form,x,h,side,d),k,x,h]
  },side<0);
  // A second curved plate in front of the operculum. Its lower edge
  // overlaps the rear corner of the jaw.
  surface(m,8,16,1,(u,v)=>{
    const h=mix(-.736,.527,v);
    const x=.198-.065*h*h+.026*h-.045*(1-u);
    const d=.0016+.0037*sin(v*PI)*u*u;
    return [position(form,x,h,side,d),shade(skin(form,x,h),1-.094*u),x,h]
  },side<0);
  // Paired nares under the ridge of the snout.
  for(const [x,h,r] of [[.073,.429,.0031],[.081,.504,.0024]]){
    m.oval(...position(form,x,h,side,.0005),r*1.37,r*.71,r*.41,0x49462d,9,6,2)
  }
}

// Shorter jaws of the sunfishes and percids. A narrow, pale bony
// maxilla overlaps the darker gape. The hooked rear corner projects
// farther back in largemouth bass than in any other short-jawed species.
function jaw(m,form,side){
  const bassLike=form.shape===bass,sun=form.shape===sunfish;
  const perch=form===forms.perch,r=form.jaw;
  const slope=bassLike?.623:sun?.377:.472;
  const gap=u=>(bassLike?.184:.117)-slope*(.24*fade(.021,.296,u)+.76*u);
  const colors=bassLike?
    [0xa8a181,0xc3ba96,0xffedbf,0x8e7856,0x482e23,0x30271b,
      0x644b2b,0xb7a675,0xd6c895,0x88712d,0x665127]:
    [0xa19972,0xd2bd90,0xe5d3a7,0x916043,0x483325,0x423729,
      0x7d643b,0xb5a263,0xcdb870,0x776928,0x4a442b];
  surface(m,18,10,3,(u,v)=>{
    const x=.001+u*r;
    const h=gap(u)+(.192+.048*sin(PI*u))*(v-.454)*2*(1-.42*fade(.84,1,u));
    const d=.0013+.0038*abs(cos(PI*v))*(.68+.32*sin(PI*u));
    const lip=position(form,x,h,side,d);
    lip[0]+=(.001-.004*fade(.56,.24,v))*fade(.21,.019,u);
    return [lip,colors[Math.round(v*10)],x,h]
  },side<0);
  if(side>0){
    const h=position(form,.003,0)[1];
    m.oval(-.499,h-.0037,0,.0046,.0056,.0148,0xd1b881,12,7,3);
    m.oval(-.492,h+.0052,0,.0049,.0067,.014,0x706038,12,7,3)
  }
  // The corner of the upper jaw overlaps the cheek. Below it a
  // pale section of the lower mandible curves back to the throat.
  surface(m,12,5,3,(a,b)=>{
    const x=r*(.423+.663*a)+b*.004;
    const h=gap(.423+.577*a)+.118+.023*sin(PI*a)
      +(.063+.132*a*a)*(b-.5)-.047*fade(.82,1,a);
    const c=shade(skin(form,x,h),b<.17?.571:b<.69?1.354:.725);
    return [position(form,x,h,side,.0051+.0025*sin(PI*a)),c,x,h]
  },side<0);
  surface(m,13,5,3,(a,b)=>{
    const t=r*(1.043+.151*sin(PI*a)-.489*a*a)+b*(.01+.008*sin(PI*a));
    const h=gap(1)-.025+(-.838-gap(1))*a;
    const c=b<.17?0x645434:b<.75?0xe6d7b6:0xad945d;
    return [position(form,t,h,side,.0022+.0012*sin(PI*b)),c,t,h]
  },side<0);
  for(const [x,h,r] of [[.41,.38,.0033],[.488,.421,.00235]]){
    const t=form.eye[0]*x;
    m.oval(...position(form,t,h,side,.00057),r*1.26,r*.722,r*.466,
      perch?0x594623:0x383326,9,6,2)
  }
}

// A raised operculum with a separate trailing slit, a curved jaw seam
// and a domed cornea over a dark pupil. All features are bilateral.
function cheek(m,form,side){
  const long=form.shape===pike;
  const width=long?.073:form.shape===bass?.095:.082;
  const rim=h=>long?.963-.273*h*h+.045*h:
    .989-.201*abs(h-.18)-.242*h*h+.112*min(0,h);
  const g=(h,u)=>form.head*rim(h)-(width-.039*h*h)*(1-u);
  surface(m,9,20,1,(u,v)=>{
    const h=mix(-.806,.626,v),t=g(h,u);
    const d=.0057*sin(v*PI)*u**1.5;
    const color=skin(form,t,h);
    return [position(form,t,h,side,d),shade(color,long?1.021+.127*u:.875+.156*u+.104*sin(u*5.61)),t,h]
  },side<0);
  surface(m,3,20,2,(u,v)=>{
    const h=mix(-.806,.626,v),s=sin(PI*v);
    const t=g(h,1)+.0066*s*u;
    const c=u<.24?0xcdc192:u<.67?0x595032:0x968d66;
    return [position(form,t,h,side,(.006-.005*u)*s),c,t,h]
  },side<0);
  const gill=form.shape===sunfish;
  if(gill){
    // The soft dark edge of a bluegill's ear flap follows the arc of
    // the gill plate and broadens slightly at the lower, rounded end.
    surface(m,8,14,2,(u,v)=>{
      const h=mix(-.26,.203,v),x=g(h,1)-.015+(.042*u-.012)*sin(PI*v)**.59;
      const base=position(form,x,h,side,.006+.0028*sin(PI*v)*sin(PI*u));
      return [base,u<.17?0x293122:u>.85?0x111f1f:0x0c1620,x,h]
    },side<0)
  }
  if(long)bill(m,form,side);
  else jaw(m,form,side);
  const [t,h,r]=form.eye;
  const ex=unit(vec(position(form,t-.005,h,side),position(form,t+.005,h,side)));
  const up=unit(vec(position(form,t,h-.035,side),position(form,t,h+.035,side)));
  const n=unit(side>0?cross(ex,up):cross(up,ex)),ey=unit(side>0?cross(n,ex):cross(ex,n));
  const center=position(form,t,h,side,.001);
  // The outer rings sit flush in a recessed orbit. A single convex
  // surface carries the iris, pupil and reflections of the cornea.
  const rings=[
    [1.39,-.195,form.palette[1]],[1.248,.043,form.palette[1]],
    [1.156,.102,0x796d46],[1.033,.068,0x55492b],
    [.927,.116,0x50442b],[.832,.184,form.iris],[.684,.274,form.iris],
    [.519,.346,form.iris],[.318,.401,form.iris],
    [.146,.432,form.iris],[.006,.439,form.iris]
  ];
  surface(m,rings.length-1,26,4,(i,v)=>{
    const [fraction,rise,k]=rings[Math.round((rings.length-1)*i)];
    const a=TAU*v,y=sin(a);
    const edge=fade(.833,1.3,fraction);
    const eye=plus(plus(plus(center,ex,r*fraction*cos(a)),ey,r*fraction*y*(1-.07*edge)),
      n,r*(rise+.101*edge*max(0,y)));
    return [eye,k,fraction,v]
  },side>0);
}

const lerpPoint=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
function membrane(m,count,color,side,curve,group=6){
  // Fine scallops between adjacent fin rays, supported on both edges.
  surface(m,count*2,7,group,(a,b)=>{
    const [base,end,tone=1]=curve(a);
    const notches=.5-.5*cos(TAU*a*count);
    const q=lerpPoint(base,end,b*(1-.016*notches*b**3));
    q[0]+=.0031*sin(PI*b)*(a-.5);
    q[2]+=side*.0041*sin(PI*b)*(.77+.23*notches);
    const c=mixColor(shade(color,.646),color,fade(.02,.62,b));
    return [q,shade(c,tone*(1-.076*notches)),a*count,b]
  },side<0)
}
// A pike folds the pectorals back along the lower flank. The high
// dorsal and anal fan end just ahead of the narrow caudal peduncle.
function sweep(points,t){
  const end=points.length-1,k=Math.min(end-1,Math.floor(t*end));
  const p=points[max(0,k-1)],a=points[k],b=points[k+1],q=points[min(end,k+2)];
  const v=t*end-k;
  return a.map((x,i)=>mix(x,b[i],v*v*(3-2*v))+
    .5*v*(1-v)*((b[i]-p[i])*(1-v)-(q[i]-x)*v))
}
function pikeFins(m,form){
  const {fin,pelvic,height:h}=form;
  const fan=(start,stop,count,top,points)=>{
    const sign=top?1:-1;
    membrane(m,count,top?fin:pelvic,sign,a=>{
      const t=mix(start,stop,a),y=shape(form,t)[top?0:1];
      const [x,v]=sweep(points,a);
      return [[t-.5,y*.922,0],[x-.5,v*h/.078,.0045*cos(a*6.73)]]
    })
  };
  fan(.637,.773,17,true,[
    [.652,.075],[.693,.097],[.759,.116],[.8,.114],
    [.828,.094],[.826,.068],[.803,.049]
  ]);
  fan(.661,.776,13,false,[
    [.678,-.076],[.704,-.098],[.747,-.117],[.784,-.123],
    [.809,-.108],[.812,-.085],[.795,-.061]
  ]);
  membrane(m,23,fin,1,a=>{
    const s=2*a-1;
    const [x,y]=sweep([[1-form.fork,0],[.968,.022],[.988,.052],[.995,.077],
      [.984,.093],[.951,.087],[.899,.061]],abs(s));
    return [[.353,h*(.377*s-.016),0],
      [x-.5,Math.sign(s)*y*form.tail/.097-.002,.0084*sin(PI*s)],1.031-.064*abs(s)]
  },7);
  for(const side of [-1,1]){
    membrane(m,10,pelvic,side,a=>{
      const root=position(form,.444+.044*a,-.944+.053*a,side);
      const [x,y,z]=sweep([[.475,-.096,.024],[.52,-.12,.039],[.552,-.123,.049],
        [.56,-.111,.047],[.541,-.086,.039]],a);
      return [root,[x-.5,y*h/.078,z*side]]
    });
    membrane(m,14,0xb88349,side,a=>{
      const root=position(form,.242+.016*a,-.764+.412*a,side,.0008);
      const [x,y,z]=sweep([[.264,-.078,.047],[.306,-.089,.063],[.361,-.093,.076],
        [.385,-.077,.075],[.37,-.064,.073],[.314,-.041,.071]],a);
      return [root,[x-.5,y*h/.078,z*side]]
    },8)
  }
}
// In percids a gap separates the spiny and soft dorsals. Bass have a
// low notch, and the bluegill's dorsal and anal fins are almost paired.
// The leading spines rise high and each exposed tip has its own rake.
function fins(m,form){
  if(form.shape===pike)return pikeFins(m,form);
  const sun=form.shape===sunfish,percid=form.shape===perches;
  const wall=form===forms.walleye,perch=form===forms.perch;
  const {fin,pelvic}=form;
  const fan=(start,end,count,outline,spines=false,ventral=false)=>{
    const s=ventral?-1:1;
    membrane(m,count,ventral?pelvic:fin,s,a=>{
      const t=mix(start,end,a),root=shape(form,t)[ventral?1:0];
      const [x,y]=sweep(outline,a);
      const notch=spines?.17*abs(sin(count*PI*a)):0;
      const cut=(root-y)*notch;
      return [[t-.5,.918*root,0],
        [x-.5,y+cut,.0053*sin(a*6+.712)],
        spines?1-.073*sin(17.3*a)-.15*abs(sin(count*PI*a)):1]
    })
  };
  if(percid){
    fan(.267,.506,14,wall?[
      [.275,.121],[.312,.177],[.361,.2],[.432,.188],[.495,.151],[.536,.089]
    ]:[
      [.278,.139],[.308,.19],[.374,.218],[.447,.213],[.515,.178],[.549,.113]
    ],true);
    fan(.545,.719,14,wall?[
      [.559,.108],[.607,.143],[.641,.148],[.709,.115],[.765,.076],[.746,.047]
    ]:[
      [.571,.133],[.637,.16],[.694,.152],[.745,.108],[.767,.068],[.737,.048]
    ]);
    fan(.611,.708,10,wall?[
      [.635,-.101],[.684,-.129],[.713,-.144],[.728,-.099],[.725,-.051]
    ]:[
      [.643,-.113],[.682,-.151],[.734,-.16],[.753,-.099],[.735,-.06]
    ],false,true)
  }else if(sun){
    fan(.259,.508,10,[
      [.277,.182],[.315,.224],[.375,.264],[.442,.261],[.49,.24],[.56,.216]
    ],true);
    fan(.498,.69,12,[
      [.541,.223],[.644,.212],[.716,.18],[.761,.118],[.745,.072],[.709,.064]
    ]);
    fan(.521,.692,11,[
      [.527,-.189],[.603,-.211],[.694,-.214],[.755,-.177],[.761,-.112],[.705,-.079]
    ],false,true)
  }else{
    const notch=form===forms.large?.14:.15;
    fan(.306,.501,10,[
      [.322,.147],[.354,.177],[.406,.191],[.461,.176],[.49,.159],[.535,notch]
    ],true);
    fan(.487,.698,14,[
      [.52,notch],[.602,.18],[.676,.189],[.747,.171],[.776,.125],[.759,.077],[.729,.069]
    ]);
    fan(.558,.71,12,[
      [.571,-.123],[.641,-.156],[.689,-.164],[.741,-.142],[.762,-.097],[.739,-.069]
    ],false,true)
  }
  const caudal=percid?.813:.81;
  membrane(m,21,fin,1,a=>{
    const t=2*a-1;
    const lobe=percid?1-form.fork:1-form.fork*.85;
    const [x,y]=sweep([[lobe,0],[lobe+.011,.298],[.996,.722],
      [wall?.999:.986,.986],[.924,.795],[.878,.569]],abs(t));
    return [[caudal-.5,.235*form.height*t,0],[x-.5,form.tail*y*Math.sign(t),
      .0087*sin(PI*t)],1.061-.104*abs(t)]
  },7);
  for(const side of [-1,1]){
    const pelvis=sun?.302:percid?.308:.332;
    const b=shape(form,pelvis)[1];
    membrane(m,9,pelvic,side,a=>{
      const root=position(form,pelvis+.061*a,-.918+.089*a,side);
      const [x,y,z]=sweep([[.018,-.022,.021],[.068,-.061,.038],
        [.131,-.085,.041],[.15,-.071,.044],[.148,-.041,.047],[.131,.009,.043]],a);
      return [root,[pelvis+x-.5,b+y*(sun?.991:percid?1.043:.831),z*side]]
    });
    const shoulder=form.head;
    membrane(m,14,fin,side,a=>{
      const root=position(form,shoulder-.004+.025*a,-.453+.286*a,side,.0003);
      const [x,y,z]=sweep([[.014,-.017,.015],[.076,-.041,.027],
        [.125,-.037,.036],[.157,-.016,.037],[.18,.018,.036],
        [.187,.044,.029],[.137,.039,.018],[.052,.02,.01]],a);
      const leading=position(form,shoulder,-.173,side)[1];
      return [root,[shoulder+x*(sun?1.121:1)-.5,leading+y*(sun?1.415:.91),
        (form.width+z*.74)*side],1.061]
    },8)
  }
}
export function fishGeometry(id){
  const m=new Batch(),form=forms[id];
  body(m,form);
  for(const side of [-1,1])cheek(m,form,side);
  fins(m,form);
  return m.geometry()
}
