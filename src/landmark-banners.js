import * as T from 'three';
import {PI} from './geo.js';
import {Batch} from './mesh.js';
import {common,material} from './light.js';
import {madisonParts} from './madison-time.js';
import {PORTICO} from './landmark-bascom.js';
import {designs,paintBanners} from './landmark-banner-art.js';

// UW changes the three banners between Bascom Hall's columns through the
// year and leaves each set up for weeks. Here a new set hangs every day, so a
// visitor can see all of them.
const DAY=864e5;
export function bannerFor(date){
  const {year,month,day}=madisonParts(date);
  // Days before 1970 count down from zero.
  return designs.at(Date.UTC(year,month-1,day)/DAY%designs.length)
}

const BASCOM=-17672451;
const hallIn=world=>world.buildings.find(b=>b[0]===BASCOM);
// The stream names each loaded block of buildings by its place in the grid.
export function hallBlock(world,step){
  const hall=hallIn(world);
  return 'b'+Math.floor(hall.x/step)+'_'+Math.floor(hall.z/step)
}
// UW gives about 7 by 16 feet for each panel. Photographs show slightly more
// once it hangs, and place the hem just above the balustrade.
export const PANEL={width:2.38,bottom:8.33,top:13.72,depth:-.34};
const [INNER,OUTER]=PORTICO.columns,COLUMN_RADIUS=.4;
export const CENTERS=[-(INNER+OUTER)*.5,0,(INNER+OUTER)*.5];
const GAPS=CENTERS.map(center=>center?[INNER,OUTER].map(u=>u*Math.sign(center)).sort((a,b)=>a-b):[-INNER,INNER]);
const ACROSS=12,DOWN=16,CORD=-1,cord=0xd8d4c8;

export function bannerGeometry(ground){
  const m=new Batch(),{width,bottom,top,depth}=PANEL,height=top-bottom;
  m.at(PORTICO.x,ground,PORTICO.z,PORTICO.angle);
  CENTERS.forEach((center,panel)=>{
    const start=m.tile.length;
    for(let j=0;j<=DOWN;j++)for(let i=0;i<=ACROSS;i++){
      const u=i/ACROSS,v=j/DOWN;
      // The cloth sags a little between the tied upper corners.
      const sag=.07*Math.sin(PI*u)*v**6;
      m.v([center+(u-.5)*width,bottom+v*height-sag,depth],[0,0,1],[u,v,panel],(panel+u)/3,v,panel);
      if(i&&j){
        const k=start+j*(ACROSS+1)+i,below=k-ACROSS-1;
        m.idx.push(below-1,below,k,below-1,k,k-1)
      }
    }
    for(const side of [-1,1])for(const [y,reach] of [[top,.34],[bottom,-.12]]){
      const post=GAPS[panel][side<0?0:1]-side*COLUMN_RADIUS;
      m.tube([center+side*width*.5,y,depth],[post,y+reach,depth],.012,.012,cord,4,CORD)
    }
  });
  return m
}

const vertex=`
attribute vec3 tint;
attribute float tile;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vPanel;
uniform float time;
// Creases run down from the tied corners, and the middle swells in the wind.
float drape(vec2 s,float panel){
  float loose=sin(3.14159*s.x)*sin(3.14159*s.y);
  float crease=sin(s.x*31.+panel*2.1+s.y*2.4)*.011*(.35+s.y*s.y)
    +sin(s.x*13.+s.y*5.-panel)*.012;
  return crease+loose*(.055*sin(time*.9+panel*1.3+s.y*3.)+.018*sin(time*2.3-s.x*5.+panel));
}
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vN=mat3(modelMatrix)*normal;
  if(tile>-.5){
    const vec2 size=vec2(${PANEL.width},${(PANEL.top-PANEL.bottom).toFixed(3)});
    vec3 right=cross(vec3(0.,1.,0.),vN);
    float d=drape(tint.xy,tile),e=.01;
    float across=(drape(tint.xy+vec2(e,0.),tile)-d)/(e*size.x);
    float up=(drape(tint.xy+vec2(0.,e),tile)-d)/(e*size.y);
    p.xyz+=vN*d;
    vN=normalize(vN-right*across-vec3(0.,up,0.));
  }
  vPanel=tile;vUv=uv;vColor=tint;vP=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
// The shadow map holds the still cloth, so sample just in front of it.
const fragment=common+`
uniform sampler2D banners;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vPanel;
void main(){
  vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
  bool cloth=vPanel>-.5;
  vec3 ink=cloth?texture2D(banners,vUv).rgb:vColor;
  vec3 color=lit(ink,n,visibility(vP+n*.11,n));
  if(cloth)color=mix(color,lit(ink,-n,visibility(vP-n*.11,-n)),.22);
  gl_FragColor=vec4(fogged(color,vP),1.);
}`;

export class BascomBanners{
  constructor(scene,world,light){
    Object.assign(this,{world,light});
    this.canvas=document.createElement('canvas');
    this.scale=light.compact?2:4;
    this.texture=new T.CanvasTexture(this.canvas);
    this.texture.anisotropy=8;
    this.mesh=bannerGeometry(hallIn(world)[3]).mesh(material({...light.u,banners:{value:this.texture}},vertex,fragment));
    this.mesh.name='Bascom Hall banners';
    scene.add(this.mesh)
  }
  // Bascom Hall unloads at a distance that depends on quality and height.
  follow(stream){
    if(!stream)return;
    this.block??=hallBlock(this.world,stream.blocks.step);
    const visible=stream.active.has(this.block);
    if(visible===this.mesh.visible)return;
    this.mesh.visible=visible;
    // The still shadow map was drawn with the previous state.
    this.light.last=null
  }
  hang(date){
    const design=bannerFor(date);
    if(design===this.design)return;
    this.design=design;
    paintBanners(this.canvas,design,this.scale);
    this.texture.needsUpdate=true
  }
}
