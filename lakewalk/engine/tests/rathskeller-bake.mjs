/**
 * Optional offline diffuse-light and reflection bake. The committed WebPs
 * are used directly at run time. Regenerate with a C++17 compiler, Embree 4
 * headers and library, OpenMP, and ImageMagick (see docs/rathskeller.md).
 *
 * node tests/rathskeller-bake.mjs --write
 */
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {roomModel} from '../src/rathskeller-room.js';

export function serialize(m){
  const faces=m.pages.reduce((a,p)=>a+p.faces.length/5,0);
  const out=new Float32Array(4+m.lamps.length*11+faces*31);
  out.set([...m.size,faces,m.lamps.length]);
  let t=4;
  for(const light of m.lamps){out.set(light,t);t+=11}
  for(const p of m.pages)for(let j=0;j<p.faces.length;j+=5){
    const k=p.faces[j],count=p.faces[j+1],xy=p.faces[j+2],wh=p.faces[j+3];
    for(let i=0;i<4;i++){
      const q=3*(k+Math.min(i,count-1));
      for(let n=0;n<3;n++)out[t++]=p.xyz[q+n]
    }
    for(let i=0;i<4;i++){
      const q=3*(k+Math.min(i,count-1));
      for(let n=0;n<3;n++)out[t++]=p.norm[q+n]/127
    }
    const k4=4*k;
    out[t++]=(p.finish[k4]<<16)|(p.finish[k4+1]<<8)|p.finish[k4+2];
    out[t++]=p.finish[k4+3];
    out[t++]=xy>>>16;out[t++]=xy&65535;
    out[t++]=wh>>>16;out[t++]=wh&65535;out[t++]=p.faces[j+4]
  }
  if(t!==out.length)throw Error('Unexpected interior vertex count');
  return new Uint8Array(out.buffer)
}

