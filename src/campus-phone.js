import {createElement,Menu,CalendarDays,ClipboardList,Inbox,Gauge,EllipsisVertical,
  Rocket,Layers,FilePenLine,ChartNoAxesColumn,BookOpenText,CalendarCheck} from 'lucide';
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

const glyph=(shape,size=20)=>createElement(shape,{width:size,height:size,'stroke-width':1.6,'aria-hidden':'true'}).outerHTML;
const tabs=[['dashboard','Dashboard',Gauge],['calendar','Calendar',CalendarDays],['todo','To Do',ClipboardList],
  ['notifications','Notifications',CalendarCheck],['inbox','Inbox',Inbox]];
const titles={home:'Madverse',dashboard:'Canvas',all:'All Courses',menu:'Canvas',course:'WISC 101',
  quiz:'Campus memories',result:'Quiz results',grades:'Grades',modules:'Modules',syllabus:'Syllabus',
  calendar:'Calendar',todo:'To Do',notifications:'Notifications',inbox:'Inbox',assignments:'Assignments',
  details:'Course details',announcement:'Announcements'};
const courseLinks=[['announcement','Announcements',icon=>icon('Megaphone')],
  ['modules','Modules',()=>glyph(Layers)],['assignments','Assignments',()=>glyph(FilePenLine)],
  ['grades','Grades',()=>glyph(ChartNoAxesColumn)],['syllabus','Syllabus',()=>glyph(BookOpenText)]];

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
    const root=tabs.some(([id])=>id===page);
    const back=root?'menu':['course','all','menu','details'].includes(page)?'dashboard':'course';
    const mark=dashboard?'<span class="cell-mark" aria-hidden="true"></span>':'';
    phone.dataset.screen=page;
    phone.classList.toggle('in-course',!home&&!root&&back!=='dashboard'||page==='course');
    phone.querySelector('.cell-nav').innerHTML=`
      ${home?'':button(back,root?glyph(Menu):icon('ChevronLeft'))}
      <h2 id="panel-title" tabindex="-1">${mark}${titles[page]}</h2>
      <button data-do="dismiss" aria-label="Put away phone">${icon('X')}</button>`;
    if(!home)phone.querySelector('.cell-nav button').setAttribute('aria-label',root?'Menu':'Back');
    const cta=(id,label)=>button(id,label,'cell-primary');
    const status=done?'Submitted':n||s.pending!=null?'In progress':s.enrolled?'Not started':'Open for enrollment';
    const row=(id,label,graphic,detail='')=>button(id,graphic+`<span>${label}<small>${detail}</small></span>`+icon('ChevronRight',16),'cell-row');
    const launch=done?'result':s.enrolled?'quiz':'course';
    const quizLink=row(launch,'Campus memories',glyph(Rocket),'WISC 101 · '+(done?score+' / 6 pts':'6 pts · No due date'));
    const start=cta(!s.enrolled?'enroll':done?'result':'quiz',!s.enrolled?'Enroll in WISC 101':done?'View results':n||s.pending!=null?'Resume quiz':'Take the quiz');
    const welcome='<p>The walk up Bascom. A late night at College. A chair by the lake. How much do you remember?</p>';
    const photo=`<img alt="" src="${art('terrace')}">`;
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
      body.innerHTML=`<div class="course-heading"><h3>Courses</h3>${button('all','All Courses')}</div>
        <div class="course-grid"><div class="course-tile">
          ${button('course',`<span class="course-image">${photo}</span>
            <span class="course-name">Life at UW–Madison<small>WISC 101</small></span>`,'cell-card')}
          <button class="course-more" data-phone="details" aria-label="Course details">${glyph(EllipsisVertical,17)}</button>
        </div></div>
        ${!s.enrolled?row('course','Enroll in WISC 101',icon('BookOpen'),'Fall semester · SEC 001'):''}`
    }else if(page==='course'){
      body.innerHTML=`<div class="course-hero">${photo}<h3>Life at UW–Madison</h3><p>Fall semester</p></div>
        ${row('modules','Home','','Recent Activity')}
        ${start}
        ${courseLinks.map(([id,label,graphic])=>row(id,label,graphic(icon))).join('')}`
    }else if(page==='menu'){
      body.innerHTML='<h3>Madverse</h3>'+row('home','Phone home',icon('Smartphone'))+
        row('all','All Courses',icon('BookOpen'))+row('grades','Grades',glyph(ChartNoAxesColumn))+
        '<p class="cell-meta">Practice course in Madverse. No connection to your university account.</p>'
    }else if(page==='all'||page==='details'){
      body.innerHTML='<h3>Fall semester</h3>'+row('course','Life at UW–Madison',icon('BookOpen'),'WISC 101 · SEC 001 · '+status)+
        '<p class="cell-meta">This practice course is part of Madverse.</p>'
    }else if(page==='modules'||page==='assignments'){
      body.innerHTML='<h3>WISC 101 · Module 1</h3>'+quizLink
    }else if(page==='syllabus'){
      body.innerHTML='<h3>Life at UW–Madison</h3>'+welcome+
        '<p class="cell-meta">Six questions · 6 points · No time limit<br>Unlimited attempts. Your highest score counts.</p>'+start
    }else if(page==='grades'){
      body.innerHTML='<h3>WISC 101</h3>'+(done||s.best?`<p>Best score · ${s.best} / 6 pts</p>`:'<p>No grades yet.</p>')+quizLink
    }else if(page==='todo'||page==='calendar'){
      body.innerHTML='<h3>All Courses</h3>'+(done?'<p>All caught up!</p>':page==='todo'?quizLink:
        '<p>No scheduled deadlines.</p><h3>Undated</h3>'+quizLink)
    }else if(page==='inbox'||page==='notifications'){
      body.innerHTML='<h3>WISC 101</h3>'+(done?row('result','Quiz graded',icon('Check'),score+' / 6 pts'):'')+
        row('announcement','Welcome back, Badger!',icon('Megaphone'),'Course announcement')
    }else if(page==='announcement'){
      body.innerHTML='<h3>Welcome back, Badger!</h3>'+welcome+quizLink
    }else if(page==='quiz'){
      const [prompt,choices]=questions[n];
      body.innerHTML=`<div class="cell-meta">Question ${n+1} of ${count} <span>1 pt</span></div>
        <progress value="${n}" max="${count}"></progress><h3>${prompt}</h3>
        ${choices.map((text,i)=>button('answer',`<b aria-hidden="true"></b>${text}`,'cell-choice')).join('')}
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
    phone.querySelector('.cell-foot').innerHTML=home?'':tabs.map(([id,label,svg])=>
      `<button data-phone="${id}" ${(root?id===page:id==='dashboard')?'aria-current="page"':''}>
        ${id==='notifications'?icon('Bell',21):glyph(svg,21)}${label}</button>`).join('');
    if(!stored&&!home)body.insertAdjacentHTML('beforeend','<p class="cell-meta">Progress in memory only</p>');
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
      if(!stored)body.querySelector('.cell-meta span').textContent='Memory only';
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
