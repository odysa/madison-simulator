// North side of State between Gorham and Henry. 302 is the Matthew Gay
// Building. The source roof sample catches the shop canopy, missing the
// apartment and conical turret above. Dimensions above the shop are estimates.
// https://www.wisconsinhistory.org/record/property/HI88377/redirect
// https://www.madisonproperty.com/img/properties/p2720/property_StateSt3025.jpg
// https://onwisconsin.uwalumni.com/content/uploads/2026/02/State-Street-2025-10-18JM_0529-1200x900-1-600x0-c-default.jpg
import {streetBuilding,entrance,course,lettering} from './street-kit.js';
import {STREET_BRICK,ENAMEL,CUT_STONE,GLASS,IRON_SASH,PAINTED_SASH,DENTIL,LEADED} from './landmark-surfaces.js';
import {facade,face,glazing,recess,blade,belt,threshold} from './landmark-corridor-kit.js';

const slate=0x525f70,blue=0x8492a1,iron=0x29292c,ivory=0xf3eddf,
  stone=0xc9b595,glass=0xbecfd7,claret=0x822634;

function awning(m,l,r,y,tint,name){
  const back=y+.58,d=.99;
  m.quad([l,y,d],[r,y,d],[r,back,.037],[l,back,.037],tint,ENAMEL);
  face(m,l,r,y-.314,y,tint,ENAMEL,d);
  if(name)lettering(m,name,(l+r)/2,y-.149,d+.027,(r-l)*.856,.187,ivory);
  if(m.buildingLod)return;
  for(const x of [l,r])m.tri([x,y,.037],[x,y,d],[x,back,.037],tint,ENAMEL);
  const n=Math.ceil((r-l)/.257);
  for(let j=0;j<n;j++){
    const x=l+(r-l)*j/n,w=(r-l)/n;
    m.tri([x,y-.313,d],[x+w*.5,y-.361,d],[x+w,y-.313,d],tint,ENAMEL)
  }
}

function entry(m,wall,name,x,color){
  const g=wall.level(x),near=!m.buildingLod,d=near?-.193:0;
  entrance(m,name,x,g,0);
  recess(m,x-.521,x+.521,g,2.648,-d,color,ENAMEL);
  face(m,x-.521,x+.521,g,2.648,color,ENAMEL,d);
  face(m,x-.437,x+.437,g+.157,g+2.144,glass,GLASS,d+.019);
  glazing(m,x-.445,x+.445,g+2.237,2.593,d+.016,1,1,glass);
  if(!near)return;
  threshold(m,wall.level,x-.514,x+.514,d,.506,g);
  m.box(x+.33,g+1.144,d+.094,.034,.473,.045,ivory,ENAMEL);
  for(const h of [.927,1.36])m.box(x+.33,g+h,d+.056,.036,.038,.09,ivory,ENAMEL);
  m.panel(x-.029,g+1.547,d+.038,.337,.199,ivory);
  lettering(m,'OPEN',x-.029,g+1.54,d+.046,.309,.062,iron)
}

