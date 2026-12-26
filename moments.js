// Read-only captions for a completed engine choice. Even a local opponent's
// hand, discard identities and future draws stay out of the presentation.
import {cards,score} from './engine.js';
import {posts,harbours,masters} from './ports.js';
import {designActions} from './actions.js';

const count=(n,noun)=>n+' '+(n===1?noun:noun==='craftsman'?'craftsmen':noun+'s');
const join=(...parts)=>parts.filter(Boolean).join(' · ');
const face=(s,t)=>s.flipped&&['B','C','G','H'].includes(t)?t+'2':t;
const siteNames={A:'Hiring hall',B:'Harbour office',C:'Exchange',D:'Workshop',
  E:'Shearing shed',F:'Sheep market',G:'Shipyard',H:'Trading house'};
const workerTips={
  shepherd:'More shepherds can team up to buy valuable sheep at lower prices.',
  shearer:'The shearing shed can shear one different breed per shearer.',
  sailor:'Each sailor adds a step to a crew voyage, including the step needed to open a harbour.',
  craftsman:'More craftsmen allow bigger buildings and larger upgrades.'
};
const auxTips={
  money:'Extra cash pays for purchases or tolls later on the trail.',
  cycle:'Draw first and then discard the same number to improve the mix of breeds.',
  cert:'Each temporary certificate can add £1 to a future Wellington sale.',
  sail:'A sailing step can move the ship or open a harbour at its current space.',
  path:'Pathfinder opens building plots and earns points at marked milestones.'
};
const workerNames={craftsman:'Craftsman',sailor:'Sailor',shepherd:'Shepherd',shearer:'Shearer'};
const discBenefits={
  capacity:'The higher limit allows five temporary certificates to be saved for a sale.',
  wool1:'Permanent wool adds £1 to every wool sale.',
  wool2:'Two permanent wool add £2 to every wool sale.',
  cert1:'A permanent certificate adds £1 to every Wellington sale and raises the delivery value by one.',
  cert2:'A permanent certificate adds £1 to every Wellington sale and raises the delivery value by one.',
  step:'The rider can travel one extra stop on each normal move.',
  hand1:'The larger hand can hold one more breed for a future sale.',
  hand2:'The larger hand can hold one more breed and this upgrade is worth 3 VP.'
};
const resourceKeys=[
  ['money','goldcoin','Pounds'],['gold','gold','Gold'],['cert','certificate','Certificates'],
  ['exchange','exchange','Exchange'],['pathfinder','map','Pathfinder'],['steps','path','Steps'],
  ['permCert','certificate','Permanent cert.'],['permWool','bag','Permanent wool'],
  ['limit','card','Hand limit'],['certLimit','certificate','Cert. limit'],['houses','home','Storehouses']
];
const cardName=id=>cards[id]?.name;
const countIn=(a,id)=>a.filter(v=>v===id).length;

// Only count points that can be verified from public pieces. A purchase is
// visible in the market or supply even if every stack in a room is masked.
// Money, conditional objectives and harbourmaster totals wait for scoring.
function boardPoints(s,p){
  const publicPlayer={...p,deck:[],discard:[],hand:[],objectives:[],masters:[]};
  const {rows,total}=score({...s,players:{[p.id]:publicPlayer}},p.id);
  return total-rows.Pounds;
}
function effects(a,b,p,q,bought,gained){
  const changes=[];
  const add=(key,label,delta)=>{if(delta)changes.push({key,label,delta})};
  for(const [field,key,label] of resourceKeys)add(key,label,q[field]-p[field]);
  for(const [type,label] of Object.entries(workerNames))add('people',label,q.workers[type]-p.workers[type]);
  const newCards=[...bought,...gained];
  const vp=boardPoints(b,q)-boardPoints(a,p)+newCards.reduce((n,id)=>n+(cards[id]?.vp||0),0);
  add('star','VP',vp);
  add('book','Committed',q.objectives.length-p.objectives.length);
  add('card','In hand',q.hand.length-p.hand.length);
  if(newCards.length)add('card',newCards.every(id=>cards[id]?.type==='sheep')?'Sheep':'Cards',newCards.length);
  return changes;
}

