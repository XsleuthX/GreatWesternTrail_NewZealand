import {cards,score,marketSize} from './engine.js';
import {posts,harbours,masters,objectiveCards,portChoices,sockets,tradingPostPoints} from './ports.js';

// Only price known pieces. A score for a whole hand would leak hidden cards,
// overlap objectives and count rewards the player has yet to choose.
const postById=Object.fromEntries(posts.map(q=>[q.id,q]));
const byApproach=Object.fromEntries(Object.values(harbours).flatMap(h=>h.at.map(at=>[at,h])));
const sign=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
const numeral=n=>n<0?sign(n):String(n);
const change=(vp,note,extra={})=>({vp,note,...extra});
const supplyVP=(s,id)=>s.supply[id]>0?cards[id]?.vp||0:0;
const amount=text=>Number(text?.match(/£(\d+)/)?.[1]);
const include=(...parts)=>parts.filter(Boolean).join(' · ');
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Use the game's own tally for milestones, store pairs and harbour links.
// Never call act() or inspect a pile, a hand, or any random state.
function rows(s,p,patch={}){
  const visible={id:p.id,posts:p.posts,discs:p.discs,harbourIds:p.harbourIds,storeSites:p.storeSites,
    workers:p.workers,money:p.money,houses:p.houses,pathfinder:p.pathfinder,hazards:p.hazards,bonuses:p.bonuses,
    masters:[],objectives:[],hand:[],deck:[],discard:[],...patch};
  return score({buildings:s.buildings,players:{[p.id]:visible},finalBy:s.finalBy},p.id).rows;
}

function postPoints(s,p,q){
  const before=tradingPostPoints(p.posts),after=tradingPostPoints([...p.posts,q.id]);
  const reward=supplyVP(s,q.reward);
  const pair=after-before<q.vp;
  return change(after-before+reward,include('Posts '+numeral(before)+' → '+numeral(after),
    pair?'1 + 3 pair':null,
    reward?'Romney '+sign(reward):q.reward==='Romney'?'No Romney left':null),{pair});
}

function destination(s,p,q,account=p){
  const discs=portChoices(s,account,{type:'postDisc',post:q.id},{});
  if(discs.some(a=>a.id==='disc:none'))return change(0,'No disc to place',{empty:true});
  const base=postPoints(s,p,q);
  // If every disc is already out, the only legal choice can be a transfer.
  // Include the smallest unavoidable loss of harbour points in that estimate.
  const transfers=discs.filter(a=>a.id.startsWith('disc:from-'));
  if(!transfers.length)return base;
  const lost=Math.min(...transfers.map(a=>harbours[a.id.slice(10)].vp));
  return change(base.vp-lost,include(base.note,'Transfer costs at least '+lost+' VP'),{estimate:true,pair:base.pair,transfer:lost});
}

// The estimate and Hint must agree on unlocks, fees, discs and the 1 + 3
// penalty. A locked sale has already put the income in the player's purse.
export function deliveryOptions(s,p,income,{wool=false,cash=p.money+income}={}){
  const after={posts:p.posts,discs:p.discs,aux:p.aux,harbourIds:p.harbourIds,money:cash};
  return portChoices(s,after,{type:'deliver',wool,n:income},{})
    .filter(a=>a.id.startsWith('post:')).map(a=>{
      const q=postById[a.id.slice(5)];
      return {q,...destination(s,p,q,after)};
    }).sort((a,b)=>b.vp-a.vp||b.q.n-a.q.n);
}

function saleEstimate(s,p,o){
  // Compare the actual legal posts before locking the sale. Changing a
  // certificate can avoid the forced 0 post or the 1 + 3 penalty.
  const wool=o.id==='reveal:wool';
  const income=amount(o.id.startsWith('certs:')?o.detail:o.label);
  if(!Number.isFinite(income)||wool&&income<5)return null;
  const [best]=deliveryOptions(s,p,income,{wool});
  if(!best)return null;
  if(best.empty)return best;
  return change(best.vp,include('Top post',best.q.label,best.pair?'1 + 3 pair':null),{estimate:true});
}

function placement(s,p,o,kind,key){
  if(key==='back')return null;
  if(kind==='post'){
    const q=postById[key];
    if(!q)return null;
    return destination(s,p,q);
  }
  const current=s.pending[0];
  const post=current?.type==='postDisc'&&(postById[current.post]||posts.find(q=>s.prompt?.startsWith(q.label+' ·')));
  if(kind==='disc'&&key==='none')return change(0,'No delivery or reward');
  const harbour=byApproach[o.target];
  const movedFrom=kind==='disc'&&key.startsWith('from-')?key.slice(5):null;
  const slot=kind==='disc'&&sockets.find(d=>d.id===key);
  const prev=rows(s,p);
  const ports=p.harbourIds.filter(id=>id!==movedFrom);
  if(harbour)ports.push(harbour.id);
  const next=rows(s,p,{harbourIds:ports,discs:slot?p.discs.filter(id=>id!==key):p.discs,
    storeSites:kind==='house'?[...p.storeSites,Number(key)]:p.storeSites});
  const hand=next['Hand upgrade']-prev['Hand upgrade'];
  const stores=next['Workers and stores']-prev['Workers and stores'];
  const port=next.Harbours-prev.Harbours;
  const reward=harbour?.reward;
  const bonus=supplyVP(s,typeof reward==='number'?s.bonusStacks[reward]:reward);
  const entry=post&&postPoints(s,p,post);
  const points=(entry?.vp||0)+hand+port+stores+bonus;
  const info=include(entry?.note,port?'Harbours '+prev.Harbours+' → '+next.Harbours:null,
    bonus?'Card '+sign(bonus):null,stores?'Store pair '+sign(stores):null,hand?'Hand '+sign(hand):null);
  if(info){
    const fee=(slot?.cost||0)+(post?.cost||0)+(harbour?.cost||0);
    const cash=post?.id==='sheep0'?6:post?.id==='sheep1'?2:0;
    const purse=kind!=='upgrade'&&cash!==fee?'£'+(p.money+cash-fee)+' left':null;
    return change(points,include(info,purse));
  }
  if(harbour?.type==='Large')return change(0,'Score on delivery');
  return null;
}

