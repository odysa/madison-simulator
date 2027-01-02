import './character-panel.css';
import {CHARACTERS} from './characters.js';
import {NAME_LIMIT,cleanName,validName} from './profile.js';

const portrait=id=>{
  const file='art/characters/'+id+'.webp';
  return globalThis.MENDOTA_FILES?.[file]||'./'+file+'?v=hero5'
};
const choices=current=>`<div class="cast" role="group" aria-label="Character">${CHARACTERS.map(({id,name})=>`
    <button type="button" data-character="${id}" aria-pressed="${id===current}"><img alt="" width="150" height="190"><span>${name}</span></button>`).join('')}</div>`;

export function characterPanel(current,compact=false){
  const name=`<div class="profile-field">
    <label for="player-name">Multiplayer nickname</label>
    <input id="player-name" type="text" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false"
      placeholder="Automatic bird name" aria-describedby="name-hint" enterkeyhint="done">
    <small id="name-hint" role="status">Use a nickname, up to ${NAME_LIMIT} characters.</small>
  </div>`;
  if(compact)return `<div class="join-profile">${name}
    <details class="profile-outfit"><summary>
      <img alt="" width="44" height="50" hidden><span><small>Character</small><b></b></span><strong>Change</strong>
    </summary>${choices(current)}</details></div>`;
  return `${name}${choices(current)}
  <button class="primary" data-do="close">Done</button>`
}

export function markCharacter(panel,id){
  const selected=CHARACTERS.find(c=>c.id===id);
  for(const button of panel.querySelectorAll('[data-character]'))
    button.setAttribute('aria-pressed',String(button.dataset.character===id));
  const summary=panel.querySelector('.profile-outfit summary');
  if(summary){
    summary.querySelector('b').textContent=selected?.name||'Automatic';
    const image=summary.querySelector('img');
    image.hidden=!selected;
    if(selected)image.src=portrait(selected.id)
  }
}

export function mountProfile(panel,settings){
  const input=panel.querySelector('#player-name');
  input.value=settings.nickname||'';
  const hint=panel.querySelector('#name-hint'),help=hint.textContent;
  input.oninput=()=>{
    input.removeAttribute('aria-invalid');
    hint.textContent=help
  };
  const load=()=>{
    for(const button of panel.querySelectorAll('[data-character]'))
      button.querySelector('img').src=portrait(button.dataset.character)
  };
  const gallery=panel.querySelector('.profile-outfit');
  if(gallery){
    markCharacter(panel,settings.character);
    gallery.addEventListener('toggle',load,{once:true})
  }else load()
}

export function readName(panel){
  const input=panel.querySelector('#player-name');
  if(!input)return;
  const name=cleanName(input.value);
  if(validName(name)){input.value=name;return name}
  input.setAttribute('aria-invalid','true');
  panel.querySelector('#name-hint').textContent=Array.from(name).length>NAME_LIMIT?
    'Keep your nickname to 20 characters or fewer.':
    'Start with a letter or number. Spaces, periods, dashes, apostrophes and underscores are OK.';
  input.focus();
  return null
}