export const cpp=String.raw`
#include <embree4/rtcore.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <omp.h>

using namespace std;
constexpr float PI=3.14159265359f,TAU=2*PI;
float sat(float x){return min(1.f,max(0.f,x));}
float sq(float x){return x*x;}
float roundoff(float a){return a-floorf(a);}
struct V{
  float x,y,z;
  V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
  V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
  V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  V &operator+=(V v){return *this=*this+v;}
  float dot(V v)const{return x*v.x+y*v.y+z*v.z;}
  V cross(V v)const{return {y*v.z-z*v.y,z*v.x-x*v.z,x*v.y-y*v.x};}
  float sqr()const{return dot(*this);}
  V normalized()const{return *this*(1.f/sqrtf(sqr()+1.e-16f));}
  float peak()const{return max({x,y,z});}
  float y709()const{return x*.23f+y*.7f+z*.07f;}
};
struct Light{
  V p;float energy,kelvin,radius,kind,range;V dir;
};
struct Face{
  V p[4],n[4];
  float color,kind,left,top,width,height,flip;
  bool luminous()const{return kind>=23&&kind<=27;}
  bool window()const{return kind==21;}
  float u(int x,int y)const{return flip?(height?y/height:.5f):(width?x/width:.5f);}
  float v(int x,int y)const{return flip?(width?x/width:.5f):(height?y/height:.5f);}
  V interpolate(const V *v,float s,float t)const{
    return s>t?v[0]*(1-s)+v[1]*(s-t)+v[2]*t:v[0]*(1-t)+v[2]*s+v[3]*(t-s);
  }
};
static_assert(sizeof(Face)==31*4 && sizeof(Light)==11*4,"Packed inputs required");
struct Tr{unsigned x,y,z;};
struct Hit{float t,s,q;int id;};
int width,height,samples;
RTCScene scene;
vector<Face> faces;
vector<Light> lamps;
vector<V> tint,hue;
vector<V> direct,scatter,total,sunlight;
#ifdef INN_CONTACT
vector<float> contact;
#endif
const V neutral={1,1,1};
V lumens(int packed,float gamma){
  return {powf((packed>>16)/255.f,gamma),powf(((packed>>8)&255)/255.f,gamma),powf((packed&255)/255.f,gamma)};
}
int indexAt(const Face &f,int x,int y){return (int(f.top)+y)*width+int(f.left)+x;}
uint32_t scramble(uint32_t v){
  v^=v>>16;v*=0x7feb352d;v^=v>>15;v*=0x846ca68b;v^=v>>16;return v;
}
float shift(uint32_t v){return (scramble(v)>>8)*(1.f/16777216.f);}

// A single mesh for shadow rays and one for the emissive fixture parts.
// A triangulated quad always occupies two consecutive primitive IDs.
void prepare(){
  RTCDevice dev=rtcNewDevice("threads=1");
  scene=rtcNewScene(dev);
  for(int k=0;k<2;k++){
    auto g=rtcNewGeometry(dev,RTC_GEOMETRY_TYPE_TRIANGLE);
    const int n=faces.size();
    V *p=(V*)rtcSetNewGeometryBuffer(g,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,sizeof(V),4*n);
    Tr *tri=(Tr*)rtcSetNewGeometryBuffer(g,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,sizeof(Tr),2*n);
    for(unsigned i=0;i<faces.size();i++){
      const Face &f=faces[i];unsigned a=4*i;
      for(unsigned j=0;j<4;j++)p[a+j]=f.p[j];
      if(int(f.luminous())==k){
        tri[2*i]={a,a+1,a+2};tri[2*i+1]={a,a+2,a+3};
      }else tri[2*i]=tri[2*i+1]={a,a,a};
    }
    rtcSetGeometryMask(g,1u<<k);
    rtcCommitGeometry(g);rtcAttachGeometry(scene,g);rtcReleaseGeometry(g);
  }
  rtcCommitScene(scene);
  if(rtcGetDeviceError(dev)!=RTC_ERROR_NONE)exit(3);
  rtcReleaseDevice(dev);
}

Hit cast(V p,V d,unsigned mask=1){
  RTCRayHit r;
  r.ray={p.x,p.y,p.z,.001f,d.x,d.y,d.z,0.f,140.f,mask,0,0};
  r.hit.geomID=RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(scene,&r);
  if(r.hit.geomID==RTC_INVALID_GEOMETRY_ID)return {140.f,0.f,0.f,-1};
  const auto &s=r.hit;
  return s.primID%2?Hit{r.ray.tfar,s.u,s.u+s.v,int(s.primID/2)}
    :Hit{r.ray.tfar,s.u+s.v,s.v,int(s.primID/2)};
}
bool visible(V p,V d,float far){
  RTCRay r={p.x,p.y,p.z,.001f,d.x,d.y,d.z,0.f,far,1,0,0};
  rtcOccluded1(scene,&r);
  return r.tfar>0;
}

V lookup(const Hit &h,const vector<V> &field){
  const Face &f=faces[h.id];
  float s=f.flip?h.q:h.s,t=f.flip?h.s:h.q;
  const int x=min(int(f.width),int(s*f.width+.5f));
  const int y=min(int(f.height),int(t*f.height+.5f));
  return field[indexAt(f,x,y)];
}
V daylight(V dir){
  // A blue sky over a brighter terrace. Direct sun is added at run time.
  float sky=sat((dir.y+.25f)*1.56f);
  return V{3.41f,3.16f,2.71f}*(1-sky)+V{5.62f,7.28f,9.31f}*sky;
}
V emissive(int j){
  const auto k=faces[j].kind;
  return tint[j]*(k==23?10.f:k==24?2.35f:k==27?1.15f:3.95f);
}
// Follow a small solar disk through the actual casements. The 1.46 m
// eaves, central bay and south wall shade the west-facing gallery.
float solarHit(V p,V d){
  Hit hit=cast(p,d);
  if(hit.id<0||!faces[hit.id].window())return 0;
  V q=p+d*hit.t;
  if(q.x<14.f||q.z>-4.91f)return 0;
  if(q.y+1.463f*d.y/max(.2f,abs(d.x))>3.578f)return 0;
  if(d.x>0)return q.x>54.82f?1.f:0.f;
  if(q.x>14.51f)return 0;
  V u=q+d*(q.x/-d.x);
  if(u.z>-5.33f)return 0;
  if(u.z>-8.341f&&u.y<10.767f)return 0;
  if(u.z>-10.22f&&u.y<5.21f)return 0;
  if(u.z>-11.764f&&u.y<5.51f)return .38f;
  return 1;
}
void tangent(V n,V &x,V &y){
  V side=abs(n.y)<.928f?V{0.f,1.f,0.f}:V{1.f,0.f,0.f};
  x=n.cross(side).normalized();y=n.cross(x);
}

float solar(V p,V n,float bearing,float elevation,int seed){
  if(p.x<13.91f||p.z>-5.f)return 0;
  float a=bearing*PI/180.f-.016f,b=elevation*PI/180.f;
  V d={sinf(a)*cosf(b),sinf(b),-cosf(a)*cosf(b)};
  const float incidence=n.dot(d);
  if(incidence<.004f)return 0;
  if((d.x<0&&p.x>26.f)||(d.x>0&&p.x<48.f))return 0;
  V x,y;tangent(d,x,y);
  const float start=TAU*shift(seed+127134);
  int m=samples>=128?15:6;
  float sum=0;
  for(int i=0;i<m;i++){
    const float phi=start+i*2.39996323f;
    const float radius=.00911f*sqrtf((i+.5f)/m);
    sum+=solarHit(p,(d+(x*cosf(phi)+y*sinf(phi))*radius).normalized());
  }
  return sum/m*incidence;
}

V lit(V p,V n,const vector<int> &list,int seed){
  V radiance={0,0,0};
  for(int j:list){
    const auto &l=lamps[j];
    const V delta=l.p-p;
    float d2=delta.sqr();
    if(d2>=sq(l.range)||delta.dot(n)<-.013f)continue;
    float dist=sqrtf(d2+.0000001f);
    V u=delta*(1.f/dist);
    float incoming=sat(u.dot(n));
    if(l.kind>0){
      float spot=sat(-l.dir.dot(u));
      incoming*=l.kind==1?spot*spot:spot;
    }
    float energy=l.energy*incoming*sat((1-dist/l.range)*2.62f)/(d2+.071f+sq(l.radius));
    if(energy<.0023f)continue;
    // Finite-area sources. Give most of the shadow samples to nearby
    // bright sources and the floor, where leg contact matters most.
    int count=1;
    if(energy>.020f)count=samples>=56?4:2;
    if(energy>.087f)count=samples>=112?9:samples>=48?5:3;
    if(energy>.375f)count=samples>=112?14:samples>=48?8:4;
    V x,y;tangent(u,x,y);
    const float start=TAU*shift(seed+j*17791);
    int ok=0;
    if(dist<.044f)ok=count;
    else if(count==1)ok=visible(p,u,dist-.029f);
    else for(int i=0;i<count;i++){
      float f=sqrtf((i+.5f)/count)*l.radius;
      float a=i*2.39996323f+start;
      V aim=delta+(x*cosf(a)+y*sinf(a))*f;
      ok+=visible(p,aim,.969f);
    }
    radiance+=hue[j]*(energy*ok/count);
  }
  return radiance;
}

// A short bilateral pass along each material face. Do not blur across a
// mortar edge, a table leg, a dado or an adjacent UV island.
void soften(vector<V> &field,float strength){
  auto a=field;
  #pragma omp parallel for schedule(dynamic)
  for(int i=0;i<(int)faces.size();i++){
    const Face &f=faces[i];
    int w=f.width,h=f.height;
    if(w<3||h<2||f.window()||f.luminous())continue;
    for(int y=0;y<=h;y++)for(int x=0;x<=w;x++){
      int k=indexAt(f,x,y);
      float l=a[k].y709();
      V sum={0.f,0.f,0.f};float weight=0.f;
      for(int v=max(0,y-1);v<=min(h,y+1);v++)for(int u=max(0,x-1);u<=min(w,x+1);u++){
        auto b=a[indexAt(f,u,v)];
        float c=1.f/(1+sq((b.y709()-l)/(strength*(l+.291f))));
        c*=(u==x?1:.561f)*(v==y?1:.561f);
        sum+=b*c;weight+=c;
      }
      field[k]=sum*(1.f/weight);
    }
  }
}
void pass(int bounce){
  const double start=omp_get_wtime();
  const int n=bounce==2?max(6,samples/3):samples;
  auto &out=bounce==0?direct:bounce==1?scatter:total;
  out.assign(width*height,V{0,0,0});
  #ifdef INN_CONTACT
  if(bounce==1)contact.assign(width*height,1.f);
  #endif
  vector<V> hemisphere;
  for(int i=0;i<n;i++){
    const float r=(i+.5f)/n;
    const float a=i*2.39996323f;
    hemisphere.push_back(V{sqrtf(r)*cosf(a),sqrtf(r)*sinf(a),sqrtf(1-r)});
  }
  #pragma omp parallel for schedule(dynamic)
  for(int j=0;j<(int)faces.size();j++){
    const Face &f=faces[j];
    if(f.luminous()||f.window())continue;
    vector<int> candidates;
    if(!bounce){
      V u=f.interpolate(f.p,.5f,.5f);
      float r=0;
      for(const auto &p:f.p)r=max(r,(p-u).sqr());
      r=sqrtf(r);
      for(int i=0;i<(int)lamps.size();i++){
        const auto &l=lamps[i];
        if((l.p-u).sqr()<sq(r+l.range))candidates.push_back(i);
      }
    }
    for(int j=0;j<=int(f.height);j++)for(int i=0;i<=int(f.width);i++){
      const int k=indexAt(f,i,j);
      float u=f.u(i,j),v=f.v(i,j);
      float inU=.091f/max(1.f,f.flip?f.height:f.width),inV=.091f/max(1.f,f.flip?f.width:f.height);
      u=max(inU,min(1-inU,u));v=max(inV,min(1-inV,v));
      V normal=f.interpolate(f.n,u,v).normalized();
      V p=f.interpolate(f.p,u,v)+normal*.0041f;
      if(!bounce){
        out[k]=lit(p,normal,candidates,k);
        sunlight[k]={solar(p,normal,125,37,k),solar(p,normal,244,16,k),0.f};
        continue;
      }
      V x,y;tangent(normal,x,y);
      float az=shift(k+bounce*593)*TAU;
      V A=x*cosf(az)+y*sinf(az),B=normal.cross(A);
      V gathered={0,0,0};float openness=0,sky=0,nearby=0;
      for(const V &l:hemisphere){
        V ray=A*l.x+B*l.y+normal*l.z;
        Hit h=cast(p,ray);
        openness+=sat(h.t*2.97f);
        if(h.id<0)continue;
        #ifdef INN_CONTACT
        // Reuse the unfiltered sky and bounce rays. They resolve the
        // narrow shadow contacts at each chair foot, sill and handrail
        // that the low-frequency indirect denoiser otherwise softens.
        if(bounce==1&&!faces[h.id].window()){
          nearby+=.61f*sat(1.f-2.57f*h.t)+.39f*sat(1.f-.836f*h.t);
        }
        #endif
        if(faces[h.id].window()){
          if(bounce==1){
            V incoming=daylight(ray)*(p.x<11.f?1.46f:1.f);
            gathered+=incoming;
            sky+=incoming.y709();
          }
        }else{
          auto v=lookup(h,bounce==1?direct:scatter);
          // Limit rare fireflies when a reflected sample strikes a tiny,
          // bright patch immediately around a wall-mounted light.
          gathered+=v*tint[h.id]*min(1.f,4.81f/(v.peak()+.0001f));
        }
      }
      auto gi=gathered*(1.f/n);
      #ifdef INN_CONTACT
      if(bounce==1){
        float weight=(f.kind==4||f.kind==31)?1.57f:1.012f;
        contact[k]=.269f+.731f*sq(sat(1.f-weight*nearby/n));
      }
      #endif
      if(bounce==1)sunlight[k].z=sat(sky/(n*5.74f));
      if(bounce==1)gi+=V{.115f,.095f,.082f}*((.16f+.84f*openness/n));
      out[k]=gi;
    }
  }
  soften(out,bounce==0?.305f:1.215f);
  if(bounce==1)soften(sunlight,.594f);
  if(bounce==1)soften(out,1.167f);
  if(bounce==2)soften(out,1.385f);
  fprintf(stderr,"Pass %d in %.1fs\n",bounce,omp_get_wtime()-start);
}
`;


