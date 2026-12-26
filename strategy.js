import {cards,jobPrices,score} from './engine.js';
import {privateTiles} from './actions.js';
import {harbours,posts,storeBonuses,records} from './ports.js';

// The coach considers the visible table, the learner's hand and already legal
// options. It never looks at the next draw, simulates a deal or changes state.
const ways={
  shepherd:{name:'Flock breeder',job:'shepherd',reward:'7 VP',recipe:'2 shepherds + £10 → Suffolk',
    lesson:'A Suffolk adds 6 breeding to a sale and scores even if you never draw it. Four shepherds bring the price down to £4.'},
  shearer:{name:'Wool merchant',job:'shearer',reward:'2 VP',recipe:'Wool 5 → Local wool 5',
    lesson:'Two shearers can sell Merino and English Leicester wool together for £5. Pay £2 transport and release a free white disc. Refill before Wellington.'},
  builder:{name:'Trail builder',job:'craftsman',reward:'3 VP',recipe:'2 craftsmen + £4 → Building 3',
    lesson:'Build at the workshop. Replacing a one-craftsman building costs only £2 here, but only the new building scores.'},
  sailor:{name:'Overseas trader',job:'sailor',reward:'8 VP',recipe:'Harbour Y → Foreign sheep 13',
    lesson:'Open Y with a storehouse, then sell for at least £13 and pay £4 transport. A stronger flock makes the voyage worthwhile.'},
  explorer:{name:'Pathfinder',reward:'15 VP',recipe:'Explore → Reach space 16',
    lesson:'Only your highest threshold counts. A cleared hazard scores separately and removes a stop for both riders.'}
};
const pathLevels=[[0,0],[5,3],[9,7],[12,10],[14,13],[16,15]];
const level=x=>pathLevels.filter(([n])=>x>=n).at(-1)[1];
const nextLevel=x=>pathLevels.find(([n])=>n>x);
const label=(n,s)=>n+' '+s+(n===1?'':'s');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const port=k=>Object.values(harbours).find(h=>h.at.includes(k));
const post=k=>posts.find(h=>h.id===k);
const tasks={
 shepherd:['tier2','tier34','suffolk'],shearer:['shearer'],builder:['craft2','craft4','building'],
 sailor:['store','post'],explorer:['rock','flood','path']
};
const animals=p=>[...new Set(p.hand)].map(k=>cards[k]).filter(c=>c?.breed);
const wool=p=>animals(p).map(c=>c.wool).sort((a,b)=>b-a).slice(0,p.workers.shearer).reduce((a,b)=>a+b,p.permWool);
const own=(s,i)=>Object.values(s.buildings).filter(b=>b.owner===i);
const printed=b=>b.vp??privateTiles[b.tile]?.vp??0;
const role=id=>Object.hasOwn(ways,id)?ways[id]:null;

