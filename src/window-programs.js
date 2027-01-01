// Assign interiors to the surveyed frontage, never to a camera position.
// An integer offset preserves tiled sash coordinates in every pass. Use a
// negative block of 64 repeats, well beyond the widest untagged sash.
export const roomStride=64;
const programs=new Map([
  [-19355831,(x,y,z)=>x>26&&x<69&&z<96&&y>4.22&&y<7.78?1:0], // Lakeview
  [37804098,()=>2], // Armory
  [37804099,()=>3], // Historical Society
  [101606146,()=>4], // Memorial Library
  [37749300,(x,y,z)=>y>9&&y<13&&Math.abs(z-39.47)<.15&&Math.abs(x+104.4)<4.8?0:5],
  [153060483,()=>6], // Grainger
  [39201164,(x,y)=>y<12.6?7:8], // Chadbourne commons / rooms
  [153640713,(_,y,z,base)=>y<base+3.7?7:8],
  [37751913,()=>8],[39201168,()=>8],
  [-17672451,()=>9], // Bascom
  [153660065,()=>10], // Union South
  // A tenant occupies only one side and one storey of a mixed-use block.
  [245018515,(x,y,z)=>x>351&&x<359&&z<246&&y<8?11:0],
  [102291497,(x,y,z)=>z>228&&x<569&&y<11?12:0],
  [101606148,(x,y,z)=>z<245&&y<7.1?13:0],
  [875584142,(x,y,z)=>z<252&&y<11?14:0],
]);
export function dressWindows(m,id,start,base){
  const select=programs.get(id);
  if(!select||m.buildingLod>1)return;
  if(m.deferWindows)return m.deferWindows((batch,end)=>tagRooms(batch,end,select,start,base));
  tagRooms(m,m.tile.length,select,start,base)
}
function tagRooms(m,end,select,start,base){
  const {pos:p,tile:t,uv}=m;
  for(let i=start;i<=end-4;i++){
    if(![-1,-13,-14,-26].includes(Math.round(t[i]))||t[i+3]!==t[i])continue;
    const j=i*2,a=i*3;
    if(uv[j]||uv[j+1]||uv[j+3]||uv[j+6]||!uv[j+7]||uv[j+2]>=roomStride||
       Math.abs(p[a+4]-p[a+1])>.001||Math.abs(p[a+7]-p[a+10])>.001||p[a+10]-p[a+1]<.15)continue;
    const tag=select((p[a]+p[a+6])*.5,(p[a+1]+p[a+7])*.5,(p[a+2]+p[a+8])*.5,base);
    if(tag)for(let k=j;k<j+8;k+=2)uv[k]-=tag*roomStride;
    i+=3
  }
}
