// Well Red, on the lawn east of Lakeside Steps.
// https://www.alumnipark.com/exhibits/bucky-sculpture/
// Bronze, stainless steel and stained glass. Proportions and placement
// estimated from the supplied photographs, with the chest left unmarked.
import {cross,unit,vec,plus,rgb} from './mesh.js';
import {METAL,FUR,GLASS,PAGES,STONE,LEATHER,RIM,FACE} from './terrace-bronze.js';

const dark=0x352e2a,bronze=0x625144,wear=0x977353,iron=0x312d2c;
const sides=[-1,1],tau=2*Math.PI;
const length=v=>Math.hypot(...v);
const blend=(a,b,t)=>plus(a,vec(a,b),t);

// A row is a closed cross-section. Share vertices around and along the
// surface except at the UV seam. Use the real arc length for the glass grid.
function skin(b,rows,color,finish,width){
  const glass=finish===GLASS||finish===RIM;
  const step=glass ? .029 : 1;
  const n=rows[0].length,end=rows.length-1;
  let v=0;
  for(let j=0;j<=end;j++){
    const row=rows[j],prev=rows[Math.max(j-1,0)],next=rows[Math.min(j+1,end)];
    if(j)v+=row.reduce((sum,p,i)=>sum+length(vec(prev[i],p)),0)/(step*n);
    for(let k=0;k<=n;k++){
      const i=k%n,p=row[i];
      const normal=unit(cross(vec(prev[i],next[i]),vec(row[(i+n-1)%n],row[(i+1)%n])));
      const co=typeof color==='function'?color(j,i):Array.isArray(color)?color[j]:color;
      // Ray proxies only copy vertex colours. Keep a coarser red/white
      // pattern for them, while the main pass filters the exact grid.
      const a=b.tile.length,u=k/n*width,tint=rgb(co);
      const red=glass&&(finish===RIM||Math.abs(u%4-2)>1);
      b.v(p,normal,red?[tint[0],.09,.1]:tint,u,v,finish);
      if(j&&k)b.idx.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
    }
  }
}

// Horizontal sections, optionally banking with the shoulders or turning
// out around a boot heel. Angle zero is the lake-facing side.
function profile(b,rows,n,color,finish=METAL,width=1,turn=0){
  const c=Math.cos(turn),s=Math.sin(turn);
  const rings=rows.map(([x,y,z,w,d,bank=0])=>Array.from({length:n},(_,i)=>{
    const t=i*tau/n,u=w*Math.sin(t),v=-d*Math.cos(t);
    return [x+u*c-v*s,y+u*bank,z+v*c+u*s]
  }));
  skin(b,rings,color,finish,width)
}

// Carry a frame around a bend, so incised fur and jersey stripes follow
// the limb all the way through the joint. Each section has one or two radii.
function sweep(b,path,n,color,finish=METAL,width=.53){
  let across;
  const rings=path.map(([x,y,z,r,d=r],i)=>{
    const tangent=unit(vec(path[Math.max(0,i-1)],path[Math.min(i+1,path.length-1)]));
    if(!across)across=Math.abs(tangent[2])<.88?[0,0,-1]:[1,0,0];
    const side=unit(cross(across,tangent));
    across=cross(tangent,side);
    return Array.from({length:n},(_,k)=>{
      const t=k*tau/n;
      return plus(plus([x,y,z],across,Math.cos(t)*r),side,Math.sin(t)*d)
    })
  });
  skin(b,rings,color,finish,width)
}

