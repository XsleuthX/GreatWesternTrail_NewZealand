import {esc, icon, photo, titleOf, handCard} from './ui.js';
import {workerTypes} from './actions.js';
import {tokenHint} from './token-guide.js';

const pawn=p=>`<i aria-hidden="true" class="pawn" style="--colour:${esc(p.color)}"></i>`;
const acting=(s,p)=>s.phase!=='end' && (s.actor??s.active)===p.id;
const role=(p,me,bots)=>bots.includes(p.id)?'AI':p.id===me?'You':'';
const identity=(p,me,bots)=>[p.name,role(p,me,bots)].filter(Boolean).join(' · ');

export function seatStrip(s,viewed,me,bots=[],following=false){
  const seats=s.players.map(p=>{
    const turn=acting(s,p), selected=viewed===p.id;
    const description=[identity(p,me,bots),turn?'Acting now':'',selected?'Viewing':'', '£'+p.money, p.hand.length+' in hand'].filter(Boolean).join(' · ');
    return `<button class="pv-seat${turn?' pv-acting':''}" data-do="viewSeat:${p.id}" aria-pressed="${selected}"
      title="View ${esc(description)}" aria-label="View ${esc(description)}">
      ${pawn(p)}
      <span class="pv-label">
        <span class="pv-name">${esc(p.name)}</span>
        <span class="pv-meta">${role(p,me,bots)} ${icon('goldcoin')}${p.money} ${icon('card')}${p.hand.length}</span>
      </span>
      ${turn?'<span class="pv-turn">Turn</span>':''}
      ${selected?icon('eye'):''}
    </button>`;
  });
  return `<button class="pv-all" data-do="allSeats" aria-label="All players" title="Compare all hands and player boards">
      ${icon('people')}<span>All<span class="pv-long"> players</span></span></button>
    <div class="pv-scroll">${seats.join('')}</div>
    ${s.phase==='end'?'':`<button class="pv-follow" data-do="followSeat" aria-pressed="${following}" aria-label="Follow turn"
      title="Automatically show the hand of the player taking an action">${icon('follow')}<span>Follow<span class="pv-long"> turn</span></span></button>`}`;
}

const resources=[
  ['money','goldcoin','Cash'],['gold','gold','Gold'],['cert','certificate','Temporary certificates'],
  ['exchange','exchange','Exchange tokens'],['pathfinder','map','Pathfinder','path'],['steps','path','Movement limit','rider']
];
function token(key,label,content){
  return `<button data-do="learn:${key}" aria-label="${esc(label)} · Learn more" title="${esc(label+' · '+tokenHint(key))}">${content}</button>`;
}
function ledger(p){
  return `<div class="pv-tokens">${resources.map(([field,symbol,label,key=field])=>{
    const amount=field==='money'?'£'+p.money:p[field];
    return token(key,label+' '+amount,icon(symbol)+amount);
  }).join('')}</div>
  <div class="pv-workers">${workerTypes.map(key=>{
    const name=key[0].toUpperCase()+key.slice(1);
    const count=p.workers[key];
    const track=Array.from({length:5},(_,i)=>i<count?'<i class="pv-hired"></i>':'<i></i>').join('');
    return token(key,name+' · '+count+' of 5',`${photo(key)}<span>${name}<span class="pv-track">${track}</span></span>`);
  }).join('')}</div>`;
}

function cards(p){
  if(!p.hand.length)return '<span class="pv-empty">No cards in hand</span>';
  // Reuse the tray faces, but keep every card strictly inspect-only.
  return p.hand.map(id=>id==null
    ? `<span class="pv-back" aria-label="Hidden card">${icon('card')}</span>`
    : handCard(id).replace('data-do="card:',`data-do="openCard:${p.id}:`)).join('');
}

export function playersView(s,viewed,me,bots=[]){
  return `<p class="pv-hint">${icon('eye')}<span>Choose a hand to view it without taking over the turn. Select a card, token or worker to learn about it.</span></p>
    <div class="pv-list">${s.players.map(p=>{
      const turn=acting(s,p), selected=p.id===viewed;
      return `<section class="pv-player${selected?' pv-viewed':''}" data-inspect="${p.id}" style="--colour:${esc(p.color)}" aria-label="${esc(identity(p,me,bots))}">
        <div class="pv-summary">
          <div class="pv-person">
            ${pawn(p)}
            <div><strong>${esc(identity(p,me,bots))}</strong><small>${esc(titleOf(s,p.pos))}</small></div>
            ${turn?'<span class="pv-turn">Turn</span>':''}
            ${selected?'<span class="pv-eye">'+icon('eye')+' Viewing</span>':''}
          </div>
          ${ledger(p)}
          <div class="pv-actions">
            <button data-do="viewSeat:${p.id}" aria-pressed="${selected}" aria-label="View hand of ${esc(p.name)}">${icon('card')} View hand (${p.hand.length})</button>
            <button data-do="viewBoard:${p.id}" aria-label="Player board of ${esc(p.name)}">${icon('home')} Player board</button>
          </div>
        </div>
        <div class="pv-hand" style="--pv-count:${Math.max(1,p.hand.length)}">${cards(p)}</div>
      </section>`;
    }).join('')}</div>`;
}