// Only remember visible accomplishments. These never affect the rules or score.
function progressAt(s,progress={}){
 const p=s.players[0],high=(k,n)=>Math.max(progress[k]||0,n);
 return {...progress,herders:high('herders',p.workers.shepherd),shearers:high('shearers',p.workers.shearer),
   built:high('built',own(s,0).reduce((v,b)=>v+printed(b),0)),harbours:high('harbours',p.harbourIds.length),
   overseas:p.posts.filter(id=>post(id)?.sea).length,woolPost:p.posts.some(id=>post(id)?.wool),track:p.pathfinder};
}
export function practiceProgress(previous,before,o,after){
 const next=progressAt(after,previous);
 if(o.id.startsWith('buy:'))next.bought=(next.bought||0)+(o.vp||0);
 if(o.id==='reveal:wool')next.wool=Math.max(next.wool||0,after.players[0].money-before.players[0].money);
 return next;
}
function milestones(s,lesson,id){
 const p=progressAt(s,lesson?.progress);
 const items={
   shepherd:[['2 shepherds',p.herders>=2],['Buy 3 VP',p.bought>=3],['Buy 7 VP',p.bought>=7]],
   shearer:[['2 shearers',p.shearers>=2],['£5 wool sale',p.wool>=5],['Wool post',p.woolPost]],
   builder:[['1 building',p.built>0],['3 VP built',p.built>=3],['6 VP built',p.built>=6]],
   sailor:[['1 harbour',p.harbours>0],['Ship abroad',p.overseas>=1],['2 foreign posts',p.overseas>=2]],
   explorer:[['Space 5',p.track>=5],['Space 12',p.track>=12],['Space 16',p.track>=16]]
 }[id];
 const n=items.filter(([,done])=>done).length;
 const extra=id==='shepherd'?' · '+(p.bought||0)+' VP bought':id==='shearer'?' · Best sale £'+(p.wool||0):'';
 return `<div class="vp-goals"><small>Practice goals · ${n}/3${extra}</small>
   <ol>${items.map(([name,done])=>`<li class="${done?'met':''}"><i aria-label="${done?'Complete':'Open'}">${done?'✓':''}</i>${name}</li>`).join('')}</ol></div>`;
}
function nextTrack(p){
 const next=nextLevel(p.pathfinder);
 return next?label(next[0]-p.pathfinder,'step')+' to reach '+next[0]+' for '+next[1]+' VP total.':'You have 15 track VP. Each further step pays £1.';
}
function snapshot(s,id,seat=0){
 const p=s.players[seat],base=role(id),n=p.workers[base.job];
 switch(id){
   case 'shepherd':{
     if(p.hand.includes(null))return [label(n,'shepherd')+' · Private hand','A second shepherd unlocks the Suffolk. Combine workers to lower the cost per purchase.'];
     const market=s.sheepMarket;
     const best=market.slice().sort((a,b)=>cards[b].vp-cards[a].vp)[0];
     return [label(n,'shepherd')+' · '+label(animals(p).length,'breed')+' in hand',
       !best?'The market is empty. Look for a Romney reward or a bonus sheep.':
       best==='Suffolk'&&n===1?'Hire one more shepherd to unlock Suffolk purchases.':
       'At F, compare the '+cards[best].name+' ('+cards[best].vp+' VP) with the cost of a new hire.'];
   }
   case 'shearer':{
     if(p.hand.includes(null))return [label(n,'shearer')+' · Private hand','A second shearer lets two breeds contribute. Local wool posts start at 5 wool.'];
     const value=wool(p),used=p.posts.includes('wool5');
     return [label(n,'shearer')+' · '+value+' wool at E',
       used?'Local wool 5 is filled. Check higher posts or save these breeds for Wellington.':
       value>=5?'This hand can reach the first wool post. Keep £2 for transport.':
       'Find '+(5-value)+' more wool for a delivery. '+(n===1?'A second shearer lets two breeds contribute.':'Look for high wool on different breeds.')];
   }
   case 'builder':{
     const sites=own(s,seat);
     return [n+(n===1?' craftsman':' craftsmen')+' · '+sites.reduce((v,b)=>v+printed(b),0)+' building VP',
       n===1&&!sites.length?'Build a small stop at D for £2 or hire a craftsman to start with a bigger one.':
       'At D, budget £2 per new craftsman required. A fee on a busy fork can help pay for the next upgrade.'];
   }
   case 'sailor':{
     const open=p.harbourIds.map(h=>post('sea-'+h)).filter(q=>q&&!p.posts.includes(q.id));
     return [label(n,'sailor')+' · '+label(p.harbourIds.length,'harbour'),
       open.length?'You have access to '+open.map(q=>q.label).join(' and ')+'. Plan a sale to match the number.':
       p.storeSites.includes(8)&&!p.storeSites.includes(9)?'Place storehouse 10 next to pair with 9 for a permanent certificate.':
       'Visit G for two sails. Reserve the final step of one sail to place a piece.'];
   }
   case 'explorer':return ['Space '+p.pathfinder+' · '+level(p.pathfinder)+' track VP',nextTrack(p)];
 }
}