function books(b){
  b.box(0,.012,0,1.504,.244,1.188,0xc2ad90,STONE);
  b.box(0,.132,0,1.49,.018,1.172,0xe2ccab,STONE);
  b.box(0,.077,-.596,.224,.047,.009,0x715537);
  for(const s of sides)b.oval(.096*s,.077,-.601,.005,.005,.003,wear,5,3);

  // Recess the page block between two covers. The rounded spine projects
  // past the boards on one side, with pairs of raised binding bands.
  function book(x,y,z,w,h,d,angle,side){
    const center=b.point(x,y,z),a=Math.atan2(b.sin,b.cos);
    const origin=[b.x,b.y,b.z,a];
    b.at(...center,a+angle);
    const cover=side>0?0x483d33:0x383632;
    b.box(0,h/2,0,w-.038,h-.031,d-.039,0x82715b,PAGES);
    for(const s of sides){
      b.box(-side*.0225,h/2+s*(h/2-.009),0,w-.045,.018,d,cover);
      b.box(-side*(w/2-.019),h/2+s*(h/2-.021),0,.006,.006,d-.042,wear);
    }
    // Turn the binding continuously from one board to the other.
    const r=h/2,u=side*(w/2-.045);
    const point=(i,t,R)=>[u+side*R*Math.sin(i*Math.PI/10),r+R*Math.cos(i*Math.PI/10),t];
    const end=d/2;
    const bands=[[-end,r],[-end+.05,r],[-end+.056,r+.005],[-end+.072,r+.005],
      [-end+.078,r],[end-.078,r],[end-.072,r+.005],[end-.056,r+.005],[end-.05,r],[end,r]];
    const steps=angle>1?bands:[[-end,r],[end,r]];
    for(let j=0;j<steps.length;j++){
      const [t,R]=steps[j];
      for(let i=0;i<=10;i++){
        const a=b.tile.length,n=[side*Math.sin(i*Math.PI/10),Math.cos(i*Math.PI/10),0];
        b.v(point(i,t,R),n,rgb(R>r?wear:cover),0,0,METAL);
        if(j&&i){
          if(side>0)b.idx.push(a-12,a-1,a,a-12,a,a-11);
          else b.idx.push(a-12,a,a-1,a-12,a-11,a)
        }
      }
    }
    for(const s of sides){
      const v=end*s;
      for(let i=0;i<10;i++){
        const a=s===side?i+1:i,c=s===side?i:i+1;
        b.quad(point(a,v,r),point(c,v,r),point(c,v,r-.017),point(a,v,r-.017),0x68533f);
        const edge=q=>point(q,v-s*.012,r-.015);
        b.tri([u,r,v-s*.012],edge(a),edge(c),0x594637);
      }
    }
    b.at(...origin)
  }
  for(const s of sides)book(s*.336,.141,-.36,.628,.166,.393,.016*s,s);
  book(-.324,.307,-.345,.36,.166,.593,1.544,-1);
  book(0,.141,.205,1.24,.17,.693,.016,1);
  book(.118,.311,.186,.96,.177,.66,-.032,-1);
  book(.075,.488,.17,.887,.156,.63,.073,1);
  book(.024,.644,.147,.826,.141,.58,-.04,-1);
  // A pair of upright volumes tucked beside the seated figure.
  for(const s of sides){
    const x=s>0?.619:-.507;
    b.box(x,.532,.161,.106,.439,.574,0x776552,PAGES);
    for(const u of sides)b.box(x+u*.062,.532,.161,.018,.451,.602,dark);
    b.cyl(x,.532,-.115,.071,.451,bronze,12);
    for(const y of [.35,.7])b.cyl(x,y,-.115,.075,.013,wear,12);
  }
}

function boot(b,s){
  const x=s*.321,y=s<0?.473:.307,z=-.297,turn=s*(s<0?.92:.24);
  const at=(u,h,v)=>[x+u*Math.cos(turn)-v*Math.sin(turn),y+h,z+v*Math.cos(turn)+u*Math.sin(turn)];
  const rows=points=>points.map(([h,v,w,d])=>[...at(0,h,v),w,d]);
  profile(b,rows([[.001,-.061,.118,.192],[.013,-.061,.13,.205],[.039,-.061,.131,.206],
    [.048,-.061,.124,.201],[.055,-.061,.126,.203],[.062,-.061,.12,.198]]),18,
    [dark,iron,iron,wear,0xb29065,bronze],METAL,.83,turn);
  profile(b,rows([[.049,-.061,.122,.197],[.085,-.061,.125,.198],
    [.119,-.059,.114,.183],[.139,-.031,.109,.149],[.167,-.013,.104,.123],
    [.207,0,.111,.114],[.24,0,.118,.12],[.253,0,.102,.103]]),18,
    [dark,0x604130,0x79503b,0x583627,0x6c4637,0x56372f,wear,dark],LEATHER,.76,turn);
  const lace=(u,h,v)=>[...at(u,h,v),.006];
  for(const a of sides){
    for(let i=0;i<3;i++){
      const v=-.176+i*.029,h=.139+i*.032;
      sweep(b,[lace(.057*a,h-.014,v),lace(0,h+.014,v+.006),lace(-.057*a,h+.016,v+.028)],5,0xb89263);
    }
    sweep(b,[lace(0,.214,-.126),lace(.081*a,.237,-.132),lace(.089*a,.21,-.135),
      lace(.051*a,.199,-.133),lace(0,.214,-.126),lace(.041*a,.134,-.197)],5,0xa17b55)
  }
}

