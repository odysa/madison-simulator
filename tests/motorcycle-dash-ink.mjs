// The dash of a motorcycle on a canvas that only takes notes: every word with its
// place and size, the boxes, and the colors of all lines and fields.
import {Dash} from '../src/motorcycle-dash.js';

export async function drawn(bike,values){
  const words=[],texts=[],lines=[],fills=[],boxes=[];
  const ink=new Proxy({},{set:(o,k,v)=>(o[k]=v,true),get:(o,k)=>
    k==='fillText'?(text,x,y)=>{words.push(String(text));texts.push({text:String(text),x,y,align:o.textAlign,color:o.fillStyle,size:Number(/(\d+(?:\.\d+)?)px/.exec(o.font)[1])})}:
    k==='roundRect'?(x,y,w,h)=>boxes.push([x,y,w,h]):k==='stroke'?()=>lines.push(o.strokeStyle):k==='fill'?()=>fills.push(o.fillStyle):o[k]??(()=>{})});
  const page=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ink})};
  const dash=new Dash(bike,await bike.load());
  if(page)globalThis.document=page;else delete globalThis.document;
  const [first,again]=[dash.show(values),dash.show(values)];
  dash.dispose();return {words,texts,lines,fills,boxes,first,again}
}