function market(m,b,w,lod){
  m.buildingLod=lod;
  const h=8.24;
  m.at().flat(b[6],b[3]+h,0x736e68,10);
  for(let i=0;i<9;i++){
    const wall=facade(m,b,w,i),{len:L,foot}=wall,c=L/2;
    if(i===1){face(m,0,L,foot,h,blue,STREET_BRICK);continue}
    const long=i===0||i===2,door=i===6;
    const x=.524;
    face(m,0,L,foot,door?wall.level(x):.49,slate,ENAMEL);
    if(door){
      // OSM 3644730952 is at the southeast tip, not on the long storefront.
      face(m,0,x-.521,wall.level(x),2.648,slate,ENAMEL);
      entry(m,wall,'Triangle Market',x,slate);
      face(m,x+.521,L,wall.level(x),2.648,slate,ENAMEL);
      face(m,0,L,2.648,3.17,slate,ENAMEL)
    }else glazing(m,0,L,.49,3.17,0,Math.max(1,Math.round(L/1.29)),1,glass);
    face(m,0,L,3.17,4.153,door||long?ivory:slate,ENAMEL);
    face(m,0,L,4.153,h,blue,STREET_BRICK);
    if(long){
      const count=i===0?4:6;
      for(let j=0;j<count;j++){
        const u=L*(j+.5)/count;
        glazing(m,u-.454,u+.454,4.804,6.976,.046,1,2,glass);
        if(!lod){
          belt(m,u-.552,u+.552,4.701,4.824,.147,slate,ENAMEL);
          belt(m,u-.558,u+.558,6.966,7.224,.153,slate,ENAMEL)
        }
      }
    }
    if(lod===2)continue;
    if(door){
      for(const [word,y] of [['TRIANGLE',3.847],['MARKET',3.466]])
        lettering(m,word,c,y,.048,L-.067,.294,iron)
    }else if(long){
      awning(m,.131,L-.11,2.594,slate);
      lettering(m,'TRIANGLE MARKET',c,3.767,.039,Math.min(6.672,L-.865),.477,iron);
      lettering(m,'FREE TOURS DAILY',c,3.336,.042,3.862,.149,iron);
      for(const u of [.138,L-.138])blade(m,u,.276,foot,h-.418,.168,slate,ENAMEL);
      if(!lod){
        const n=Math.round(L/1.287);
        for(let k=0;k<n;k++){
          const X=(k+.5)*L/n;
          m.panel(X,.936,.047,L/n-.103,.747,[0x238493,0x9c3329,0xc28039,0x4d7663][k%4],ENAMEL);
          lettering(m,['COFFEE','OPEN','SNACKS','TOURS'][k%4],X,1.029,.069,.855,.137,ivory);
          m.panel(X,.78,.063,.844,.058,ivory)
        }
      }
    }
  }
  for(const [y,H,D] of [[3.073,.103,.099],[4.11,.211,.152],[7.436,.16,.159],[8.01,.286,.257]])
    course(m,b[6][0],b[3]+y,b[3]+y+H,D,slate,ENAMEL);
  // A blue-grey metal-clad rounded bay straddles the two shopfronts.
  const X=790.09,Z=233.702,n=lod===2?12:24;
  m.at(X,b[3],Z);
  m.cyl(0,6.465,0,1.98,4.502,blue,n,1.98,ENAMEL);
  for(const [y,r,t] of [[4.272,2.131,.217],[4.711,2.051,.135],[7.612,2.104,.203],[8.168,2.142,.114],[8.73,2.22,.223]])
    m.cyl(0,y,0,r,t,slate,n,r,ENAMEL);
  m.cyl(0,10.125,0,2.21,2.69,0x79828a,n,.058,ENAMEL);
  m.cyl(0,11.586,0,.064,.333,slate,7);
  if(lod!==2){
    m.oval(0,11.761,0,.097,.157,.097,0xb99560,8,4);
    for(let k=0;k<8;k++){
      const a=-2.342+k*Math.PI/6;
      m.at(X-2.011*Math.sin(a),b[3],Z+2.011*Math.cos(a),a);
      glazing(m,-.469,.469,4.832,7.386,0,2,2,glass);
      face(m,-.396,.396,4.431,4.608,slate,ENAMEL,.022);
      if(!lod)blade(m,-.524,.118,4.765,7.452,.071,slate,ENAMEL,-.148)
    }
  }
  m.at()
}

// Store locations follow the mapped points, in west-to-east order. Empty
// names are display space where the tenant has not been identified.
// https://ruyihandpullednoodle.com/contact.html
// https://metricforreststudio.com/pages/contact
// https://www.visitmadison.com/listings/soli-by-jazzman/184813/
// https://www.visitmadison.com/listings/parthenon-gyros/181909/
// https://madison.legistar.com/LegislationDetail.aspx?GUID=FC4154BA-6258-47A7-8615-A5C2289694B7&ID=8041796
// https://api.panoramax.xyz/#focus=pic&pic=fddc5b0d-8640-4b88-b765-f19cb0ceece3
const ochre=0xd7b678,moss=0x305448,navy=0x243959;
function shop(m,wall,l,r,[name,tint,side,cloth,second],h){
  const c=(l+r)/2,d=l+(r-l)*side,g=wall.level(d),near=!m.buildingLod;
  const base=g+.47,cap=h-.915;
  const a=l+.184,b=r-.184;
  entry(m,wall,name,d,tint);
  for(const [L,R] of [[a,d-.522],[d+.522,b]]){
    if(R-L<.03)continue;
    face(m,L,R,wall.foot,base,tint,ENAMEL);
    glazing(m,L,R,base,cap,0,Math.ceil((R-L)/1.518),1,glass);
    if(near&&R-L>.77){
      belt(m,L,R,base-.071,base+.012,.061,tint,ENAMEL);
      face(m,L,R,cap-.538,cap-.479,tint,ENAMEL,.054);
      const x=(L+R)/2;
      if(name==='Ru Yi'){
        // Painted red bowl and chopsticks on the display pane.
        m.ring(x,1.41,.09,.303,.022,0xd92e21,12,4,'xy',Math.PI,2*Math.PI);
        m.panel(x,1.418,.087,.68,.041,0xd92e21);
        for(const k of [-.034,.034])m.tube([x+k,1.324,.089],[x+.339+k,1.838,.089],.021,.021,0xd92e21,4)
      }else if(name){
        m.panel(x,1.151,.041,.369,.541,ivory);
        m.panel(x,1.321,.046,.302,.12,tint);
        for(let j=0;j<5;j++)m.panel(x,1.222-j*.051,.05,.277,.013,iron)
      }
    }
  }
  for(const x of [l+.092,r-.092])blade(m,x,.184,wall.foot,h,.058,tint,ENAMEL,-.214);
  face(m,d-.522,d+.522,2.648,cap,tint,ENAMEL);
  belt(m,a,b,cap,h,.092,tint,ENAMEL);
  if(name){
    lettering(m,name,c,h-(second?.341:.452),.116,(r-l)*.873,second?.288:.364,ivory);
    if(second)lettering(m,second,c,h-.664,.119,(r-l)*.772,.168,ivory)
  }
  if(cloth&&m.buildingLod!==2)awning(m,a,b,cap-.557,tint,'')
}

