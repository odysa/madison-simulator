def once(s,k,v):
 if s.count(k)!=1:raise ValueError(k)
 return s.replace(k,v)
def awnings(js):
 # The actual polygon edge is traversed from node s to the preceding node.
 marker='len:d,ring:n,index:s/2,party:'
 js=once(js,marker,'''len:d,ring:n,index:s/2,canopyEnd:n===0&&e[0]===415152479&&s===22?0:n===0&&e[0]===415152480&&s===2?(199.55-u)/p:void 0,party:''')
 js=once(js,'h=n.shops||[{}],g=n.band','canopyEnd=t.canopyEnd??l,h=n.shops||[{}],g=n.band')
 js=once(js,'y=h[(t+(n.first||0))%h.length],b=Math.min(1.4,a(f))','canopyRight=Math.min(l,canopyEnd),store=h[(t+(n.first||0))%h.length],y=canopyRight<l&&store.awning&&canopyRight-r<=1.4?{...store,awning:null}:store,b=Math.min(1.4,a(f))')
 js=once(js,'y.awning&&l-r>1.4&&','y.awning&&canopyRight-r>1.4&&')
 return once(js,'(e,r+.03,l-.03,x+.06,y.awning,A,y.ink)','(e,r+.03,canopyRight-.03,x+.06,y.awning,A,y.ink)')
def pane(js):
 js=once(js,'  var window=0.;','  var window=0.;\n  var facadeInsert=false;')
 js=once(js,'if(pane.a>=0.){window=pane.a;color=pane.rgb;map=-1;}','if(pane.a>=0.){facadeInsert=true;window=pane.a;color=pane.rgb;map=-1;}')
 return once(js,'  let up=saturate(n.y);','''  // Resolve after derivatives. The adjacent mortar keeps its original gradient.
  if(facadeInsert){n=geom;rough=.81;occlusion=1.;reliefHeight=0.;}
  let up=saturate(n.y);''')
