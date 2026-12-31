import {source} from './college-bake.mjs';
import {serialize} from './rathskeller-bake.mjs';
import {collegeModel} from '../src/college-model.js';
import {views} from '../src/college-sight.js';
import {floor,pose,origin,angle,local} from '../src/college-plan.js';
import {writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {random} from '../src/geo.js';
import * as T from 'three';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';

// Optional high-volume test. The room hierarchy decides which pages to
// submit. Independently trace through the whole building, including all
// glass partitions, and reject any hidden first intersection.
function check(){
  const {env}=process;
  const out=env.HCW_OUT?resolve(env.HCW_OUT):mkdtempSync(tmpdir()+'/hcw-check-');
  mkdirSync(out,{recursive:true});
  const data=collegeModel(true),seed=random(77193);
  const hall=new T.Group(),outside=new T.Group(),camera=new T.PerspectiveCamera();
  hall.position.set(origin.x,floor,origin.z);hall.rotation.y=-angle;
  const pageId=[];
  for(const [i,p] of data.pages.entries()){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(p.xyz,3));
    g.setAttribute('coat',new T.BufferAttribute(p.finish,4,true));
    g.computeBoundingBox();
    const m=new T.Mesh(g);
    m.name=p.label;m.userData.zone=p.zone;m.userData.glass=p.glass;
    hall.add(m);
    for(let j=0;j<p.faces.length;j+=5)pageId.push(i)
  }
  const sight=views(hall,outside,data.screens);
  const src=source().split('  sunlight.assign(width*height')[0];
  const body=String.raw`
 FILE *f=fopen("cameras","rb"),*pids=fopen("pageIds","rb");
 constexpr int panes=${data.pages.length},pages=panes+1;
 V p;
 vector<uint8_t> pageIds(faces.size());
 fread(pageIds.data(),1,faces.size(),pids);
 long count=0,errors=0,sky=0,leaks=0;
 int cam=0;
 while(fread(&p,sizeof(V),1,f)==1){
  V right,up,front;
  fread(&right,sizeof(V),1,f);fread(&up,sizeof(V),1,f);fread(&front,sizeof(V),1,f);
  float keep[pages];fread(&keep,sizeof(float),pages,f);cam++;
  bool seen[pages]={};
  for(int i=0;i<samples;i++){
    V dir=(front+right*(2*shift(i*153+cam)-1)+up*(2*shift(i*331+cam)-1)).normalized();
    ++count;
    V k=p;
    for(int depth=0;depth<=8;depth++){
      Hit hit=cast(k,dir,3);
      if(hit.id<0){leaks++;break;}
      int page=pageIds[hit.id];
      const auto &face=faces[hit.id];
      V q=k+dir*hit.t;
      if(!keep[page]){
        errors++;
        if(!seen[page]&&errors<200)
          fprintf(stderr,"cam %d: p=(%.2f,%.2f,%.2f) q=(%.2f,%.2f,%.2f) hidden page %d finish %.1f\n",
          cam,p.x,p.y,p.z,q.x,q.y,q.z,page,face.kind);
        seen[page]=true;
      }
      if(face.window()){
        if(!keep[panes]){
          sky++;
          if(!seen[panes]&&sky<300)fprintf(stderr,"cam %d: p=(%.2f,%.2f,%.2f) q=(%.2f,%.2f,%.2f) sky hidden\n",cam,p.x,p.y,p.z,q.x,q.y,q.z);
          seen[panes]=true;
        }
        break;
      }
      if(face.kind!=22)break;
      k=q+dir*.00002f;
    }
  }
 }
 fprintf(stderr,"%d views, %ld rays; %ld errors, %ld lost windows, %ld leaks\n",cam,count,errors,sky,leaks);
 rtcReleaseScene(scene);
 return (errors||sky||leaks)?1:0;
}`;
  const tests=[];
  const counts=[];
  let hidden=0;
  for(let i=0;i<+(env.HCW_VIEWS||4416);){
    let x=seed()*89-47,z=seed()*62+.4;
    if(i%4===0){x=seed()*50-26;z=seed()*6+15.9}
    if(i%5===0){x=seed()*12-6;z=seed()*14+18.3}
    const yaw=360*seed(),pitch=97*seed()-45;
    const chair=i%6===0?data.seats[(i/6)%data.seats.length]:null;
    if(chair)[x,z]=local(chair.x,chair.z);
    const pos=pose(x,z,yaw,pitch);
    if(!chair&&data.stage.blocked(pos.x,pos.z,.219))continue;
    const h=chair?chair.y+.766-floor:1.611+seed()*.082;
    camera.position.set(pos.x,floor+h,pos.z);
    camera.rotation.set(pitch*Math.PI/180,-pos.yaw*Math.PI/180,0,'YXZ');
    camera.fov=47+seed()*32;camera.aspect=.46+seed()*2.34;camera.near=.052;camera.far=900;
    camera.updateProjectionMatrix();sight.cull(camera);
    const C=Math.cos(yaw*Math.PI/180),S=Math.sin(yaw*Math.PI/180);
    const A=Math.cos(pitch*Math.PI/180),B=Math.sin(pitch*Math.PI/180);
    const v=Math.tan(camera.fov*Math.PI/360),u=v*camera.aspect;
    const mask=hall.children.map(m=>+m.visible);
    const triangles=data.pages.map((p,j)=>mask[j]*p.indices/3).reduce((a,b)=>a+b,0);
    counts.push(triangles);hidden+=+!outside.visible;
    tests.push(x,h,z,C*u,0,S*u,-S*B*v,A*v,C*B*v,S*A,B,-C*A,...mask,+outside.visible);
    ++i
  }
  counts.sort((a,b)=>a-b);
  console.log('Views with exterior hidden',hidden,'/',counts.length);
  console.log('Interior triangles, median and upper percentiles',[.5,.9,.99].map(t=>counts[Math.floor(t*counts.length)]));
  writeFileSync(out+'/cameras',new Uint8Array(new Float32Array(tests).buffer));
  writeFileSync(out+'/pageIds',new Uint8Array(pageId));
  writeFileSync(out+'/scene.f32',serialize(data));
  writeFileSync(out+'/cull.cpp',src+body);
  const cmd=(c,args)=>execFileSync(c,args,{cwd:out,stdio:'inherit'});
  const include=env.EMBREE_INCLUDE;
  cmd(env.CXX||'c++',['cull.cpp','-std=c++17','-fopenmp','-O3','-march=native',...(include?['-I'+resolve(include)]:[]),
     env.EMBREE_LIBRARY||'-lembree4','-o','cull']);
  cmd('./cull',[String(env.HCW_RAYS||1152)]);
}

if(process.argv.includes('--inspect'))check();
else console.log('Use --inspect to run the optional Embree visibility test.');