// Observer snapshots include only public state and sometimes a travel path.
// Infer observable actions without guessing at an opponent's card selection.
function observed(a,b,p,q,o,bought,gained){
  if(a.active!==b.active||b.phase==='end')return 'endTurn';
  if(q.trips>p.trips)return 'foresightB';
  if(q.pos!==p.pos)return a.phase==='first'?'start':'move';
  if(q.posts.length>p.posts.length)return 'disc';
  if(q.harbourIds.length>p.harbourIds.length)return q.houses>p.houses?'house':'disc';
  if(q.masters.length>p.masters.length)return 'master';
  if(q.objectives.length>p.objectives.length)return 'objective:effect';
  if(q.bonuses.length>p.bonuses.length)return 'invest';
  if(q.hazards.length>p.hazards.length)return 'clear';
  if(p.discs.length>q.discs.length)return 'disc:'+p.discs.find(id=>!q.discs.includes(id));
  if(o.sea||q.ship!==p.ship)return 'sail:'+q.ship;
  if(bought.length)return 'buy';
  if(gained.length&&q.gold<p.gold)return 'gold:'+gained[0];
  for(const type in q.workers)if(q.workers[type]>p.workers[type])return 'hire:'+type;
  const site=Object.keys(b.buildings).find(id=>a.buildings[id]?.tile!==b.buildings[id].tile);
  if(site)return 'place:'+site;
  if(q.exchange<p.exchange)return 'token:'+(q.exchange===p.exchange-2?'remove':q.hand.length-p.hand.length);
  const prev=a.pending[0]?.type,next=b.pending[0]?.type;
  if(prev==='discard')return 'discard';
  if(prev==='foresightA'&&next==='foresightB')return 'foresightA:'+a.foresightA.findIndex((t,i)=>t&&!b.foresightA[i]);
  if(prev==='income'&&next==='deliver')return 'reveal:breed';
  if(prev==='wool'&&q.money>p.money)return 'reveal:wool';
  if(next==='postDisc'&&prev!==next)return 'post';
  if(next==='upgradePort'&&prev!==next)return 'upgrade';
  if(next==='playCard'||next==='playObjective')return 'play';
  if(next==='discard'&&q.hand.length>p.hand.length)return 'cycle';
  if(prev==='trade'&&q.hand.length<p.hand.length)return 'trade';
  if(prev==='objective'&&next!==prev&&q.deck.length+q.discard.length>p.deck.length+p.discard.length)return 'objective';
  if(prev==='playCard'&&next!==prev)return 'card';
  if(q.pathfinder>p.pathfinder)return 'local:path';
  if(q.cert>p.cert)return 'local:cert';
  if(q.money>p.money)return 'local:money';
  if(q.gold>p.gold)return 'local:gold';
  if(next&&!prev)return 'local:'+next;
  return '';
}

function location(a,q){
  const site=a.buildings[q.pos],hazard=a.hazards[q.pos];
  if(hazard)return [hazard.type==='rock'?'Rockfall':'Flood','Stopping at a hazard allows a single auxiliary action.',hazard.type];
  if(!site)return ['Wellington','Sell different breeds, deliver to a post and restock both markets.',''];
  const t=face(a,site.tile);
  if(site.owner>=0)return ['Building '+t,site.owner===q.id?'An owner can use the separate actions on this building.':'A rival’s building offers a single auxiliary action.',t];
  const reason={
    A:'A pair can fund a hire in the same visit.',
    B:'Exploration and an objective share a slot, but the crew can still sail.',
    B2:'This side lets a player explore even after taking an objective.',
    C:'Gold buys bonus cards, while pounds buy tiles from completed rows.',
    C2:'A second investment here costs £3 extra.',
    D:'The workshop can turn cash into a permanent stop on the trail.',
    E:'Wool brings in cash before Wellington and leaves space for fresh cards.',
    F:'Adding a new breed can increase the value of the next flock.',
    G:'Two sailing actions can reach a harbour and open it in one visit.',
    G2:'Each of the two voyages uses the full crew.',
    H:'This stop offers shearing, investment and hazard removal.',
    H2:'This stop offers a choice of an auxiliary action or an objective alongside hazard removal.'
  };
  return [siteNames[site.tile],reason[t],t];
}