// A branch recommends one real action, including the cheapest route to a
// selected stop. The normal coach still handles discards and mandatory prompts.
export function strategyPick(s,lesson,options,tip){
 const id=lesson?.path,way=role(id);
 if(!way||lesson.paused||s.actor!==0||s.phase==='end'||tip?.opening)return null;
 // Protect a threatened delivery. When a low post is still safe, the learner
 // can use an auxiliary action or a market visit to advance their own goal.
 const flexible=s.pending[0]?.type==='aux'||id==='shepherd'&&options.some(o=>o.id==='local:market');
 if(tip?.urgent&&(!flexible||tip.sale?.best?.vp<0))return null;
 const p=s.players[0],job=way.job,late=s.finalBy!==null;
 let best=null;
 function offer(option,weight,why){
   if(!best||weight>best.weight)best={option,weight,why};
 }
 for(const o of options){
   const [t,k]=o.id.split(':'),tile=s.buildings[o.target]?.tile,cost=o.cost||0;
   if(k==='back')continue;
   if(t==='objective'&&s.objectiveDisplay.includes(k)){
     const goal=cards[k],need=Object.entries(goal.tasks);
     if(need.some(([key])=>tasks[id].includes(key))){
       const seen=records(s,p,[...p.hand,...p.discard]);
       const ready=need.filter(([key,n])=>seen[key]>=n).length;
       offer(o,75+ready,'This goal fits your plan. '+ready+' of '+need.length+' requirements visible now. Leave it unplayed to avoid a penalty.');
     }
   }
   if(t==='hire'&&k===job&&(!late||p.workers[job]===4)){
     offer(o,120-cost,p.workers[k]===4?'A full row is worth 4 VP if those workers stay.':'The cheapest '+k+' costs £'+cost+' here. Every row adds the same skill.');
   }
   if(t==='local'&&k.startsWith('hire')&&job&&(!late||p.workers[job]===4)&&p.workers[job]<5){
     const mod=Number(k.slice(4))||0,min=Math.min(...s.jobs[job].map(i=>jobPrices[i]+mod));
     if(min<=p.money)offer(o,66-min,'A '+job+' is available here for £'+min+'.');
   }
   if(t==='move'||t==='start'){
     const money=p.money-cost;
     const fees=cost?' This road costs £'+cost+'.':'';
     const route=(weight,why)=>offer(o,weight-cost,why+fees);
     if(tile==='A'&&job&&p.workers[job]<5&&s.jobs[job].some(i=>jobPrices[i]<=money)&&(!late||p.workers[job]===4))
       route(p.workers[job]<2?75:34,'You can afford a '+job+' at the hiring hall.');
     if(id==='shepherd'&&tile==='F'&&money>=1&&s.sheepMarket.length)
       route(64,'Visit F for sheep with printed points. Check the shepherd cost before buying.');
     if(id==='shearer'&&tile==='E'&&wool(p)>0)
       route(65,'Your different breeds and permanent wool could bring £'+wool(p)+' at E.');
     if(id==='builder'&&tile==='D'&&money>=2&&p.available.length)
       route(64,'Stop at D to compare a new site with an upgrade.');
     if(id==='sailor'&&(tile==='G'||tile==='B'&&!s.flipped))
       route(tile==='G'?72:62,tile==='G'?'G offers two sails. Use one to reach a harbour and one to upgrade.':'B lets you explore and sail on the same visit.');
     if(id==='explorer'&&tile==='B'&&p.pathfinder<16)
       route(68,'B advances the track by two. '+nextTrack(p));
     if(id==='explorer'&&tile==='H'&&money>=5&&Object.keys(s.hazards).length)
       route(66,'You can pay £5 at H to collect a hazard and its points.');
   }
   if(id==='shepherd'){
     if(o.id==='local:market')offer(o,79,'Choose a breed for its printed VP and the value it adds to sales.');
     if(t==='buy')offer(o,100+o.vp*5-cost,'£'+cost+' buys '+o.vp+' printed VP. A repeated breed still scores but adds nothing extra to one sale.');
   }
   if(id==='shearer'){
     if(o.id==='local:wool')offer(o,79,'Shear before you leave. Wool deliveries start at 5.');
     if(t==='disc'&&/^wool/.test(k)&&!late)offer(o,74,'Permanent wool counts at every future shearing.');
     if(t==='post'&&post(k)?.wool){
       const q=post(k);
       offer(o,80+q.vp,'£'+q.cost+' transport earns '+q.vp+' post VP.'+(q.reward?' There is also a Romney while supplies last.':''));
     }
   }
   if(id==='builder'){
     if(o.id.startsWith('aux:money:')&&p.money<=4)
       offer(o,92,'Keep £4 available for two craftsman steps at the workshop.');
     if(o.id==='local:discard'&&s.buildings[p.pos]?.tile==='D'&&p.money<4&&p.workers.craftsman>=2)
       offer(o,86,'Trade the English Leicester before building so you can afford more craftsman steps.');
     if(o.id==='local:build')offer(o,77,'Check what the workshop can build for your current crew.');
     if(t==='build')offer(o,80+o.vp*4-cost,'This tile is worth '+o.vp+' VP. If it replaces a building, subtract the old tile’s points.');
     if(t==='place')offer(o,80+o.vp*5-cost+Number(o.detail.includes('gold')),'At this site the change is +'+o.vp+' building VP for £'+cost+'.');
   }
   if(id==='sailor'){
     if(o.id.startsWith('local:sail'))offer(o,80,'You can move and upgrade in one sail if you save a step.');
     if(t==='upgrade'){
       const h=port(k);if(h&&(!late||h.vp))offer(o,90+h.vp,h.vp?'The harbour fee is £'+h.cost+' for '+h.vp+' VP. Check disc costs as well.':'Open '+post('sea-'+h.id)?.label+' for a future sale.');
     }
     if(t==='house'){
       const pair=storeBonuses.find(([a,b])=>a===+k&&p.storeSites.includes(b)||b===+k&&p.storeSites.includes(a));
       if(pair)offer(o,88,'Finish the pair with storehouse '+(1+(pair[0]===+k?pair[1]:pair[0]))+' for '+pair[2]+'.');
     }
     if(t==='post'&&post(k)?.sea){
       const q=post(k);
       offer(o,100+q.vp,'Your harbour opened this destination. '+(q.cost?'Pay £'+q.cost+' for '+q.vp+' post VP.':'Transport is free.'));
     }
   }
   if(id==='explorer'){
     if((o.id==='local:path'||o.id.startsWith('aux:path:')||o.id==='play:Kotare')&&p.pathfinder<16)
       offer(o,92-cost,nextTrack(p));
     if(o.id==='local:hazard')offer(o,78,'Compare hazard VP against the points your cash would score.');
     if(t==='clear')offer(o,90+o.vp,'Collect '+o.vp+' VP for £'+cost+'. The shorter route helps Rowan too.');
   }
 }
 return best?{option:best.option,why:best.why}:null;
}

