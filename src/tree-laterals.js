// The lower fringe of a mature shoreline limb is often seen against sky
// or water. A bent leader and a side spur carry individual specimens here,
// so a broader spray seen edge-on cannot leave a sharp, bare cutoff.
import {insertion} from './petiole.js';
import {random} from './geo.js';
import {plus,vec,unit,cross,shade} from './mesh.js';
import {grow} from './arbor.js';

const speciesTiles=[[52,52,53,55,55,60],[53,54,56,57,57,49],[55,58,58,59,59,60]];
const advance=(p,a,d,h)=>[p[0]+Math.sin(a)*d,p[1]+h,p[2]+Math.cos(a)*d];

export function leader(wood,crown,neck,angle,seed,species,floor,tone,live){
  const base=neck[3];
  const r=random(seed),hand=r()<.5?1:-1;
  const a=angle+hand*(.23+.69*r()),curl=hand*(.19+.64*r());
  const reach=.256+.389*r(),dip=(r()-.714)*.76;
  function stem(p,a,d,rise){
    const q=advance(p,a,reach*d,reach*rise);
    q[1]=Math.max(q[1],floor+3.077);
    return q
  }
  const heel=stem(base,a,.29,dip*.34);
  const node=stem(heel,a-curl*.586,.366,dip*.41+.123*(r()-.72));
  const end=stem(node,a-curl,.39,dip*.25+.063+.17*r());
  const spur=stem(heel,a+hand*(.6+r()),.381,.31*(r()-.55));
  // These exposed distal twigs are usually seen in silhouette. Keep the
  // last few centimetres stout enough to hold the outermost petioles.
  grow(wood,[base,heel,node,end],[.00632,.00588,.00486,.00365],seed,3,1);
  wood.tube(heel,spur,.00471,.00362,0xbe9171,3,11,.269);
  // Cold and exposure leave runs of bare twigs among the later flush.
  if(!live&&r()<.458)return;
  const tiles=speciesTiles[species],count=live?9+Math.floor(r()*5):3+Math.floor(3*r());
  const flush=shade(tone,.939+r()*.255);
  for(let j=0;j<count;j++){
    const [p,q]=j===0||j===5?[heel,spur]:j<4?[neck[j-1],neck[j]]:
      j===4?[base,heel]:j<8?[heel,node]:[node,end];
    const root=plus(p,vec(p,q),j===0||j===count-1?1.:.087+.808*r());
    const tile=tiles[Math.floor(tiles.length*r())];
    const l=.084+.078*r(),side=j%2?hand:-hand;
    const yaw=a+(j===0?hand*1.32:j===count-1?-curl:side*(.61+1.42*r()));
    const along=unit([Math.sin(yaw),r()*1.213-1.044,Math.cos(yaw)]);
    const tip=plus(root,along,l);
    const x=unit(cross(along,[0,1,0])),y=cross(x,along);
    const roll=(r()-.5)*2.67;
    const half=plus(x.map(v=>v*Math.cos(roll)),y,Math.sin(roll));
    const normal=unit(cross(half,along));
    const width=l*((tile===58||tile===59?.32:.428)+.09*r());
    const col=shade(flush,.833+r()*.31);
    col[1]*=.938+.227*r();
    // The calibrated petiole stays fixed on the wood. Opposite corners roll
    // into different planes, catching glancing light through the crown.
    const k=crown.tile.length,tex=tile+.125;
    const corner=(pt,s,h)=>plus(plus(pt,half,s*width),normal,h*l);
    const left=unit(plus(normal,half,-.2)),right=unit(plus(normal,half,.24));
    const [u,v]=insertion(tile);
    if(crown.lateral){
      crown.lateral([corner(root,-2*u,0),corner(root,2-2*u,0),corner(tip,1,-.141),corner(tip,-1,.081)],left,right,col,v,tex);
      continue
    }
    crown.v(corner(root,-2*u,0),left,col,0,v,tex);
    crown.v(corner(root,2-2*u,0),right,col,1,v,tex);
    crown.v(corner(tip,1,-.141),right,col,1,1,tex);
    crown.v(corner(tip,-1,.081),left,col,0,1,tex);
    crown.idx.push(k,k+1,k+2,k,k+2,k+3)
  }
}
