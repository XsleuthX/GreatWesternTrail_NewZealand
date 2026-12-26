import {palette} from './engine.js';
import {esc,icon} from './ui.js';
import {rivals} from './rivals.js';
import {picture} from './strategy.js';

const nameField=i=>i?'name'+(i+1):'name';
export function tableForm(firstName,openHands,resume){
 return `<form id="setup" class="local-setup">
  <div class="table-options">
   <div class="table-count">
     <label>Players<select name="count">${[1,2,3,4].map(n=>`<option value="${n}" ${n===2?'selected':''}>${n} player${n===1?'':'s'}</option>`).join('')}</select></label>
     <div class="table-summary" role="status"></div>
   </div>
   <div class="roster">${palette.map((color,i)=>`
     <div class="seat-row" role="group" aria-label="Player ${i+1}" style="--colour:${color}">
       <b class="seat-number"><i class="pawn"></i>${i+1}</b>
       <div class="role-toggle">${['Human','AI'].map(role=>`<button type="button" data-role="${role.toLowerCase()}" data-seat="${i}">${role}</button>`).join('')}</div>
       <div class="seat-detail">
         <span class="seat-art"></span>
         <input name="${nameField(i)}" aria-label="Player ${i+1} name" maxlength="22" placeholder="Player ${i+1}" value="${esc(i?'Player '+(i+1):firstName)}">
         <select name="plan${i}" aria-label="Player ${i+1} AI strategy">${rivals.map(r=>`<option value="${r.id}">${r.name} · ${r.label}</option>`).join('')}</select>
       </div>
     </div>`).join('')}
   </div>
   <p class="seat-tip"></p>
   <label class="setup-pace">AI pace<select name="aiPace"><option value="normal">Normal · Automatic</option><option value="slow">Slow · Time to read each action</option><option value="step">Step by step · Wait for me</option></select></label>
   ${openHands}
   <label class="tick"><input name="shuffle" type="checkbox">Shuffle neutral sites and private building faces</label>
   ${resume?'<p class="fine">Starting replaces the current local autosave.</p>':''}
  </div>
  <div class="table-submit"><button type="submit" class="solid"><span>Start game</span>${icon('next')}</button></div>
 </form>`;
}

export function configureTable(form,practice,start){
 const fields=form.elements;
 const rows=[...form.querySelectorAll('.seat-row')];
 const ai=rows.map((_,i)=>practice&&i>0);
 // Keep names and rival choices when the player shrinks and reopens a table.
 const picks=rows.map(()=>null);
 const visibleAI=()=>rows.map((_,i)=>i).filter(i=>i<+fields.count.value&&ai[i]);
 let manualHands=false;
 const firstName=fields.name.value;
 function refresh(){
   const count=+fields.count.value,bots=visibleAI(),humans=count-bots.length;
   const watch=humans===0,solo=count===1;
   for(const i of bots){
     if(!picks[i]||bots.some(j=>j<i&&picks[j]===picks[i]))
       picks[i]=rivals.find(r=>!bots.some(j=>picks[j]===r.id)).id;
   }
   if(firstName==='You'&&!fields.name.dataset.edited)fields.name.value=humans>1?'Player 1':'You';
   rows.forEach((row,i)=>{
     row.hidden=i>=count;
     const name=fields[nameField(i)],plan=fields['plan'+i];
     name.disabled=name.hidden=row.hidden||ai[i];
     plan.disabled=plan.hidden=row.hidden||!ai[i];
     for(const btn of row.querySelectorAll('button'))btn.setAttribute('aria-pressed',ai[i]===(btn.dataset.role==='ai'));
     if(row.hidden)return;
     if(ai[i])plan.value=picks[i];
     row.querySelector('.seat-art').innerHTML=ai[i]?picture(picks[i]):icon('people');
   });
   if(!manualHands)fields.openHand.checked=watch;
   fields.openHand.parentElement.hidden=fields.openHand.disabled=solo&&!watch;
   fields.aiPace.parentElement.hidden=fields.aiPace.disabled=!bots.length;
   const message=watch?'Watch '+bots.length+' AI'+(solo?'':'s'):
     solo?'Solo score challenge':humans+' human'+(humans===1?'':'s')+(bots.length?' · '+bots.length+' AI'+(bots.length===1?'':'s'):'');
   form.querySelector('.table-summary').textContent=message;
   const tip=form.querySelector('.seat-tip');
   tip.textContent=solo?'One rider on the two-player markets. Aim for the highest score you can.':
     humans>1&&!fields.openHand.checked?'Pass the screen when prompted. Each person reveals their own hand.':
     bots.length>1?'Choose a rival already at the table to swap the two strategies.':'';
   tip.hidden=!tip.textContent;
   form.querySelector('[type=submit] span').textContent=watch?'Watch game':solo?'Start solo challenge':'Start game';
 }
 form.addEventListener('click',e=>{
   const btn=e.target.closest('[data-role]');
   if(!btn)return;
   const i=+btn.dataset.seat;
   ai[i]=btn.dataset.role==='ai';
   if(ai[i]&&visibleAI().some(j=>j!==i&&picks[j]===picks[i]))picks[i]=null;
   refresh();
 });
 fields.name.addEventListener('input',()=>fields.name.dataset.edited='yes');
 form.addEventListener('change',e=>{
   if(e.target.tagName!=='SELECT'&&e.target!==fields.openHand)return;
   if(e.target===fields.openHand)manualHands=true;
   const match=/^plan(\d)$/.exec(e.target.name);
   if(match){
     const i=+match[1],other=visibleAI().find(j=>picks[j]===e.target.value);
     if(other!=null)picks[other]=picks[i];
     picks[i]=e.target.value;
   }
   refresh();
 });
 refresh();
 form.onsubmit=e=>{
   e.preventDefault();
   const plans=ai.slice(0,+fields.count.value).map((bot,i)=>bot?picks[i]:null);
   const names=plans.map((id,i)=>id?rivals.find(r=>r.id===id).name:fields[nameField(i)].value.trim()||'Player '+(i+1));
   start({names,plans:plans.some(Boolean)?plans:[],mode:plans.some(Boolean)?'practice':'hotseat',
     spectator:plans.every(Boolean),shuffle:fields.shuffle.checked,
     openHand:!fields.openHand.disabled&&fields.openHand.checked,pace:fields.aiPace.value});
 };
}
