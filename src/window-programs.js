// Assign interiors to the surveyed frontage, never to a camera position.
// An integer offset preserves tiled sash coordinates in every pass. Use a
// negative block of 64 repeats, well beyond the widest untagged sash.
export const roomStride=64;
const programs=new Map([
  [-19355831,(x,y,z)=>x>26.8&&x<69&&z<96&&y>4.22&&y<7.78?1:0], // Lakeview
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
  [1000383053,()=>7], // Nicholas Recreation Center (warm athletic/commons glow)
  // A tenant occupies only one side and one storey of a mixed-use block.
  [245018515,(x,y,z)=>x>351&&x<359&&z<246&&y<8?11:0],
  [102291497,(x,y,z)=>z>228&&x<569&&y<11?12:0],
  [101606148,(x,y,z)=>z<245&&y<7.1?13:0],
  [875584142,(x,y,z)=>z<252&&y<11?14:0],
  // 600–400 block State Street storefronts: authentic parallax bookshops
  // and cafés matched to local street grade on both WebGPU and WebGL 2.
  [415152478,(x,y,z)=>z>221&&y<8.8?(x<257.4?4:11):0], // Paul's Book Store / State St Coffee
  [886357870,(x,y,z)=>z<247&&y<8.3?11:0], // Mediterranean Cafe
  [886357871,(x,y,z)=>z<247&&y<8.2?11:0], // Espresso Royale
  [265142745,(x,y,z)=>z<250&&y<10.2&&x>485&&x<494?4:0], // State St Books
  [868538168,(x,y,z)=>y<11.8?4:0], // Badger Books / Gilman Corner
  [420979672,(x,y,z)=>z<252&&y<11.8?(x<579?4:14):0], // State St Bookshop / Artisan Roasters
  [875584144,(x,y,z)=>z<254&&y<11.8?14:0], // Corner Cafe (State & Gorham)
  // University Avenue corridor retail & dining ground-floor interiors
  [153063316,(_,y,z,base)=>y<base+4.3?13:y<base+11.7?7:0], // University Square arcade + SAC
  [102376944,(_,y,z,base)=>y<base+5.2?11:0], // Varsity Campus Apartments
  [1428213579,(_,y,z,base)=>y<base+5.2?13:0], // 650 University Ave
  [102376950,(_,y,z,base)=>y<base+5.3?14:0], // 636 University Ave / Liquid
  [875584141,()=>14], // Estacion Inka
  [875584140,(_,y,z,base)=>y<base+4.3?14:0], // 612 University Ave (Sushi Express)
  [875584139,()=>14], // A8 China
  [875584138,(_,y,z,base)=>y<base+4.3?14:0], // 604 University Ave
  [875584137,(_,y,z,base)=>y<base+4.3?14:0], // Wando's Bar & Grill
  [103242254,(_,y,z,base)=>y<base+4.5?7:0], // Fluno Center lobby & Smitty's
  [102744374,()=>14], // Vintage Spirits & Grill
  [102291502,(_,y,z,base)=>y<base+4.4?11:0], // The Eleanor (Poke It Up / cafes)
  [682541526,(_,y,z,base)=>y<base+4.0?11:0], // 528 University Ave prow
  [682541525,(_,y,z,base)=>y<base+4.2?14:0], // 522 University Ave noodle house
  [102381301,(_,y,z,base)=>y<base+4.5?13:0], // Gilman Plaza
  [102381303,(_,y,z,base)=>y<base+4.2?14:0], // Cheba Hut
  [422842901,(_,y,z,base)=>y<base+5.2?11:0], // The James retail podium
  [159531184,(_,y,z,base)=>y<base+4.0?7:0], // The Crossing
  [153640715,()=>7], // St. Francis House chapel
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
