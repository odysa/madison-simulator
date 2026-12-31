"""Keep the distributed game, lab and district worker on one Camp Randall rim."""
from pathlib import Path
import re


def _once(js, old, new):
    if js.count(old) != 1:
        raise ValueError(('stadium', old, js.count(old)))
    return js.replace(old, new)


def stadium(js):
    if 'setStadium(' in js:
        raise ValueError('stadium already patched')
    src = Path(__file__).resolve().parents[2] / 'engine' / 'src'
    geo = (src / 'geo.js').read_text()
    methods = geo[geo.index('  setStadium(field){'):geo.index('  collide(x,z,r=.26){')]
    # The worker renames the two polygon utilities differently.
    (polygon, closest), = re.findall(
        r'if\(r\.rings\)\{if\(([\w$]+)\(r\.rings,e,t\)\)return r\.type;'
        r'for\(let i of r\.rings\)if\(([\w$]+)\(i,e,t,!0\)\.dist<n\)', js)
    methods = methods.replace('inPolygon(', polygon+'(').replace('closest(', closest+'(')
    anchor = 'this.solid.extent({type:`building`,rings:e.groundRings??'
    js = _once(js, anchor, 'e[0]===-21128419&&e[6][1]&&this.setStadium(e[6][1]),'+anchor)
    anchor = 'collide(e,t,n=.26){'
    js = _once(js, anchor, methods+anchor+'if(this.stadiumWall(e,t,n))return `building`;')
    seat = 'e.quad(a(r,1),a(i,1),a(i,0),a(r,0),n%3?0xa04b45:0xb3574f)'
    model = (src / 'landmark-stadium.js').read_text()
    face = model[model.index('    const u=p(a,0),v=p(b,0);'):model.index('    if(lod===0)m.quad(p(a,1)')]
    js = _once(js, seat, seat+',((m,p,a,b)=>{'+face+'})(e,a,r,i)')
    if 'this.sail.tick(' in js:
        anchor = 'for(let t=.38;t<11;t+=.36)'
        js = _once(js, anchor, 'for(let t=.38,reach=n.stadiumWall(i,a)?18:11;t<reach;t+=.36)')
        anchor = 'return this.sail.tick(e);'
        js = _once(js, anchor, anchor+'if(!this.inside&&this.state.mode!==`kayak`&&this.world.stadiumWall(this.state.x,this.state.z,this.state.mode===`recumbent`?.33:this.state.mode===`bike`?.302:.219))this.relocate(this.state);')
    return js
