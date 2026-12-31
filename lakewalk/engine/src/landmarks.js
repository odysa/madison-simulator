/**
 * Coordinates are measured in the same local meter grid as the city data.
 * OpenStreetMap gives horizontal outlines, while the USGS 3DEP airborne
 * elevation survey resolves individual wings, domes and tower heights.
 * Facade ornament, sculpture and small details are hand-modeled estimates.
 */
import {bascom,redGym,science} from './landmark-east.js';
import {kiosk} from './landmark-kiosks.js';
import {union} from './landmark-union.js';
import {observatory,carillon,capitol} from './landmark-towers.js';
import {stadium} from './landmark-stadium.js';
import {whiteHall} from './landmark-white.js';
import {dormitory,education,music,vanHise,vanVleck,law,birge,universityClub} from './landmark-hill.js';
import {residence} from './landmark-garden.js';
import {boathouse,southUnion} from './landmark-west.js';
import {library,historicalSociety} from './landmark-mall.js';

const landmarks={
  565832280:kiosk,565832283:kiosk,
  '-17672451':bascom, '-19355831':union, '-21128419':stadium,
  37723611:science, 37751417:observatory, 37804098:redGym,
  158973590:carillon, 26720999:capitol, 101606146:library, 37804099:historicalSociety,
  37965202:residence, 38019748:boathouse, 153660065:southUnion,
  37751913:dormitory, 39201168:dormitory, 37751914:education, 39201163:music,
  37749300:whiteHall, 37727228:vanHise, 38855393:law, 38855394:birge,
  '-19576438':vanVleck, '-18793475':universityClub
};
export const hasLandmark=id=>Object.hasOwn(landmarks,id);
export function specialBuilding(m,b,w,lod){
  const build=landmarks[b[0]];
  if(build)build(m,b,w,lod);
  m.at()
}
