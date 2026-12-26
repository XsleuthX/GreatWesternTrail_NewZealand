// A visit can have several actions. Two alternatives printed in one slot
// count only once. Recompute after each choice as costs and hands change.
const words=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const lookup={hire:'Choose a worker',trade:'Choose cards to trade',aux:'Choose an auxiliary action',
 market:'Resolve the sheep market',invest:'Choose a bonus',build:'Choose a building',place:'Choose a plot',
 sail:'Choose a sailing route',upgradePort:'Choose a harbour upgrade',house:'Choose a storehouse',
 wool:'Choose breeds to shear',postDisc:'Choose a disc',objective:'Choose an objective',
 path11:'Choose the Pathfinder reward',playCard:'Resolve the card',playObjective:'Resolve the objective',
 ride:'Choose the next stop',discard:'Finish discarding',hazard:'Choose a hazard'};
const phases=['Move','Actions','Refill'];
export function turnStatus(s,options=[],{review=false,showChoices=true}={}){
 const p=s.players[s.active],used=s.used||[],e=s.pending[0]?.type;
 const result={labels:[...phases],index:0,note:'',details:'',used:review?0:used.length,local:[],ready:false};
 const last=s.finalBy!=null;
 const n=last?0:Math.max(0,p.limit-p.hand.length);
 if(last)result.labels[2]='No refill';
 const finish=last?'The final round skips the draw.':n?'Ending now would draw up to '+words(n,'card')+' toward the hand limit of '+p.limit+'.':'There are no empty hand slots to refill right now.';
 result.finish=finish;
 if(review||s.phase==='end'){
   result.index=3;result.note=last?'Turn complete · No refill':'Turn complete · Refill resolved';
   result.details='The previous player finished this turn. Continue to see what happens next.';result.finish='';return result;
 }
 if(s.phase==='first'){
   result.labels[0]='Set up';
   result.note=e==='discard'?'Keep four cards':e==='firstDisc'?'Choose a Pathfinder disc':'Choose a free first stop';
   result.details='Keep four cards, release a disc and start at any neutral building. Your usual movement limit starts on your next turn.';
 }else if(s.phase==='move'){
   result.note=lookup[e]||'Ride 1–'+p.steps+' steps';
   result.details='Use one route. Buildings and hazards count as stops. Empty plots and riders do not cost a step. Check the road fee before riding.';
 }else if(p.pos==='Wellington'){
   result.index=1;
   const rest=s.pending.map(q=>q.type);
   const i=rest.includes('income')?0:rest.includes('deliver')||rest.includes('postDisc')?1:rest.includes('foresightA')?2:3;
   result.labels[1]='Port '+(i+1)+'/4';
   result.note=['Sell different breeds','Choose a post and disc','Restock workers or hazards','Restock the bonus market'][i];
   result.details='Resolve all four Wellington stages in order. Follow any rewards and disc choices before continuing.';
   result.port=i;
 }else if(e){
   result.index=1;
   const step=options.some(o=>o.id.startsWith('place:'))?'Choose a plot':lookup[e]||'Resolve the current choice';
   result.note=step+(used.length?' · '+used.length+' used':'');
   result.details='Finish this choice to see the remaining location actions. Going back before committing keeps the slot open. Extra card and token effects can interrupt this step.';
 }else{
   result.index=1;
   const slots=new Map();
   const site=s.buildings[p.pos];
   if(showChoices)for(const o of options){
     if(!o.id.startsWith('local:'))continue;
     const key=o.slot??o.id;
     if(!slots.has(key))slots.set(key,[]);
     slots.get(key).push(o.label+(o.detail?' · '+o.detail:''));
   }
   result.local=[...slots.values()];
   const count=slots.size,aux=showChoices&&options.some(o=>o.id==='auxiliary');
   result.aux=aux;
   if(s.closed||showChoices&&!count&&!aux){
     result.index=2;result.ready=true;
     result.note=s.closed&&p.pos==='start'?'Delivery complete · End turn':last?'End turn · No refill':'End turn · '+(n?'Draw up to '+n:'Hand full');
     result.details='No more location actions are available. You can still use any available cards or tokens before you end the turn.';
   }else if(!showChoices){
     result.note=used.length?words(used.length,'action')+' used':'At the location';
     result.details='The available actions depend on the player’s resources and cards. Each printed action slot can be used at most once per visit.';
   }else if(!count){
     result.note='1 auxiliary action available';
     result.details=(!site||site.owner>=0&&site.owner!==s.active?'At a hazard or another player’s building, ':'With no usable local actions, ')+'choose a single auxiliary action or end the turn.';
   }else{
     result.note=aux?'Up to '+count+' local or 1 auxiliary':count+' local left · '+used.length+' used';
     result.details='Use each available local slot once, in any order. A choice joined by “or” shares a single slot. Availability can change as you spend or earn resources.'+
       (aux?'':' You have already taken a local action, so the alternative is closed.');
   }
 }
 if(s.actor!==s.active&&e==='discard')result.note='Exchange · Finish discarding';
 if(!result.ready)result.finish=last?finish:'At the end, keep the cards still in hand and draw up to the hand limit of '+p.limit+'.';
 return result;
}
export function turnHTML(t){
 return `<button class="turn-track" data-do="turnGuide" title="Show turn details" aria-label="Turn details · ${esc(t.note)}">
   <span class="turn-steps">${t.labels.map((name,i)=>`<span class="${i<t.index?'passed':i===t.index?'here':'later'}" ${i===t.index?'aria-current="step"':''}><b>${i<t.index?'✓':'ABC'[i]}</b>${name}</span>`).join('')}</span>
   <span class="turn-note">${esc(t.note)}<b aria-hidden="true">?</b></span></button>`;
}
export function turnHelp(t){
 const groups=t.local.map((items,i)=>`<li><b>${i+1}</b><span>${items.map(esc).join('<em> or </em>')}</span></li>`).join('');
 const main=groups?`<ol class="turn-slots">${groups}</ol>`:'';
 const wharf=t.port!=null?`<ol class="turn-slots">${['Sell the flock','Deliver to a post','Add a worker or hazard','Add a bonus tile'].map((text,i)=>`<li ${i===t.port?'aria-current="step"':''}><b>${i<t.port?'✓':i+1}</b>${text}</li>`).join('')}</ol>`:'';
 return `<div class="turn-detail"><h3>${esc(t.note)}</h3><p>${esc(t.details)}</p>${main}${wharf}
   ${t.aux&&t.local.length?'<p><b>Alternative</b> · Use one auxiliary action in place of the whole list.</p>':''}
   ${t.finish?'<p><b>C · '+t.labels[2]+'</b><br>'+t.finish+'</p>':''}
   <button class="outline" data-do="handbook:turn">Illustrated turn guide →</button></div>`;
}
