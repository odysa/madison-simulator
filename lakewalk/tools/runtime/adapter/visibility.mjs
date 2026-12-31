// Tighten the coarse streaming bounds only at draw time. Never shorten
// the authored distance, alter shadow casters or share the player's list
// with a reflection camera. Reuse the existing instanced lawn upload.
const bounds=new WeakMap();
function twigBounds(geo){
  if(bounds.has(geo))return bounds.get(geo);
  const {position,hinge,tile}=geo.attributes;
  if(!position||!hinge||hinge.count!==position.count)return null;
  let x0=Infinity,y0=x0,z0=x0,x1=-Infinity,y1=x1,z1=x1;
  let band=-1;
  for(let i=0;i<position.count;i++){
    for(const a of [position,hinge]){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      x0=Math.min(x,x0);y0=Math.min(y,y0);z0=Math.min(z,z0);
      x1=Math.max(x,x1);y1=Math.max(y,y1);z1=Math.max(z,z1)
    }
    if(tile){
      const v=tile.getX(i);
      const k=v-Math.floor(v+.5)>.125?(v-Math.floor(v)>.3125?2:1):0;
      if(band===-1)band=k;
      else if(band!==k)band=-2;
    }
  }
  const b={x:(x1+x0)*.5,y:(y1+y0)*.5,z:(z1+z0)*.5,
    u:(x1-x0)*.5,v:(y1-y0)*.5,w:(z1-z0)*.5,band};
  bounds.set(geo,b);return b
}
function packTwigs(o,game,planes,out,offset){
  const b=twigBounds(o.geometry),matrix=o.matrixWorld.elements;
  // Unknown templates and transformed parents use the stock path.
  if(!b)return -1;
  for(let i=0;i<16;i++)if(matrix[i]!==Number(i%5===0))return -1;
  const a=o.instanceMatrix.array,t=o.instanceColor,q=game.q,eye=game.camera.position;
  const wind=game.light.u.plantWind.value;
  const pad=.025+.081*Math.hypot(wind.x,wind.y)+.017*Math.abs(wind.z);
  const lens=Math.max(1,Math.min(8,game.camera.projectionMatrix.elements[5]*.625));
  const small=b.band===2;
  const zoom=Math.min(11.6,(lens-1)*(small?2.11:3.32))*(q<.5?.38:1);
  // twigLife closes each blade onto its insertion point and stems
  // onto a line. Leave extra room for the final fractional transition.
  const end=b.band<0?Infinity:b.band===0?13.05+3.6*q:
    (small?1.41+.744*q:2+2.66*q)+zoom+1.95;
  let j=offset;
  outer:for(let i=0,k=0;i<o.count;i++,k+=16){
    const rootX=a[k+12],rootY=a[k+13],rootZ=a[k+14];
    const reach=t.getX(i)<0&&q>1.5?54.1:end;
    if((eye.x-rootX)**2+(eye.y-rootY)**2+(eye.z-rootZ)**2>reach*reach)continue;
    const x=rootX+a[k]*b.x+a[k+4]*b.y+a[k+8]*b.z;
    const y=rootY+a[k+1]*b.x+a[k+5]*b.y+a[k+9]*b.z;
    const z=rootZ+a[k+2]*b.x+a[k+6]*b.y+a[k+10]*b.z;
    const u=Math.abs(a[k])*b.u+Math.abs(a[k+4])*b.v+Math.abs(a[k+8])*b.w+pad;
    const v=Math.abs(a[k+1])*b.u+Math.abs(a[k+5])*b.v+Math.abs(a[k+9])*b.w+pad;
    const w=Math.abs(a[k+2])*b.u+Math.abs(a[k+6])*b.v+Math.abs(a[k+10])*b.w+pad;
    for(const plane of planes){
      const n=plane.normal;
      if(x*n.x+y*n.y+z*n.z+plane.constant < -Math.abs(n.x)*u-Math.abs(n.y)*v-Math.abs(n.z)*w)continue outer
    }
    for(let m=0;m<16;m++)out[j+m]=a[k+m];
    out[j+16]=t.getX(i);out[j+17]=t.getY(i);out[j+18]=t.getZ(i);out[j+19]=1;j+=20
  }
  return j
}
export {packTwigs};
// Small batches won little work back on the Terrace or Quay. Do not
// repack a partial draw or pay a second upload for fewer than 32K tris.
export const twigMinVertices=3*32768;
export function patchVisibility(source){
  const hook='if(!a&&f.uniforms?.tufts&&t.isInstancedMesh';
  const key='function _Se(e,t,n,r,i,a){';
  for(const anchor of [hook,key,'fn twigLife(v:Vertex)->f32{','let shift=frame.wind.xy*(.017+.039*sway)*flex;']){
    if(source.split(anchor).length!==2)throw Error('Unexpected leaf renderer '+anchor)
  }
  return source.replace(key,()=>`const bounds=new WeakMap();
${twigBounds}
${packTwigs}
${key}`).replace(hook,()=>`if(!a&&r===this.game.camera&&t.isInstancedMesh&&g===t.count&&g*m>=${twigMinVertices}&&t.instanceColor&&h.hinge&&
    (t.name==='Outer leaves'||t.name==='Low leaves'||t.name==='Leaves')&&s.turfUsed+g*20<=s.turf.length){
      const end=packTwigs(t,this.game,this.frustum.planes,s.turf,s.turfUsed);
      if(end===s.turfUsed)continue;
      if(end>0){
        _=s.turfUsed;s.turfUsed=end;g=(end-_)/20;v=true;
        s.lawnBuffer??=this.device.createBuffer({label:'Visible vegetation',size:s.turf.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
      }
    }else ${hook}`)
}
