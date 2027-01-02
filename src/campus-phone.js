import './campus-phone.css';
import {clockText} from './madison-time.js';

const questions=[
  ['You saved a yellow sunburst chair on the Terrace. Which lake are you facing?',
    ['Lake Monona','Lake Mendota','Lake Wingra'],1,'Stay until the sailboats turn into silhouettes.'],
  ['Your friends text “Meet at the bottom of Bascom.” Whose statue is waiting at the top?',
    ['Abraham Lincoln','George Washington','James Madison'],0,'One long climb, and a graduation photo on Abe’s lap.'],
  ['It’s the break before the fourth quarter at Camp Randall. What does the student section do?',
    ['Heads to the Terrace','Sits down','Jumps around'],2,'You can feel the stands move under your feet.'],
  ['It’s finals week. Which library in Helen C. White Hall has a view of the lake?',
    ['Memorial Library','College Library','Steenbock Library'],1,'Finding a window seat was half the battle.'],
  ['After class, which street takes you from Library Mall toward the Capitol?',
    ['State Street','Regent Street','University Avenue'],0,'The dome comes into view past the storefronts.'],
  ['One last stop at the Daily Scoop. Where is that ice cream made?',
    ['Union South','Memorial Union','Babcock Hall'],2,'A scoop of Union Utopia tastes like the first warm day of spring.']
];
const key='madverse.wisc101.v1';
const count=questions.length;
let memory,stored=true;
function restore(){
  if(memory&&!stored)return memory;
  try{
    const s=JSON.parse(localStorage.getItem(key));
    if((s?.pending==null||[0,1,2].includes(s.pending))&&s?.enrolled===true&&Array.isArray(s.answers)&&s.answers.length<=count&&
      s.answers.every((n,i)=>Number.isInteger(n)&&n>=0&&n<questions[i][1].length)&&
      Number.isInteger(s.best)&&s.best>=0&&s.best<=count)return memory=s
  }catch{}
  return memory={enrolled:false,answers:[],best:0}
}
function save(s){
  try{localStorage.setItem(key,JSON.stringify(s));return true}catch{return false}
}
const art=id=>{
  const path='art/activities/'+id+'.webp';
  return globalThis.MENDOTA_FILES?.[path]||'./'+path
};
const button=(id,text,cls='')=>`<button type="button" class="${cls}" data-phone="${id}">${text}</button>`;
const app=(name,label,svg)=>`<button data-do="${name}"><i>${svg}</i>${label}</button>`;

