// The maple floor and its painted lines, with a true planar reflection.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {HALL,courtLines} from './badminton-plan.js';
import {floorLight,planks} from './badminton-art.js';

const {north:N,south:S,east:E,west:W}=HALL;
function flat(rects){
  const pos=[],uv=[],idx=[];
  for(const [x0,z0,x1,z1] of rects){
    const n=pos.length/3;pos.push(x0,0,z0,x1,0,z0,x1,0,z1,x0,0,z1);
    for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]])uv.push(x/4.12,z/4.12);
    idx.push(n,n+2,n+1,n,n+3,n+2)
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);return g
}
const circle=(x,z,r,w,a=0,b=Math.PI*2)=>{
  const g=new T.RingGeometry(r-w/2,r+w/2,80,1,a,b-a).rotateX(-Math.PI/2);
  g.translate(x,0,z);
  return g
};
export class Floor{
  constructor(shine=true){
    this.light={value:floorLight()};
    this.mirror=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,generateMipmaps:true,
      minFilter:T.LinearMipmapLinearFilter});
    this.camera=new T.PerspectiveCamera();this.matrix={value:new T.Matrix4()};
    this.map={value:this.mirror.texture};this.gloss={value:shine?1:0};
    // -1 once the players change ends and the room turns around.
    this.turn={value:1};
    this.group=new T.Group()
  }
  material(opts){
    const m=new T.MeshStandardMaterial({roughness:.5,metalness:0,envMapIntensity:.25,...opts});
    const corner=`vec2(${N.toFixed(2)},${E.toFixed(2)})`,size=`vec2(${(S-N).toFixed(2)},${(W-E).toFixed(2)})`;
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{mirrorMap:this.map,mirrorMatrix:this.matrix,gloss:this.gloss,
        floorLight:this.light,turn:this.turn});
      s.vertexShader=s.vertexShader.replace('#include <common>',`
        #include <common>
        uniform mat4 mirrorMatrix;
        varying vec4 vMirror;
        varying vec3 vFloor;`)
        .replace('#include <project_vertex>',`
        #include <project_vertex>
        vFloor=(modelMatrix*vec4(transformed,1.)).xyz;
        vMirror=mirrorMatrix*vec4(vFloor.x,0.,vFloor.z,1.);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`
        #include <common>
        uniform sampler2D mirrorMap,floorLight;
        uniform float gloss,turn;
        varying vec4 vMirror;
        varying vec3 vFloor;`)
        .replace('#include <opaque_fragment>',`
        // The lacquer on each strip tilts slightly and breaks up the reflection.
        vec2 room=vFloor.xz*turn;
        float strip=floor(room.y*(72./4.12));
        vec2 tilt=fract(vec2(sin(strip*12.9898)*43.7,sin(strip*78.233)*21.3))-.5;
        tilt*=vec2(.003,.009)*(1.-smoothstep(.018,.09,fwidth(vFloor.z)));
        vec2 p=vMirror.xy/vMirror.w+tilt;
        vec3 r=textureLod(mirrorMap,p,1.15).rgb*.6+textureLod(mirrorMap,p+vec2(0.,.008),3.4).rgb*.4;
        float facing=max(.02,normalize(cameraPosition-vFloor).y);
        float shine=(.047+.5*pow(1.-facing,4.2))*gloss;
        outgoingLight=mix(outgoingLight,min(r,vec3(18.)),shine);
        outgoingLight*=texture2D(floorLight,(room-${corner})/${size}).r;
        #include <opaque_fragment>`)
    };
    return m
  }
  resize(w,h,k){this.mirror.setSize(Math.max(8,Math.round(w*k)),Math.max(8,Math.round(h*k)))}
  // Draw the room from below the floor. hidden lists what must not reflect.
  reflect(renderer,scene,cam,hidden){
    if(!this.gloss.value)return;
    const c=this.camera,t=new T.Vector3();
    c.position.copy(cam.position);c.position.y*=-1;cam.getWorldDirection(t);t.y*=-1;
    t.add(c.position);c.up.set(0,1,0);c.lookAt(t);
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);c.updateMatrixWorld();
    this.matrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(
      c.matrixWorldInverse);
    const was=hidden.map(o=>o.visible);hidden.forEach(o=>{o.visible=false});this.group.visible=false;
    renderer.setRenderTarget(this.mirror);renderer.clear();renderer.render(scene,c);
    renderer.setRenderTarget(null);
    this.group.visible=true;hidden.forEach((o,i)=>{o.visible=was[i]})
  }
}

// Two basketball courts with volleyball and badminton lines over them, one
// layer each so later paint covers earlier paint.
export function paintCourts(floor){
  const layer=(geometry,options,order)=>{
    const material=floor.material(options),mesh=new T.Mesh(geometry,material);
    material.polygonOffset=true;
    material.polygonOffsetFactor=-order;material.polygonOffsetUnits=-order*2;
    mesh.renderOrder=order;mesh.receiveShadow=true;
    floor.group.add(mesh)
  };
  const side=7.62,end=14.33,courts=[0,16.6];
  const red=[[end,E-5,S,W],[N,E-5,-end,W],[N,side,S,16.6-side],[N,E-5,S,-side],[N,16.6+side,S,W]];
  const black=[],cream=[],gray=[],arcs=[];
  for(const z of courts){
    for(const s of [-1,1]){
      const key=s*(end-5.79),a=Math.min(key,s*end),b=Math.max(key,s*end);
      red.push([a,z-1.83,b,z+1.83]);
      black.push([a,z-1.855,b,z-1.805],[a,z+1.805,b,z+1.855],[key-.025,z-1.83,key+.025,z+1.83]);
      black.push([s*end-.025,z-side,s*end+.025,z+side],[-end,z+s*side-.025,end,z+s*side+.025]);
      const from=s>0?Math.PI/2:-Math.PI/2,to=from+Math.PI;
      arcs.push(circle(s*(end-1.6),z,6.75,.05,from,to),circle(key,z,1.83,.05,from,to))
    }
    black.push([-.025,z-side,.025,z+side]);
    arcs.push(circle(0,z,1.83,.05));
    // Volleyball, 18 by 9 m.
    cream.push([-9,z-4.5,9,z-4.45],[-9,z+4.45,9,z+4.5],[-9,z-4.5,-8.95,z+4.5],[8.95,z-4.5,9,z+4.5],
      [-3.025,z-4.5,-2.975,z+4.5],[2.975,z-4.5,3.025,z+4.5]);
    for(const x of [-9.5,0,9.5])if(x||z)gray.push(...courtLines(x,z))
  }
  const lines=[flat(black),...arcs].map(g=>{g.deleteAttribute('uv');return g.toNonIndexed()});
  layer(flat([[N,E-5,S,W]]),{map:planks()},0);
  layer(flat(red),{color:0x9e1a26,roughness:.45},1);
  layer(mergeGeometries(lines),{color:0x17171a},2);
  layer(flat(cream),{color:0xf2ead6},3);
  layer(flat(gray),{color:0x7f8b92},4);
  // The real gray lines are faint. Yours are darker so you can judge them.
  layer(flat(courtLines(0,0)),{color:0x3f4d57},5)
}
