// Shapes, paint and dash of the red touring motorcycle, loaded when somebody gets
// on. motorcycle-sport-model.js tells what each of these exports is for.
import {fairing,mirrors} from './motorcycle-tourer-fairing.js';
import {tank,pulpit} from './motorcycle-tourer-luggage.js';
import {clocks} from './motorcycle-tourer-dash.js';
import {bars} from './motorcycle-tourer-bars.js';
import {speakers} from './motorcycle-tourer-seat.js';

export {machine,glazing} from './motorcycle-tourer-body.js';
export {screen} from './motorcycle-tourer-fairing.js';
export {paint} from './motorcycle-tourer-paint.js';
export {face,gauge} from './motorcycle-tourer-dash.js';
// The mirrors and the dash stay with the fairing when the bars turn.
export function fixed(m){fairing(m,2);tank(m,3);mirrors(m,3);clocks(m,3);pulpit(m,3);speakers(m)}
export const steered=(m,levers)=>bars(m,3,levers);
