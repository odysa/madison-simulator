// The net, the shuttle with its trail, and the rackets.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp,mix,netTop} from './badminton-flight.js';
import {canvas,texture,wash} from './badminton-art.js';

// From the grip to the center of the strings.
export const GRIP=.475;
export function racket(frame=0x1d2a44,accent=0xd8b04a){
  const g=new T.Group(),metal=new T.MeshStandardMaterial({color:frame,roughness:.32,metalness:.35}),
    gold=new T.MeshStandardMaterial({color:accent,roughness:.35,metalness:.4});
  const tape=new T.MeshStandardMaterial({color:0xf0ede4,roughness:.85});
  const add=(geo,mat,y,x=0)=>{
    const o=new T.Mesh(geo,mat);o.position.set(x,y,0);o.castShadow=true;g.add(o);
    return o
  };
  add(new T.CylinderGeometry(.0135,.0155,.165,10),tape,.0);
  add(new T.CylinderGeometry(.0038,.0045,.24,8),metal,.2);
  add(new T.CylinderGeometry(.007,.0045,.03,8),gold,.327);
  const ring=add(new T.TorusGeometry(.107,.0052,8,44),metal,GRIP);ring.scale.set(1,1.2,1);
  const s=new T.BufferGeometry(),pts=[];
  for(let i=-9;i<=9;i++){
    const t=i/9.8,w=.105*Math.sqrt(1-t*t),h=.126*Math.sqrt(1-t*t);
    pts.push(t*.105,-h,0,t*.105,h,0,-w,t*.126,0,w,t*.126,0)
  }
  s.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const strings=new T.LineSegments(s,new T.LineBasicMaterial({color:0xffffff,transparent:true,
    opacity:.42}));
  strings.position.y=GRIP;g.add(strings);
  return g
}

export class Net{
  constructor(live=false){
    this.group=new T.Group();
    const mesh=canvas(128,128,(c,w)=>{
      c.clearRect(0,0,w,w);c.strokeStyle='rgba(20,20,24,1)';c.lineWidth=w*.13;
      c.strokeRect(0,0,w,w)
    });
    const t=texture(mesh);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(6.1/.036,.7/.036);
    const m=new T.MeshStandardMaterial({map:t,transparent:true,alphaTest:0,side:T.DoubleSide,roughness:1,
      depthWrite:false,color:0x55565c});
    this.geo=new T.PlaneGeometry(6.1,.7,live?48:8,live?8:1);const p=this.geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,netTop(p.getX(i))-.06-(.35-p.getY(i)));
    this.rest=p.array.slice();this.cloth=new T.Mesh(this.geo,m);this.group.add(this.cloth);
    const shape=[];
    for(let i=0;i<=24;i++){const x=mix(-3.05,3.05,i/24);shape.push(x,netTop(x),0,x,netTop(x)-.075,0)}
    const tg=new T.BufferGeometry(),idx=[];
    tg.setAttribute('position',new T.Float32BufferAttribute(shape,3));
    for(let i=0;i<24;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
    tg.setIndex(idx);tg.computeVertexNormals();
    this.tape=new T.Mesh(tg,new T.MeshStandardMaterial({color:0xf7f5ef,side:T.DoubleSide,roughness:.9,
      emissive:0x333330}));
    this.tape.castShadow=true;this.group.add(this.tape);
    const dark=new T.MeshStandardMaterial({color:0x1a1b1e,roughness:.45,metalness:.3}),stand=[];
    for(const s of [-1,1]){
      stand.push(new T.CylinderGeometry(.02,.02,1.55,12).translate(s*3.07,.775,0),
        new T.BoxGeometry(.34,.07,.62).translate(s*3.24,.04,0))
    }
    const posts=new T.Mesh(mergeGeometries(stand),dark);posts.castShadow=true;this.group.add(posts)
    this.hits=[];this.time=0
  }
  hit(x,y,power){this.hits.push({x,y,power:clamp(power/30,.15,1),t:0})}
  update(dt){
    if(!this.hits.length)return;
    const p=this.geo.attributes.position,r=this.rest;
    for(const h of this.hits)h.t+=dt;this.hits=this.hits.filter(h=>h.t<1.6);
    for(let i=0;i<p.count;i++){
      let z=0;
      for(const h of this.hits){
        const d=Math.hypot(r[i*3]-h.x,(r[i*3+1]-h.y)*1.4),e=Math.min(1,(netTop(r[i*3])-r[i*3+1])*4);
        z+=h.power*.34*e*Math.exp(-d*1.5)*Math.exp(-h.t*3.4)*Math.cos(h.t*17-d*3)
      }
      p.setZ(i,z*(this.dir||-1))
    }
    p.needsUpdate=true
  }
}