export function rowanInsight(old,o,after){
 const p=old.players[1],q=after.players[1],you=after.players[0];
 if(!p||old.actor!==1)return '';
 const [t,k]=o.id.split(':');
 if(t==='buy'){
   const left=after.sheepMarket.filter(id=>id===o.card).length;
   return 'Flock breeder · '+o.vp+' printed VP. '+(left?left+(left===1?' copy':' copies')+' of this breed left at market.':'The last '+cards[o.card].name+' just left the market.');
 }
 if(t==='hire'){
   const min=Math.min(...after.jobs[k].map(i=>jobPrices[i]));
   return Number.isFinite(min)?'The cheapest remaining '+k+' costs £'+min+' at the regular rate. '+(you.money>=min?'You can still afford one.':'You need £'+(min-you.money)+' more.'):'No '+k+' remains for hire. A foresight tile can refill that column.';
 }
 if(t==='place')return 'Trail builder · +'+o.vp+' building VP. '+(old.buildings[k]?'The new tile replaces the old score.':'Your next ride through this plot costs a step.');
 if(q.pathfinder>p.pathfinder)return 'Pathfinder · '+level(q.pathfinder)+' VP on Rowan’s track and '+level(you.pathfinder)+' on yours. '+nextTrack(you);
 if(q.harbourIds.length>p.harbourIds.length)return 'Overseas trader · You can still open the same harbour. Each player needs their own piece.';
 if(t==='reveal'&&k==='wool')return 'Wool merchant · £'+(q.money-p.money)+' in wool sales. '+(after.pending[0]?.type==='deliver'?'Rowan can now consider a wool post.':'Income buys upgrades. Only a delivery to a scoring post adds post points.');
 if(t==='clear')return 'Explorer · Rowan scored '+o.vp+' VP. Both riders can now cross this space for free.';
 if(t==='foresightB'&&old.finalBy===null&&after.finalBy===1)return 'Rowan claimed 5 VP. Spend your last turn on points that count immediately.';
 return '';
}