export const preview=String.raw`
void triplet(FILE *fp,V value,float scale){
  for(float v:{value.x,value.y,value.z}){
    auto b=static_cast<uint8_t>(sqrtf(sat(v*scale))*255+.5f);
    putc(b,fp);
  }
}
V trace(V p,V d){
  Hit h=cast(p,d,3);
  if(h.id<0)return {.032f,.026f,.024f};
  if(faces[h.id].window())return daylight(d);
  if(faces[h.id].luminous())return emissive(h.id);
  return lookup(h,total)*tint[h.id];
}
void output(){
  for(int i=0;i<width*height;i++){
    total[i]=direct[i]+scatter[i]+total[i]*1.17f;
    #ifdef INN_CONTACT
    total[i]=total[i]*contact[i];
    #endif
  }
  auto dst=fopen("sun.rgb","wb");
  for(auto v:sunlight)triplet(dst,v,1.f);
  fclose(dst);
  dst=fopen("diffuse.rgb","wb");
  for(auto v:total)triplet(dst,v,1.f/6.5f);
  fclose(dst);
  const V probes[]={{0.f,1.52f,7.17f},{-13.261f,1.54f,7.352f},{34.642f,1.52f,-20.498f},
    {0.f,1.66f,-5.142f},{11.405f,1.54f,7.321f},{18.959f,1.54f,-9.923f}};
  dst=fopen("probes.rgb","wb");
  for(int v=0;v<512;v++){
    const float b=PI*((v%256+.5f)/256-.5f);
    for(int u=0;u<1536;u++){
      const float a=TAU*((u%512+.5f)/512-.5f);
      const V d={sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};
      const V p=probes[(v/256)*3+u/512];
      triplet(dst,trace(p,d),.125f);
    }
  }
  fclose(dst);
}
void inspect(){
  // A diffuse-only pinhole view for CPU diagnostics, including an
  // approximation to the vantage in UW's photograph of the empty hall.
  const float views[][6]={
    {7.21,1.65,-2.18,213,2,73},{-6.96,1.236,9.165,57.4,-.93,84.1},
    {0,1.658,10.914,0,3,72},{-.27,1.654,5.563,165,1,71},
    {-11.437,1.66,5.192,230,-2,74},{-13.718,1.643,6.291,2,-4,72},
    {12.08,1.661,10.856,48,-1,73},{5.896,1.65,10.422,173,-8,73},
    {20.162,1.65,-21.658,98,-5,73},{22.792,1.615,-13.519,300,-3,73},
    {27.176,1.668,-24.31,157,0,73},{36.523,1.639,-20.341,177,1,64}
  };
  int idx=0;
  for(auto &s:views){
    V p={s[0],s[1],s[2]};
    const float a=s[3]*PI/180,b=s[4]*PI/180,scale=tanf(s[5]*PI/360)/192;
    const V forward={sinf(a)*cosf(b),sinf(b),-cosf(a)*cosf(b)};
    const V side={cosf(a),0,sinf(a)};
    const V up=side.cross(forward);
    char label[80];snprintf(label,sizeof(label),"lens-%02d.ppm",idx++);
    auto file=fopen(label,"wb");
    fprintf(file,"P6\n640 384\n255\n");
    for(int v=0;v<384;v++)for(int u=0;u<640;u++){
      V d=(forward+side*((u-319.5f)*scale)+up*((191.5f-v)*scale)).normalized();
      V color=trace(p,d);
      auto display=[](float c){return c<.675f?c:.675f+.325f*(1-expf(-3.077f*(c-.675f)));};
      triplet(file,{display(color.x),display(color.y),display(color.z)},1.f);
    }
    fclose(file);
  }
}
int main(int argc,char **argv){
  if(argc<2)return 1;
  samples=max(4,atoi(argv[1]));
  auto in=fopen("scene.f32","rb");
  if(!in)return 2;
  float header[4];
  if(fread(header,16,1,in)!=1)return 3;
  width=header[0];height=header[1];
  faces.resize(header[2]);lamps.resize(header[3]);
  if(fread(lamps.data(),sizeof(Light),lamps.size(),in)!=lamps.size())return 4;
  if(fread(faces.data(),sizeof(Face),faces.size(),in)!=faces.size())return 5;
  fclose(in);
  fprintf(stderr,"Baking %d x %d, %zu faces, %zu lights, %d samples\n",width,height,faces.size(),lamps.size(),samples);
  for(const Face &f:faces)tint.push_back(lumens(int(f.color),2.08f));
  for(const Light &l:lamps)hue.push_back(lumens(int(l.kelvin),1.15f));
  prepare();
  sunlight.assign(width*height,V{0,0,0});
  for(int i=0;i<=2;i++)pass(i);
  output();
  if(argc>2)inspect();
  rtcReleaseScene(scene);
  return 0;
}
`;

