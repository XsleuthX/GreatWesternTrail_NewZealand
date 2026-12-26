import {posts,harbours} from './ports.js';
import {privateTiles} from './actions.js';
import {picture} from './strategy.js';

export const rivals=[
 {name:'Rowan',id:'shepherd',job:'shepherd',label:'Flock breeder',
  route:'Hire shepherds → buy sheep → sell different breeds',
  lesson:'Extra shepherds bring better prices at the sheep market. Even a second copy of a breed scores its printed points, but only one counts in a sale.'},
 {name:'Hazel',id:'builder',job:'craftsman',label:'Trail builder',
  route:'Hire craftsmen → build stops → upgrade',
  lesson:'A new stop can earn fees and offer extra actions. Replacing a building saves money, but only the building left on the trail scores.'},
 {name:'Finn',id:'sailor',job:'sailor',label:'Overseas trader',
  route:'Recruit sailors → open harbours → ship abroad',
  lesson:'Small and medium harbours score directly. Large harbours open foreign posts. To use a post, match its sale threshold and budget for transport.'},
 {name:'Bea',id:'shearer',job:'shearer',label:'Wool merchant',
  route:'Hire shearers → shear different breeds → deliver wool',
  lesson:'Each shearer handles a different breed at the shed. A sale of 5 wool opens the first wool post. Cash helps fund the next purchase.'}
];
const profile=id=>rivals.find(r=>r.id===id);
const post=id=>posts.find(q=>q.id===id);
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const quantity=(n,s,m=s+'s')=>n+' '+(n===1?s:m);
export function rosterHTML(){
 return `<div id="lineup" role="group" aria-label="Choose computer players">${rivals.map(r=>
   `<label><input name="opponent" value="${r.id}" type="checkbox">${picture(r.id)}<span><b>${r.name}</b><small>${r.label}</small></span></label>`).join('')}</div>`;
}
// Only the public transaction is recorded. Do not count unseen cards in a
// deck, private objectives or future draws to assess a rival's plan.
export function trackPlan(notes,old,o,s,id){
 const seat=old.actor??old.active,p=old.players[seat],q=s.players[seat];
 const [kind,key]=o.id.split(':'),r=profile(id);
 const n={bought:0,marketVP:0,sales:0,earned:0,history:[],...notes[seat]};
 let entry='',reason='';
 if(kind==='buy'){
   n.bought+=key.split('+').length;n.marketVP+=o.vp||0;
   entry=o.label+' · '+o.vp+' VP';
   reason=id==='shepherd'?'This brings the printed value of market purchases to '+n.marketVP+' VP. Those points count even if the sheep never reach a sale.':
     id==='shearer'?'Different breeds can be shorn together. Even if this breed is a duplicate, its printed points still count.':'A stronger flock can reach better posts and pay for the next trip.';
 }else if(kind==='hire'){
   const count=q.workers[key];
   entry='Hired a '+key+' for £'+o.cost;
   reason=({craftsman:'A crew of '+count+' can build a tile requiring up to '+count+' craftsmen at the workshop, or pay for the difference on an upgrade.',
     shepherd:'With '+count+' shepherds, compare buying several cheaper sheep with pooling workers for one stronger sheep.',
     sailor:'A crew voyage now has '+quantity(count,'step')+'. Save one step for placing a piece at a harbour.',
     shearer:'At the shed, '+count+' shearers can shear up to '+count+' different breeds. Repeated breeds cannot fill the extra slots.'})[key];
 }else if(kind==='place'){
   const site=s.buildings[o.target],fee=site?.fee||0;
   entry=(old.buildings[o.target]?'Upgraded to ':'Built ')+site.tile+' · '+(o.vp>0?'+':'')+o.vp+' VP';
   reason=(old.buildings[o.target]?'Only the new tile scores. The change is '+o.vp+' VP after removing the old one.':'This adds a new stop with its own actions.')+
     (fee?' Other riders can pay a £'+fee+' fee here.':'');
 }else if(o.id==='reveal:wool'){
   const amount=q.money-p.money;n.sales++;n.earned+=amount;entry='Sold wool for £'+amount;
   reason=amount<5?'This sale earns cash. The first wool post needs 5 wool, so another breed or permanent wool could help.':
    'This clears the first wool threshold. A post still requires an available disc, space and transport money.';
 }else if(q.harbourIds.some(k=>!p.harbourIds.includes(k))){
   const harbour=q.harbourIds.find(k=>!p.harbourIds.includes(k)),h=harbours[harbour],dest=post('sea-'+harbour);
   entry='Opened '+h.name+(dest?'':' · '+h.vp+' printed VP');
   reason=dest?'A '+dest.n+' '+(dest.wool?'wool':'sheep')+' sale now reaches this foreign post. Transport costs £'+dest.cost+'.':
     'This harbour is worth '+h.vp+' VP while occupied. Moving its disc later can give up those points.';
 }else if(q.posts.length>p.posts.length){
   const dest=post(q.posts.at(-1)),pair=['sheep1','sheep3'].includes(dest.id)&&['sheep1','sheep3'].every(k=>q.posts.includes(k))?-3:0;
   entry=dest.label+' · '+(dest.vp+pair)+' VP';
   reason=pair?'Holding both local sheep posts 1 and 3 costs 3 VP once. A larger sale can avoid that pairing.':
     dest.vp<0?'This post gives £6 now at a cost of 8 VP. A larger sale on the next trip can avoid repeating this penalty.':
     dest.vp?'This delivery adds '+dest.vp+' post VP for £'+dest.cost+' transport. The released disc can also improve the next trip.':
     'This post gives a reward and releases a disc. Higher thresholds can earn points directly.';
 }else if(kind==='start'||kind==='move'){
   const tile=s.buildings[q.pos]?.tile;
   if(tile==='A')reason='A '+r.job+' would strengthen this plan. Hiring also uses money that could go toward the next purchase.';
   else reason=({shepherd:{F:'Shepherds can now combine their buying power. Check the printed points and the price of each breed.'},
     builder:{D:'At the workshop, compare building a new stop with replacing a smaller one. An upgrade costs only the difference in crew size.'},
     sailor:{B:!s.flipped?'A crew voyage can open a harbour early, leaving more trips to make use of it.':'',G:'Two sailing actions can split the journey and the harbour upgrade across a single visit.'},
     shearer:{E:'The shed uses the full shearing crew. A variety of breeds increases the sale and can unlock a wool post.'}})[id]?.[tile]||'';
 }else if(kind==='post'&&key!=='back'){
   const d=post(key);
   if(d)reason=d.vp<0?'The fallback post costs 8 VP. It can be the only destination left after a low sale.':
     d.sea?'Opening this harbour earlier made this delivery possible. Check the transport cost before choosing a disc.':'The destination is provisional until a disc is placed.';
 }
 if(entry){
   const added=q.posts.length>p.posts.length&&post(q.posts.at(-1));
   const focus=kind==='hire'&&key===r.job||id==='shepherd'&&kind==='buy'||
     id==='builder'&&kind==='place'||id==='sailor'&&(!!added?.sea||q.harbourIds.some(k=>!p.harbourIds.includes(k)))||
     id==='shearer'&&(!!added?.wool||o.id==='reveal:wool');
   const recent=[{turn:old.turn,entry,focus},...n.history];
   // Keep two decisions from the specialty visible after an unrelated sale.
   const keep=new Set(recent.filter(h=>h.focus).slice(0,2));
   for(const h of recent){if(keep.size===4)break;keep.add(h)}
   n.history=recent.filter(h=>keep.has(h));
 }
 if(kind==='endTurn'){
   const recap=n.history.filter(h=>h.turn===old.turn).reverse();
   if(recap.length)reason='This turn · '+recap.map(h=>h.entry).join(' → ')+'.';
 }
 return {notes:{...notes,[seat]:n},reason};
}
export function planMetric(s,seat,id,notes){
 const p=s.players[seat],n=notes[seat]||{};
 const sites=Object.values(s.buildings).filter(b=>b.owner===seat);
 const delivered=p.posts.map(post);
 switch(id){
 case 'shepherd':return quantity(p.workers.shepherd,'shepherd')+' · '+(n.marketVP||0)+' VP in purchases';
 case 'builder':return quantity(sites.length,'stop')+' · '+sites.reduce((v,b)=>v+(b.vp??privateTiles[b.tile]?.vp??0),0)+' building VP';
 case 'sailor':return quantity(p.harbourIds.length,'harbour')+' · '+quantity(delivered.filter(d=>d.sea).length,'foreign post');
 case 'shearer':return '£'+(n.earned||0)+' from wool · '+quantity(delivered.filter(d=>d.wool).length,'wool post');
 default:return '';
 }
}
export function planBadge(s,seat,id,notes){
 const r=profile(id);if(!r)return '';
 return `<button class="rival-badge" data-do="plans:${seat}" title="Compare the computer players’ strategies">
 ${picture(id)}<span><b>${r.label}</b><small>${planMetric(s,seat,id,notes)}</small></span><em>Compare ›</em></button>`;
}
export function plansHTML(s,plans,notes,focus,totals){
 const cards=s.players.filter(p=>profile(plans[p.id])).sort((a,b)=>(b.id===focus)-(a.id===focus));
 return `<div class="rival-book"><p>Follow the choices behind each plan. Progress measures purchases, income or pieces in play. Only the final score sheet awards points.</p>
 ${cards.map(p=>{
   const id=plans[p.id],r=profile(id),history=notes[p.id]?.history||[];
   const printed=p.posts.map(post).filter(q=>id==='shearer'?q.wool:q.sea).reduce((n,q)=>n+q.vp,0);
   const rows=totals?.[p.id].rows;
   const result=rows&&({shepherd:rows['Flock and bonus cards']+' VP in flock and bonus cards',
    builder:rows.Buildings+' VP in buildings',sailor:rows.Harbours+' harbour VP · '+printed+' foreign post VP',
    shearer:printed+' wool post VP · '+rows['Trading posts']+' VP across all posts'})[id];
   return `<section class="rival-plan" style="--rival:${p.color}"><header>${picture(id)}
    <div><b>${esc(p.name)} · ${r.label}</b><small>${planMetric(s,p.id,id,notes)}</small></div></header>
    <strong>${r.route}</strong><p>${r.lesson}</p>
    ${history.length?`<ol>${history.map(h=>`<li><span>Turn ${h.turn}</span>${esc(h.entry)}</li>`).join('')}</ol>`:''}
    ${result?`<p class="rival-result">${result} · ${totals[p.id].total} VP total</p>`:''}
    <button class="rival-more" data-do="rivalPath:${p.id}">Explore this scoring route →</button></section>`;
 }).join('')}</div>`;
}
export function marginHTML(s,totals){
 const order=s.players.slice().sort((a,b)=>totals[b.id].total-totals[a.id].total);
 const [a,b]=order,x=totals[a.id],y=totals[b.id];
 const gap=x.total-y.total;
 const category=Object.keys(x.rows).sort((i,j)=>(x.rows[j]-y.rows[j])-(x.rows[i]-y.rows[i]))[0];
 const swing=x.rows[category]-y.rows[category];
 if(!gap)return '<p class="score-gap">The leaders tied. Compare the categories below to see how their routes differed.</p>';
 return `<p class="score-gap"><b>${esc(a.name)} led ${esc(b.name)} by ${gap} VP.</b> Biggest advantage · ${category} (${x.rows[category]} vs ${y.rows[category]}, a ${swing} VP gap).</p>`;
}
