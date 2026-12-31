import assert from 'node:assert/strict';
import * as T from 'three';
import {shootField} from '../src/tree-field.js';

// The live test checks against our photographic cutouts. Elliptical blades
// here test the projection in Node with no platform image decoder.
for(const width of [256,512]){
  const data=new Uint8Array(61*width*width*4);
  const specimen=new Uint8Array(width*width*4);
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
    const x=(i+.5)/width-.5,y=(j+.5)/width-.55;
    if((x/.387)**2+(y/.426)**2<1)specimen[4*(j*width+i)+3]=255
  }
  for(let k=48;k<=60;k++)data.set(specimen,k*specimen.length);
  const palette={image:{width,data}},prior=data.slice();
  const field=shootField(palette),copy=shootField(palette);
  assert.equal(field.minFilter,T.LinearMipmapLinearFilter);
  assert(field.isDataArrayTexture&&field.generateMipmaps);
  assert.equal(field.image.depth,9);
  assert.deepEqual(field.image.data,copy.image.data);
  assert.deepEqual(data,prior,'Do not replace photographic textures in the original palette');
  const {width:size,data:p}=field.image;
  assert.equal(size,width/2);
  assert.equal(p.byteLength,size*size*9*4);
  assert(p.byteLength<=2359296);
  const summaries=[];
  for(let layer=0;layer<9;layer++){
    let kept=0,overlap=0,slope=0,lit=0;
    const count=size*size;
    for(let n=0;n<count;n++){
      const k=(layer*count+n)*4;
      if(p[k+3]>127)kept++;
      if(p[k+2]<113)overlap++;
      if(p[k+2]>157)lit++;
      if(Math.abs(p[k]-128)+Math.abs(p[k+1]-128)>61)slope++
    }
    assert(kept>count*.085&&kept<count*.328,'The autumn shoot needs sky gaps');
    assert(overlap>count*.014&&lit>count*.074,'Missing separation between overlapping leaves and sunlit blades');
    assert(slope>count*.12,'A single surface normal would flatten the whole spray');
    summaries.push(Math.round(100*kept/count))
  }
  console.log({width,size,bytes:p.byteLength,coverage:summaries})
}
