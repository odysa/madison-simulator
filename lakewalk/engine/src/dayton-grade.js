import {closest,inPolygon} from './geo.js';

// The 2 m survey follows the DoubleTree roof down to the north sidewalk
// on W Dayton. Repair the shared centimetre raster before any meshes or
// collision samples are built. Coarse terrain also samples inside the hotel.
export function gradeDayton(w){
  const [ox,oz,ex,ez]=w.bounds;
  const x0=434,z0=560,x1=494,z1=678;
  if(ox>x0||oz>z0||ex<x1||ez<z1)return;
  const hotel=w.buildingsGrid.get(460,668).find(b=>b[0]===-8191213);
  if(!hotel)return;

  // Keep a fixed border of clean survey samples. Two contaminated rows
  // extend past the south wall. Leave the carriageway and other lots alone.
  const cols=(x1-x0)/2+1,rows=(z1-z0)/2+1;
  const field=new Float32Array(cols*rows),repair=[];
  const origin=((z0-oz)*w.cols+x0-ox)/2;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i,x=x0+i*2,z=z0+j*2;
    field[k]=w.elevation[origin+j*w.cols+i];
    if(!i||!j||i===cols-1||j===rows-1)continue;
    if(!inPolygon(hotel[6],x,z)&&closest(hotel[6][0],x,z,true).dist>3.8)continue;
    if(w.buildingsGrid.get(x,z).some(b=>b!==hotel&&inPolygon(b[6],x,z)))continue;
    repair.push(k)
  }

  // Harmonic interpolation from the surrounding grade. Relax locally, in
  // floating point, then round once. Never raise an existing low point.
  for(let pass=0;pass<96;pass++){
    let change=0;
    for(const k of repair){
      const mean=(field[k-1]+field[k+1]+field[k-cols]+field[k+cols])*.25;
      const delta=mean-field[k];
      field[k]+=1.72*delta;
      change=Math.max(change,Math.abs(delta))
    }
    if(change<.01)break
  }
  for(const k of repair){
    const at=origin+Math.floor(k/cols)*w.cols+k%cols;
    w.elevation[at]=Math.min(w.elevation[at],Math.round(field[k]))
  }
}
