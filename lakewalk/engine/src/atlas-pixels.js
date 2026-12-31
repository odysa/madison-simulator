// Convert each source sheet to contiguous, vertically flipped array
// layers. Single-source for OffscreenCanvas and the main-thread fallback.
// Read full sheets once, except when resampling the near-camera layers.
export const sheets=['materials','objects','plants','natural','canopy','perennials','relief','close-maps','close'];
const layout=[[0,16],[16,8],[24,8],[32,20],[52,20],[72,4],[0,16],[16,8],[0,8]];
// Distant views through indoor windows only use the colour layers.
// Keep the original indices in both stages, including on fallback.
export function sheetIds(part){
  const ids=sheets.map((_,i)=>i);
  return part==='colors'?ids.slice(0,6):part==='details'?ids.slice(6):ids
}
export function closeSide(side,highClose){
  return side===256&&highClose?768:2*side
}
export function packSheets(side,canvas,part,highClose=false){
  const close=closeSide(side,highClose);
  const data={};
  if(part!=='details')data.pixels=new Uint8Array(76*side*side*4);
  if(part!=='colors'){
    data.relief=new Uint8Array(24*side*side*4);
    data.close=new Uint8Array(8*close*close*4)
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('Texture conversion unavailable');
  function copy(image,index){
    const [base,count]=layout[index];
    const resize=index===8&&close===768;
    const size=index===8?(resize?1024:close):side,cols=index===5?2:4;
    const width=cols*size,height=count/cols*size;
    if(width!==image.width||height!==image.height)throw Error('Unexpected sheet dimensions for '+sheets[index]);
    if(resize){
      // Use a single 768² scratch tile, never an additional decoded 4K sheet.
      // Bilinear footprints stay within each material at this 4:3 reduction.
      canvas.width=canvas.height=close;
      ctx.setTransform(1,0,0,-1,0,close);
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality='low';
      const stride=close*close*4;
      for(let j=0;j<count;j++){
        ctx.clearRect(0,0,close,close);
        ctx.drawImage(image,j%cols*size,Math.floor(j/cols)*size,size,size,0,0,close,close);
        data.close.set(ctx.getImageData(0,0,close,close).data,j*stride)
      }
      return
    }
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
    }else ctx.clearRect(0,0,width,height);
    ctx.setTransform(1,0,0,-1,0,height);
    ctx.drawImage(image,0,0);
    const src=ctx.getImageData(0,0,width,height).data;
    const target=index===8?data.close:index<6?data.pixels:data.relief;
    const line=size*4;
    for(let j=0;j<count;j++){
      const layer=base+j;
      let read=((height-size*(1+Math.floor(j/cols)))*width+j%cols*size)*4;
      const first=layer*size*line;
      for(let row=0;row<size;row++){
        target.set(src.subarray(read,read+line),first+row*line);
        read+=width*4
      }
      // Preserve fall color where mip footprints span leaf and sky.
      if(index<6&&(layer>=48||layer>=32&&layer<=35||layer>=40&&layer<=43)){
        const data=new Uint8ClampedArray(target.buffer,first,size*line);
        for(let k=3;k<data.length;k+=4){
          if(data[k]===255)continue;
          const a=data[k]/255;
          data[k-3]*=a;data[k-2]*=a;data[k-1]*=a
        }
      }
    }
  }
  return {copy,data}
}
