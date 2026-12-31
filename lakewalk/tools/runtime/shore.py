"""Carry the west shore mesh into both entry points and the lake worker."""
from pathlib import Path as P
import re
from ground import one

def shore(js):
 src=P(__file__).resolve().parents[2]/'engine/src'
 horizon=(src/'horizon.js').read_text()
 helper=horizon[horizon.index('function westBank('):horizon.index('export function horizonGeometry(')]
 dem,=re.findall(r'Math.min\(5,([\w$]+)\(i,s,c\)\*\.46\)',js)
 start=js.index('4937);')
 end=js.index('984)),i=t.geometry()',start)
 k='(t,e,n);let r='
 js=js[:start]+one(js[start:end],k,'(t,e,n);\n'+helper+'westBank(t,e,'+dem+');let r=')+js[end:]
 if 'r.woods?5:r.rider?7' in js:
  shader=(src/'native-surface.js').read_text()
  clause=next(line.strip() for line in shader.splitlines() if '}else if(k==5&&(point.y<0.' in line)
  js=one(js,'}else if(a===7){s=r.steering','}else if(a===5){s=r.bounds.value.x}else if(a===7){s=r.steering')
  js=one(js,'}else if(k==5&&(point.y<0.||length(delta.xz)<select(830.,1050.,id>2))){discard;return vec4f(0.);}',clause)
 else:
  assert '830.,1050.' not in js
 return js
