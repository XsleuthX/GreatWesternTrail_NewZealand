// Compare only choices already offered to this seat. Looking at a lesson must
// never advance a deck, consume a worker or reveal another player's cards.
import {boardTrace} from './board.js';
import {cards,jobPrices} from './engine.js';
import {designActions,privateTiles} from './actions.js';
import {harbours,posts,sockets,storeBonuses,records} from './ports.js';

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const key=o=>o.id.split(':')[1];
const points=n=>(n>0?'+':'')+n+' VP';
const price=n=>n<0?'Gain £'+(-n):n?'Pay £'+n:'Free';
const plural=(n,what)=>n+' '+what+(n===1?'':'s');
const best=(list,score)=>list.reduce((a,b)=>!a||score(b)>score(a)?b:a,null);
const road=Object.fromEntries(Object.keys(boardTrace.land).map(k=>[k,[]]));
for(const path of boardTrace.paths)for(let i=1;i<path.length;i++)road[path[i-1]].push(path[i]);
function ahead(pos){
 const reachable=new Set();
 for(const next of road[pos]||[])reachable.add(next);
 for(const k of reachable)for(const next of road[k])reachable.add(next);
 return reachable;
}

function plots(s,p,primary,others,inspect){
 const reachable=ahead(p.pos),tile=s.pending[0].tile;
 const site=o=>{
   const place=o.target,part=boardTrace.paths.find(path=>path.includes(place));
   const pasture=o.detail.includes('Lush grass'),risk=o.detail.includes('Risk action');
   const prize=Number(o.detail.match(/\+(\d+) gold/)?.[1]||0);
   const gold=Math.min(prize,5-p.gold);
   const old=s.buildings[place];
   const route=(part[0]==='rock3'?'rockfall':part[0])+' → '+part.at(-1);
   const time=reachable.has(place)?'ahead':place===p.pos?'here':s.finalBy===null?'next trip':'behind you';
   const hazards=part.filter(id=>s.hazards[id]);
   const fees=hazards.reduce((n,id)=>n+s.hazards[id].fee,0);
   const facts=[price(o.cost),points(o.vp),route+' · '+time];
   if(prize)facts.push(gold?'+'+gold+' gold':'gold storage full');
   const uses=tile==='1a'?'worth £2 on each 1a cash action':tile==='1b'?'counts for 1b certificates':'counts for tile 1';
   const benefit=[];
   if(pasture)benefit.push('Pasture '+uses+'.');
   if(risk)benefit.push('Stop here to trade a sheep with the risk action.');
   if(old)benefit.push('Replaces '+old.tile+' and keeps the same stop.');
   if(!benefit.length)benefit.push('Adds a stop costing one step on this road.');
   return {detail:facts.join(' · ')+'. '+benefit.join(' '),time,pasture,risk,gold,fees,route};
 };
 const a=site(primary);
 const alternate=others.includes(inspect)?inspect:best(others,o=>{
   const b=site(o);
   // A site on the upcoming stretch is often a stronger contrast than
   // another nearly identical plot on the road already passed.
   return 6*(a.time!==b.time)+3*(a.pasture!==b.pasture)+2*(a.risk!==b.risk)
     +3*(a.gold!==b.gold)+2*b.gold+2*b.pasture+o.vp-o.cost;
 });
 const b=site(alternate);
 const safer=a.fees<b.fees?a:b,costly=a.fees<b.fees?b:a;
 const lesson=a.fees!==b.fees&&!p.feeFree?'The '+safer.route+' branch has lower hazard fees. Riding through '+costly.route+' can cost up to £'+costly.fees+' in hazard fees.':
   a.time!==b.time?'The arrows decide when you can use each building. A new stop costs a step even on your own road.':
   a.pasture!==b.pasture?'A pasture can pay again when you use building 1. Gold for building on a bird space pays once.':
   a.gold!==b.gold?'Bird spaces give gold once. Store up to five gold and spend it on bonus cards.':
   'An occupied plot costs a step. A rival can take the other branch to avoid a fee.';
 return {title:'Compare '+(others.length+1)+' plots',alternate,first:a.detail,second:b.detail,lesson,expanded:true};
}

