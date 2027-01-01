import {ecbFloor,ecbWall} from './ecb-site.js';
import {warfFloor,warfWall} from './warf-site.js';
import {loftsFloor} from './art-lofts-site.js';
import {emergencyFloor} from './veterinary-site.js';
// Local datums shared by campus landmarks and their approach stairs.
// Keep movement smooth across treads, especially in bicycle mode.
import {unionBase,unionAxis,frontFloor,frontWall,pyleFloor,pyleWall} from './portico-floor.js';
import {serviceFloor} from './rennebohm-site.js';
import {stockFloor,stockWall} from './stock-steps.js';
import {dairyFloor,dairyWall} from './babcock-steps.js';
import {farmApproach,farmRail,lathropApproach,lathropRail,plazaFloor} from './district-climbs.js';
import {labSlab,labRailing} from './district-arcade.js';
import {eastLabFloor} from './deluca-east.js';
import {delucaFloor} from './deluca-site.js';
import {medicalFloor} from './medical-center-site.js';
import {plazaSteps} from './union-court.js';
import {galleryFloor} from './union-plaza.js';
import {wendtFloor} from './wendt-site.js';
import {watersFloor} from './district-waters-site.js';
import {lutherFloor,lutherWall} from './luther-site.js';
import {libraryFloor,libraryWall} from './library-steps.js';
import {alumniFloor} from './alumni-steps.js';
import {welcomeFloor,welcomeBlocked} from './alumni-park-site.js';
import {musicFloor,musicWall} from './hamel-walks.js';
import {bowenFloor} from './street-luckys-site.js';
import {hallFloor,hallWall,summitSteps,societySteps} from './hall-steps.js';
export {unionBase};
const bc=Math.cos(-1.423),bs=Math.sin(-1.423);
// Survey cells are larger than the curved retaining wall and average
// the upper lawn into the brick forecourt. Recover the lower terrace
// inside the seat, with the change in grade concealed behind its back.
export function summitGrade(x,z,ground){
  const u=Math.abs((x+300.52)*bc+(z-186.88)*bs);
  const v=(z-186.88)*bc-(x+300.52)*bs;
  if(u>7.96||v< -5.99||v>3.49)return ground;
  const curve=Math.hypot(u,v-.528)-4.716;
  const cheeks=Math.max(u-6.473,-v-1.323);
  const edge=Math.max(Math.min(curve,cheeks),v-1.869);
  const t=Math.max(0,Math.min(1,edge*.932));
  return ground+(Math.min(31.239,ground)-ground)*(1-t*t*(3-2*t))
}
function summitWall(x,z,r){
  const u=Math.abs((x+317.33)*bc+(z-184.48)*bs);
  const d=(z-184.48)*bc-(x+317.33)*bs;
  if(Math.abs(u-1.767)<r+.049&&d>1.021-r&&d<3.898+r)return true;
  if(Math.abs(u-7.073)<r+.157&&d>.855-r&&d<4.023+r)return true;
  if(Math.abs(u-5.491)<r+.225&&Math.abs(d-.656)<r+.201)return true;
  const U=Math.abs((x+300.52)*bc+(z-186.88)*bs);
  const v=(z-186.88)*bc-(x+300.52)*bs;
  if(U>6.331+r||v< -4.991-r||v>.08+r)return false;
  return U>3.483-r&&v> -3.841-r||Math.hypot(U,v-.528)>3.341-r
}
const C=Math.cos(unionBase.a),S=Math.sin(unionBase.a);
const whsA=-Math.PI*.5+.01547,cs=Math.cos(whsA),sn=Math.sin(whsA);
function societyFloor(x,z,ground){
  const u=Math.abs((x-27.926)*cs+(z-177.593)*sn);
  const v=(z-177.593)*cs-(x-27.926)*sn;
  if(v>=-.05&&(u<32.42&&v<6.077||u<9.183&&v<9.353))return Math.max(ground,5.763);
  return hallFloor(x,z,ground,societySteps)
}
function societyWall(x,z,r){
  const u=Math.abs((x-27.926)*cs+(z-177.593)*sn);
  const v=(z-177.593)*cs-(x-27.926)*sn;
  if(v<-.1)return false;
  if(u<5.821+r&&v<1.933+r)return true;
  if(v<.37+r&&u<32.487+r)return true;
  if(Math.abs(v-6.023)<.315+r&&u>9.03-r&&u<32.721+r)return true;
  if(Math.abs(u-9.124)<.304+r&&v>6.003-r&&v<9.397+r)return true;
  if(Math.abs(v-9.215)<.338+r&&u>6.139-r&&u<9.124+r)return true;
  if(Math.abs(v-10.127)<.067+r&&Math.abs(u-15.852)<.98+r)return true;
  return v>9.167-r&&v<14.203+r&&Math.min(Math.abs(u-2.083),Math.abs(u-5.923))<.066+r
}
export function unionFloor(x,z,ground){
  if(x> -1094&&x< -1084&&z>415&&z<426)return ecbFloor(x,z,ground);
  if(x> -2113&&x< -2090&&z>58&&z<86)return warfFloor(x,z,ground);
  if(z>1094&&z<1098&&x> -685&&x< -649)return bowenFloor(x,z,ground);
  if(x>332&&x<352&&z>864&&z<885)return loftsFloor(x,z,ground);
  if(x> -1726&&x< -1723&&z>65&&z<87)return emergencyFloor(x,z,ground);
  if(x> -721&&x< -694&&z>582&&z<592)return wendtFloor(x,z,ground);
  if(x> -678&&x< -655&&z>600&&z<623)return plazaSteps(x,z,ground);
  if(x> -704&&x< -669&&z>574&&z<586)return galleryFloor(x,z,ground);
  if(x> -289&&x< -274&&z>422&&z<427)return lutherFloor(x,z,ground);
  if(x>116&&x<124&&z>17&&z<24)return alumniFloor(x,z,ground);
  if(x>74&&x<84&&z>98&&z<108)return welcomeFloor(x,z,ground);
  if(x>110&&x<125&&z>169&&z<192)return libraryFloor(x,z,ground);
  if(x> -911&&x< -866&&z>846&&z<885)return plazaFloor(x,z,ground);
  if(x> -2239&&x< -2223&&z> -200&&z< -191)return serviceFloor(x,z,ground);
  if(x> -848&&x< -827&&z>159&&z<171)return farmApproach(x,z,ground);
  if(x> -1238&&x< -1228&&z>212&&z<220)return stockFloor(x,z,ground);
  if(x> -1122&&x< -1113&&z>212&&z<227)return dairyFloor(x,z,ground);
  if(x> -258&&x< -234&&z>377&&z<398)return lathropApproach(x,z,ground);
  if(x> -966&&x< -936&&z>345&&z<361)return eastLabFloor(x,z,ground);
  if(x> -1023&&x< -1004&&z>290&&z<335)return delucaFloor(x,z,ground);
  if(x> -617&&x< -586&&z>359&&z<388)return medicalFloor(x,z,ground);
  if(x> -562&&x< -553&&z>31&&z<46)return watersFloor(x,z,ground);
  if(x> -262&&x< -220&&z> -40&&z< -31)return labSlab(x,z,ground);
  if(x> -320&&x< -292&&z>171&&z<203)return hallFloor(x,z,ground,summitSteps);
  if(z>141&&z<214&&x>26&&x<44)return societyFloor(x,z,ground);
  if(x>146&&x<170&&z>108&&z<122)return pyleFloor(x,z,ground);
  if(z>337&&z<361&&(x>135&&x<139||x>175&&x<195))return musicFloor(x,z,ground);
  if(x< -3||x>57||z<94||z>114)return hallFloor(x,z,ground);
  const X=(x-unionBase.x)*C+(z-unionBase.z)*S;
  const Z=(z-unionBase.z)*C-(x-unionBase.x)*S;
  return X>30?hallFloor(x,z,ground):frontFloor(X,Z,ground)
}

