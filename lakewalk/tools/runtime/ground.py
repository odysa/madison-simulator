from pathlib import Path as P
import re
def one(s,a,b):
 assert s.count(a)==1,(a,s.count(a))
 return s.replace(a,b)
trees="""for(const [x,z,height,X,Z] of [[-1223,405,11.8,-1222.1,408.8],[-1128,1009,10.2,-1128,1008]]){
      const t=this.trees.find(t=>t[0]===x&&t[1]===z&&t[2]===height&&!t[3]);
      if(t){t[0]=X;t[1]=Z}
    }"""
def homes(s):
 # Use the exact movement methods in both entries and the district worker.
 geo=(P(__file__).resolve().parents[2]/'engine/src/geo.js').read_text()
 helpers=geo[geo.index('  chamberlainFloor('):geo.index('  floor(x,z){')]
 floor='floor(e,t){let n=this.altitude(e,t);'
 collide='collide(e,t,n=.26){'
 s=one(s,floor,helpers+floor+'if(e>=-3024.55&&e<=-3017.15&&t>=718.595&&t<=721)return this.chamberlainFloor(e,t,n);')
 s=one(s,collide,collide+'if(e>=-3025-n&&e<=-3017+n&&t>=719-n&&t<=721+n&&this.chamberlainWall(e,t,n))return `wall`;')
 # 't' is shadowed by the outline inside the roof branch. Use it as
 # the building only after leaving that block.
 crown='e.flat([i],o,b,13,4)}'
 return one(s,crown,crown+'if(t[0]===439630183&&!v&&!_){e.at(d.x,0,d.z,d.angle);e.box(d.w*.17,a+x*.62+.77,d.d*.2,.72,2.46,.72,0x8a5a49,-54,0,true)}')
def ground(s):
 s=homes(s)
 s=one(s,'_=d.fill>.7,v=u===','_=d.fill>.7&&r!==439630183,v=u===')
 rail,shade=re.findall(r'([\w$]+)\(e,d,t\?f:S,n\+\.02,c-\.08,0,`picket`,([\w$]+)\)',s)[0]
 s=one(s,'function '+rail+'(e,t,n,r,i,a,o,s){','function '+rail+'(e,t,n,r,i,a,o,s,right=n){')
 s=one(s,'u([n,i],[n,a],i-a)','u([right,i],[right,a],i-a)')
 s=one(s,'t?f:S,n+.02,c-.08,0,`picket`,'+shade+')','t?f:S,n+.02,c-.08,0,`picket`,'+shade+',f)')
 s=one(s,'(n+h)/2-.2,c/2,l,t?.22:n-h+.4,c,','(n+h)/2-.2,(c-.018)/2,l,t?.22:n-h+.4,c+.018,')
 s=one(s,'n+v/2,c-.1,.15,v,.15,','n+v/2-.006,c-.1,.15,v+.012,.15,')
 s=one(s,'(g-h)/C+.1,.29,0xa8a397','(g-h)/C+.1,t===C-1?.28:.29,0xa8a397')
 s=one(s,'e.panel(i+a*.479,n+1.16,r+.047,.018,2.32,1315858)','a>0&&e.panel(i+.481,n+1.16,r+.053,.022,2.32,1315858)')
 k='r&&(r[0]=168.8,r[1]=112),yield,'
 s=one(s,k,'r&&(r[0]=168.8,r[1]=112);'+trees+'yield,')
 fn,=re.findall(r'type===`deck`\)([\w$]+)\(e,s,n,Math.max\(p,v-\.6\),o\)',s)
 s=one(s,fn+'(e,s,n,Math.max(p,v-.6),o)',fn+'(e,s,n,Math.max(p,v-.6),o,t?p:Math.min(p,...Array.from({length:Math.ceil(c)+1},(_,j)=>g(Math.min(j,c),0)-.3)))')
 s=one(s,'function '+fn+'(e,t,n,r,i){','function '+fn+'(e,t,n,r,i,footing){')
 return one(s,'(e,0,s,n,i,u,l),','(e,0,s,t?n:Math.min(n,footing),i,u,l),')