const jobs={
 sailor:'Each sailor gives a crew voyage one more step. Save a step to open a harbour.',
 craftsman:'More craftsmen let you build larger tiles or cover a bigger upgrade.',
 shepherd:'Combine shepherds to reach better sheep or lower the purchase price.',
 shearer:'At E each shearer can add a different breed to your wool sale.'
};
const discs={
 aux0:'Take £2 on a double cash action.',aux1:'Draw two and discard two on a double action.',
 aux2:'Spend £2 per certificate to raise a future sale.',aux3:'Pay £1 a step to move your ship or open a harbour.',
 aux4:'Pay £1 a step to reach new plots and milestones.',capacity:'Hold five temporary certificates. This only raises the limit.',
 wool1:'Earn £1 more each time you shear.',wool2:'Earn £2 more each time you shear.',
 cert1:'Add one to every Wellington sale.',cert2:'Add one to every Wellington sale.',
 step:'Ride one stop farther each turn.',hand1:'Refill to a larger hand.',hand2:'Raise your hand limit and score 3 VP.'
};
const stops={
 A:'Hire workers for the rest of the game. Sell a matching pair here to help pay.',
 B:'Advance Pathfinder or take an objective, then sail.',B2:'Advance Pathfinder and choose an objective or an auxiliary action.',
 C:'Gain gold, invest or take a double auxiliary action.',C2:'Invest or take a double auxiliary action.',
 D:'Build a new stop or upgrade one you own.',E:'Sell wool and spend the income before Wellington.',
 F:'Buy sheep for stronger future sales and printed points.',G:'Sail twice to reach a harbour and open it.',
 G2:'Use both crew voyages to move or open harbours.',H:'Shear a sheep, invest or clear a hazard.',
 H2:'Choose between an objective and a double auxiliary action, or clear a hazard.'
};
function route(s,p,o){
 const b=s.buildings[o.target],tile=b?.tile;
 const face=s.flipped&&['B','C','G','H'].includes(tile)?tile+'2':tile;
 const purpose=o.target==='Wellington'?'Sell one sheep per breed and place a delivery disc.':
   !b||b.owner>=0&&b.owner!==p.id?'Use one auxiliary action here.':
   stops[face]||designActions[tile];
 const cash=p.money-(o.cost||0);
 let fact='';
 if(tile==='A'){
   const jobs=Object.entries(s.jobs).filter(([job,rows])=>p.workers[job]<5&&rows.length)
     .map(([job,rows])=>[job,Math.min(...rows.map(i=>jobPrices[i]))]).sort((a,b)=>a[1]-b[1]);
   if(jobs.length)fact=' Cheapest hire now · '+jobs[0][0]+' £'+jobs[0][1]+'.';
 }else if(tile==='E'){
   const wool=[...new Set(p.hand)].filter(id=>cards[id]?.breed).map(id=>cards[id].wool)
     .sort((a,b)=>b-a).slice(0,p.workers.shearer).reduce((n,v)=>n+v,p.permWool);
   fact=' With this hand · up to £'+wool+' from wool.';
 }else if(tile==='F'){
   fact=' Arrive with £'+cash+'.'+(p.hand.includes('Southdown')?' Trade a Southdown for £3 more.':'');
 }else if(b?.owner>=0&&b.owner!==p.id||s.hazards[o.target]){
   fact=p.aux[2]&&cash>=2&&p.cert<p.certLimit?' Pay £2 to bank a certificate.':' A draw and discard may improve your hand.';
 }
 return (o.steps?plural(o.steps,'step')+' · £'+o.cost+' fees. ':'')+purpose+fact;
}
function postValue(p,q){
 const pair=(q.id==='sheep1'&&p.posts.includes('sheep3'))||(q.id==='sheep3'&&p.posts.includes('sheep1'));
 return q.vp-(pair?3:0);
}
const post=o=>posts.find(q=>q.id===key(o));
function postDetail(s,p,o){
 const q=post(o),n=postValue(p,q);
 let reward=q.reward;
 if(reward.includes('gold')&&p.gold===5)reward=reward.replace('1 gold','gold storage full');
 if(['Ferry','Romney'].includes(reward)&&!s.supply[reward])reward+=' supply empty';
 return points(n)+(n!==q.vp?' including the −3 pair penalty':'')+' · £'+q.cost+' transport'+(reward?' · '+reward:'')+'.';
}
function held(p,o,tradePair){
 const id=o.card,hand=p.hand.slice();
 const count=tradePair?2:1;
 for(let i=0;i<count;i++)hand.splice(hand.indexOf(id),1);
 const breeds=[...new Set(hand)].filter(k=>cards[k]?.breed);
 const income=breeds.reduce((total,k)=>total+cards[k].breed,0);
 const wool=breeds.map(k=>cards[k].wool).sort((a,b)=>b-a).slice(0,p.workers.shearer).reduce((total,n)=>total+n,0);
 return 'Remaining breeds give £'+income+' in breeding or £'+wool+' wool at E before bonuses.';
}

