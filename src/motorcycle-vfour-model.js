// Shapes, paint and dash of the red four-cylinder motorcycle, loaded when
// somebody gets on. motorcycle-sport-model.js explains what each part is for.
import {block,dial,rod,plastic,steel,metal} from './motorcycle-shape.js';
import {cowl,wings,tank} from './motorcycle-vfour-front.js';
import {handlebars,mirrors} from './motorcycle-vfour-bars.js';
import {clocks} from './motorcycle-vfour-dash.js';

export {machine,glazing} from './motorcycle-vfour-body.js';
export {screen} from './motorcycle-vfour-front.js';
export {paint} from './motorcycle-vfour-paint.js';
export {face,gauge} from './motorcycle-vfour-dash.js';

export function fixed(m){
  cowl(m,3);wings(m,2);tank(m,3);clocks(m,3);mirrors(m,3);
  // Dark under the yoke, where the engine's hoses and the frame are.
  block(m,[0,.838,.430],[.330,.010,.240],.10,0x0f1012,plastic);
  // The lock between the yoke and the tank, on a black mount with two bolts, and its key.
  const at=[0,.924,.376],up=[0,.94,-.34];
  block(m,[0,.908,.376],[.084,.024,.034],.35,0x151618,plastic,.005);
  dial(m,at,up,[[.0205,-.006],[.0205,.0030],[.0190,.0045],[.0120,.0045],[.0112,.0030],[0,.0030]],24,0xb4b7b9,steel);
  dial(m,at,up,[[.0108,.0034],[0,.0034]],12,0x101113,plastic);
  for(const s of [1,-1])dial(m,[s*.032,.919,.373],up,[[.0062,-.003],[.0062,.0022],[.0036,.0022],[.0034,0],[0,0]],10,0x2c2d30,metal);
  rod(m,[0,.926,.375],[0,.935,.372],.0042,0xb9bcbd,steel,8);
  block(m,[0,.945,.3685],[.006,.022,.020],-.35,0x141517,plastic,.003)
}
export const steered=(m,levers)=>handlebars(m,3,levers);