function shops(edge,tint,cornice,pitch,width,units,options={}){
  return (m,b,w,lod)=>{
    const h=b[5]===1?4.23:3.942;
    const zones=[{h,wall:[STREET_BRICK,tint],belt:options.belt||stone,beltHeight:.16}];
    if(b[5]>1)zones.push({wall:[STREET_BRICK,tint],n:b[5]-1,
      sill:options.sill||stone,lintel:options.sill||stone,sash:options.sash||PAINTED_SASH,
      bays:[{p:pitch,w:width,h:b[4]<7?1.526:1.973,y:.537,c:width>2?3:1,r:2,frame:options.frame}]});
    streetBuilding(m,b,w,lod,{zones,crown:{type:options.cap?'coping':'cornice',tint:cornice,d:.361}});
    const wall=facade(m,b,w,edge),dx=wall.len/units.length;
    // The shop frames stand slightly proud of the common masonry wall.
    const [X,Y,Z]=m.point(0,0,.224);
    m.at(X,Y,Z,Math.atan2(m.sin,m.cos));
    for(let j=0;j<units.length;j++)shop(m,wall,j*dx,(j+1)*dx,units[j],h-.159);
    if(!lod&&options.gable){
      const c=wall.len/2;
      m.tri([c-1.29,b[4]-.03,.16],[c+1.29,b[4]-.03,.16],[c,b[4]+.689,.16],stone,CUT_STONE);
      m.oval(c,b[4]+.592,.213,.135,.237,.124,stone,7,4);
      m.panel(c,b[4]-.54,.171,wall.len,.26,stone,DENTIL,Math.round(wall.len/.43))
    }
    if(b[0]===425416186){
      const corner=facade(m,b,w,5);
      const [x,y,z]=m.point(0,0,.224);
      m.at(x,y,z,Math.atan2(m.sin,m.cos));
      shop(m,corner,0,corner.len,['',iron,.53],h-.159)
      // Wrap the corner windows onto Gorham, leaving the apartment
      // entrance on the short bevel rather than adding more shop doors.
      const side=facade(m,b,w,0);
      for(let j=0;j<4;j++){
        const l=.59+j*5.518,r=l+4.314;
        glazing(m,l,r,side.level((l+r)/2)+.584,3.045,.064,3,1,glass);
        belt(m,l,r,3.045,3.678,.114,iron,ENAMEL);
        if(!lod)face(m,l,r,2.418,2.503,iron,ENAMEL,.102)
      }
    }
    m.at()
  }
}
export const northModels=new Map([
  [359839957,market],
  [425416184,shops(4,0xcdbc9e,stone,3.523,2.72,[
    ['Madison Modern Market',moss,.819],['Princess of India',iron,.28,true,'Clothing and Jewelry']
  ],{gable:true,sash:LEADED,frame:0xab9174})],
  [425416192,shops(6,0xe8dfc9,navy,2.124,1.362,[['Parthenon Gyros',navy,.71]],{cap:true,sill:ivory})],
  [425416190,shops(0,0x78473a,iron,0,0,[
    ['Taiwan Little Eats',0x245353,.745],['Himali Chulo',claret,.25,true]
  ],{cap:true,belt:0x95604a})],
  [425416189,shops(5,0x9d5241,0x493e38,2.553,1.288,[
    ['Ru Yi',0x982d26,.763,true,'Hand Pulled Noodle'],['Metric Forrest',moss,.269]
  ],{frame:0x5a4339})],
  [425416188,shops(0,0xcda588,0x5b3f30,3,1.978,[['',iron,.265,true]],{sash:IRON_SASH})],
  [425416186,shops(4,ochre,0x6b3f2d,3,1.1,[
    ['',iron,.686],['Soli',iron,.5,true,'by Jazzman'],['',0x535548,.214]
  ],{belt:ochre,sill:0xecd59c})]
]);
