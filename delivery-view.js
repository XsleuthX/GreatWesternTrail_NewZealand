import {cards} from './engine.js';
import {forecast} from './delivery.js';
import {marketRace,saleGroups,questionFor} from './table-lessons.js';
import {cmd,esc,icon,photo,tileOf,titleOf} from './ui.js';

const points=n=>(n<0?'−'+Math.abs(n):n>0?'+'+n:'0')+' VP';
function ticket(d,caption){
 const cost=d.q.cost?'£'+d.q.cost+' transport':'Free transport';
 const detail=d.empty?'No disc available':d.pair?'1 + 3 pair':d.q.id==='sheep0'?'£6 reward':cost;
 return `<div class="dp-ticket ${d.vp<0?'dp-loss':''}">
   <small>${esc(caption)}</small><strong>${esc(d.q.label)}</strong>
   <b>${icon('star')}${points(d.vp)}</b><span>${detail}${d.transfer?' · Includes transfer':''}</span></div>`;
}
function arithmetic(p,sale){
 if(sale.locked)return `<div class="dp-sum">${icon('goldcoin')} Sale locked at £${sale.income}</div>`;
 const faces=sale.breeds.map(id=>{
   const n=p.hand.filter(x=>x===id).length;
   const title=cards[id].name+' · '+cards[id].breed+' breeding'+(n>1?' · '+n+' copies count once':'');
   return `<span title="${esc(title)}" role="img" aria-label="${esc(title)}">${photo(id)}<b>${cards[id].breed}</b></span>`;
 });
 const certificates=sale.spend+p.permCert;
 const note=[p.permCert&&p.permCert+' permanent',sale.spend&&sale.spend+' temporary'].filter(Boolean).join(' + ');
 const reserve=p.cert-sale.spend;
 const duplicates=p.hand.filter(id=>cards[id]?.breed).length>faces.length;
 return `<div class="dp-sum"><div class="dp-flock">${faces.join('')||'No sheep'}</div>
   ${certificates?'<span>+ '+icon('certificate')+certificates+'</span>':''}
   <strong>= £${sale.income}</strong></div>
   <small class="dp-caption">${duplicates?'Duplicates count once':'One of each breed'}${note?' · '+note:reserve?'':' · No certificates used'}</small>
   ${reserve?'<div class="dp-bank">'+icon('certificate')+' With '+reserve+' saved certificate'+(reserve===1?'':'s')+' · £'+sale.limit+' maximum</div>':''}`;
}

function routePreview(s,trail){
 const steps=trail.map((site,i)=>{
   const tile=tileOf(s,site),name=titleOf(s,site),last=site==='Wellington';
   const face=s.buildings[site]?.tile;
   const label=last?'Wellington':face?face+(face!==tile?' II':''):name;
   const art=last?icon('boat'):photo(s.hazards[site]?.type||tile);
   return `<li title="${esc(name)}" aria-label="${i?'Later':'Now'} · ${esc(name)}">
     ${art||icon('home')}<b>${esc(label)}</b></li>`;
 });
 return `<div class="dp-route"><small>Suggested stops <span>Recheck after each refill</span></small>
   <ol>${steps.join('')}</ol></div>`;
}

export function deliveryPanel(s,hint){
 if(!hint.title)return '<p>Select this action to proceed or close to compare your options.</p>';
 const sale=hint.sale,p=s.players[s.actor??s.active];
 let plan=hint.trail?routePreview(s,hint.trail):'';
 if(sale?.best){
   const {best,list,current,goal,now,income}=sale;
   const loss=list.find(d=>d.vp<0&&d!==best);
   const setting=current&&current.q.id!==best.q.id;
   const second=best.vp<0&&goal?ticket(goal,'Target · £'+goal.q.n):
     setting?ticket(current,'At £'+now):loss?ticket(loss,'Alternative'):'';
   plan=arithmetic(p,sale)+`<div class="dp-posts">${ticket(best,'At £'+income)}${second}</div>`;
 }
 return `<section class="delivery-plan">${plan}<p>${esc(hint.body)}</p>
   <div class="dp-why">${icon('book')}<span>${esc(hint.why)}</span></div></section>`;
}

export function decisionPanel(s,options,o){
 const p=s.players[s.actor??s.active],groups=saleGroups(p,o);
 const batch=(label,ids)=>`<div><b>${label} · ${ids.length}</b><span>${ids.map(id=>
   `<span role="img" aria-label="${esc(cards[id].name)}" title="${esc(cards[id].name)}">${photo(id)}</span>`
 ).join('')||'None'}</span></div>`;
 const split=groups?`<div class="dp-hands">${batch('Discard',groups.discard)}${batch('Keep',groups.keep)}</div>`:'';
 const race=o.id.startsWith('move:')&&marketRace(s,p);
 const pace=race?`<div class="dp-tempo">${icon('path')}<span>${esc(race.text)}</span></div>`:'';
 const q=questionFor(s,options,o);
 if(!q)return split+pace;
 const labels=[q.answer,q.other];
 if((s.turn+o.id.length)%2)labels.reverse();
 return `${split}${pace}<details class="dp-practice">
   <summary>${icon('book')}Test yourself <small>Optional</small></summary>
   <div><strong>${esc(q.question)}</strong>
   <div class="dp-answers">${labels.map(label=>`<button type="button" data-predict="${Number(label===q.answer)}">${esc(label)}</button>`).join('')}</div>
   <div class="dp-feedback" role="status" hidden><b></b> ${esc(q.reason)}<small>Rulebook ${q.page.includes('–')||q.page.includes(',')?'pp.':'p.'} ${esc(q.page)}</small></div></div>
   </details>`;
}

// Practice is local to the question and never dispatches a game action.
export function answerQuestion(button){
 const parent=button.closest('.dp-practice');
 const result=parent.querySelector('.dp-feedback');
 for(const b of parent.querySelectorAll('[data-predict]')){
   b.setAttribute('aria-pressed',String(b===button));
   b.classList.toggle('dp-right',b.dataset.predict==='1');
 }
 const answer=parent.querySelector('.dp-right').textContent;
 result.querySelector('b').textContent=button.dataset.predict==='1'?'Correct.':'The answer is “'+answer+'”.';
 result.hidden=false;
}

// Also catch a risky ride selected directly from the map. Keep confirmation
// available so someone who wants the cash or final market token can proceed.
export function rideWarning(s,move,local){
 const sale=forecast(s,s.players[s.actor??s.active],move.cost);
 if(!sale?.best||sale.best.empty)return '';
 const {best,current}=sale,risk=current?.vp<0?current:best;
 if(risk.vp>=0)return '';
 const rescue=best.vp>=0?'Spend '+sale.spend+' temporary certificate'+(sale.spend===1?'':'s')+' at Wellington to reach '+best.q.label+'.':
   'Check your options before you collect income.';
 const reason=risk.q.id==='sheep0'?'Post 0':risk.pair?'Posts 1 + 3':'Harbour transfer';
 return `<aside class="dp-warning"><b>${reason} · ${points(risk.vp)} at £${sale.now}</b>
   <p>${esc(rescue)}</p>${local?cmd('hint','Plan delivery','help','outline'):''}</aside>`;
}