export function comparison(s,lesson,opts,tip,inspect,live=false){
 const focus=tip?.option;
 if(!focus||(!live&&(!lesson||lesson.paused||s.actor!==0))||s.phase==='end'||!opts.includes(focus))return null;
 const p=s.players[s.actor??s.active],kind=focus.id.split(':')[0];
 const others=opts.filter(o=>o!==focus&&o.id.startsWith(kind+':')&&!['back','toggle','none'].includes(key(o)));
 const pair=(title,alternate,read,lesson)=>alternate?{title,alternate,first:read(focus),second:read(alternate),lesson}:null;
 if(kind==='place'&&others.length)return plots(s,p,focus,others,inspect);
 if(kind==='start'||kind==='move'){
   const alt=best(others.filter(o=>o.target!==focus.target),o=>{
     const tile=s.buildings[o.target]?.tile;
     const budget=p.money-(o.cost||0)+(p.hand.includes('Southdown')?3:0);
     const value=o===tip.alternative?25:o.target==='Wellington'?18:
       tile==='F'&&s.sheepMarket.length&&budget>=5?8:tile==='E'&&p.workers.shearer>1?9:
       tile==='A'?6:tile==='B'||tile==='G'?5:tile?2:0;
     return value-(o.cost||0)-(o.steps||0)*.2;
   });
   const race=[focus,alt].some(o=>o?.target==='Wellington');
   return pair('Compare stops',alt,o=>route(s,p,o),kind==='start'?'The first stop is free. A hire helps on later trips. A sheep purchase usually pays off after a reshuffle.':
     race?'An extra stop can improve your sale, but rivals can fill the bonus market while you wait. Compare your open posts before riding.':
     'Only the last stop gives actions. Unused steps do not carry over.');
 }
 if(kind==='hire'){
   const skill=key(focus);
   const alt=best(others.filter(o=>key(o)!==skill),o=>-o.cost+Number(key(o)==='shepherd')*.1);
   return pair('Compare workers',alt,o=>price(o.cost)+' · £'+(p.money-o.cost)+' left. '+jobs[key(o)],
     'Each worker stays on your board until reassigned. The fifth in a row is worth 4 VP if kept.');
 }
 if(kind==='build'&&privateTiles[key(focus)]){
   const alt=best(others,o=>o.vp*2-o.cost);
   return pair('Compare tiles',alt,o=>o.vp+' printed VP · from £'+o.cost+'. '+designActions[key(o)]+'.',
     'On an upgrade, subtract the old tile’s VP. A new building also adds a step to its road.');
 }
 if(kind==='disc'&&discs[key(focus)?.replace(/[ab]$/,'')]){
   const alt=best(others.filter(o=>discs[key(o)?.replace(/[ab]$/,'')]),o=>({cert1:9,hand2:8,wool1:7,aux2a:6,aux4a:5}[key(o)]||1));
   return pair('Compare upgrades',alt,o=>price(sockets.find(d=>d.id===key(o)).cost)+'. '+discs[key(o).replace(/[ab]$/,'')],
     'These are disc costs. Any transport or harbour fee is separate.');
 }
 if(kind==='buy'&&cards[focus.card]){
   const alt=best(others.filter(o=>cards[o.card]),o=>Math.abs(o.cost-focus.cost)+Math.abs(o.vp-focus.vp));
   return pair('Compare breeds',alt,o=>{
     const group=key(o).split('+');
     return price(o.cost)+' · '+o.vp+' printed VP. '+group.map(k=>cards[k].breed+' breeding, '+cards[k].wool+' wool').join(' and ')+'.';
   },'Every copy scores its printed VP. Only one sheep of each breed counts in a sale.');
 }
 if(kind==='trade'||kind==='discard'){
   return pair('Compare what stays',others.find(o=>o.card&&o.card!==focus.card),o=>held(p,o,kind==='trade'&&s.pending[0].mode==='pair'),
     'Each breed counts once in a sale. A duplicate can be useful for a later trade.');
 }
 if(kind==='post'&&post(focus)){
   const q=post(focus);
   const alt=best(others.filter(post),o=>{
     const b=post(o);
     if(b.id==='sheep0')return p.trips===0?100:-100;
     return postValue(p,b)+Math.abs(q.cost-b.cost)+Number(b.dark!==q.dark);
   });
   if(!alt)return null;
   const b=post(alt);
   const note=[q,b].some(v=>v.id==='sheep0')?'Local sheep 0 gives £6 at the cost of 8 VP each time. Check what you need to buy.':
     [q,b].some(v=>['sheep1','sheep3'].includes(v.id))?'Holding both local sheep 1 and 3 costs 3 VP in total. Check where your earlier discs went.':
     q.dark!==b.dark?'The higher transport fee can open up dark disc upgrades. Add the cost of your chosen disc.':
     'Check the transport cost alongside the reward. Every complete £5 kept until scoring earns 1 VP.';
   return pair('Compare deliveries',alt,o=>postDetail(s,p,o),note);
 }
 if(kind==='house'){
   const links=o=>storeBonuses.filter(([a,b])=>a===+key(o)||b===+key(o));
   const partner=(o,a,b)=>a===+key(o)?b:a;
   const connected=(o,a,b)=>p.storeSites.includes(partner(o,a,b));
   const alt=best(others,o=>links(o).reduce((n,[a,b,reward])=>n+(connected(o,a,b)?10:0)+(reward==='4 VP'?4:1),0));
   return pair('Compare storehouses',alt,o=>links(o).map(([a,b,reward])=>
     (connected(o,a,b)?'Now':'Pair with '+(partner(o,a,b)+1))+' · '+reward+'.').join(' '),
     'Release both neighbours to earn the link between them.');
 }
 if(kind==='sail'||kind==='upgrade'){
   const alt=best(opts.filter(o=>o!==focus&&['sail','upgrade'].includes(o.id.split(':')[0])&&o.target),
     o=>4*Number(o.target===focus.target)+2*Number(!o.id.startsWith(kind+':'))+o.steps);
   return pair('Compare voyages',alt,o=>{
     const h=Object.values(harbours).find(h=>h.at.includes(o.target));
     const landing=!h?'Move the ship without opening a harbour.':p.vacatedHarbours?.includes(h.id)?'You transferred this disc. You cannot upgrade here again.':p.harbourIds.includes(h.id)?'You have already opened this harbour.':
       'Future upgrade · '+price(h.cost)+' · '+h.description+'.';
     return plural(o.steps,'step')+'. '+(o.id.startsWith('upgrade:')&&h?price(h.cost)+' · '+h.description+'.':landing);
   },'Opening a harbour takes a sailing step, even if your ship is already there.');
 }
 if(kind==='objective'&&cards[key(focus)]?.tasks){
   const seen=records(s,p,live?p.hand:[...p.hand,...p.discard]);
   const tasks=o=>Object.entries(cards[key(o)].tasks);
   const met=o=>tasks(o).filter(([k,n])=>seen[k]>=n).length;
   const alt=best(others.filter(o=>cards[key(o)]?.tasks),o=>met(o)/tasks(o).length);
   return pair('Compare objectives',alt,o=>{
     const c=cards[key(o)];
     return met(o)+' of '+tasks(o).length+' requirements visible. '+c.task+' · ±'+c.points+' VP.';
   },'Check each card separately. A piece can only count once at scoring. Playing the card commits you to the penalty if unfinished.');
 }
 if(focus.id==='reveal:wool'&&s.pending[0]?.n===1){
   const other=best(opts.filter(o=>o.id.startsWith('reveal:toggle:')&&o.label.startsWith('Reveal ')),o=>cards[o.card].wool);
   return pair('Which fleece?',other,o=>o===focus?o.detail+'. Collect the income and discard this sheep.':
     'Switch to £'+(cards[o.card].wool+p.permWool)+' wool income. Keep the first sheep in hand.',
     'A wool sale of £5 or more allows a delivery. Compare the breeding value you want to keep for Wellington.');
 }
 if(kind==='certs'||focus.id==='reveal:breed'){
   const current=opts.find(o=>o.id==='reveal:breed');
   if(!current)return null;
   const using=o=>o===current?s.pending[0].certs||0:+key(o);
   const sale=o=>current.sale.sum-current.sale.used+using(o);
   const alt=kind==='certs'?current:best(opts.filter(o=>o.id.startsWith('certs:')),o=>Math.abs(sale(o)-sale(current)));
   if(!alt)return null;
   const newly=posts.filter(q=>!q.wool&&q.n>Math.min(sale(focus),sale(alt))&&q.n<=Math.max(sale(focus),sale(alt))&&
     (!q.sea||p.harbourIds.includes(q.sea))&&(q.repeat||!p.posts.includes(q.id)));
   return pair('Compare sale values',alt,o=>'£'+sale(o)+' income · '+plural(p.cert-using(o),'certificate')+' left.',
     newly.length?'The higher value meets the threshold for '+newly.at(-1).label+'. Check transport and disc costs.':'Spending adds £1 per certificate. Saving keeps them available for a later sale.');
 }
 if(kind==='local'&&key(focus)==='pair'&&s.buildings[p.pos]?.tile==='A'){
   const alt=others.find(o=>o.id==='local:hire');
   return pair('Which action first?',alt,o=>key(o)==='pair'?'Trade two matching sheep for £2, bringing your hiring budget to £'+(p.money+2)+'.':
     'Choose a worker with £'+p.money+' now. You can keep the pair or trade it later this visit.',
     'You can take both local actions. Order matters when the best worker costs more than you have.');
 }
 if(kind==='clear'){
   return pair('Compare hazards',best(others,o=>o.vp-o.cost),o=>o.detail+'.',
     'Removing a hazard saves a step on that road for every player. Check which rider reaches it next.');
 }
 if(kind==='path'){
   return pair('Compare trail benefits',others[0],o=>key(o)==='step'?'Reach one more occupied space each turn.':'Keep your money when passing fee spaces.',
     'The longer route helps you reach distant stops. Fee protection pays off on crowded roads.');
 }
 return null;
}

