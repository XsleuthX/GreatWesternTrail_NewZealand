import art from './.art.json';
import {cards} from './engine.js';
import {designActions,privateTiles} from './actions.js';
import {harbours,posts,masters} from './ports.js';

export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 .5M15 9.5l4-.5M5 13l4 .5M15 13.5l4-.5',
  pause:'M8 5v14M16 5v14',
  star:'m12 2 3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  back:'M20 12H4m7-7-7 7 7 7',next:'M5 12h14m-7-7 7 7-7 7',close:'M6 6l12 12M6 18 18 6',
  undo:'m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-4',
  menu:'M3 6h18M3 12h18M3 18h18',check:'m4 13 5 5L20 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
  people:'M8 12a4 4 0 1 0-.01 0M1 21v-2q0-5 7-5t7 5v2M16 5a4 4 0 0 1 0 7m2 3q5 0 5 6',
  log:'M6 3h14v18H6q-3 0-3-3V6q0-3 3-3Zm-3 14h17M8 8h8m-8 4h6',
  map:'m2 5 7-2 6 3 7-2v15l-7 2-6-3-7 2Zm7-2v15m6-12v15',
  follow:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M10 12h4m-2-2v4',
  boat:'M3 15h18l-4 5H7ZM12 2v13M11 3l-7 9h7m4-7 5 7h-5',
  gold:'m3 14 5-8 11 1 3 8-5 4H7Zm0 0h12l4-7m-4 7 2 5',
  goldcoin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-7-4q-5-4-5 1v6l-2 2h8m-8-5h6',
  certificate:'M19 9A7 7 0 1 1 5 9a7 7 0 1 1 14 0ZM7 14l-1 8 6-3 6 3-1-8',
  path:'M3 19h11q9 0 6-5t-10-2Q4 13 4 9q0-4 6-4h7m-4-3 4 3-4 3',
  bag:'M5 7h14l2 14H3ZM9 9V6a3 3 0 0 1 6 0v3',
  home:'m2 11 10-8 10 8m-17-2v12h14V9M9 20v-7h6v7',
  exchange:'M3 8h17l-5-5m6 13H4l5 5',
  card:'M6 2h13v17H6ZM2 5v17h13',
  fast:'m2 5 9 7-9 7Zm10 0 9 7-9 7Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.3',
  eye:'M1 12q11-16 22 0-11 16-22 0Zm14 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  save:'M4 3h13l4 4v14H3V3Zm4 0v7h8V3M7 21v-7h10v7',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
};
export const icon=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]||icons.next}"/></svg>`;
export const cmd=(k,text,symbol='',cls='',title='')=>`<button class="${cls}" data-do="${esc(k)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${symbol?icon(symbol):''}${text}</button>`;
export const neutral={
 A:['Hiring hall','Trade a matching pair for £2. Hire once at the row price and again for £3 extra.'],
 B:['Harbour office','Advance Pathfinder twice or gain an objective. Sail with your crew.'],
 C:['Exchange','Gain gold, take an auxiliary action and invest in a bonus tile.'],
 D:['Workshop','Trade an English Leicester for £2. Build or upgrade for £2 per craftsman.'],
 E:['Shearing shed','Sell wool using your shearers. Take one single auxiliary action.'],
 F:['Sheep market','Trade a Southdown for £3. Buy sheep with your shepherds.'],
 G:['Shipyard','Sail with your crew, sail one more step and take a single auxiliary action.'],
 H:['Trading house','Shear one sheep, invest and remove a hazard for £5.'],
 B2:['Harbour office II','Take one auxiliary action or an objective. Advance Pathfinder twice.'],
 C2:['Exchange II','Take an auxiliary action. Invest twice, with a £3 surcharge on the second.'],
 G2:['Shipyard II','Two separate sailing actions, each powered by your crew.'],
 H2:['Trading house II','Use an auxiliary action or gain an objective. Remove a hazard for £5.']
};
export function tileOf(s,id){
  const tile=s.buildings?.[id]?.tile||id;
  return (s.flipped&&neutral[tile+'2'])?tile+'2':tile;
}
export function titleOf(s,id){
  const key=tileOf(s,id);
  if(neutral[key])return neutral[key][0];
  if(s.buildings?.[id])return 'Building '+key;
  if(id?.startsWith('rock'))return 'Rockfall '+id.slice(4);
  if(id?.startsWith('flood'))return 'Flood '+id.slice(5);
  return id==='start'?'Trailhead':id==='dock'?'Departure quay':id||'Trailhead';
}
export function photo(key,cls=''){
  const src=art[key]||art[({Bonus1:'Ferry',Bonus2:'Kotare'})[key]];
  return src?`<img class="${cls}" src="${src}" alt="">`:'';
}
export function cardDetail(k){
 const c=cards[k]||{};
 return c.type==='sheep'?`Breeding ${c.breed} · Wool ${c.wool} · ${c.vp||0} VP`:c.detail||c.task||({
  Kotare:'Advance Pathfinder once and draw a replacement.',Sheepdog:'Gain a certificate and draw a replacement.',Ferry:'Gain £2 and draw a replacement.',
  Bonus1:'Gain £1 per played objective.',Bonus2:'Gain £1 and advance Pathfinder.',Bonus4:'Gain £1 or put this turn’s new cards on your draw stack.',Bonus5:'Gain £1 or place a nearby storehouse.',Bonus6:'Gain £2 or improve one building by one craftsman.'
 }[k]||'Special card');
}
export function handCard(k){
 const c=cards[k]||{};
 return `<button data-do="card:${esc(k)}" class="card${(c.name||k).length>12?' long':''}" title="${esc((c.name||k)+' · '+cardDetail(k))}">
   ${photo(k)||'<div class="miniart">'+icon('card')+'</div>'}
   <strong>${esc(c.name||k)}</strong>
   <small>${c.type==='sheep'?`<b>${c.breed}</b> breed <b>${c.wool}</b> wool`:c.type==='objective'?'Objective':'Special'}</small></button>`;
}
const rows=values=>`<div class="rows">${values.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
const block=(name,content)=>`<h3>${esc(name)}</h3>${content}`;
const list=items=>items.map(x=>esc(x)).join(' · ')||'None';
const faceName=x=>cards[x]?.name||x;
export function station(s,seat){
 const p=s.players[seat];
 return `<div class="spread"><div>${block('Station',rows([
 ['Cash','£'+p.money],['Gold',p.gold+' / 5'],['Step limit',p.steps],['Hand limit',p.limit],
 ['Certificates',p.cert+' / '+p.certLimit],['Permanent certificates',p.permCert],['Permanent wool',p.permWool],
 ['Exchange tokens',p.exchange],['Pathfinder',p.pathfinder+' / 16'],['Discs left',p.discs.length],['Storehouses placed',p.houses+' / 10']
 ]))}${block('Auxiliary actions',rows(['Take £1','Draw and discard','Certificate · £2','Ship · £1','Pathfinder · £1'].map((name,i)=>[name,['Locked','Single','Double'][p.aux[i]]])))}</div>
 <div>${block('Workers',Object.entries(p.workers).map(([k,v])=>`<div class="worker">${photo(k)}<b>${k==='craftsman'?'Craftsmen':esc(k)+'s'}</b><span>${'● '.repeat(v)}${'○ '.repeat(5-v)}</span></div>`).join(''))}
 ${block('Deliveries',list(p.posts.map(id=>posts.find(x=>x.id===id)?.label||id)))}
 ${block('Harbours',list(p.harbourIds.map(id=>harbours[id]?.name||id)))}
 ${block('Harbourmasters',list(p.masters.map(id=>masters[id]?.join(' · ')||id)))}
 ${block('Committed objectives',list(p.objectives.map(id=>faceName(id)+' · '+cardDetail(id))))}
 </div></div>${block('Discard pile',list(p.discard.map(faceName)))}
 ${block('Private buildings',list(Object.values(s.buildings).filter(o=>o.owner===seat).map(o=>o.tile)))}
 ${block('Around the table',rows(s.players.map(o=>[o.name,`${titleOf(s,o.pos)} · £${o.money} · ${o.hand.length} cards`])))}`;
}
export function markets(s){
 const info=tile=>tile.name||tile.type+(tile.fee?' · £'+tile.fee+' fee · '+tile.vp+' VP':'');
 return block('Sheep market',`<div class="rack">${[...new Set(s.sheepMarket)].map(k=>`<div>${handCard(k)}<center>× ${s.sheepMarket.filter(t=>t===k).length}</center></div>`).join('')||'No sheep left'}</div>`)+
 block('Wellington foresight',rows([['A',s.foresightA.filter(Boolean).map(info).join(' or ')],['B',s.foresightB.filter(Boolean).map(info).join(' or ')]]))+
 block('Deck-building supply',rows(['Romney','Sheepdog','Ferry','Kotare'].map(k=>[faceName(k),s.supply[k]+' left'])))+
 block('Available workers',rows(Object.entries(s.jobs).map(([k,a])=>[k,a.map(i=>'£'+[8,7,7,6,5][i]).join(' · ')||'Sold out'])))+
 block('Objectives',rows(s.objectiveDisplay.map(k=>[faceName(k),cardDetail(k)])))+
 block('Bonus card supply',rows(s.bonusStacks.map((k,i)=>[faceName(k),[3,3,4,5][i]+' gold · '+(s.supply[k]??0)+' left'])))+
 block('Bonus tiles',rows(s.bonusMarket.map((row,i)=>[`${i===s.marker?'Filling · ':''}£${[7,6,8,5,8,7,6][i]}`,row.filter(Boolean).map(t=>t.name||t.label||t.type||t.id).join(' · ')||'—'])));
}
export function atlas(s){
 return block('Neutral buildings',Object.keys(s.buildings).filter(id=>neutral[tileOf(s,id)]).sort().map(id=>{
  const k=tileOf(s,id);
  return `<div class="ref">${photo(k)}<div><b>${id} · ${neutral[k][0]}</b><p>${neutral[k][1]}</p></div></div>`;
 }).join(''))+block('Private buildings',s.privateSet.map(k=>{
   const tile=privateTiles[k];
   return `<div class="ref">${photo(k)}<div><b>${esc(k)} · ${tile.crafts} ${tile.crafts===1?'craftsman':'craftsmen'} · ${tile.vp} VP${tile.fee?' · £'+tile.fee+' fee':''}</b><p>${esc(designActions[k])}</p></div></div>`;
 }).join(''))+block('Trading posts',rows(posts.map(x=>[x.label,(x.cost?'£'+x.cost:'Free')+' · '+x.vp+' VP'+(x.reward?' · '+x.reward:'')])))+
 block('Harbours',rows(Object.values(harbours).map(h=>[h.name+' · £'+h.cost,h.description+(s.harbourmasters[h.id]?' · '+masters[s.harbourmasters[h.id]].join(' · '):'')])));
}
export const guide=`<h3>Starting out</h3><p>Choose which white-corner ability to uncover when you place your first disc on Pathfinder. Each player starts at any neutral building. Try A for workers or F for sheep.</p>
<h3>On the trail</h3><p>Move forward up to your step limit. Only buildings, hazards and Wellington count. Pick a route to see the fees before confirming. Hand fees go to the bank or a rival, up to the money you have.</p>
<h3>At a stop</h3><p>Use each local action once in any order, or pass them all for a single auxiliary action. At someone else’s building or a hazard, only that single action is available. Finish the turn to draw back to your limit.</p>
<h3>Collect a stronger flock</h3><p>Shepherds buy breeds, craftsmen build on empty plots, sailors reach new harbours and shearers sell wool. Your hand shows breeding and wool separately. A second copy of the same breed cannot add to the same sale.</p>
<h3>Wellington</h3><p>Reveal different breeds, add certificates and take that amount in pounds. Choose a trading post and unlock a disc. Add a worker or hazard and a bonus tile. The last row of the bonus market triggers the final turns. Highest total points wins.</p>
<h3>Sailing</h3><p>One step takes your ship to the next water space. Reserve one more step for a harbour upgrade. A storehouse at a large harbour opens a new destination. A medium harbour takes a disc and may offer a harbourmaster.</p>
<h3>Controls</h3><p>Drag to pan, scroll or pinch to zoom. Hover over a route to trace it on the landscape. Select a highlighted site or use the action list. The target button resumes camera follow. Use the map for an overhead view, the ship to inspect the sea, and the menu to change motion or return to the title.</p>
<h3>Learning the game</h3><p>Open Station to see your workers and upgrades. Markets shows Wellington’s next tiles. Guide lists the buildings and deliveries. The ? next to the market track suggests an action. Local games save after every choice.</p>`;