function pathPoints(s,p,n){
  if(!Number.isFinite(n))return null;
  const end=Math.min(16,p.pathfinder+n);
  const vp=rows(s,p,{pathfinder:end}).Pathfinder-rows(s,p).Pathfinder;
  return vp?change(vp,'Pathfinder '+p.pathfinder+' → '+end):null;
}

function objective(goal,commit){
  const value=goal.points;
  return commit?change(null,'If met / missed',{label:'+'+value+' / −'+value+' VP',risk:true}):
    change(null,'Optional until played',{label:'Up to '+value+' VP'});
}

export function scorePreview(s,o,seat=s.actor??s.active){
  const p=s.players[seat];
  if(!o?.id||!p)return null;
  const [kind,key,index,param]=o.id.split(':');
  if(['post','disc','house','upgrade'].includes(kind))return placement(s,p,o,kind,key);
  if(kind==='certs'||kind==='reveal'&&key!=='toggle')return saleEstimate(s,p,o);
  if(kind==='objective'&&key==='draw')return change(null,'Optional until played',{label:'Up to 3 VP'});
  if(kind==='objective'&&s.pending[0]?.type==='playObjective'){
    const card=objectiveCards[s.pending[0].card]||Object.values(objectiveCards).find(goal=>goal.name===s.prompt);
    if(card)return objective(card,true);
  }
  if(['gold','objective','play'].includes(kind)&&objectiveCards[key])return objective(objectiveCards[key],kind==='play');
  if(kind==='gold')return change(cards[key].vp,'Bonus card');
  if(kind==='place')return change(o.vp,s.buildings[key]?'After replacing the old tile':'New building');
  if(kind==='build'&&key!=='back')return change(null,'Check the plot for net VP',{label:o.vp+' VP tile'});
  if(kind==='buy')return change(o.vp,'Flock');
  if(kind==='clear')return change(o.vp,'Collected hazard');
  if(kind==='take'&&key==='Romney'||kind==='local'&&key==='romney')return change(supplyVP(s,'Romney'),'Flock');
  if(kind==='hire'&&p.workers[key]===4)return change(4,'Full worker row');
  if(kind==='master'){
    const loss=p.workers[key==='forfeit'?index:key]===5;
    const path=key!=='forfeit'&&o.detail?.startsWith(masters.hazard[0])&&pathPoints(s,p,4);
    if(loss||path)return change((path?.vp||0)-(loss?4:0),include(loss?'Full row −4':null,
      path?'Pathfinder '+sign(path.vp):null,'Before master bonus'));
  }
  if(kind==='invest'){
    const tile=s.bonusMarket[key]?.[index];
    if(!tile)return null;
    const extra=tile.type==='remove'?s.hazards[param]?.vp:tile.type==='bird'?pathPoints(s,p,2)?.vp:
      tile.type==='romney'?supplyVP(s,'Romney'):tile.type==='joker'&&p.workers[param]===4?4:0;
    return change(o.vp+(extra||0),extra?'Tile '+sign(o.vp)+' and reward '+sign(extra):'Bonus tile');
  }
  if(kind==='local'&&key==='path')return pathPoints(s,p,Number(o.label?.match(/\d+/)?.[0]));
  if(kind==='local'&&key==='hazards')return pathPoints(s,p,2*Math.floor(p.hazards.length/2));
  if(kind==='aux'&&key==='path')return pathPoints(s,p,Number(index));
  if((kind==='worker'||kind==='card')&&key==='path')return pathPoints(s,p,1);
  if(kind==='foresightB'&&s.finalBy===null&&s.marker===6&&s.bonusMarket[6].indexOf(null,4-marketSize(s))===3)
    return change(5,'Market token · Final round');
  return null;
}

export function previewHTML(s,o,seat){
  const item=scorePreview(s,o,seat);
  if(!item)return '';
  const state=item.vp<0?'loss':item.risk?'risk':item.vp>0?'gain':'neutral';
  const label=item.label??((item.estimate?'Estimate ':'')+sign(item.vp)+' VP');
  return `<small class="vp-preview ${state}"><b>${escapeText(label)}</b>${escapeText(item.note)}</small>`;
}

// The station and market recreate their readouts each time a piece is selected.
export function decoratePreviews(sheet,s,available,seat){
  if(!sheet||!available?.length)return;
  for(const btn of sheet.querySelectorAll('.pb-read [data-do^="pick:"],.mk-confirm[data-do^="pick:"]')){
    const label=btn.querySelector('span');
    if(label?.querySelector('.vp-preview')||btn.previousElementSibling?.matches('.vp-preview'))continue;
    const html=previewHTML(s,available[Number(btn.dataset.do.slice(5))],seat);
    if(html)(label||btn).insertAdjacentHTML(label?'beforeend':'beforebegin',html);
  }
}
