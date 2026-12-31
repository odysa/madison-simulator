import * as T from 'three';
import {Batch} from './mesh.js';
import {common,material,objVert} from './light.js';
import {stands} from './landmark-kiosks.js';

// Original chalkboard lettering for the two open hatches. The menu is
// illustrative and omits time-sensitive prices, hours and specials.
const boards=[
  ['THE BRAT STAND','From the grill','Wisconsin bratwurst','Grilled onions & kraut','Vegetarian brat','All-beef hot dog'],
  ['WISCONSIN UNION','Terrace favorites','Soft pretzel','Sweet corn','Potato chips','Seasonal fruit'],
  ['DRINKS','Cool refreshments','Fresh lemonade','Brewed iced tea','Sparkling water','Fountain drinks'],
  ['SMOKEHOUSE BBQ','Slow smoked','Pulled pork sandwich','Beef brisket','Brisket mac & cheese','Vegetable sandwich'],
  ['SIDES','From the kitchen','Baked beans','Creamy coleslaw','Mac & cheese','Potato chips'],
  ['DRINKS','Cold beverages','Lemonade','Iced tea','Sparkling water','Fountain drinks']
];

export function terraceMenus(root,light){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=1024;c.height=768;
  const g=c.getContext('2d'),m=new Batch();
  for(let i=0;i<boards.length;i++){
    const [name,sub,...items]=boards[i],brat=i<3;
    const col=i%2,row=(i-col)/2;
    g.save();g.translate(col*512,row*256);
    g.fillStyle=brat?'#e3a253':'#262525';
    g.fillRect(0,0,512,256);
    g.strokeStyle=brat?'#5a391e':'#eedbae';g.lineWidth=3;g.strokeRect(10,10,492,236);
    const primary=brat?'#442118':'#fdf4dc',second=brat?'#68371d':'#d49442';
    g.fillStyle=second;g.fillRect(24,66,464,3);
    g.fillStyle=primary;g.font='bold 37px "Liberation Sans Narrow", sans-serif';g.fillText(name,24,53,450);
    g.font='italic 24px "Liberation Serif", serif';g.fillStyle=second;g.fillText(sub,25,99);
    g.font='22px "Liberation Sans", sans-serif';g.fillStyle=primary;
    for(let j=0;j<items.length;j++)g.fillText(items[j],26,132+j*31,431);
    g.save();g.translate(423,157);g.strokeStyle=second;g.lineWidth=3;
    for(let j=0;j<22;j++){
      g.rotate(Math.PI/11);g.beginPath();g.moveTo(0,18);g.lineTo(0,50);g.stroke()
    }
    g.beginPath();g.arc(0,0,57,0,Math.PI*2);g.stroke();g.restore();
    g.restore();
    const s=stands[brat?0:1],a=(i%3-1)*1.972+(brat?0:1.118),z=s.d*.5+.017;
    m.at(s.x,2.352,s.z,s.a);
    m.quad([a-.896,2.143,z],[a+.896,2.143,z],[a+.896,2.822,z],[a-.896,2.822,z],0xffffff,0,
      .496,.329,col*.5+.002,1-(row+1)/3+.002)
  }
  const t=new T.CanvasTexture(c);t.anisotropy=4;
  const mat=material({...light.u,board:{value:t}},objVert,common+`
  uniform sampler2D board;
  varying vec3 vP,vN;
  varying vec2 vUv;
  void main(){
    vec3 ink=texture2D(board,vUv).rgb;
    vec3 light=lit(ink,normalize(vN),visibility(vP,vN));
    gl_FragColor=vec4(fogged(mix(light,ink,.296),vP),1.);
  }`);
  const mesh=m.mesh(mat,false);mesh.name='Concession menus';root.add(mesh)
}

