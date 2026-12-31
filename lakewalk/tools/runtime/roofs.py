import re
from ground import ground, one
def roofs(js):
 pat=r'([a-zA-Z0-9_$]+)\(e,\(m\+h\)/2,0,n\*-3\.415,h-m-\.364,7\.824,2\.976,r,13,\.894\)'
 m,=list(re.finditer(pat,js))
 body="""{const mid=(m+h)/2;let depth=0;for(let j=0,k=f.length-1;j<f.length;k=j++){
 if((f[j]<mid)!==(f[k]<mid)){
 const at=p[j]+(mid-f[j])*(p[k]-p[j])/(f[k]-f[j]);
 depth=Math.max(depth,-at);
 }}
 const fit=!t&&depth>=6&&depth<=11;
 HIP(e,mid,0,fit?-depth/2:-3.415,h-m-.364,fit?depth+.76:7.824,2.976,r,13,.894)}""".replace('HIP(',m.group(1)+'(')
 assert 'if(n){let t=_>4,n=t?1:-1;' in js and 'g=Math.min(...p),_=Math.max(...p)' in js
 return ground(one(js,m.group(),body))
