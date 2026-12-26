import {esc,icon,photo,cmd} from './ui.js';
import {sockets,storeBonuses,posts,harbours} from './ports.js';
import {collection} from './collection.js';

const jobs=[
 ['shepherd','Shepherd','Assign shepherds at the sheep market to buy sheep or lower the cost.',[
   ['exchange','+1','Gain an exchange token.'],['card','£4','Pay £4 for a Hampshire or Ryeland on top of your deck.'],['exchange','+1','Gain an exchange token.'],['bag','Buy','Use the sheep market with all five shepherds.']]],
 ['craftsman','Craftsman','Each craftsman adds one to your building capacity. Upgrades need only the difference.',[
   null,['home','£2','Build now for £2 per craftsman required.'],null,['home','£1','Build now for £1 per craftsman required.']]],
 ['sailor','Sailor','Each sailor gives one crew sailing step. Keep one step to upgrade at the destination.',[
   ['gold','+1','Gain one gold.'],['certificate','+1','Discard a sheep for a temporary certificate.'],null,['boat','5','Sail up to five steps.']]],
 ['shearer','Shearer','At the shed, shear one sheep per shearer. Each must be a different breed.',[
   null,['map','+1','Take one Pathfinder step.'],['card','3 VP','Take a Romney if available.'],['card','Free','Choose from the available shearer reward sheep.']]]
];
const aux=[
 ['money','goldcoin','+£1','Gain £1.'],['cycle','exchange','1 ↔ 1','Draw one card and discard one.'],
 ['cert','certificate','−£2','Pay £2 for one temporary certificate.'],
 ['sail','boat','−£1','Pay £1 for one sailing step.'],['path','map','−£1','Pay £1 to advance Pathfinder one step.']
];
const types=['Cash','Draw and discard','Certificate','Ship','Pathfinder'];
const effect={
 capacity:'Raise your temporary certificate limit from three to five.',
 step:'Take £3 and raise your movement limit by one step.',
 hand1:'Pay £3 and keep one more card at refill.',hand2:'Pay £8 to raise your hand limit by one and earn 3 VP.',
 wool1:'Add one wool to every wool sale.',wool2:'Pay £4 to add two wool to every wool sale.',
 cert1:'Pay £4 to add one permanent certificate to each Wellington sale.',
 cert2:'Add one permanent certificate to every Wellington sale.'
};
const token='<i class="pb-disc" data-token="disc" aria-hidden="true"></i>';
const house='<i class="pb-house" data-token="house" aria-hidden="true"></i>';
const pip=(key,text='',spot='')=>`<span class="pb-pip"${spot?' data-spot="'+spot+'"':''}>${icon(key)}${text}</span>`;
const pairBadge=[['bag','1∞'],['star','2'],null,['star','4'],null,['exchange','1'],['goldcoin','3'],['gold','1'],['certificate','1∞']];
function button(cls,id,title,desc,inside,option=-1,spot=id){
 return `<button type="button" class="pb-cell ${cls}${option>=0?' pb-live':''}" data-piece="${esc(id)}" data-spot="${esc(spot)}" aria-label="${esc(title+' · '+desc)}" data-heading="${esc(title)}" data-hint="${esc(desc)}" ${option>=0?'data-offer="'+option+'"':''}>${inside}</button>`;
}
const nav=(s,seat,section)=>`<nav class="pb-tabs" aria-label="Station sections">
 ${[['board','Player board','home'],['collection','Tiles & goals','star'],['flock','Flock & table','people']].map(([id,label,k])=>cmd('station:'+id,label,k,id===section?'chosen':'')).join('')}
 </nav>`;