function legs(b){
  profile(b,[[0,.758,.044,.215,.144],[0,.79,.054,.31,.202],
    [0,.865,.057,.369,.248],[0,.965,.05,.378,.255],[0,1.035,.047,.322,.212],
    [0,1.067,.041,.25,.179]],24,[iron,dark,0x4b4138,0x423830,iron,dark],FUR,1.85);
  for(const s of sides){
    boot(b,s);
    const h=s<0?1.033:.919,x=s<0?-.467:.358;
    const knee=[x,h,-.344];
    // The high knee opens outward, over the second volume.
    sweep(b,[[s*.061,.913,.098,.145,.155],[s*.199,.927,.04,.169,.184],
      [s*.277,h+.005,-.084,.184,.191],[x*.902,h+.011,-.207,.175,.186],[x*.988,h,-.255,.166,.172],
      [...knee,.155,.166],[x,h,-.424,.105,.12],[x,h,-.466,.035,.055]],
      18,[iron,dark,0x413830,0x473b34,0x493e36,0x52463c,0x423a34,dark],FUR,1.02);
    const ankle=s<0?.699:.533;
    profile(b,[[s*.321,ankle,-.311,.099,.1],[s*.323,ankle+.04,-.31,.117,.111],
      [s*.333,ankle+.083,-.306,.107,.116],[x*.906,h-.16,-.32,.129,.143],
      [x*.96,h-.098,-.33,.134,.154],[x,h-.021,-.35,.15,.159],
      [x,h+.067,-.346,.141,.148],[x,h+.122,-.334,.096,.111],[x,h+.145,-.33,.027,.048]],
      18,[iron,0x453830,dark,0x4b4035,0x473d37,0x564c40,0x473d34,0x403832,dark],FUR,.85)
  }
}

function jersey(b){
  profile(b,[[0,1.008,.032,.296,.246,.02],[.002,1.051,.018,.342,.273,.04],
    [-.008,1.091,.014,.337,.261,.067],[-.014,1.107,.012,.321,.256,.083]],
    32,0xeed8cd,RIM,56);
  profile(b,[[0,1.065,.018,.325,.25,.058],[-.018,1.126,.014,.329,.255,.093],
    [-.044,1.197,0,.319,.248,.13],[-.057,1.259,-.009,.327,.256,.153],
    [-.098,1.367,-.033,.348,.269,.21],[-.134,1.461,-.061,.37,.273,.247],
    [-.152,1.538,-.076,.396,.246,.26],[-.174,1.598,-.078,.36,.217,.265],
    [-.187,1.64,-.087,.264,.184,.32],[-.192,1.677,-.09,.203,.173,.21]],
    40,[0xa4988c,0xf4efe3,0xd8cab9,0xf6eedf,0xffffff,0xffffff,0xfffdf8,0xeee5d9,0xc5b7a6,0x958676],GLASS,56);
  profile(b,[[-.193,1.596,-.097,.22,.2,.405],[-.203,1.618,-.102,.248,.224,.405],
    [-.218,1.719,-.104,.255,.237,.405],[-.224,1.744,-.11,.222,.207,.405]],
    32,0xd8c5b6,GLASS,44);
  for(const y of [1.615,1.728]){
    profile(b,[[-.206,y-.011,-.104,.251,.226,.405],[-.21,y,-.104,.26,.236,.405],
      [-.214,y+.011,-.104,.25,.227,.405]],32,bronze)
  }
  // Bronze inside the collar, under the tilted jaw.
  b.oval(-.23,1.739,-.101,.233,.135,.199,dark,14,6,FUR);
}