export function unionWall(x,z,r=.26){
  if(x> -1120-r&&x< -1068+r&&z>414-r&&z<428+r)return ecbWall(x,z,r);
  if(x> -2122-r&&x< -2090+r&&z>58-r&&z<92+r)return warfWall(x,z,r);
  if(x> -289&&x< -274&&z>422&&z<429)return lutherWall(x,z,r);
  if(x>69-r&&x<93+r&&z>98-r&&z<109+r&&welcomeBlocked(x,z,r))return true;
  if(x>110&&x<125&&z>169&&z<192)return libraryWall(x,z,r);
  if(x> -848&&x< -827&&z>159&&z<171)return farmRail(x,z,r);
  if(x> -1238&&x< -1228&&z>212&&z<220)return stockWall(x,z,r);
  if(x> -1136&&x< -1113&&z>212&&z<227)return dairyWall(x,z,r);
  if(x> -258&&x< -234&&z>377&&z<398)return lathropRail(x,z,r);
  if(x> -262&&x< -220&&z> -41&&z< -33)return labRailing(x,z,r);
  if(x> -320&&x< -292&&z>171&&z<203)return summitWall(x,z,r);
  if(z>141&&z<214&&x>26&&x<44)return societyWall(x,z,r);
  if(x>146&&x<170&&z>108&&z<122)return pyleWall(x,z,r);
  if(z>337-r&&z<359+r&&(x>135-r&&x<139+r||x>175-r&&x<195+r))return musicWall(x,z,r);
  if(x< -6||x>31||z<94||z>114)return hallWall(x,z,r);
  const u=(x-unionBase.x)*C+(z-unionBase.z)*S-unionAxis;
  const v=(z-unionBase.z)*C-(x-unionBase.x)*S;
  return frontWall(u,v,r)
}
