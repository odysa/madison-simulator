import assert from 'node:assert/strict';
import {FilmClock,filmScale,filmHeight} from '../src/film.js';

for(const hz of [30,50,59.94,60,75,90,120,144,165,240]){
  const clock=new FilmClock(),frames=[];
  for(let i=0;i<hz*20;i++){
    const t=i*1000/hz;
    if(clock.ready(t))frames.push(t)
  }
  assert.ok(Math.abs(frames.length-600)<=1,`${hz} Hz produced ${frames.length} frames`);
  for(let i=1;i<frames.length;i++)
    assert.ok(Math.abs(frames[i]-frames[i-1]-1000/30)<=1000/hz+.1)
}
const clock=new FilmClock();
assert(clock.ready(0));
assert(!clock.ready(7));
assert(clock.ready(5000));
assert(!clock.ready(5016));
clock.reset();assert(clock.ready(5017));
for(const [w,h,W,H] of [[1920,1080,3840,2160],[7680,4320,3840,2160],[540,960,2160,3840],[1200,900,2880,2160],[4000,1000,3840,960]]){
  const k=filmScale(w,h,2160);
  assert.deepEqual([Math.round(w*k),Math.round(h*k)],[W,H])
}
for(const value of ['9000','-1','NaN','1080p',null])assert.equal(filmHeight(value),2160);
assert.equal(filmHeight('1440'),1440);assert.equal(filmHeight('1080'),1080);
console.log('Film cadence, missed deadlines, resolution and aspect ratios passed.');
