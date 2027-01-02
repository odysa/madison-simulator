import {clamp,random,TAU} from './geo.js';

// Separate the individual from the wardrobe. Two students wearing the
// same outfit still breathe, blink and glance away at different times.
export function manner(agent){
  const rng=random((agent.seed??agent.style*1327)^0x817b5);
  return {
    offset:11*rng(),phase:TAU*rng(),blink:3.84+1.63*rng(),
    breath:(agent.ride?2.26:agent.idle?1.17:1.67)+.383*rng(),
    side:rng()<.5?-1:1,tilt:.06*(rng()-.5),look:.521+.21*rng(),
    paired:!!agent.idle&&!agent.solo&&(!agent.seated||Math.abs(agent.look)>.0001),
    gesture:0,nod:0,listening:0,
    tempo:.867+.241*rng(),curiosity:.46+.492*rng(),rest:.23+.727*rng()
  }
}
function ease(v){
  const k=clamp(v);
  return k*k*(3-2*k)
}
// A new fixation generally lasts a second or two. Look ahead while
// passing someone. Brief secondary glances settle before the next turn.
function fixation(t,m){
  const pace=.503+.199*m.look;
  const beat=t*pace+.087*Math.sin(.735*t+m.phase);
  const k=Math.floor(beat),local=beat-k;
  const from=Math.sin((k-1)*2.214+m.phase),to=Math.sin(k*2.214+m.phase);
  const glance=from+(to-from)*ease((local-.038)/.058);
  const glanceBack=ease((local-.392)/.063)*(1.-ease((local-.523)/.089));
  return glance-.268*glanceBack*Math.sin(k*3.174+m.offset)
}
function blink(t,person){
  const phase=t+.304*Math.sin(.812*t+person.phase);
  const k=Math.floor(phase/person.blink),p=phase-person.blink*k;
  // Close quickly, reopen slowly, with occasional double blinks.
  const lid=u=>ease(u/.078)*ease((.212-u)/.109);
  return Math.max(lid(p-.61),Math.cos(k*1.73+person.phase)>.821?lid(p-.887):0)
}

// A pair shares one phrase rhythm. Their expressions, gestures and small
// listener responses vary independently in real time, even when seated.
function conversation(actor,person,time,t){
  const place=actor.pairPhase??actor.tableX??0;
  const beat=(.989+.057*Math.cos(place))*time+.599*Math.sin(.94*time+place)
    +.41*Math.sin(.547*time)+.517*place;
  const turn=(actor.speaker??(actor.coffee?1:-1))*Math.sin(beat);
  const pause=.143+.41*clamp(Math.cos(.36*beat)+.048);
  const speaking=ease((turn-pause)*3.24);
  const listening=person.listening=ease((-turn-pause)*3.24);
  const cadence=t*person.tempo;
  const emphasis=.5+.5*Math.sin(2.55*cadence+.791*Math.sin(1.425*t));
  // The hand starts its movement before the words and settles afterwards.
  // Following the faster lip motion here would snap a wrist between poses.
  person.gesture=ease((turn-.04)*1.28)*(.13+.87*emphasis*emphasis);
  const nod=Math.max(0,Math.sin(4.03*t+.346*Math.sin(1.61*t)));
  person.nod=.096*listening*nod**4+.024*speaking*emphasis;
  const phrase=14.54*cadence+.831*Math.sin(3.127*t+person.phase);
  const ends=1.-.68*ease((Math.sin(4.08*cadence)-.783)*5.);
  return speaking*ends*(.51+.246*Math.sin(phrase)+.244*Math.cos(1.519*phrase))
}

export function attend(actor,entry,time){
  const {manner:m,u,ride,idle,style}=actor;
  const t=time+m.offset;
  const speech=m.paired?conversation(actor,m,time,t):0;
  // During a pass the local right direction points towards the person
  // we yield to when slide is positive. Lead the head with the eyes.
  // Use the actual lateral motion, not a distance switch or a timer.
  const slide=idle?0:entry.agent?.slide||0;
  const glance=ease(Math.abs(slide)*1.17)*m.curiosity;
  const passing=glance*Math.sign(slide);
  const smile=idle?.427+.177*Math.sin(t*1.186)+.147*m.listening:
    .249+.123*Math.sin(.847*t)+.045*Math.cos(m.phase)+.139*glance;
  u.expression.value.set(blink(t,m),smile);
  const breath=Math.sin(m.breath*t+.121*Math.sin(.87*t));
  const gaze=fixation(t,m);
  // A glance leads the head slightly. Along the Temin Path the lake is
  // to the north, on opposite sides for eastbound and westbound traffic.
  const side=entry.path.lakeside?clamp(entry.dx*1.41,-1,1):m.side;
  const attention=t*m.look+m.phase;
  const away=side*(1-.789*m.listening);
  const sideLook=away*(.5+.5*Math.sin(attention))**9;
  const aside=sideLook*(1.-glance)+passing*(ride?.164:.503);
  const eyes=away*(.5+.5*Math.sin(attention+.09))**9;
  const focus=u.focus.value;
  focus.x=(m.paired?.046:.092)*gaze+.023*Math.sin(t*.731)+
    .213*eyes*(1.-glance)+.187*passing;
  focus.y=.041+.019*Math.cos(1.21*t)+.026*gaze-.089*Math.abs(eyes)*
    (1.-glance)-.039*glance;
  focus.z=speech;
  u.motion.value.set(style,breath,.41*gaze+.271*speech+.213*m.listening,aside);
  return t
}