function backpack(b){
  // The satchel hangs from the higher shoulder.
  profile(b,[[.035,1.045,.242,.004,.005],[.035,1.068,.246,.217,.086,.25],[.016,1.104,.242,.265,.135,.25],
    [-.025,1.368,.246,.261,.152,.23],[-.085,1.521,.237,.248,.137,.22],
    [-.088,1.57,.238,.212,.088,.22],[-.098,1.598,.225,.012,.012]],24,0x352e2a,LEATHER);
  // Piping follows the side panels over the top of the bag. Hang the
  // zip pull from the lower side, just below the rounded corner.
  sweep(b,[[-.248,1.05,.24,.009],[-.286,1.309,.247,.012],[-.334,1.467,.237,.012],
    [-.302,1.524,.238,.012],[-.107,1.599,.232,.012],[.126,1.617,.238,.012],
    [.162,1.576,.237,.012],[.237,1.43,.247,.012],[.278,1.17,.24,.009]],8,0x241e1b,LEATHER);
  for(const [x,y,z] of [[-.306,1.415,.242],[-.283,1.291,.247]]){
    b.box(x,y,z,.032,.021,.033,bronze);
    b.tube([x-.01,y,z],[x-.004,y-.062,z+.009],.006,.012,wear,6,METAL,0,true)
  }
  // A folded handle and brass slide at the front.
  sweep(b,[[.025,1.531,.28,.02],[.014,1.595,.27,.018],[-.019,1.627,.252,.017],
    [-.125,1.607,.23,.017],[-.15,1.541,.208,.017]],8,dark);
  for(const y of [1.32,1.378]){
    b.tube([.188,y,-.231],[.275,y+.023,-.207],.007,.007,wear,7);
  }
  for(const s of sides){
    b.tube([.231+.043*s,1.332+s*.012,-.22+s*.012],
      [.231+.043*s,1.39+s*.012,-.22+s*.012],.007,.007,bronze,7)
  }
  sweep(b,[[.176,1.128,.298,.05,.045],[.257,1.176,.044,.039,.047],
    [.246,1.258,-.155,.04,.046],[.218,1.457,-.202,.035,.051],
    [.149,1.645,-.179,.046,.053],[.125,1.698,-.088,.047,.051],
    [.11,1.641,.112,.052,.056],[.092,1.501,.31,.035,.049]],10,0x40332c,LEATHER);

  // Raised pocket and buckles on the back.
  profile(b,[[.009,1.093,.34,.058,.022,.25],[.005,1.117,.344,.157,.054,.25],
    [.001,1.169,.355,.192,.077,.25],[-.017,1.298,.374,.19,.068,.25],
    [-.021,1.326,.378,.18,.071,.25],[-.022,1.347,.361,.172,.061,.25],
    [-.036,1.383,.342,.039,.016]],24,[dark,dark,dark,dark,wear,dark,dark],LEATHER);
  for(const s of sides){
    sweep(b,[[s*.1-.071,1.51+s*.025,.34,.019],[s*.1-.047,1.42+s*.025,.39,.021],
      [s*.1-.021,1.323+s*.025,.431,.021],[s*.1,1.238+s*.025,.407,.019]],8,0x45352b,LEATHER);
    b.box(s*.1-.018,1.306+s*.025,.449,.05,.018,.009,wear)
  }
}