export function picture(id){
 const sheep='<path d="M23 47v9m12-9v9" stroke="#59422d" stroke-width="3"/><path fill="#fff6da" d="M14 42q-4-8 4-10 2-8 11-5 7-5 13 1 9 0 8 9 6 8-4 12-10 5-18 1-11 4-14-8"/><path fill="#523b2d" d="M37 35q3-4 9-3l8-2-3 6q2 11-6 11t-8-9l-5-5z"/><circle fill="white" cx="46" cy="37" r="1.2"/>';
 const piece={
   shepherd:sheep+'<path d="M56 55V21q-1-8-6-6t-2 8" fill="none" stroke="#854626" stroke-width="3"/>',
   shearer:'<ellipse cx="35" cy="41" rx="24" ry="15" fill="#faebc3"/><path d="M19 49L48 21M44 49L23 21" stroke="#405558" stroke-width="4"/><g fill="none" stroke="#a95331" stroke-width="4"><circle cx="16" cy="51" r="6"/><circle cx="48" cy="51" r="6"/></g><circle cx="33" cy="35" r="3" fill="#f1b247"/>',
   builder:'<path fill="#f8dfa5" d="M12 32h43v22H12z"/><path fill="#b3653b" d="M11 54V31l12-13 13 13v23"/><path fill="#753f31" d="M17 54V39h11v15M40 37h9v9h-9"/><path fill="#a9412d" d="M22 17h21l16 17H36"/><path stroke="#ffefcc" stroke-width="3" fill="none" d="m8 34 14-16 15 16"/>',
   sailor:'<path fill="#478e99" d="M0 33h68v33H0z"/><path d="M33 14v31" stroke="#71321b" stroke-width="3"/><path d="M31 16 12 42h19m6-20 17 17H37" fill="#fff7da"/><path d="M8 44h51l-10 9H17" fill="#713d28"/><path d="M2 53q8-4 16 0t16 0t16 0t16 0" fill="none" stroke="#c0eed9" stroke-width="2"/>',
   explorer:'<path d="M22 53q15-10 20-16t13-9M14 41l7 1 15-15q3-15 14-11l5 4 12 2-11 4q-4 17-19 19L17 61l8-16" fill="#146585"/><path d="M52 25q0 16-16 20l5-9q2-9 11-11" fill="#f5ac4c"/><path d="M25 43l14-15 7 1-16 11" fill="#47aec1"/><circle cx="49" cy="21" r="2" fill="#fff"/>'
 }[id];
 return `<svg class="vp-pic" viewBox="0 0 68 66" aria-hidden="true"><rect width="68" height="66" fill="#99cfd0"/><circle cx="16" cy="16" r="9" fill="#ffdb83"/><path d="m0 36 32-25 20 17 16-6v48H0" fill="#528477"/><path d="M18 22 32 11l10 9-10-3-3 4-3-1" fill="#fffce9"/><path d="M0 31q36 15 68 0v39H0" fill="#b1c870"/><path d="M0 54q28-13 68-4v19H0" fill="#709954"/>${piece}</svg>`;
}