// The optional player field identifies the seat acting during a remote
// out-of-turn exchange. The actor may already have changed in the new state.
export function describeMove(before,option,after){
  const a=before,b=after,o=typeof option==='string'?{id:option}:option||{};
  const exchangeSeat=!o.id&&a.players.find(x=>b.players[x.id].exchange<x.exchange);
  const index=o.player??exchangeSeat?.id??a.actor??a.active,p=a.players[index],q=b.players[index];
  const e=a.pending[0]||{},next=b.pending[0]||{};
  const gained=Object.keys(a.supply).filter(id=>b.supply[id]<a.supply[id]);
  const bought=a.sheepMarket.filter((id,i)=>countIn(a.sheepMarket.slice(0,i+1),id)>countIn(b.sheepMarket,id));
  const [type,k]=(o.id||observed(a,b,p,q,o,bought,gained)).split(':');
  const changes=effects(a,b,p,q,bought,gained);
  const say=(title,detail,why,icon,art='')=>({title,detail,why,icon,art,changes});
  const tile=face(a,a.buildings[p.pos]?.tile),n=q.hand.length-p.hand.length;
  const award=gained.map(cardName).join(' + ');
  const newCard=p.topDeck?'Top of draw stack':'Added to discard pile';
  const fallback=()=>say('Chose an action',o.group||'At the table','Each choice resolves before the next action begins.',changes[0]?.key||'check');
  if(k==='back'||type==='back')return say('Reconsidered','Returned to the previous choice','Checking a choice lets a player compare costs before paying.','back');
  if(type==='start'||type==='move'){
    const [name,why,art]=location(a,q),steps=o.steps??o.path?.slice(1).filter(id=>a.buildings[id]||a.hazards[id]||id==='Wellington').length;
    if(type==='start')return say('Started at '+name,'First stop · Free choice',why,'path',art);
    const tolls=o.fees?.filter(f=>f.paid).map(f=>'£'+f.paid+' to '+(f.owner<0?'bank':a.players[f.owner].name));
    return say('Rode to '+name,join(steps&&count(steps,'step'),tolls?.join(', ')||(q.money<p.money?'£'+(p.money-q.money)+' in fees':'No fee')),why,'path',art);
  }
  if(type==='endTurn'){
    const final=a.finalBy!==null;
    if(final&&a.players.length===1)return say('Finished the score challenge','Final turn · No refill',
      'The market is full. Your total includes the 5 VP market token.','star');
    return say(b.phase==='end'?'Finished the game':'Ended the turn',
      final?'Final round · No refill':n>0?'Drew '+count(n,'card'):'No refill needed',
      final?'The last market row gives every other player one final turn.':'Cards kept in hand stay there while empty spaces refill up to the hand limit.','card');
  }
  if(type==='discard')return say('Discarded a card',count(q.hand.length,'card')+' in hand',
    a.phase==='first'?'Later players start with extra cards and choose four to keep.':'Keeping several breeds helps because each breed counts once per sale.','card');
  if(type==='token'&&k==='remove')return say('Removed a Shropshire','Out of the flock for good','Removing a weak card makes stronger breeds more likely to appear.','exchange','Shropshire');
  if(['token','cycle','wool'].includes(type))return say(type==='wool'?'Used a spare shearer':type==='token'?'Spent an exchange token':'Cycled cards',
    'Drew '+count(n,'card')+' · Discard '+n,auxTips.cycle,'exchange');
  if(type==='auxiliary')return say('Chose the alternative','One single auxiliary action','Taking this option gives up all local actions at the stop.','exchange');
  if(type==='aux'){
    const titles={money:'Collected cash',cycle:'Cycled cards',sail:'Prepared to sail',path:'Advanced on Pathfinder',cert:'Bought certificates'};
    return say(titles[k],k==='cycle'?'Drew '+n+' · Discard '+n:k==='sail'?o.label||'Choose a voyage':o.id.endsWith(':2')?'Double auxiliary action':'Single auxiliary action',
      auxTips[k],{money:'goldcoin',cycle:'exchange',sail:'boat',path:'map',cert:'certificate'}[k]);
  }
  if(type==='path')return say(k==='step'?'Extended travel range':'Secured free passage','Pathfinder · 11',
    k==='step'?'One extra step applies to every future trail move.':'All remaining trail fees are waived for this rider.','map');
  if(type==='local'){
    const info={
      path:['Advanced on Pathfinder','map',auxTips.path],gold:['Collected gold','gold','A player can hold five gold and spend it on bonus cards.'],
      money:['Collected cash','goldcoin',auxTips.money],cert:['Gained certificates','certificate',auxTips.cert],
      exchange:['Took an exchange token','exchange','One token can refresh up to two cards.'],
      wool:['Prepared a wool sale','bag','Each different breed contributes its wool value once.'],
      market:['Visited the sheep market','bag',workerTips.shepherd],pair:['Chose a pair to trade','card','A matching pair can fund another action at this building.'],
      objective:['Reviewed objectives','book','A goal that fits the current plan may score without extra detours.'],
      aux:['Reviewed station actions','exchange','This auxiliary slot can be used alongside separate local actions.'],
      build:['Planned construction','home','A new building changes the route for everyone.'],
      hazard:['Looked for a hazard','map','Removing a hazard brings points and shortens that route for all riders.'],
      hire:['Checked the job market','people','The worker’s row sets the price, so compare rows for the same skill.'],
      invest:['Reviewed bonus tiles','star','Only completed market rows are open for investment.'],
      sail:['Planned a voyage','boat','Opening a harbour costs one step beyond the journey there.'],
      ride:['Planned another ride','path','A bonus ride brings a new stop and its local actions.'],
      cycle:['Prepared to cycle cards','exchange',auxTips.cycle],
      risk:['Chose a risk action','card','This plot trades one sheep for an extra reward.'],
      discard:[n<0?'Traded a sheep':'Prepared to trade','card','A trade pays now and makes room for a new card at refill.'],
      hazards:['Cashed in hazard pairs','map','Every pair of cleared hazards earns £7 and two Pathfinder steps here.'],
      romney:['Added a Romney','card','Romney brings a breeding value of 3 and scores 3 VP.'],
      remote:['Scouted distant harbours','boat','Remote placement allows a storehouse without a normal voyage.'],
      post13:['Chose wool post 13','boat','This building offers a direct delivery for £7.']
    };
    const [title,icon,why]=info[info[k]?k:k?.replace(/-?\d+$/,'')]||[];
    if(!title)return fallback();
    return say(k==='gold'&&q.gold===p.gold?'Reached the gold limit':title,
      changes.length?join(tile&&'Building '+tile,k==='path'&&'Space '+q.pathfinder):o.detail||o.label||'Local action',why,icon,k==='romney'?'Romney':tile);
  }
  if(type==='hire')return say('Hired a '+k,count(q.workers[k],k)+' at the station',
    q.workers[k]===5?'A full row of five workers is worth 4 VP at scoring.':workerTips[k],'people',k);
  if(type==='worker')return say('Claimed a hiring bonus',o.label||'New worker reward',
    'Some worker spaces offer an immediate benefit alongside the worker’s ongoing skill.',changes[0]?.key||'people');
  if(type==='trade')return say(n===-2?'Traded a matching pair':'Traded a sheep',count(-n,'card')+' to the discard pile',
    n===-2?'A pair turns duplicates into cash before the next hire.':'That sheep can return when the discard pile becomes the new draw stack.','card');
  if(type==='build')return say('Selected building '+k,designActions[k],
    'Upgrading an existing plot only requires the difference in craftsmen.','home',k);
  if(type==='place'){
    const old=a.buildings[k],building=b.buildings[k];
    return say(old?'Upgraded '+old.tile+' to '+building.tile:'Built '+building.tile,
      join('Plot '+k,building.fee&&'£'+building.fee+' toll'),building.fee?'Other riders pay this owner when they pass or stop here.':'This plot now counts as a stop and offers its owner new actions.','home',building.tile);
  }
  if(type==='market')return say('Revealed more sheep',count(b.sheepMarket.length-a.sheepMarket.length,'card')+' added to market',
    'One shepherd can bring up to two more sheep into the market.','bag','shepherd');
  if(type==='buy'||type==='take'||type==='gold'){
    const ids=type==='buy'?bought:gained,id=ids[0],card=cards[id];
    const destination=e.type==='specialSheep'&&q.money<p.money?'Top of draw stack':newCard;
    return say((q.money<p.money||q.gold<p.gold?'Bought ':'Took ')+ids.map(cardName).join(' + '),
      join(destination,card?.breed&&ids.length===1&&card.breed+' breeding · '+card.wool+' wool'),
      card?.type==='objective'?'This objective stays optional until it is played.':card?.breed?'A new breed can add to a sale even when every existing breed already counts.':'This card will offer an extra action when it reaches the hand.',
      type==='gold'?'gold':'card',id);
  }
  if(type==='clear'){
    const hazard=q.hazards.at(-1);
    return say('Cleared a '+(hazard.type==='rock'?'rockfall':'flood'),award?'Gained '+award:'Card supply empty',
      'This stop and its fee disappear from the trail for everyone.','map',hazard.type);
  }
  if(type==='invest'){
    const t=q.bonuses.at(-1);
    const bonus={
      cert:'Permanent certificate',wool:'Permanent wool',remove:'Hazard removed',dog:'Sheepdog bonus',bird:'Kōtare bonus',
      tokens:'Three exchanges',token:'Exchange token',points:'Victory points',ferry:'Ferry bonus',romney:'Starter sheep retired',joker:'Joker worker'
    };
    return say('Bought a bonus tile',join(bonus[t.type],!['bird','dog','ferry'].includes(t.type)&&award&&'Gained '+award),
      t.type==='joker'?'A joker can fill a worker slot without taking a job from the market.':'Buying a tile from a completed row leaves the market marker in place.','star',gained[0]);
  }
  if(type==='play')return say('Selected a hand card',next.type==='playObjective'?'Considering a commitment':'Choosing an effect',
    'Playing a card between actions leaves the building’s other slots available.','card');
  if(type==='card')return say('Played an action card',o.label||'Resolved the card effect',
    'The replacement card is drawn after the effect finishes.',changes[0]?.key||'card');
  if(type==='objective'){
    if(q.objectives.length>p.objectives.length){
      const id=q.objectives.at(-1),goal=cards[id];
      return say('Committed to '+goal.name,goal.task,
        'Completing this task scores '+goal.points+' VP, while missing it costs '+goal.points+' VP.','book',id);
    }
    const known=k&&k!=='draw'&&a.objectiveDisplay.includes(k);
    return say(known?'Took '+cardName(k):'Took an objective',known?cards[k].task:newCard,
      'Unplayed objectives can score when fulfilled and carry no penalty for missing them.','book',known?k:'');
  }
  if(type==='reveal'){
    if(k==='toggle')return say('Adjusted the sale','Changed the selection','Only one sheep per breed can count toward this sale.','card');
    const wool=k==='wool',total=q.money-p.money,bonus=wool?p.permWool:p.permCert+p.cert-q.cert;
    return say(wool?'Sold wool':'Sold a flock',join(count(-n,'breed')+(bonus?' + '+bonus+(wool?' wool':' cert.'):''),
      wool&&total<5?'Wool posts start at 5':'Posts up to '+total),
      wool?'Sheared sheep go to the discard pile, leaving room at the next refill.':'Each breed counts once, with certificates raising both income and delivery value.','goldcoin');
  }
  if(type==='certs')return say(+k?'Selected '+count(+k,'certificate'):'Saved certificates','Wellington · Before the sale',
    'The sale spends the selected certificates and adds £1 for each one.','certificate');
  if(type==='post'){
    const post=posts.find(x=>x.id===k);
    return say(post?'Chose '+post.label:'Selected a trading post',post?join(post.cost?'£'+post.cost+' transport':'Free transport',post.reward):'Choose a disc',
      post?.id==='sheep0'?'Post 0 always offers £6, with a penalty of 8 VP per delivery.':'The post number is the minimum sale value needed to deliver there.','boat');
  }
  if(type==='disc'&&e.type!=='upgradePort'){
    if(k==='none')return say('No disc available','Delivery skipped','A delivery needs a disc from the station or an eligible harbour.','follow');
    const aux=p.aux.findIndex((v,i)=>q.aux[i]>v);
    const ability=aux>=0?(p.aux[aux]?'Double ':'Unlock ')+['cash','draw and discard','certificate','ship','Pathfinder'][aux]:o.label||'Released a disc';
    if(q.posts.length>p.posts.length){
      const post=posts.find(x=>x.id===q.posts.at(-1));
      const pair=['sheep1','sheep3'].includes(post.id)&&q.posts.includes('sheep1')&&q.posts.includes('sheep3');
      return say('Delivered to '+post.label,join(ability,award,post.reward==='Objective'&&'Choose an objective',pair&&'−3 VP pair'),
        pair?'Discs at both sheep posts 1 and 3 cost 3 VP together.':post.repeat?'This post accepts repeat deliveries from the same player.':'This player will need a different post for the next delivery.','boat',gained[0]);
    }
    return say('Released a disc',join('Pathfinder 0',ability),
      aux>=0?Object.values(auxTips)[aux]:discBenefits[k]||'The first disc opens a station benefit before the first ride.',
      aux>=0?['goldcoin','exchange','certificate','boat','map'][aux]:changes.find(c=>c.key!=='goldcoin')?.key||'follow');
  }
  if(type==='sail'){
    const harbour=Object.values(harbours).find(h=>h.at.includes(q.ship));
    const destination=harbour?.name||(q.ship==='dock'?'the dock':'open sea '+q.ship.toUpperCase());
    return say('Sailed to '+destination,join(o.path&&count(o.path.length-1,'step'),'No upgrade'),
      'A ship stays at its destination so a later voyage can start there.','boat');
  }
  if(type==='upgrade'){
    const h=Object.values(harbours).find(x=>x.at.includes(k));
    return say(h?'Chose '+h.name:'Chose a harbour',h?.description||'Preparing an upgrade',
      h?.medium?'A medium harbour needs a disc and may offer a harbourmaster.':'A storehouse opens this harbour and can complete a pair on the station.','boat');
  }
  if(type==='house'||type==='disc'){
    const h=harbours[q.harbourIds.at(-1)];
    const piece=type==='house'?'Storehouse '+(q.storeSites.at(-1)+1):o.label||'Disc placed';
    return say('Opened '+h.name,join(piece,h.type==='Large'?h.description:award,h.reset&&'Back to dock'),
      h.type==='Large'?'The matching foreign post is now available on a future sale.':h.medium?'A hired worker can become harbourmaster if the tile is still available.':'Releasing linked storehouses unlocks extra station rewards.',
      type==='house'?'home':'boat',gained[0]);
  }
  if(type==='master'){
    const master=masters[q.masters.at(-1)];
    return say('Appointed a harbourmaster',master[1],'Moving a worker from the station opens a new way to score.','people',Object.keys(q.workers).find(w=>q.workers[w]<p.workers[w]));
  }
  if(type==='store')return say('Claimed a storehouse bonus',o.label||'Linked pair','Releasing both pieces in a linked pair unlocks the printed benefit.','home');
  if(type==='foresightA'){
    const t=a.foresightA[k],worker=workerNames[t?.type];
    if(!t)return fallback();
    const added=worker?b.jobs[t.type].length>a.jobs[t.type].length:Object.keys(b.hazards).length>Object.keys(a.hazards).length;
    const name=worker||(t.type==='rock'?'Rockfall':'Flood');
    return say(added?worker?'Restocked the job market':'Added a trail hazard':'Returned a tile to the box',
      join(name,t.fee&&'£'+t.fee+' fee'),!added?'All spaces for this tile are full.':worker?'Any player can now hire this worker from the market.':'Riders on this route must count another step and pay the fee if they can.',worker?'people':'map',t.type);
  }
  if(type==='foresightB'){
    if(a.finalBy!==null)return say('Set aside a bonus tile','Returned to the trailhead','The market is closed for the remaining final turns.','star');
    const complete=b.marker>a.marker,last=b.finalBy!==null;
    const finish=a.players.length===1?'The market token earns 5 VP. End this turn to see your score.':'Each other player now has one final turn.';
    return say(last?'Claimed the market token':complete?'Completed bonus row '+b.marker:'Added a bonus tile',
      join(!complete&&'Row '+(a.marker+1)+' of 7','Returned to the trailhead'),
      last?finish:b.flipped!==a.flipped?'Buildings B, C, G and H now offer their second set of actions.':
      complete?'Everyone can now invest in tiles from this completed row.':'The tile becomes available for purchase when the row fills.','star');
  }
  if(type==='empty')return say('Supply exhausted','No tile to place','Wellington continues with the next step.','bag');
  if(type==='skip'||type==='port')return say(o.label==='Finish shopping'?'Finished shopping':'Passed',o.detail||o.label||'Optional action',
    e.type==='deliver'?'Skipping a wool delivery keeps the sale income and saves the disc.':'Optional effects can be passed to conserve resources or move on.','next');
  return fallback();
}
