import {cards,routes} from './engine.js';
import {posts,harbours} from './ports.js';

// Describe the pieces that actually changed places. These coordinates refer to
// the spots in the board renderers, independent of viewport size or camera.
const spot=(board,key)=>({board,spot:String(key)});
const station=key=>spot('station',key);
const bank=key=>spot('bank',key);
const hand=key=>spot('hand',key);
const port=id=>spot('harbours','port:'+id);
const job=(kind,row)=>spot('jobs','job:'+kind+':'+row);
const lane=(kind,index)=>station('worker:'+kind+':'+index);
const tile=(row,col)=>spot('jobs','tile:'+row+':'+col);
const pen=id=>spot('sheep','sheep:'+id);
const track=n=>spot('path','path:'+n);
const stock=id=>spot(id.startsWith('Bonus')?'cards':'sheep','supply:'+id);
const collection=(kind,id)=>spot('collection',kind+':'+id);
const title=x=>x.charAt(0).toUpperCase()+x.slice(1);
const amount=(n,thing)=>n+' '+thing+(n===1?'':'s');
const counts=ids=>{
  const m=new Map();
  for(const id of ids)m.set(id,(m.get(id)||0)+1);
  return m;
};
const bonusArt={remove:'rock',dog:'Sheepdog',bird:'Kotare',ferry:'Ferry',romney:'Romney'};
const skills={
  sailor:'Each sailor adds a crew step. Keep one step to open a harbour.',
  shearer:'Each shearer can shear one different breed at the shed.',
  craftsman:'Each craftsman lets the crew build a larger building or make a bigger upgrade.',
  shepherd:'Combine shepherds to lower the cost of a market sheep.'
};

// Cards leaving the hand retain their original slot even for a pair. A
// replacement might have exactly the same name as the action just played.
function leaving(p,q,count,played){
  let target=played?[played]:q.discard.slice(p.discard.length);
  // Open rooms expose hands but mask discard piles. Match duplicate breeds
  // against the remaining hand only when this was a straight discard.
  if(!played&&target.includes(null)&&p.hand.length-q.hand.length===count&&
      !p.hand.includes(null)&&!q.hand.includes(null)){
    const kept=q.hand.slice();
    target=p.hand.filter(id=>{
      const index=kept.indexOf(id);
      if(index===-1)return true;
      kept.splice(index,1);return false;
    });
  }
  const used=new Set(),out=[];
  for(const id of target.slice(0,count)){
    const index=p.hand.findIndex((v,i)=>v===id&&!used.has(i));
    if(index>=0){used.add(index);out.push({index,art:id})}
  }
  return out;
}

// A room sends other seats only the changed public table and any route taken.
// Reconstruct the public action, never an opponent's card choice or hand index.
function observed(before,after,p,q,e,o){
  const next=after.pending[0]?.type;
  if(q.exchange<p.exchange)return {id:q.exchange===p.exchange-2?'token:remove':'token'};
  if(after.active!==before.active||after.phase==='end')return {id:'endTurn'};
  if(o.path?.length&&!o.sea&&q.pos!==p.pos){
    const route=routes(before,o.path.length-1,p.id).find(r=>r.path.join('-')===o.path.join('-'));
    return {id:'move',fees:route?.fees};
  }
  if(q.bonuses.length>p.bonuses.length){
    for(const [i,row] of before.bonusMarket.entries()){
      const j=row.findIndex((v,k)=>v&&!after.bonusMarket[i][k]);
      if(j>=0)return {id:'invest:'+i+':'+j};
    }
  }
  const site=Object.keys(after.buildings).find(k=>before.buildings[k]?.tile!==after.buildings[k].tile);
  if(site)return {id:'place:'+site};
  if(e.type==='foresightA'&&next==='foresightB'){
    const i=before.foresightA.findIndex((v,k)=>v&&!after.foresightA[k]);
    if(i>=0)return {id:'foresightA:'+i};
  }
  if(e.type==='foresightB'&&q.trips>p.trips){
    // The display refills in the same step. Identical replacement tiles can
    // conceal a change, so also check the face added to the bonus row.
    const row=before.marker;
    const added=after.bonusMarket[row]?.find((v,i)=>v&&!before.bonusMarket[row][i]);
    const same=(a,b)=>a&&a.type===b?.type&&a.vp===b.vp;
    let i=before.foresightB.findIndex((v,k)=>v&&!same(v,after.foresightB[k]));
    if(i<0&&added)i=before.foresightB.findIndex(v=>same(v,added));
    if(i>=0)return {id:'foresightB:'+i};
  }
  if(e.type==='objective'&&next!=='objective'&&q.deck.length+q.discard.length>p.deck.length+p.discard.length){
    const publicCard=before.objectiveDisplay.find(k=>!after.objectiveDisplay.includes(k));
    return {id:'objective:'+(publicCard||'draw')};
  }
  if(e.type==='playCard'&&next!=='playCard')return {id:'card'};
  if(e.type==='income'&&next==='deliver')return {id:'reveal:breed'};
  if(e.type==='wool'&&q.money>p.money)return {id:'reveal:wool'};
  if(e.type==='trade'&&q.hand.length<p.hand.length)return {id:'trade'};
  return {};
}

