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
def grade_windows(s):
 # Share the slope calculation and material layout across engine and all V22 entries.
 code=(P(__file__).resolve().parents[2]/'engine/src/slope-windows.js').read_text().replace('export function ','function ')
 band,=re.findall(r'&&m>5\.31\?([\w$]+)\(e,n,r,',s)
 k='function '+band+'(e,t,n,r,i,a,o,s,c){e.quad('
 s=one(s,k,code+'\n'+k)
 k='if(b||m<2.22||a.length>96&&m<3.2||i===37751417'
 foot,=re.findall(r'D-([\w$]+)>4\.1&&m>5\.31',s)
 s=one(s,k,'const gradeWorld=slopeSurvey(i)?n:null,gradeFar=gradeWorld&&O&&a.length>96,gradeCompact=gradeFar&&D-'+foot+'<=4.1;'+k.replace('if(b||','if(gradeFar&&m<4.62||b||'))
 panel,=re.findall(r'([\w$]+\('+foot+r',D,[\w$]+,9,3\.15\))',s)
 s=one(s,panel,'gradeCompact?null:'+panel)
 # The anchor points n and r shadow the world and LOD inside this block.
 for pattern in [r'[\w$]+,D,[\w$]+\([\w$]+,\.76\),100\+_\*4,t,Math.max\(1,Math.round\(\(D-[\w$]+\)/3\.89\)\)',r'D,[\w$]+,[\w$]+,c,t,w']:
  args,=re.findall(re.escape(band)+r'\(e,n,r,('+pattern+r')\)',s)
  k=band+'(e,n,r,'+args+')'
  tail=',0,null,null,gradeCompact?'+foot+':D' if args.startswith('D,') else ''
  s=one(s,k,'(gradeWorld?slopeWindowBand(e,gradeWorld,n,r,'+args+tail+'):'+k+')')
 reveal,top,tint,rows=re.findall(r'([\w$]+)\(e,l,d,Math.atan2\(g,h\),m,D,([\w$]+),([\w$]+),_,v===3\?0:v,t,w,(Math.min\(w,Math.max\(n,[\w$]+&&\(j\|\|b\|\|m>17\)\?2:1\)\)),O\|\|b\)',s)[0]
 k=reveal+'(e,l,d,Math.atan2(g,h),m,D,'+top+','+tint+',_,v===3?0:v,t,w,'+rows+',O||b)'
 s=one(s,k,'gradeWorld?slopeWindowBand(e,gradeWorld,[l,d],[f,p],D,'+top+','+tint+',c,t,w,'+rows+',O||b,'+reveal+'):'+k)
 # Casa Blanca uses the explicit street kit. Use its mid-distance ground
 # floor at LOD2 to keep the remaining openings in the same bays.
 k='e.at(s.x,o,s.z,s.angle);let g='
 s=one(s,k,'const gradeCasa=t[0]===366245391;'+k)
 s=one(s,'(e,s,n,v,o,u,l,t?p[0]:0,t?c-p[1]:c)','(e,s,gradeCasa&&!t?{...n,grade:g}:n,v,o,u,l,t?p[0]:0,t?c-p[1]:c)')
 s=one(s,'d=e.buildingLod===2,f=n.n||','d=e.buildingLod===2&&!n.grade,f=n.n||')
 s=one(s,'i===0&&n.solid||s<a)continue','i===0&&n.solid||s<a||buriedSill(n.grade,h,y,s))continue')
 return one(s,'i===0&&n.solid||s<a)){','i===0&&n.solid||s<a||buriedSill(n.grade,u,m,s))){')
def ground(s):
 s=grade_windows(homes(s))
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