export function mountPhone(panel,name,icon){
  const s=restore();
  panel.dataset.name=name;
  panel.innerHTML=`<div class="handset">
    <div class="cell-status"><time></time><i></i><span>5G <b></b></span></div>
    <div class="cell-nav"></div>
    <div class="cell-body"></div>
    <div class="cell-foot"></div>
    <button class="cell-bar" data-phone="home" aria-label="Phone home"></button>
  </div>`;
  const phone=panel.firstElementChild,body=phone.querySelector('.cell-body');
  const clock=clockText(new Date());
  const playing=document.body.classList.contains('playing');
  phone.querySelector('time').textContent=clock;
  function render(page){
    const n=s.answers.length,done=n===count;
    const score=s.answers.filter((a,i)=>a===questions[i][2]).length;
    const home=page==='home',dashboard=page==='dashboard';
    const title={home:'Madverse',dashboard:'Dashboard',course:'WISC 101',quiz:'Campus memories',result:'Quiz results'}[page];
    const back=dashboard?'home':page==='course'?'dashboard':'course';
    phone.dataset.screen=page;
    phone.querySelector('.cell-nav').innerHTML=`
      ${home?'':button(back,icon('ChevronLeft')+'<span>Back</span>')}
      <h2 id="panel-title" tabindex="-1">${title}</h2>
      <button data-do="dismiss" aria-label="Put away phone">${icon('X')}</button>`;
    const cta=(id,label)=>button(id,label,'cell-primary');
    const status=done?'Submitted':n?'In progress':s.enrolled?'Not started':'Open for enrollment';
    const card=`<img class="cell-cover" alt="" src="${art('terrace')}">
      <div class="cell-info"><small>WISC 101 · SEC 001</small><h3>Life at UW–Madison</h3>
      <p>Fall semester · ${status}</p></div>`;
    if(home){
      body.innerHTML=`<div class="cell-wall"></div>
        <div class="cell-time"></div><p class="cell-city">Madison, Wisconsin</p>
        ${button('dashboard',`<i>${icon('BookOpen')}</i><span><small>CANVAS · WISC 101</small>
          <strong>${done?'Your grade is posted':n?'Resume your quiz':'Welcome back, Badger!'}</strong>
          ${done?score+' / '+count+' points':n?n+' of '+count+' answered':'Campus memories · 6 questions'}</span>`,'cell-notice')}
        <div class="cell-apps">${button('dashboard',`<i>${icon('BookOpen',27)}</i>Canvas`)}
          ${app(playing?'map':'locations',playing?'Map':'Places',icon('Map',26))}${app('activities','Games',icon('Gamepad2',27))}${app('options','Settings',icon('Settings',25))}</div>`;
      body.querySelector('.cell-time').textContent=clock.replace(/ [AP]M$/,'');
      body.querySelector('.cell-wall').style.backgroundImage='url("'+art('lakeshore-ride')+'")'
    }else if(dashboard){
      body.innerHTML=`<h3>${s.enrolled?'My courses':'Available courses'}</h3>
        ${button('course',card,'cell-card')}
        <h3>${done?'Recent feedback':s.enrolled?'To do':'Announcements'}</h3>
        ${button('course',icon(done?'Check':s.enrolled?'BookOpen':'Megaphone')+`<span><strong>${s.enrolled?'Campus memories':'Welcome back, Badger!'}</strong>
          WISC 101 · ${done?score+' / '+count+' pts':s.enrolled?'Quiz · 6 pts':'Enrollment is open'}</span>`+icon('ChevronRight',16),'cell-row')}`
    }else if(page==='course'){
      body.innerHTML=`${card}<h3>Module 1 · Campus memories</h3>
        <p>The walk up Bascom. A late night at College. A chair by the lake. How much do you remember?</p>
        <div class="cell-meta">Quiz · ${count} questions · ${count} pts<br>No time limit · Unlimited attempts</div>
        ${cta(!s.enrolled?'enroll':done?'result':'quiz',!s.enrolled?'Enroll in WISC 101':done?'View results':n?'Resume quiz':'Take the quiz')}`
    }else if(page==='quiz'){
      const [prompt,choices]=questions[n];
      body.innerHTML=`<div class="cell-meta">WISC 101 · Question ${n+1} of ${count}</div>
        <progress value="${n}" max="${count}"></progress><h3>${prompt}</h3>
        ${choices.map((text,i)=>button('answer',`<b>${'ABC'[i]}</b>${text}`,'cell-choice')).join('')}
        ${cta('next',n===count-1?'Submit quiz':'Next question')}`;
      body.querySelector('.cell-primary').disabled=s.pending==null;
      body.querySelectorAll('.cell-choice').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.pending)))
    }else{
      body.innerHTML=`<div class="cell-score">${score} / ${count} <small>Best · ${s.best} / ${count}</small></div>
        <h3>${score===count?'You still know your way around!':'Welcome back to campus!'}</h3>
        ${cta('retry','Take the quiz again')}
        ${questions.map(([q,choices,correct,note],i)=>`<article><strong>${i+1}. ${q}</strong>
          ${s.answers[i]===correct?'':'<p>Your answer · '+choices[s.answers[i]]+'</p>'}
          <b>✓ ${choices[correct]}</b><p>${note}</p></article>`).join('')}`
    }
    phone.querySelector('.cell-foot').innerHTML=home?'':`${button('dashboard',icon('BookOpen',17)+'Canvas')}
      <span>${stored?'Madverse practice course':'Progress in memory only'}</span>`;
    body.scrollTop=0;
    phone.querySelector('h2').focus({preventScroll:true})
  }
  phone.onclick=e=>{
    const b=e.target.closest('[data-phone]');
    if(!b)return;
    let page=b.dataset.phone;
    if(page==='answer'){
      const choices=[...body.querySelectorAll('.cell-choice')];
      s.pending=choices.indexOf(b);
      stored=save(s);
      for(const option of choices)option.setAttribute('aria-pressed',String(option===b));
      body.querySelector('.cell-primary').disabled=false;
      if(!stored)phone.querySelector('.cell-foot span').textContent='Progress in memory only';
      return
    }
    if(page==='enroll'){s.enrolled=true;page='course'}
    else if(page==='retry'){s.answers=[];page='quiz'}
    else if(page==='next'){
      if(s.pending==null)return;
      s.answers.push(s.pending);
      delete s.pending;
      page=s.answers.length===count?'result':'quiz';
      if(page==='result')s.best=Math.max(s.best,s.answers.filter((a,i)=>a===questions[i][2]).length)
    }
    if(s.enrolled)stored=save(s);
    render(page)
  };
  render(name==='phone'?'home':'dashboard');
  if(!panel.open)panel.showModal();
  phone.querySelector('h2').focus({preventScroll:true})
}
