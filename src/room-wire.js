// Shared poses and private-room signaling. Public chat is separate from
// movement and never goes through WebRTC or private rooms.
export const ROOM_SIZE=4;
export const TIMEOUT=30_000;
export const ROOM_PATH='/api/lakeside/v1';
export const MODES=['walk','bike','recumbent','kayak','sail'];
export const WIRE_MODES=[...MODES,'hotdog'];
export const ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE=/^[2-9A-HJ-NP-Z]{16}$/;
export const PEER=/^[0-9a-f]{24}$/;
export const TOKEN=/^[0-9a-f]{48}$/;
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>ALPHABET[n&31]).join('')
}
export function sessionToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>v.toString(16).padStart(2,'0')).join('')
}
export const humanCode=code=>code.match(/.{1,4}/g)?.join(' ')||'';
export const cleanCode=s=>String(s).toUpperCase().replace(/[\s-]/g,'');
// seq, x cm, z cm, y cm, heading in tenths, mode, forward and lateral
// velocity cm/s, interior ID (0 is outside), greeting, paused, direct link.
// Append one activity tag, then 5 numbers. Sail channels are angles in
// centiradians and three controls in hundredths. A cast sends the position
// of the lure (horizontal offset from the angler, height relative to lake
// level) and the rod's angle and tension.
const limits=[
  [1,2147483647],[-358400,179200],[-179200,128000],[-400,22000],
  [0,3599],[0,5],[-3500,3500],[-3500,3500],[0,31],[0,255],[0,1],[0,1],[0,2]
];
const variants=[[],[[-155,155],[-38,38],[-100,100],[0,100],[-100,100]],
  [[-9500,9500],[-9500,9500],[-4500,5000],[-180,180],[0,100]]];
export function validSample(v){
  if(!Array.isArray(v)||(v.length!==13&&v.length!==18))return false;
  for(let i=0;i<limits.length;i++){
    if(!Number.isInteger(v[i])||v[i]<limits[i][0]||v[i]>limits[i][1])return false
  }
  if(v[12]===1&&v[5]!==4||v[12]===2&&(v[5]!==0&&v[5]!==3))return false;
  const extra=variants[v[12]];
  return v.length===13+extra.length&&extra.every(([a,b],i)=>
    Number.isInteger(v[13+i])&&v[13+i]>=a&&v[13+i]<=b)
}
export function sample(seq,state,player,interior,greeting,paused,direct,fishing){
  const {x,z,foot,yaw,mode}=state;
  const cm=x=>Math.round(x*100);
  const frame=[seq,cm(x),cm(z),cm(foot||0),(Math.round(yaw*10)%3600+3600)%3600,mode==='car'?0:WIRE_MODES.indexOf(mode),
    paused?0:mode==='car'?Math.max(-3500,Math.min(3500,cm(player.forward))):cm(player.forward),paused?0:cm(player.side),interior||0,greeting,+!!paused,+!!direct];
  if(mode==='sail'&&player.sail){
    const {boom,heel,rudder,load,crew}=player.sail.pose();
    frame.push(1,cm(boom),cm(heel),cm(rudder),cm(load),cm(crew))
  }else if(fishing&&(mode==='walk'||mode==='kayak')){
    const {dx,dz,dy,pitch,tension}=fishing;
    frame.push(2,cm(dx),cm(dz),cm(dy),Math.round(pitch),cm(tension))
  }else frame.push(0);
  return frame
}
export function pose(s){
  const result={seq:s[0],x:s[1]*.01,z:s[2]*.01,y:s[3]*.01,yaw:s[4]*.1,mode:WIRE_MODES[s[5]],
    forward:s[6]*.01,side:s[7]*.01,interior:s[8],greeting:s[9],paused:!!s[10],direct:!!s[11]};
  if(s[12]===1)result.sail={boom:s[13]*.01,heel:s[14]*.01,rudder:s[15]*.01,load:s[16]*.01,crew:s[17]*.01};
  if(s[12]===2)result.fishing={dx:s[13]*.01,dz:s[14]*.01,dy:s[15]*.01,pitch:s[16],tension:s[17]*.01};
  return result
}
export function validSignal(v){
  return Array.isArray(v)&&v.length===4&&typeof v[0]==='string'&&PEER.test(v[0])&&
    Number.isInteger(v[1])&&v[1]>0&&v[1]<=2147483647&&
    (v[2]==='offer'||v[2]==='answer')&&typeof v[3]==='string'&&v[3].length<=20_480&&
    v[3].startsWith('v=0\r\n')&&v[3].includes('\r\nm=application ')&&!/\r?\nm=(?!(?:application|audio) )/.test(v[3])
}
