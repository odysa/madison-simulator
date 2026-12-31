// A single optional, four-bit field holds ambient contact for the
// pressure points, creases and small food details. It has no world-space
// direction. The close shadow still moves with the player and the sun.
export function keyForContact({info,opaque}){
  const {kind,flavor,portions}=info;
  return [kind,flavor,portions,opaque.attributes.position.count,opaque.index.count].join('/')
}

export function contactTable(buffer){
  const data=new Uint8Array(buffer);
  const head=data.indexOf(10);
  if(head<1)throw Error('Missing snack contact header');
  const map=JSON.parse(new TextDecoder().decode(data.subarray(0,head)));
  const payload=data.subarray(head+1);
  return order=>{
    const offset=map[keyForContact(order)];
    const attr=order.opaque.attributes.enclosure;
    if(!Number.isInteger(offset)||offset<0||offset+Math.ceil(attr.count/2)>payload.length)return false;
    for(let i=0;i<attr.count;i++){
      const value=payload[offset+(i>>1)];
      attr.array[i]=17*(i&1?value>>4:value&15)
    }
    attr.needsUpdate=true;
    return true
  }
}
