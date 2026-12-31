import {bough} from './botany.js';
import {random,TAU,clamp} from './geo.js';
import {shade,vec,plus,unit} from './mesh.js';

const offset=(p,a,w,h)=>[p[0]+w*Math.cos(a),p[1]+h,p[2]+w*Math.sin(a)];
const at=(p,q,f)=>plus(p,vec(p,q),f);
// Broadleaf saplings under the high canopy. Keeping the stem and every
// leaf spray in the vegetation batch also lets them share the shadow pass.
export function riverbank(w,b,x,z){
  for(const [u,v,top] of w.grovesGrid.get(x,z)){
    const seed=Math.floor(u*1777+v*8191);
    const r=random(seed);
    const base=[u,w.altitude(u,v)-.073,v];
    const sunward=base[1]<2.86;
    const h=clamp(top*(sunward?.196+.288*r():.137+.252*r()),.364,2.03);
    const phase=r()*TAU;
    const mature=r(),tile=mature<.082?64:mature<.26?61:67;
    const color=tile===67?[.929+r()*.397,.887+r()*.336,.647+r()*.32]:[.911+r()*.224,.721+r()*.248,.755];
    const spread=.287+.251*r();
    const arms=4+Math.floor(3*r());
    for(let j=0;j<arms;j++){
      const a=phase+j*2.399963+r()*.52;
      const L=h*(.59+.382*r());
      const start=offset(base,a,.027+r()*.085,.006);
      const top=offset(start,a,L*spread*(.696+r()*.517),L*.739);
      const fork=offset(at(start,top,.523),a+1.32,(r()-.51)*.163,.052);
      const col=shade(color,.851+r()*.307);
      b.tube(start,fork,.0149*L,.0079*L,0x685036,3);
      b.tube(fork,top,.008*L,.0031*L,0x85693d,3);
      for(let k=0;k<5;k++){
        const l=.225+k*.183,p=k<2?at(start,fork,l/.53):at(fork,top,(l-.53)/.47);
        const angle=a+k*2.399+r()*.56;
        const size=L*(.287+.218*r())+.126;
        const dh=k===4?.81:k===0?.066:.291+r()*.482;
        const axis=unit([Math.cos(angle)*.53+Math.cos(a)*.47,dh,Math.sin(angle)*.53+Math.sin(a)*.47]).map(t=>t*size);
        const N=unit([Math.cos(angle)*.72,.43+k*.211,Math.sin(angle)*.72]);
        const c=shade(col,(.611+.093*k)*(.918+r()*.235));
        bough(b,p,axis,size*(.85+.22*r()),(r()-.5)*2.689,c,tile+Math.floor(3*r()),N,.146)
      }
    }
  }
}
// Windrows settle by the verge and into small depressions in the gravel.
// The random sequence is anchored to path segments, independent of camera
// position and chunk membership. Each leaf is emitted by exactly one cell.
export function pathLeaves(w,x,z,size,q,put){
  if(x>=-202||z>3||x< -3108||z< -954)return;
  for(const [,width,surface,name,p] of w.street.near(x+size*.5,z+size*.5,size*.5+3.5)){
    if(name!=='Howard Temin Lakeshore Path'||p.length<6)continue;
    for(let j=2;j<p.length;j+=2){
      const a=p[j-2],b=p[j-1],c=p[j],d=p[j+1];
      if(Math.max(a,c)<x-3||Math.max(b,d)<z-3||Math.min(a,c)>x+size+3||Math.min(b,d)>z+size+3)continue;
      const L=Math.hypot(c-a,d-b);if(!(L>.1))continue;
      const u=(c-a)/L,v=(d-b)/L;
      const r=random(Math.round(a*9113+b*19592));
      for(const side of [-1,1]){
        for(let t=r();t<L;t+=.387+r()*.916){
          const X=a+t*u,Z=b+t*v;
          const drift=.54+.245*Math.sin(X*.51+Z*.222+side*1.78)+.214*Math.cos(Z*1.229+X*.183);
          const n=Math.ceil((surface===4?1.:.497)*drift*[13,20,28][q]);
          const radius=width*.5-.086-(r()-.5)*.444;
          for(let m=0;m<n;m++){
            const along=t+(r()-.5)*1.27;
            const across=side*(radius+(r()+r()+r()-1.518)*.527);
            const px=a+u*along-v*across,pz=b+v*along+u*across;
            if(px<x||px>=x+size||pz<z||pz>=z+size||px>=-203||px>-1765&&px< -1718)continue;
            if(w.altitude(px,pz)<.32)continue;
            put(px,pz)
          }
        }
      }
    }
  }
}