export function compareHTML(s,lesson,opts,tip,inspect,live=false){
 const data=comparison(s,lesson,opts,tip,inspect,live);
 if(!data)return '';
 const {title,alternate,first,second,lesson:note,expanded}=data;
 const index=opts.indexOf(alternate);
 if(index<0)return '';
 const select=!live&&alternate.id.startsWith('place:')?`<label class="lc-picker">Preview a plot
   <select aria-label="Preview a plot">${[tip.option,...opts.filter(o=>o!==tip.option&&o.id.startsWith('place:'))]
     .map(o=>`<option value="${opts.indexOf(o)}" ${o===(inspect||tip.option)?'selected':''}>${esc(o.label)}${o===tip.option?' · Suggested':''}</option>`).join('')}</select></label>`:'';
 return `<details class="lesson-compare"${expanded&&!live?' open':''}>
   <summary>${esc(title)}</summary>
   ${select}
   <div class="lc-choices">
     <div><b>${esc(tip.option.label)}</b><p>${esc(first)}</p></div>
     <div><b>${esc(alternate.label)}</b><p>${esc(second)}</p></div>
   </div>
   <p class="lc-note">${esc(note)}</p>
   <button type="button" data-do="pick:${index}">${select?'':'Choose '}${esc(alternate.label)} <span aria-hidden="true">→</span></button>
 </details>`;
}
