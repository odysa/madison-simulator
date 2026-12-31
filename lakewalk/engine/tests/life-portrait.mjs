import * as T from 'three';
import assert from 'node:assert/strict';
import {People} from '../src/people.js';

const students=new People(new T.Scene(),{walls:[],floor(){return 0}},
  {u:{},sun:new T.Vector3(.7,.6,.4)});
for(const detail of [1,2]){
  let maximum=0;
  for(let style=0;style<24;style++){
    const g=students.model({style,ride:false},detail);
    const {joint,position,tile}=g.attributes;
    let top=0,low=1,triangles=0,eyes=0;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    for(let i=0;i<g.index.count;i+=3)if(joint.getX(g.index.array[i])===2)triangles++;
    for(let i=0;i<joint.count;i++){
      if(joint.getX(i)!==2)continue;
      const id=tile.getX(i);
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      if(id===-19){top=Math.max(top,y);low=Math.min(low,y)}
      if(id===-13)eyes|=x<0?1:2;
      if(id!==-6&&id!==-14)continue;
      const cap=style%4===2,knit=style%4===1;
      if(!cap&&!knit)continue;
      // Test both the temporal hairline and the ponytail root against
      // the sloped lower band. Leave room for interpolation between ribs.
      const rim=cap?.149+.016*(z+.009)/.126:.142+.021*(z+.007)/.123;
      if(y<=rim)continue;
      const envelope=cap?Math.hypot(x/.096,(z+.009)/.126):Math.hypot(x/.099,(z+.007)/.123);
      assert.ok(envelope<.979,'Hair outside hat on style '+style+' at detail '+detail)
    }
    assert.equal(eyes,3);
    assert.ok(top-low>.224&&top-low<.255);
    assert.ok(triangles<(detail===1?2400:6800));
    maximum=Math.max(maximum,triangles)
  }
  console.log('Checked 24 faces and hairlines at detail',detail,'peak head triangles',maximum)
}