function sleeves(b){
  const white=0xfff8ef;
  sweep(b,[[.073,1.573,-.027,.114],[.191,1.587,-.027,.156],
    [.322,1.581,-.018,.138],[.51,1.536,-.037,.11],[.628,1.501,-.067,.101],
    [.657,1.491,-.088,.100],[.675,1.454,-.132,.097],[.663,1.427,-.157,.097],[.634,1.396,-.185,.099],[.564,1.307,-.237,.104],
    [.466,1.189,-.333,.088],[.441,1.161,-.352,.076]],20,white,GLASS,20);
  sweep(b,[[-.342,1.474,-.065,.121],[-.455,1.427,-.075,.145],
    [-.477,1.357,-.111,.131],[-.461,1.284,-.16,.112],[-.438,1.249,-.226,.106],
    [-.439,1.241,-.277,.101],[-.451,1.252,-.312,.098],
    [-.468,1.295,-.328,.093],[-.485,1.356,-.329,.105],[-.504,1.428,-.32,.107],
    [-.519,1.51,-.303,.093],
    [-.531,1.601,-.29,.082]],20,white,GLASS,20);
  sweep(b,[[.488,1.219,-.31,.098],[.443,1.161,-.35,.096],[.389,1.108,-.377,.087],[.37,1.096,-.382,.073]],16,white,RIM,20);
  sweep(b,[[-.526,1.56,-.296,.097],[-.535,1.617,-.284,.098],[-.546,1.673,-.279,.089],[-.551,1.694,-.276,.069]],16,white,RIM,20);

  for(const [p,q,r] of [
    [[.492,1.223,-.309],[.482,1.212,-.316],.101],
    [[.399,1.118,-.372],[.39,1.109,-.377],.09],
    [[-.525,1.553,-.298],[-.528,1.569,-.293],.1],
    [[-.544,1.659,-.28],[-.547,1.676,-.279],.094]
  ])b.tube(p,q,r,r,bronze,18);
  // The joint between the glass panels is cast into the elbow.
  sweep(b,[[.584,1.435,-.088,.011],[.625,1.454,-.164,.012],
    [.688,1.489,-.22,.013],[.743,1.5,-.2,.012],[.751,1.516,-.138,.014],
    [.73,1.526,-.067,.012],[.674,1.541,-.002,.012],[.603,1.529,.002,.01]],7,bronze);
  // Fingers curl down the low knee and up under the opposite cheek.
  b.oval(.345,1.084,-.364,.135,.081,.109,iron,16,8,FUR);
  b.oval(-.541,1.742,-.268,.117,.101,.098,0x423832,16,9,FUR);
  for(let i=0;i<4;i++){
    const u=i*.043,drop=Math.abs(i-1.35)*.013;
    sweep(b,[[.414-u,1.105-drop,-.407,.033],[.394-u,1.099-drop,-.461,.031],
      [.365-u,1.065-drop,-.485,.026],[.358-u,1.033-drop,-.47,.016]],9,0x433b35,FUR,.19);
    sweep(b,[[-.602+u,1.682,-.301,.028],[-.61+u,1.729-drop,-.357,.032],
      [-.611+u,1.778-drop,-.351,.031],[-.605+u,1.804-drop,-.32,.029],[-.58+u,1.813-drop,-.282,.012]],9,0x433b35,FUR,.19);
  }
  sweep(b,[[.34,1.12,-.362,.047],[.264,1.123,-.354,.033],[.215,1.098,-.368,.018]],10,0x433b35,FUR);
  sweep(b,[[-.603,1.676,-.251,.039],[-.648,1.748,-.282,.036],[-.61,1.776,-.339,.025]],10,0x433b35,FUR);
}

