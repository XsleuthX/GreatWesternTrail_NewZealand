import {cmd,esc,icon} from './ui.js';
import {guideKey,tokenHint} from './token-guide.js';

const label={all:'Token guide',disc:'Player discs',house:'Storehouses',money:'Pounds',gold:'Gold',cert:'Certificates',exchange:'Exchange tokens',path:'Pathfinder',rider:'Movement',ship:'Sailing',post:'Trading posts',port:'Harbours',master:'Harbourmasters',vp:'Scoring',sheep:'Sheep',wool:'Wool',objective:'Objectives',hand:'Your hand',action:'Action cards',foresight:'Foresight',bonus:'Bonus tiles',hazard:'Hazards',aux:'Auxiliary actions',building:'Buildings',shepherd:'Shepherds',shearer:'Shearers',craftsman:'Craftsmen',sailor:'Sailors'};
const extra={permWool:'wool',permCert:'cert',basic0:'aux',basic1:'aux',deck:'hand',discard:'hand',removed:'hand',draw:'hand',coins:'money'};
export const spotKey=key=>extra[key]||guideKey(key||'all');
export const guideLabel=key=>label[spotKey(key)]||'Token guide';
export const helpLink=(key,text)=>cmd('learn:'+key,esc(text||guideLabel(key)+' · How it scores'),'help','tg-more',tokenHint(key));
export function tokenButton(key,cls=''){
 const name=guideLabel(key);
 return `<button class="tg-hit ${cls}" type="button" data-do="learn:${esc(key)}" title="${esc(tokenHint(key))}" aria-label="Learn about ${esc(name)}">${icon('help')}</button>`;
}
export function transferKey(spot,move){
 const {board,spot:id}=spot;
 if(board==='hand'&&/^(hand|draw|discard|removed)/.test(id)){
   if(move.art?.startsWith('Objective'))return 'objective';
   return move.from.board==='sheep'?'sheep':'hand';
 }
 if(board==='trail')return /^(rock|flood)/.test(id)?'hazard':'building';
 if(board==='bank'&&id==='supply')return move.piece==='worker'?move.art:'bonus';
 return extra[id]||id;
}
export function decorateInspection(thing){
 if(!thing)return;
 const root=thing.closest('.sheet');if(!root)return;
 const spot=thing.dataset.spot||thing.querySelector('[data-spot]')?.dataset.spot;
 let k=extra[spot]||spot||'all',where;
 if(thing.matches('.pb-cell'))where=root.querySelector('.pb-read');
 else if(thing.matches('[data-mk]')){
   where=root.querySelector('.mk-info');
   if(thing.matches('.mk-prof'))k=['shepherd','craftsman','sailor','shearer'][Array.from(root.querySelectorAll('.mk-prof')).indexOf(thing)]||'all';
 }else if(thing.matches('[data-sh-piece]')){
   where=root.querySelector('.sh-text');
   if(!spot&&thing.matches('.sh-port'))k='port';
   if(!spot&&thing.matches('.sh-post'))k='post';
 }
 if(!where)return;
 where.querySelector('.tg-more')?.remove();
 where.insertAdjacentHTML('beforeend',helpLink(k));
}
export function enhanceComponents(sheet){
 for(const item of sheet.querySelectorAll('.co-tip')){
   const holder=item.closest('details');
   const key=holder.matches('.co-card')?'objective':spotKey(holder.dataset.spot);
   item.insertAdjacentHTML('beforeend',helpLink(key));
 }
 for(const el of sheet.querySelectorAll('.pb-funds [data-spot],.pb-stop,.pb-cell')){
   const key=el.matches('.pb-stop')?'path':spotKey(el.dataset.spot);
   el.title=el.matches('.pb-cell')?el.dataset.heading+' · '+el.dataset.hint:tokenHint(key);
   if(el.matches('.pb-cell'))continue;
   el.setAttribute('role','button');el.tabIndex=0;
   el.dataset.do='learn:'+key;
   el.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}});
 }
 decorateInspection(sheet.querySelector('[data-mk][aria-pressed=true],.pb-selected'));
}
