import assert from 'node:assert/strict'
import {BoxGeometry,Color,InstancedMesh,Matrix4,Plane,Vector3} from 'three'
import {packLawn} from '../src/native-lawn.js'

const g=new BoxGeometry(.5,1,.5)
g.userData.radius=.4
const field=new InstancedMesh(g,undefined,7)
const eye=new Vector3(),edge=[new Plane(new Vector3(1,0,0),0)]
const buffer=new Float32Array(8*20)
function place(xs){
  field.count=xs.length
  xs.forEach((x,i)=>{
    field.setMatrixAt(i,new Matrix4().makeTranslation(x,0,0))
    field.setColorAt(i,new Color(i+1,.4,.5))
  })
}
field.name='Lawn'
place([-8,1,25,-.32,9,10,61])
let end=packLawn(field,eye,2,edge,buffer,20)
assert.equal(end,80)
assert.equal(buffer[16],0)
assert.deepEqual([buffer[36],buffer[56],buffer[76]],[2,4,5])
assert.equal(buffer[72],9)
for(let q=0;q<3;q++){
  for(let strip=0;strip<=1;strip++){
    const reach=6.27+1.54*q+1.17*strip
    for(let step=0;step<=1100;step++){
      const d=step*.001*reach
      const t=Math.max(0,Math.min(1,(d/reach-.29)/.71))
      const life=1-t*t*(3-2*t)
      place([d])
      if(life>=.063)assert.equal(packLawn(field,eye,q,edge,buffer,0),20)
    }
  }
}
field.name='Hedge leaves'
place([-10,-.5,45,58.7,60])
assert.equal(packLawn(field,eye,0,edge,buffer,0),60)
assert.deepEqual([buffer[16],buffer[36],buffer[56]],[2,3,4])
console.log('WebGPU lawn packing, fade bounds, fringe and extended beds passed')