// Use a tilted frame for the head. The swept bronze brow turns up over
// each temple and continues around the back of the stainless cheek inlay.
function head(b){
  const tilt=.536,co=Math.cos(tilt),si=Math.sin(tilt);
  const lean=([x,y,z])=>[x*co-y*si,y*co+x*si,z];
  // height, half width, depth, muzzle extension, influence of the brow
  const rows=[
    [-.322,.042,.071,0,0],[-.30,.139,.174,0,.01],[-.26,.206,.242,.019,.04],
    [-.208,.262,.284,.047,.09],[-.16,.293,.306,.09,.15],[-.119,.307,.326,.116,.23],
    [-.087,.315,.332,.147,.32],[-.052,.321,.336,.155,.42],[-.012,.326,.342,.14,.54],
    [.013,.328,.343,.133,.70],[.033,.334,.35,.11,.86],[.052,.35,.358,.097,1],
    [.077,.352,.356,.084,.96],[.117,.349,.342,.07,.84],[.168,.342,.307,.051,.66],
    [.214,.328,.251,.043,.48],[.248,.296,.195,.029,.27],[.287,.243,.136,.018,.13],
    [.307,.181,.093,0,.06],[.32,.111,.054,0,.03],[.323,.002,.002,0,0]
  ];
  const count=72;
  const rings=rows.map(([y,w,d,muzzle,lift],j)=>Array.from({length:count},(_,i)=>{
    const t=(i>count/2?i-count:i)*tau/count,a=Math.abs(t);
    const hill=(center,spread)=>Math.exp(-(((a-center)/spread)**2));
    const arch=-.071*hill(0,.285)+.024*hill(.46,.217)+.133*hill(1.34,.392);
    const socket=hill(.55,.224)*Math.exp(-(((j-8)/1.5)**2));
    const c=Math.cos(t),snout=muzzle*Math.max(0,c)**12;
    const crest=Math.max(0,y-.19);
    return lean([(w-.016*socket)*Math.sin(t),y+lift*arch,
      -d*c-snout+.023*socket+.64*crest])
  }));
  const cheek=[dark,bronze,0x928371,0xafa595,0xc4bcaf,0xd3cbbd,
    0xccc5ba,0xc7bfb1,0xa29888,0xb5ab9c,0x796d5e,iron];
  const edge=[0,0,13,14,15,15,15,15,15,15,15,15];
  const crown=0x221f1d;
  skin(b,rings.slice(0,12),(j,i)=>{
    const a=Math.min(i,count-i);
    if(a<edge[j])return cheek[j];
    if(a===edge[j])return dark;
    return crown
  },FACE,1.96);
  skin(b,rings.slice(11),crown,FUR,1.94);

  // Sample the actual face between sections. Use the local normal for
  // shallow raised details rather than offsetting them along a fixed axis.
  const at=(s,j,i,depth=0)=>{
    const r=Math.floor(j),u=Math.floor(i);
    const point=k=>blend(rings[k][(count+s*u)%count],rings[k][(count+s*(u+1))%count],i-u);
    const t=i*tau/count;
    return plus(blend(point(r),point(r+1),j-r),lean([s*Math.sin(t),0,-Math.cos(t)]),depth)
  };
  for(const s of sides){
    const curve=(path,c,n=8)=>{
      // Fillet corners in surface coordinates to keep the lip on the face.
      const rounded=[path[0]];
      for(let k=1;k<path.length-1;k++)for(const dir of sides){
        rounded.push(path[k].map((v,i)=>v*.74+path[k+dir][i]*.26))
      }
      rounded.push(path.at(-1));
      sweep(b,rounded.map(([j,i,d,r])=>[...at(s,j,i,d),r]),n,c)
    };
    // Recessed almond eyes, with a glint inside the upper lid.
    curve([[7.72,3.48,.001,.002],[7.98,4.35,.004,.016],[8.14,5.25,.007,.024],
      [8.1,6.05,.009,.021],[7.97,6.88,.006,.012],[8.04,8.24,.001,.001]],0x150f0c,10);
    curve([[7.74,3.3,.003,.002],[8.54,4.25,.007,.01],[9.06,5.18,.005,.011],
      [8.88,6.19,.006,.011],[8.41,7.18,.006,.007],[8.11,8.95,.001,.001]],0x94877a);
    curve([[7.52,3.75,.004,.002],[7.46,5.26,.006,.007],[7.46,6.1,.005,.006],
      [7.76,7.54,.001,.001]],0xccc1ae);
    b.oval(...at(s,8.1,5.43,.016),.019,.018,.018,0x2a231d,10,6);
    b.oval(...at(s,8.33,5.4,.032),.0036,.003,.003,0xedddba,5,3);
    // Follow the rolled rim from the snout around both ears to the jaw.
    curve([[10.72,1,.001,.003],[10.88,2,.001,.009],[10.86,4,.002,.012],
      [10.84,6,.003,.012],[10.87,8,.003,.012],[10.9,10,.004,.011],
      [10.9,12,.003,.012],[10.91,14,.003,.012],[10.77,15,.004,.013],
      [9.1,15,.003,.012],[7,15,.004,.011],[5,15,.004,.011],[4,14.8,.005,.01],
      [3,14,.003,.009],[2.2,12,.001,.001]],iron,6);
    curve([[3.82,4.93,-.007,.009],[3.72,5.5,-.002,.019],[3.61,6.64,.0,.024],
      [3.98,8,.001,.032],[4.68,9.44,.001,.033],[5.55,10.52,.003,.027],
      [6.71,11.68,.002,.016],[7.46,12.3,.001,.002]],0x342e29,10);
    b.oval(...lean([s*.037,-.062,-.449]),.078,.081,.088,0x312d29,16,10,FUR);
  }
  const smile=[-4,-3,-2,-1,0,1,2,3,4].map(i=>[
    ...at(Math.sign(i),3.47+.029*i*i,Math.abs(i)*.74,.004),.0068-.00033*i*i]);
  sweep(b,smile,7,0x221916);
  // Raised silver blaze, rounded at the bridge, continuing over the crest.
  const stripe=[at(1,12.6,0),at(1,12.72,0),...rings.slice(13).map(row=>row[0]),
    ...rings.slice(1,20).reverse().map(row=>row[count/2])];
  const right=lean([1,0,0]);
  const inlay=stripe.map((p,i)=>{
    const tangent=vec(stripe[Math.max(0,i-1)],stripe[Math.min(i+1,stripe.length-1)]);
    const normal=unit(cross(tangent,right));
    const r=i===0?.001:i===1?.019:.031;
    return Array.from({length:10},(_,j)=>{
      const t=j*tau/10;
      return plus(plus(p,normal,.006*Math.cos(t)),right,r*Math.sin(t))
    })
  });
  skin(b,inlay,0xb8b1a4,FUR,.17);
  // The nose is broader above the nostrils and tapers to the cleft.
  const nose=[[-.109,.004,.006],[-.097,.036,.037],[-.069,.062,.059],
    [-.036,.069,.057],[-.009,.058,.045],[.004,.037,.024],[.009,.003,.003]];
  skin(b,nose.map(([y,w,d])=>Array.from({length:18},(_,i)=>{
    const t=i*tau/18;
    return lean([w*Math.sin(t),y,-.526-d*Math.cos(t)])
  })),0x211d1c,METAL,.46);
  for(const s of sides)b.oval(...lean([s*.035,-.081,-.556]),.011,.007,.004,0x0b0909,9,5);
}