export function bake({folder,samples=256,inspect=false,write=false,include}){
  const {env}=process;
  const work=resolve(folder);
  mkdirSync(work,{recursive:true});
  const cmd=(command,args)=>execFileSync(command,args,{cwd:work,stdio:'inherit',
    env:{...env,OMP_NUM_THREADS:env.OMP_NUM_THREADS||'1',MAGICK_THREAD_LIMIT:'1'}});
  const m=roomModel(true);
  writeFileSync(join(work,'scene.f32'),serialize(m));
  writeFileSync(join(work,'light.cpp'),'#define INN_CONTACT\n'+cpp+preview);
  cmd(env.CXX||'c++',['-O3','-march=native','-fopenmp','-std=c++17',...(include?['-I'+resolve(include)]:[]),
    'light.cpp',env.EMBREE_LIBRARY||'-lembree4','-o','bake']);
  cmd(join(work,'bake'),[String(samples),...(inspect?['inspect']:[])]);
  const magick=env.MAGICK||'magick';
  const encode=(key,name,size,quality)=>{
    cmd(magick,['-size',size,'-depth','8','rgb:'+key+'.rgb','-strip','-quality',String(quality),name]);
    if(write)writeFileSync(resolve('public/inside',name),readFileSync(join(work,name)))
  };
  encode('diffuse','rath-light.webp',m.size.join('x'),96);
  encode('sun','rath-sun.webp',m.size.join('x'),95);
  encode('probes','rath-probes.webp','1536x512',91);
  console.log('Indoor light probes baked at',work)
}

if(resolve(process.argv[1]||'.')===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--write')||process.argv.includes('--inspect')){
    const folder=process.env.RATH_OUT||mkdtempSync('/tmp/mendota-rath-');
    if(process.argv.includes('--write'))mkdirSync('public/inside',{recursive:true});
    bake({folder,samples:Number(process.env.SAMPLES||256),include:process.env.EMBREE_INCLUDE,
      inspect:process.argv.includes('--inspect'),write:process.argv.includes('--write')})
  }else console.log('Use --write to regenerate the interior light textures.')
}