export class Shuttle{
  constructor(){
    this.group=new T.Group();
    // The cork points along +Z.
    const body=[],part=(geo,color)=>{
      const p=geo.toNonIndexed(),rgb=new Float32Array(p.attributes.position.count*3),t=new T.Color(color);
      for(let i=0;i<rgb.length;i+=3)t.toArray(rgb,i);
      p.setAttribute('color',new T.BufferAttribute(rgb,3));body.push(p)
    };
    const profile=[[0,.01],[.0128,.01],[.01345,.011],[.01345,.022]];
    for(let i=1;i<=6;i++)profile.push([.01345*Math.cos(i*Math.PI/12),.022+.01345*Math.sin(i*Math.PI/12)]);
    part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20).rotateX(Math.PI/2),0xfff9ee);
    part(new T.CylinderGeometry(.01366,.01366,.0052,20,1,true).rotateX(Math.PI/2).translate(0,0,.014),0x177349);
    for(const z of [.0115,.0165])part(new T.TorusGeometry(.01353,.00026,4,20).translate(0,0,z),0x10422c);
    // Sixteen feathers, each curled over the next, tied by two threads.
    const pos=[],uv=[],idx=[],radius=t=>.0104+.0236*t;
    const rows=[[.29,.0009],[.42,.0025],[.56,.0049],[.76,.0064],[.925,.0067],[.98,.0045],[1,.0013]];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,ca=Math.cos(a),sa=Math.sin(a);
      const pt=t=>new T.Vector3(radius(t)*ca,radius(t)*sa,.011-.069*t);
      const p=pt(0),q=pt(.945),axis=q.clone().sub(p),center=p.lerp(q,.5);
      const shaft=new T.CylinderGeometry(.00032,.00083,axis.length(),5,1,true);
      shaft.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
      part(shaft.translate(...center.toArray()),0xe3dac7);
      for(const [t,w] of rows){
        const n=pos.length/3;
        for(const k of [-1,0,1]){
          const offset=w*k,r=radius(t)-.00042-w*(.16*k*k+.15*k);
          pos.push(r*ca-offset*sa,r*sa+offset*ca,.011-.069*t);
          uv.push(.5+k*.5,t);
          if(t>rows[0][0]&&k<1){const j=n+k+1;idx.push(j-3,j,j-2,j,j+1,j-2)}
        }
      }
    }
    for(const t of [.156,.278])part(new T.TorusGeometry(radius(t)+.00065,.00056,4,24).translate(0,0,
      .011-.069*t),0xfff9e9);
    const cork=new T.Mesh(mergeGeometries(body),new T.MeshStandardMaterial({vertexColors:true,roughness:.58}));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const vane=texture(canvas(96,256,(c,w,h)=>{
      wash(c,0,0,w,h,[[0,'#b7b4ad'],[.22,'#fffefb'],[.49,'#f3f1e7'],[.51,'#d7d3c7'],[.66,'#fffef9'],
        [1,'#b6b6b8']],false);
      for(let y=0;y<h;y+=3){
        c.strokeStyle='rgba(142,136,124,.25)';c.beginPath();c.moveTo(0,y-22);
        c.lineTo(48,y);c.lineTo(w,y-19);c.stroke()
      }
      c.fillStyle='#fffdf6';c.fillRect(46,0,4,h)
    }));
    const skirt=new T.Mesh(g,new T.MeshStandardMaterial({map:vane,roughness:.79,side:T.DoubleSide,
      transparent:true,opacity:.86,depthWrite:false,emissive:0x302f2a}));
    // From the far court the shuttle covers a few pixels. Darken its rim there
    // or it disappears against the white wall.
    for(const mesh of [cork,skirt]){
      mesh.material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float farBall=smoothstep(1.4,6.,length(vViewPosition));
          float edge=1.-abs(dot(normal,normalize(vViewPosition)));
          outgoingLight=mix(outgoingLight,outgoingLight*1.22+.25,farBall)*(1.-.70*farBall*smoothstep(.48,.94,edge));
          #include <opaque_fragment>`)
      };
      mesh.castShadow=true;this.group.add(mesh)
    }
    const silhouette=points=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),16).rotateX(Math.PI/2);
    const outline=new T.Mesh(mergeGeometries([
      silhouette([[0,-.059],[.037,-.058],[.032,-.032],[.021,-.012]]),
      silhouette([[.016,.01],[.017,.023],[.012,.035],[0,.039]])
    ]),new T.ShaderMaterial({
      side:T.BackSide,transparent:true,depthWrite:false,
      vertexShader:`varying float alpha;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          float edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
          alpha=smoothstep(3.,10.,-p.z)*(.32+.55*edge);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.13,.12,.105,alpha);}`
    }));
    outline.renderOrder=-1;this.group.add(outline);
    this.group.scale.setScalar(1.75);
    this.q=new T.Quaternion();this.spin=0;this.wobble=0;
    this.n=34;this.trail=new T.BufferGeometry();
    this.trail.setAttribute('position',new T.BufferAttribute(new Float32Array(this.n*6),3));
    this.trail.setAttribute('fade',new T.BufferAttribute(new Float32Array(this.n*2),1));
    const ti=[];for(let i=0;i<this.n-1;i++){const a=i*2;ti.push(a,a+1,a+2,a+1,a+3,a+2)}this.trail.setIndex(ti);
    this.heat={value:0};
    this.ribbon=new T.Mesh(this.trail,new T.ShaderMaterial({transparent:true,depthWrite:false,
      side:T.DoubleSide,uniforms:{heat:this.heat},
      vertexShader:`
        attribute float fade;
        varying float f;
        void main(){f=fade;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying float f;
        uniform float heat;
        void main(){
          vec3 c=mix(vec3(1.),vec3(1.,.46,.16),heat*smoothstep(.2,1.,f));
          gl_FragColor=vec4(c,f*f*mix(.34,.72,heat));
        }`}));
    this.ribbon.frustumCulled=false;this.points=[]
  }
  reset(){this.points.length=0}
  update(dt,b,cam,moving){
    this.group.position.set(b.x,Math.max(.045,b.y),b.z);
    const v=new T.Vector3(b.vx,b.vy,b.vz),speed=v.length(),q=new T.Quaternion();
    if(b.down){v.set(.8,-.25,.5);q.setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());this.q.slerp(q,.2)}
    else if(speed>.3){
      q.setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());
      this.wobble=Math.max(0,.9*Math.exp(-b.age*13));
      const w=new T.Quaternion().setFromAxisAngle(new T.Vector3(.7,.2,.6).normalize(),
        Math.sin(b.age*55)*this.wobble);
      this.q.slerp(q.multiply(w),1-Math.exp(-dt*45))
    }
    else this.q.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(0,-1,0));
    this.spin+=dt*Math.min(40,speed*1.4);
    this.group.quaternion.copy(this.q).multiply(q.setFromAxisAngle(new T.Vector3(0,0,1),this.spin));
    this.heat.value+=(clamp((speed-24)/26)-this.heat.value)*Math.min(1,dt*(speed>24?40:7));
    if(moving)this.points.unshift(this.group.position.clone());else if(this.points.length)this.points.pop();
    this.points.length=Math.min(this.points.length,this.n);
    const p=this.trail.attributes.position,f=this.trail.attributes.fade,side=new T.Vector3(),
      dir=new T.Vector3();
    for(let i=0;i<this.n;i++){
      const a=this.points[Math.min(i,this.points.length-1)]||this.group.position,
        c=this.points[Math.min(i+1,this.points.length-1)]||a;
      dir.copy(a).sub(c);
      side.crossVectors(dir,a.clone().sub(cam.position)).normalize().multiplyScalar(.034*(1-i/this.n)*
        (1+this.heat.value*.6));
      p.setXYZ(i*2,a.x+side.x,a.y+side.y,a.z+side.z);
      p.setXYZ(i*2+1,a.x-side.x,a.y-side.y,a.z-side.z);
      const k=i<this.points.length?1-i/this.n:0;f.setX(i*2,k);f.setX(i*2+1,k)
    }
    p.needsUpdate=f.needsUpdate=true
  }
}