// Local -Z faces the lakefront path. Keep the base embedded on the slope.
export function terraceBadger(b,w){
  const x=92,z=12.5,y=w.altitude(x,z);
  b.at(x,y,z,-.65);
  w.circle(x,z,.65,'monument');
  books(b);
  legs(b);
  jersey(b);
  backpack(b);
  sleeves(b);
  b.at(...b.point(-.303,2.017,-.144),-.421);
  head(b);
  // Approximate sky occlusion at the contact points once in vertex
  // colours. This keeps the cast legible in the shade and in ray views.
  b.at(x,y,z,-.65);
  const contacts=[
    [-.315,2.03,-.14,.344],[-.14,1.46,-.04,.307],[-.508,1.716,-.27,.113],
    [-.485,1.303,-.312,.136],[-.454,1.03,-.318,.174],[.345,1.094,-.376,.119],
    [.351,.94,-.32,.154],[.006,.892,.067,.235],[0,.612,.06,.29]
  ];
  for(const [u,h,v,r] of contacts){
    const [cx,cy,cz]=b.point(u,h,v);
    for(let i=0;i<b.pos.length;i+=3){
      const dx=cx-b.pos[i],dy=cy-b.pos[i+1],dz=cz-b.pos[i+2];
      const d2=dx*dx+dy*dy+dz*dz;
      if(d2>=9*r*r)continue;
      const facing=dx*b.ns[i]+dy*b.ns[i+1]+dz*b.ns[i+2]+.34*r;
      if(facing<=0)continue;
      const occ=1-.51*Math.min(1,facing/r)*Math.max(0,r*r/Math.max(d2,r*r)-1/9);
      for(let j=i;j<i+3;j++)b.col[j]*=occ
    }
  }
  b.at();
  return [x,y+.98,z]
}