export function transfers(before,option,after,viewer=0){
  const o=typeof option==='string'?{id:option}:option||{};
  const exchange=!o.id&&before.players.find(p=>p.exchange>after.players[p.id].exchange);
  const seat=o.player??exchange?.id??before.actor??before.active;
  const p=before.players[seat],q=after.players[seat],e=before.pending[0]||{};
  const action=o.id?o:observed(before,after,p,q,e,o);
  const [kind,key,col]=(action.id||'').split(':');
  const publicOnly=seat!==viewer;
  const moves=[];
  function move(from,to,piece,label,caption,art='',count=1,faces=null){
    const item={from,to,piece,art,label,count,caption};
    if(faces?.length)item.cards=faces;
    moves.push(item);
  }
  const money=q.money-p.money;
  const newHouse=q.houses>p.houses;
  const newPort=q.harbourIds.find(id=>!p.harbourIds.includes(id));
  const newPost=q.posts.length>p.posts.length?posts.find(t=>t.id===q.posts.at(-1)):null;
  const lifted=p.discs.find(id=>!q.discs.includes(id));
  const relocated=p.harbourIds.find(id=>!q.harbourIds.includes(id));

  if(newHouse&&newPort){
    const i=q.storeSites.at(-1),h=harbours[newPort];
    const caption=h.type==='Large'?'This storehouse opens '+h.description.replace(/^Unlock /,'')+' for future deliveries.':
      'The empty station slot can complete a linked pair.';
    move(station('house:'+i),port(newPort),'house','Storehouse '+(i+1),caption);
  }else if(lifted||relocated){
    const from=lifted?station('disc:'+lifted):port(relocated);
    const to=newPost?spot('posts','post:'+newPost.id):newPort?port(newPort):track(0);
    const label=newPost?newPost.label:newPort?harbours[newPort].name:'Pathfinder 0';
    const effect=relocated?'The post reuses a disc from an earlier harbour.':
      (o.label?o.label+'. ':'')+(newPost?'The disc stays here as a delivery record.':
       newPort?'The disc marks this harbour as open.':'This disc will track exploration for the rest of the game.');
    move(from,to,'disc',label,effect);
  }

  const investment=kind==='invest'?before.bonusMarket[key]?.[col]:null;
  if(investment&&q.bonuses.length>p.bonuses.length){
    const t=investment;
    move(tile(key,col),collection('bonus',p.bonuses.length),'tile','Bonus tile',
      t.name+'. '+(t.vp?'Keep this tile for '+t.vp+' VP.':'Take the benefit now.'),bonusArt[t.type]);
  }
  for(const [name,n] of Object.entries(p.workers)){
    const next=q.workers[name];
    if(next>n){
      const row=before.jobs[name].find(r=>!after.jobs[name].includes(r));
      const from=row!=null?job(name,row):investment?tile(key,col):bank('supply');
      move(from,lane(name,n),'worker',title(name),
        'Fill slot '+next+' of 5. '+(next===5?'A full worker row scores 4 VP.':skills[name]),name);
    }else if(next<n&&q.masters.length>p.masters.length){
      const h=e.port||Object.keys(before.harbourmasters).find(id=>before.harbourmasters[id]&&!after.harbourmasters[id]);
      move(lane(name,n-1),port(h),'worker',title(name),'The worker leaves the station to take charge at the harbour.',name);
      move(port(h),collection('master',p.masters.length),'tile','Harbourmaster','Keep this tile for its endgame scoring rule.');
    }
  }

  if(kind==='place'&&after.buildings[key]){
    const building=after.buildings[key],old=before.buildings[key];
    move(collection('building',building.tile),spot('trail',key),'tile','Building '+building.tile,
      old?'This tile replaces '+old.tile+'. Only the new building scores.':
      'Riders must now count this stop. Its owner can use the building actions.',building.tile);
  }
  if(q.hazards.length>p.hazards.length){
    const id=Object.keys(before.hazards).find(k=>!after.hazards[k]);
    const t=q.hazards.at(-1);
    move(spot('trail',id),collection('hazard',p.hazards.length),'tile',t.type==='rock'?'Rockfall':'Flood',
      'Keep '+t.vp+' VP. Every rider can now pass this space for free.',t.type);
  }
  if(kind==='foresightA'){
    const t=before.foresightA[key],id=t.type;
    const row=after.jobs[id]?.find(i=>!before.jobs[id].includes(i));
    const plot=Object.keys(after.hazards).find(k=>!before.hazards[k]);
    const destination=row!=null?job(id,row):plot?spot('trail',plot):bank('supply');
    const label=id==='rock'?'Rockfall':title(id);
    move(spot('foresight',action.id),destination,before.jobs[id]?'worker':'tile',label,
      row!=null?'This worker can now be hired from row '+(row+1)+'.':
      plot?'Passing this new stop costs a step and up to £'+t.fee+'.':'No slot remains, so the tile returns to the box.',id);
  }
  if(kind==='foresightB'){
    const row=before.marker,t=before.foresightB[key];
    const j=after.bonusMarket[row]?.findIndex((v,i)=>v&&!before.bonusMarket[row][i])??-1;
    const caption=j<0?'The market has closed. Return this tile to the box.':
      after.finalBy!==null?'The last row is full. Claim the 5 VP market token.':
      after.flipped!==before.flipped?'Row four is full. B, C, G and H now use their second face.':
      after.marker>row?'This row is full. Anyone may now invest in these tiles.':'The reward waits here until someone buys the tile.';
    move(spot('foresight',action.id),j<0?bank('supply'):tile(row,j),'tile','Bonus tile',caption,bonusArt[t.type]);
  }

  // Public market and supply changes identify acquisitions even when the
  // recipient's cards are face down. A secret objective never exposes its ID.
  const top=p.topDeck||e.type==='specialSheep'&&q.deck.length>p.deck.length;
  function acquire(source,id,n=1){
    const face=cards[id];
    move(source,hand(top?'draw':'discard'),'card',face?.name||'Mystery objective',
      top?'Place on top of the draw stack for the next draw.':'New cards usually go to the discard pile. They enter the draw stack at the next shuffle.',id,n);
  }
  const oldPen=counts(before.sheepMarket),newPen=counts(after.sheepMarket);
  for(const [id,n] of oldPen){
    const taken=n-(newPen.get(id)||0);
    if(taken>0)acquire(pen(id),id,taken);
  }
  for(const id of Object.keys(before.supply)){
    const taken=before.supply[id]-after.supply[id];
    if(taken>0)acquire(stock(id),id,taken);
  }
  for(const [id,n] of newPen){
    const added=n-(oldPen.get(id)||0);
    if(added>0)move(pen('deck'),pen(id),'card',cards[id].name,
      'Fresh sheep join the public market for the next purchase.',id,added);
  }

  const committed=q.objectives.length>p.objectives.length;
  const retired=kind==='token'&&key==='remove'||investment?.type==='romney';
  const played=kind==='card'&&e.type==='playCard';
  if(committed){
    const id=q.objectives.at(-1),goal=cards[id];
    const i=publicOnly?-1:p.hand.indexOf(id);
    move(hand(i>=0?'hand:'+i:'hand'),collection('goal',id),'card',goal.name,
      'This commitment scores '+goal.points+' VP if complete and loses '+goal.points+' VP otherwise.',id);
  }else if(kind==='objective'&&e.type==='objective'){
    if(key==='draw')acquire(bank('supply'),'');
    else if(before.objectiveDisplay.includes(key))acquire(spot('cards','objective:'+key),key);
  }

  const lost=Math.max(0,p.hand.length-q.hand.length);
  const discarded=played?1:committed||retired?0:lost;
  if(retired&&lost){
    const id=publicOnly?'':kind==='token'?'Shropshire':o.id?.split(':').at(-1)||'';
    const i=id?p.hand.indexOf(id):-1;
    move(hand(i>=0?'hand:'+i:'hand'),hand('removed'),'card','Retired sheep',
      'This card leaves the game permanently. It will never be drawn again.',id);
  }
  if(discarded){
    // The player's own prompt still names their chosen action card in a
    // room, even when a reshuffle hid it in the draw stack immediately.
    const playedId=played&&!publicOnly?(e.card||p.hand.find(k=>cards[k]?.name===before.prompt)):null;
    const faces=publicOnly?[]:leaving(p,q,discarded,playedId);
    const source=faces.length?'hand:'+faces[0].index:'hand';
    const sale=kind==='reveal',label=sale?(key==='wool'?'Wool sale':'Flock sale'):played?'Action card':
      kind==='trade'&&discarded===2?'Matching pair':amount(discarded,'card');
    const caption=sale?'One sheep per breed earns income. The sold sheep can return after a shuffle.':
      played?'Discard the action card. A replacement follows once the effect resolves.':
      'Leave these cards in the discard pile until the draw stack runs out.';
    move(hand(source),hand('discard'),'card',label,caption,faces[0]?.art,discarded,faces);
  }
  const drawn=q.hand.length-p.hand.length+discarded+(committed||retired?1:0);
  if(drawn>0){
    const shuffle=drawn>p.deck.length;
    if(shuffle&&p.discard.length){
      move(hand('discard'),hand('draw'),'card','Reshuffle','The draw stack ran out. Shuffle the discards into a new stack.','',p.discard.length+(played?1:0));
    }
    const faces=publicOnly?[]:q.hand.slice(-drawn).map((art,i)=>({index:q.hand.length-drawn+i,art}));
    move(hand('draw'),hand(faces.length?'hand:'+faces[0].index:'hand'),'card',amount(drawn,'card'),
      kind==='endTurn'?'Keep the other cards and refill to the hand limit.':
      after.pending[0]?.type==='discard'?'Choose which cards to keep, then discard the same number.':'Add the replacement to the hand.',faces[0]?.art,drawn,faces);
  }

  if(p.pathfinder!==q.pathfinder){
    const n=q.pathfinder,limit=before.players.length===3?4:6;
    const reward=p.pathfinder<11&&n>=11?'Choose a movement step or permanent toll protection.':
      p.pathfinder<limit&&n>=limit?'Future rides gain an extra movement step.':
      n===16?'The last space scores 15 VP.':'Only the highest scoring threshold counts.';
    move(track(p.pathfinder),track(n),'disc','Pathfinder '+n,'Advance '+amount(n-p.pathfinder,'step')+'. '+reward);
  }
  if(q.cert!==p.cert){
    move(station('cert:'+p.cert),station('cert:'+q.cert),'cert','Certificates',
      q.cert<p.cert?'Each spent certificate adds £1 to this sale and raises its delivery limit.':
      p.cert<2&&q.cert>=2?'Reaching two certificates from below earns a gold.':'Save these certificates for a Wellington sale.');
  }
  if(q.gold!==p.gold){
    move(station('gold:'+p.gold),station('gold:'+q.gold),'gold','Gold',
      (q.gold>p.gold?'Gain ':'Spend ')+Math.abs(q.gold-p.gold)+' gold. The marker now shows '+q.gold+' of 5.');
  }
  if(q.exchange!==p.exchange){
    const gain=q.exchange>p.exchange,from=station('exchange'),to=bank('exchange');
    move(gain?to:from,gain?from:to,'exchange','Exchange tokens',
      gain?'Spend a token to refresh up to two cards.':'Return the spent tokens to the supply.','',Math.abs(q.exchange-p.exchange));
  }
  if(money){
    if(kind==='move'&&action.fees?.length){
      for(const f of action.fees.filter(f=>f.paid)){
        move(station('money'),f.owner<0?bank('coins'):spot('trail',f.site),'coin','Trail fee',
          f.owner<0?'Pay £'+f.paid+' to the bank for this hazard.':'Pay £'+f.paid+' to the owner of this building.','',f.paid);
      }
    }else{
      const gain=money>0,from=station('money'),to=bank('coins');
      const caption=kind==='reveal'&&key==='breed'?'The sale pays £'+money+' and opens sheep posts up to '+money+'.':
        kind==='reveal'?'Wool income is paid in pounds. Keep it for hiring, buying or transport.':
        'The purse changes from £'+p.money+' to £'+q.money+'.';
      move(gain?to:from,gain?from:to,'coin',gain?'Income':'Payment',caption,'',Math.abs(money));
    }
  }
  // Keep a compact lesson even for chained investments and market refills.
  // The full set of resource changes remains visible on the receipt.
  return moves.slice(0,3);
}