export function strategyView(s,lesson,reference=null){
 const playing=s.phase!=='end',late=s.marker>=6;
 const plans=Object.entries(ways);
 if(reference)plans.sort(([a],[b])=>Number(b===reference.focus)-Number(a===reference.focus));
 return `<div class="vp-book${reference?' vp-reference':''}"><p class="vp-intro">${reference?
   'Compare scoring opportunities at your station. Open a plan to see how its pieces work together.':playing?
   late?'Time is short. Each full £5 left is worth 1 VP. Compare it with points you can earn this turn.':
   'Which opportunity would you like to follow? Each plan adds hints to real choices. You can combine plans and switch at any time.':
   'These five plans can work together. Look for the decisions that helped you score in more than one way.'}</p>
   ${plans.map(([id,w])=>{
    const active=id===(reference?.focus||lesson?.path),[status,next]=snapshot(s,id,reference?.seat);
    return `<section class="vp-plan${active?' following':''}">${picture(id)}
      <div><h3>${w.name}</h3><span class="vp-state">${esc(status)}</span>
      <div class="vp-example">${w.recipe} <b>★ ${w.reward}</b></div>
      <details${reference&&active?' open':''}><summary>How it scores</summary><p>${w.lesson}</p>
       ${reference?'':milestones(s,lesson,id)+'<p>Practice goals track what you’ve achieved. They give no extra points.</p>'}</details>
      ${playing?`<p class="vp-next">${esc(next)}</p>`:''}</div>
      ${reference?`<button data-do="learn:${w.job||'path'}">See token</button>`:playing?`<button data-do="choosePath:${id}" aria-pressed="${active}" aria-label="${active?'Keep':'Follow'} ${w.name}">${active?'✓ Following':'Follow'}</button>`:''}
    </section>`;
   }).join('')}
   <button class="vp-read" data-do="handbook:strategy">See illustrated examples →</button></div>`;
}
export function strategyNote(s,lesson,options,tip,comparing=false){
 if(!lesson||lesson.paused||s.actor!==0||s.phase==='end')return '';
 const path=role(lesson.path),pick=strategyPick(s,lesson,options,tip);
 const alternative=tip?.alternative||(pick&&pick.option!==tip?.option?pick.option:null);
 const hint=pick?.why||(path&&!tip?.opening&&s.phase==='move'&&!s.pending.length?snapshot(s,lesson.path)[1]:'');
 return `<aside class="vp-note"><button class="vp-open" data-do="strategy">
   ${path?picture(lesson.path):'<span aria-hidden="true">★</span>'}${path?path.name:'Paths to victory'}<small>${path?'Switch':'Compare'} ›</small></button>
   ${path?milestones(s,lesson,lesson.path):''}
   ${hint?'<p>'+esc(hint)+'</p>':''}
   ${alternative&&!comparing?`<button class="vp-pick" data-do="pick:${options.indexOf(alternative)}"><span>${tip?.alternative?'Alternative · ':''}${esc(alternative.label)}</span> →</button>`:''}
 </aside>`;
}
export function strategyFinish(s,lesson){
 if(s.phase!=='end')return '';
 const p=s.players[0],focus=role(lesson?.path);
 const anchors={shepherd:'Flock and bonus cards',shearer:'Trading posts',builder:'Buildings',sailor:'Harbours',explorer:'Pathfinder'};
 const a=score(s,0).rows,b=score(s,1).rows;
 const keys=Object.keys(a).sort((i,j)=>(a[j]-b[j])-(a[i]-b[i]));
 const key=focus?anchors[lesson.path]:keys[0];
 const other=keys.find(k=>k!==key&&b[k]>a[k]);
 return `<div class="vp-finish"><strong>${focus&&focus.name!==key?focus.name+' · ':''}${key}</strong>
 ${focus?milestones(s,lesson,lesson.path):''}
 <p>You earned ${a[key]} VP here. Rowan earned ${b[key]}.${other?' Rowan led by '+(b[other]-a[other])+' VP in '+other.toLowerCase()+'.':''}</p>
 ${lesson?.path==='shearer'?'<p>Your wool posts contributed '+p.posts.reduce((n,id)=>n+(post(id)?.wool?post(id).vp:0),0)+' VP to the trading post total.</p>':''}
 <button data-do="strategy">Compare paths for next time →</button></div>`;
}