export function pathBoard(s){
 const vp={5:3,9:7,12:10,14:13,16:15};
 const award={3:pip('gold','1'),8:pip('gold','1'),11:pip('path','?'),[s.players.length===3?4:6]:pip('path','+1')};
 return `<h3>Pathfinder</h3><div class="pb-path">${photo('Kotare')}${Array.from({length:17},(_,i)=>{
   const occupants=s.players.filter(q=>q.discs.length<sockets.length&&q.pathfinder===i);
   const title=occupants.map(q=>q.name).join(', ')||'Empty';
   return `<span class="pb-stop" title="${esc(title)} · ${i}"><b>${i}</b><em data-spot="path:${i}">${occupants.map(q=>'<i class="pb-disc" data-token="'+q.id+'" style="--piece:'+q.color+'" title="'+esc(q.name)+'"></i>').join('')}</em>
     ${vp[i]?pip('star',vp[i]):award[i]||''}</span>`;
 }).join('')}</div><p>Gold at 3 and 8. Gain a movement step at ${s.players.length===3?4:6}. At 11 choose another step or free passage. Only your highest star scores.</p>`;
}
function cardPile(title,zone,pile){
 const heading=`<h3>${esc(title)} · ${pile.length}</h3><div class="pb-cards" data-spot="${zone}">`;
 if(pile.some(k=>k==null))return heading+'Face down</div>';
 const faces=pile.map((k,i)=>`<button data-do="card:${esc(k)}" data-spot="${zone}:${i}">${photo(k).replace('<img','<img data-token="card"')}${esc(k)}</button>`);
 if(zone==='discard')faces.reverse();
 return heading+(faces.join('')||'Empty')+'</div>';
}
function flock(s,seat){
 const p=s.players[seat];
 return `<div class="pb-flock"><div class="pb-tables">${s.players.map(q=>`<div style="--piece:${q.color}">${token}<strong>${esc(q.name)}</strong><span>${icon('goldcoin')}£${q.money}</span><span>${icon('card')}${q.hand.length}</span><span>${icon('map')}${q.pathfinder}</span><span>${icon('boat')}${q.posts.length} deliveries</span></div>`).join('')}</div>
 ${pathBoard(s)}
 ${cardPile(p.name+'’s hand','hand',p.hand)}
 ${cardPile('Discard pile','discard',p.discard)}
 <p><span data-spot="deck">Draw pile · ${p.deck.length} face down.</span> When the pile runs out, the discards are shuffled back in.</p></div>`;
}
export function stationBoard(s,seat,options=[],section='board',suggested=null){
 const p=s.players[seat],e=s.pending[0]?.type;
 section=section||'board';
 const other=section==='collection'?collection(s,seat):section==='flock'?flock(s,seat):'';
 if(other)return nav(s,seat,section)+'<div class="component-body">'+other+'</div>';
 const ix=id=>options.findIndex(o=>o.id===id);
 const offer=options.find(o=>/^(disc|house):/.test(o.id));
 function disc(id,key,n){
   const slot=sockets.find(x=>x.id===id),covered=p.discs.includes(id);
   const row=id.startsWith('aux')?Number(id[3]):-1;
   const legal=covered?ix('disc:'+id):-1;
   const price=slot.cost>0?'−£'+slot.cost:slot.cost<0?'+£'+(-slot.cost):'';
   const hint=effect[id]||aux[row]?.[3]+' '+(p.aux[row]===0?'Lift one disc to unlock the single action.':p.aux[row]===1?'Lift the remaining disc for a double action where allowed.':'Double action unlocked where allowed.');
   const info=(slot.dark?'Dark':'White')+' corners. '+(covered?hint+(legal<0&&offer?' This slot is unavailable for this placement.':''):'Uncovered. '+(row>=0?hint:'This benefit is already in effect.'));
   return button('pb-socket '+(slot.dark?'dark':'white')+(covered?' covered':' free'),id,slot.label,info,
     `<i class="pb-well">${key?icon(key):''}<b>${n}</b></i>${covered?token:''}${price?'<small class="pb-price">'+price+'</small>':''}`,legal,'disc:'+id);
 }
 const auxiliaries=aux.map(([kind,key,cost,text],i)=>{
   const action=ix('aux:'+kind+':1'),double=ix('aux:'+kind+':2');
   const marker=i<2?button('pb-base','basic'+i,types[i],text+' The single ability starts unlocked.','1×',action):disc('aux'+i+'a',null,'1×');
   const central=button('pb-aux-action','aux'+i+'main',types[i],text+' '+['Locked. Release a disc first.','Single action unlocked.','Single and double available at suitable stops.'][p.aux[i]],icon(key)+'<small>'+cost+'</small>',double>=0?double:action,'aux:'+kind);
   return `<div>${marker}${central}${disc('aux'+i+(i>=2?'b':''),null,'1×')}</div>`;
 }).join('');
 const lanes=jobs.map(([id,name,hint,rewards])=>{
   const count=p.workers[id];
   return `<div class="pb-lane pb-${id}">${Array.from({length:5},(_,j)=>{
     const bonus=rewards[j-1],occupied=j<count;
     const detail=[hint,bonus?'When hired · '+bonus[2]:'',j===4?'Five of a kind score 4 VP.':''].filter(Boolean).join(' ');
     return button('pb-worker'+(occupied?' hired':''),id+j,name+' · '+(j+1)+' of 5',detail,
       (occupied?photo(id).replace('<img','<img data-token="worker"'):bonus?pip(bonus[0],bonus[1]):'<span class="pb-vacant">+</span>')+
       (j===0?'<small>'+name+'</small>':'')+(j===4?'<span class="pb-shield">4</span>':''),-1,'worker:'+id+':'+j);
   }).join('')}</div>`;
 }).join('');
 const track=Array.from({length:6},(_,j)=>{
   const gold=button('pb-track','gold'+j,'Gold · '+p.gold+' of 5','Buy bonus cards for three to five gold. Gold above five is lost.',j===p.gold?'<i class="pb-nugget" data-token="gold"></i>':'',-1,'gold:'+j);
   const cert=j===4&&p.discs.includes('capacity')?disc('capacity',null,'5'):button('pb-track pb-square'+(j>p.certLimit?' locked':''),'cert'+j,'Certificates · '+p.cert+' of '+p.certLimit,'Spend certificates on flock income. Reaching two from below also earns one gold. Uncover the capacity slot to reach five.',j===p.cert?'<i class="pb-cube" data-token="cert"></i>':'',-1,'cert:'+j);
   return `<div>${gold}<b>${j}</b>${cert}${j===2?'<span class="pb-boost">↳ +1</span>':''}</div>`;
 }).join('');
 const stores=Array.from({length:10},(_,i)=>{
   const used=p.storeSites.includes(i);
   const bonus=storeBonuses.filter(([a,b])=>a===i||b===i).map(([a,b,name])=>{
     const other=a===i?b:a;
     return (used&&p.storeSites.includes(other)?'Earned':!used&&p.storeSites.includes(other)?'Release now':'Pair with '+(other+1))+' · '+name+'.';
   }).join(' ');
   const earned=used&&p.storeSites.includes(i+1);
   return `<div class="pb-store">${button('pb-site','house'+i,'Storehouse '+(i+1)+(used?' · placed':''),bonus,(used?'':house)+'<small>'+(i+1)+'</small>',ix('house:'+i),'house:'+i)}
     ${pairBadge[i]?'<div class="pb-link '+(earned?'earned':'')+'">'+pip(...pairBadge[i])+'</div>':''}</div>`;
 }).join('');
 const heading=offer?(offer.id.startsWith('house:')?'Place a storehouse':'Release a disc'):'Explore your board';
 const destination=e==='firstDisc'?'Pathfinder 0':e==='postDisc'?(posts.find(q=>q.id===s.pending[0].post)?.label||'Trading post'):offer?(Object.values(harbours).find(h=>h.at.includes(offer.target))?.name||'Harbour'):'';
 const active=options.findIndex(o=>o===suggested);
 return nav(s,seat,section)+`<div class="pb-surface" style="--piece:${p.color}" data-suggestion="${active}" data-destination="${destination}">
  <div class="pb-frame" style="--piece:${p.color}"><div class="pb-game">
    <div class="pb-aux pb-paper"><div class="pb-label">Auxiliary</div>${auxiliaries}</div>
    <div class="pb-wool pb-paper">${disc('wool1','bag','1∞')}${disc('wool2','bag','2∞')}</div>
    <div class="pb-abc pb-paper">
     <div><b>A</b>${button('pb-move','ride','Ride · '+p.steps+' steps','Move at least one step on a normal turn. Empty plots are free. Your first stop may be any neutral building.',pip('path',p.steps))}${disc('step',null,'+1')}${button('pb-bird','bird','Pathfinder · '+p.pathfinder+' of 16','This disc opens plots and rewards as it moves. Reach 5, 9, 12, 14 or 16 for 3, 7, 10, 13 or 15 VP.',photo('Kotare')+'<small>'+p.pathfinder+'</small>')}</div>
     <div><b>B</b>${button('pb-rules','actions','Actions at the stop','Use each independent local action once or choose a single auxiliary action. At a rival’s building or hazard only the single auxiliary option is available. Wellington has four steps.',`<span>${icon('home')} → ${icon('star')} / 1×</span><span>${icon('people')} → 1×</span><span>W · ①②③④</span>`)}</div>
     <div><b>C</b>${disc('hand1','card','+1')}${button('pb-refill','refill','Hand limit · '+p.limit,'Keep your remaining cards and draw up to your limit at the end of a normal turn. No refill in the final turns.',pip('card',p.limit))}${disc('hand2','card','+1')}</div>
    </div>
    <div class="pb-people">${lanes}</div>
    <div class="pb-ledger pb-paper"><div class="pb-trackHead">${icon('gold')}<span>0 – 5</span>${icon('certificate')}</div>
     <div class="pb-rails">${track}</div>
     <div class="pb-bases">${button('pb-token','tokens','Exchange tokens · '+p.exchange,'Spend one token to draw and discard up to two cards or two tokens to remove one Shropshire for a gold.',pip('exchange',p.exchange),-1,'exchange')}${disc('cert1','certificate','1∞')}${disc('cert2','certificate','1∞')}</div>
    </div>
    <div class="pb-stores pb-paper">${stores}</div>
  </div></div>
  <aside class="pb-inspector">
    <div class="pb-funds">${pip('goldcoin','£'+p.money,'money')}${pip('bag',p.permWool+'∞','permWool')}${pip('certificate',p.permCert+'∞','permCert')}</div>
    <div class="pb-read" aria-live="polite"><div class="kicker">${destination||'Station'}</div><h3>${heading}</h3>
    <p>${offer?'Choose a gold outline to preview the benefit, then confirm to place the piece.':'Select a piece or a recess to see its effect. Discs cover abilities. Empty sockets reveal the bonuses you have unlocked.'}</p></div>
    <div class="pb-actions">${cmd('help','Handbook','book','outline')}${cmd('shipping','Trading posts','boat','outline')}${cmd('markets','Markets','bag','outline')}</div>
  </aside></div>`;
}
export function highlightPiece(el,options=[],lock=false){
 if(!el)return;
 const board=el.closest('.pb-surface');if(!board)return;
 if(!lock&&board.dataset.pinned)return;
 if(lock)board.dataset.pinned=el.dataset.piece;
 board.querySelector('.pb-selected')?.classList.remove('pb-selected');el.classList.add('pb-selected');
 const index=el.dataset.offer,o=options[index];
 const destination=board.dataset.destination;
 const recommended=o&&index===board.dataset.suggestion;
 const prize=el.querySelector('.pb-well')?.outerHTML||el.querySelector('img,.pb-house,.pb-nugget,.pb-cube,.pb-pip')?.outerHTML||icon('eye');
 board.querySelector('.pb-read').innerHTML=`
   <div class="pb-peek">${prize}</div>
   <div class="kicker">${recommended?'Suggested · ':''}${destination||(o?'Available now':'Player board')}</div>
   <h3>${esc(el.dataset.heading)}</h3><p>${esc(el.dataset.hint)}</p>
   ${o?`<small>${esc(o.id.startsWith('house:')?'A storehouse opens this harbour.':o.detail)}</small>${cmd('pick:'+index,esc(o.label),'check','solid')}`:''}`;
}
