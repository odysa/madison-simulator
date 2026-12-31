"""Rebuild all three JS targets into a new temporary directory and check the tracked assets."""
from pathlib import Path as P
from hashlib import sha256
from tempfile import TemporaryDirectory
import json, os, subprocess
from ground import one
from roofs import roofs
from bloom import bloom
from facade import awnings,pane
root=P(__file__).resolve().parents[2]
assets=root/'dist/assets'
source=root/'engine/src'
console=root/'tools/console'
def part(s,a,b):
 start=s.index(a)
 return s[start:s.index(b,start)]
def digest(s):return sha256(s.encode()).hexdigest()
def check(name,src,tmp):
 assert digest(src)[:12] in name,(name,digest(src))
 out=tmp/name
 out.write_text(src)
 subprocess.run(['node','--check',out],check=True)
 assert out.read_bytes()==(assets/name).read_bytes(),name
 print(name,digest(src))
game,lab,worker=json.loads((console/'active.json').read_text())
w0='district-worker-Duxa0Z-x.js'
deck=part((source/'quay.js').read_text(),'// At the west end','\nexport function shorePaving')
n=(source/'native-surface.js').read_text()
crossing=part(n,'  }else if(k==19&&id== -12){','\n  }else if(k==19&&id<0){')
bars=part(n,'    if(id== -50){','    if((wallId>=7')
stone='      color*=.691+.461*stone;'
extension=part(n,stone,'\n      }')+'\n      }'
rail='    if(id== -50&&fwidth(uv.x)<.4&&uv.y>.055&&uv.y<.945&&abs(fract(uv.x)-.5)>.15+.26*fwidth(uv.x)){discard;return vec4f(0.);}'
with TemporaryDirectory() as temp:
 tmp=P(temp)
 check(worker,roofs(awnings((assets/w0).read_text())),tmp)
 for kind,prefix,name in [('release','index',game),('lab','lab',lab)]:
  subprocess.run(['node',root/'tools/runtime/adapter/build.mjs',root/'dist',tmp,kind],check=True,env=dict(os.environ,MADISON_BRANCH_CULL='0'))
  file,=(tmp/'assets').glob(prefix+'-*.js')
  js=pane(awnings(file.read_text()))
  bridge='((b,w,west,waterline,seats,stepRun,deckLevel)=>{\n'+deck+'\nwestReturn(b,w)\n})(r,t,Pr,dr,wr,Tr,Er)'
  js=one(js,'uT(r,t,Pr.edge,dr(Pr.edge),9)',bridge)
  key='  }else if(k==19&&id<0){'
  js=one(js,key,crossing+'\n'+key)
  js=one(js,rail+'\n',bars)
  js=one(js,stone,extension)
  js=roofs(one(js,w0,worker))
  if kind=='release':
   js=one(js,'uCe=`v21`','uCe=`v22 rc`')
   hook='O(l$,AQ,i$),y(l$,AQ,i$)'
   js=one(js,hook,'AQ.querySelectorAll(".location .build-version").forEach(el=>el.textContent=l$.native?"v22 rc · WebGPU":"v22 rc · WebGL"),'+hook)
  else:
   js=one(js,'uCe=`v21 lab`','uCe=`v22 rc lab`')
   bench=(console/'lab-tools.js').read_text()
   for marker,src in [('__MADISON_POINTS__','survey-points.json'),('__CONSOLE_UI__','console-ui.html'),('__BENCH__','bench.js')]:
    bench=one(bench,marker,(console/src).read_text())
   js+='\n'+bench
  # Compile the same WGSL fragment entry as the source renderer. Keep
  # the lab's diagnostic return path after the coverage test.
  fragment=part((source/'native-shader.js').read_text(),'@fragment fn fragment(i:Vary,','\n}\n`')
  mask=part(fragment,'  if(obj.fade.x','  return result;')
  tail='  return surface(i,front);' if kind=='release' else '  let result=surface(i,front);'
  head=fragment.split('  // Evaluate the material')[0]
  patch=fragment if kind=='release' else fragment.removesuffix('  return result;').rstrip()
  js=one(js,head+mask+tail,patch)
  # Keep the canvas mask and lawn clearance shared with the source renderer.
  surface=(source/'ground.js').read_text()
  paint=part(surface,'function crossingPaint(','\n// Do not bake a pale border')
  js=one(js,'[[7],[3],[0,4,6,8],[1,2]]','[[5],[7],[3],[0,4,6,8],[1,2]]')
  js=one(js,'l(u,a,c===`Howard Temin Lakeshore Path`','if(i===5){l(u,a,gI[1],`butt`);continue}l(u,a,c===`Howard Temin Lakeshore Path`')
  js=one(js,':e===5&&o.length>2&&ci(o[0],o[1],o[o.length-2],o[o.length-1])>3.55&&l(o,r,ave,`butt`,[.46,.54]);',':void 0;if(r>=1)('+paint+')(a,s,l,ave);')
  clearance=part((source/'lawn-ground.js').read_text(),'  // East Campus Mall','  for(const area of w.paved')
  marker='l(c,n*.5+e,!1)}'
  js=one(js,marker,marker+'((X,Z,size,beds,add)=>{\n'+clearance+'})(t,n,r,c,l);')
  if kind=='lab':
   assert 'function M$(e){if(l$?.interior' in js
  kerb=part((source/'roadside.js').read_text(),'function babcockCourt(','function trace(')
  js=one(js,'if(!s.length)return null;let l=function(e,t,n){let r=t-aq*iq,i=n-aq*iq;sq.fill(5);',
         kerb+'const court=babcockCourt(e,n,r);if(!s.length&&!court)return null;let l=function(e,t,n){let r=t-aq*iq,i=n-aq*iq;sq.fill(5);if(court)courtField(court,sq,r,i,iq,oq);')
  lip=part(surface,'function clipCourtLip(','\nfunction splat(')
  key='for(let[t,n,r,,i]of s)e.includes(t)&&r!==4&&(t===1||t===2)&&l(i,n+.55,`#eb1500`);'
  js=one(js,key,'const clipped=e[0]===1&&('+lip+')(a,o,t,n);'+key+'if(clipped)a.restore();')
  check(name,bloom(js),tmp)
