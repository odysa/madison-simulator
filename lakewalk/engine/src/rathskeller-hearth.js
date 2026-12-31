import {pi,sides} from './rathskeller-plan.js';
import {tints as t,shade,art,paint,oak,iron,tile,brass,ceramic,stone,plaster} from './rathskeller-frame.js';
import {ink} from './rathskeller-print.js';
import {chandelier} from './rathskeller-lamps.js';

// Both hearths are recessed again inside a round-arched alcove.
// Subdivide the fresco in wall space so it actually wraps the arch.
export function hearth(m,x,name){
  m.side(x,15.43,pi,()=>{
    const spread=3.21,H=3.38,span=.684,spring=.446;
    const [U,V,W,D]=ink(name);
    const uv=p=>[U+W*(.5+p[0]/spread),V+D*(p[1]-.25)/(H-.25)];
    const paintWall=(a,b,c,d)=>{
      m.quad(a,b,c,d,t.wash,art,[...uv(a),...uv(b),...uv(c),...uv(d)])
    };
    const P=(t,r,z)=>[Math.sin(t)*r,spring+Math.cos(t)*r,z];
    const bound=(x,y)=>[x,y,0];
    for(let j=0;j<27;j++){
      const a=pi*(j/27-.5),b=pi*((j+1)/27-.5);
      const p=P(a,span,0),q=P(b,span,0);
      paintWall(p,q,bound(q[0],H),bound(p[0],H));
      m.quad(p,P(a,span,-.266),P(b,span,-.266),q,0x58453b,stone);
      m.quad(P(a,span,.006),P(b,span,.006),P(b,span+.113,.027),P(a,span+.113,.027),
        shade(0xd5bd8b,.96+.042*Math.cos(j*4.7)),stone);
      m.quad(P(a,span+.113,.027),P(b,span+.113,.027),P(b,span+.139,.003),P(a,span+.139,.003),0x9d4527,paint);
      if(j%3===0)m.quad(P(a,span,.008),P(a+.004,span,.008),P(a+.004,span+.122,.028),P(a,span+.122,.028),0x6c4831,paint)
    }
    for(const s of sides){
      const l=s*span,r=s*spread*.5,L=Math.min(l,r),R=Math.max(l,r);
      // Match the vertical edges of the adjoining painted wedges.
      paintWall(bound(L,.246),bound(R,.246),bound(R,spring),bound(L,spring));
      paintWall(bound(L,spring),bound(R,spring),bound(R,H),bound(L,H));
      m.box(s*(span+.059),.328,.006,.118,.24,.053,0xd3ba89,stone);
      m.box(s*(span+.125),.329,.006,.028,.24,.03,0x9d4527,paint);
      m.box(s*(span+.044),.312,-.157,.088,.255,.306,0x5a402b,stone);
      m.box(s*(span+.108),.144,0,.21,.171,.224,0xffd187,stone);
      m.cyl(.533*s,.376,.087,.022,.379,0x35302b,iron,7);
      m.lathe(s*.533,.087,[[.562,.018],[.606,.047],[.641,.018]],0x9b6c3c,brass,6);
      m.rod([s*.53,.209,.091],[s*.529,.296,-.288],.024,0x534330,iron,5);
      // The exposed electrical plates sit just below the glazed rail.
      // Separate face and pin marks keep their scale legible at arm's reach.
      m.side(1.559*s,1.174,s*pi/2,()=>{
        for(const j of sides){
          const x=.062*j;
          m.box(x,.765,0,.082,.123,.012,0xd7cea9,ceramic,2);
          for(const y of [.743,.787]){
            m.face(x,y,.0069,.031,.031,0xa39477,paint);
            m.face(x,y,.0078,.029,.027,0xede4bf,ceramic);
            for(const t of sides)m.face(x+t*.0066,y+.003,.0087,.0029,.01,0x4c3b27,iron);
            m.face(x,y-.007,.0087,.0053,.0053,0x534436,iron)
          }
        }
      })
    }
    m.face(0,.154,.001,spread,.308,0x805c43,plaster);
    // Alternating quarter tiles form the warm geometric hearth pavement.
    m.box(0,.061,.788,3.169,.122,1.593,0x5f5951,stone);
    m.flat(0,.127,.778,3.08,1.483,0xd3a96c,tile,[-.081,.026,3.08,1.483]);
    m.block(0,.79,3.1,1.578);
    m.block(0,-.195,3.206,.39);
    m.box(0,.664,-.337,1.459,1.328,.164,0x2e2420,iron);
    for(let i=0;i<10;i++){
      const y=.181+i*.088;
      for(let j=-3;j<=3;j++){
        const a=(j-(i%2)*.5)*.224;
        if(Math.abs(a)>.68)continue;
        m.face(a,y,-.247,.219,.081,shade(0x67402c,.69+.13*Math.sin(i*3+j*41)),stone)
      }
    }
    m.box(0,.153,-.088,1.351,.036,.446,0x2c2220,iron);
    for(let i=-5;i<=5;i++){
      const h=.224+.015*Math.cos(3*i);
      m.rod([i*.083,.219,.078],[i*.083,h,-.284],.01,0x2a2d2f,iron,5)
    }
    for(let j=0;j<5;j++){
      const y=.239+.014*j,d=.076-.038*j;
      m.tube([-.503+.026*j,y,.041-d],[.517-.022*j,y+.093*Math.sin(j*4),d-.058],.043,.063,
        j%2?0x3f2922:0x271e1c,oak,8,true)
    }
    m.fires.push(m.point(0,.212,.121));
    m.lamp(0,.462,.009,1.782,0xff822c,.254,0,3.4);
    m.lamp(0,.502,.34,.551,0xffaf56,.26,0,2.41);
    m.halo(0,.417,.164,1.859,0xff8834,.21);
    chandelier(m,0,2.781,.966,3.17,3)
  })
}
