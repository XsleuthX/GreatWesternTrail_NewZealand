import art from './.art.json';
import {cards,activeFace} from './engine.js';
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
  return activeFace(s,tile);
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
export function atlas(s){
 return block('Neutral buildings',Object.keys(s.buildings).filter(id=>neutral[tileOf(s,id)]).sort().map(id=>{
  const k=tileOf(s,id);
  return `<div class="ref">${photo(k)}<div><b>${s.buildings[id].tile} · ${neutral[k][0]}</b><p>${neutral[k][1]}</p></div></div>`;
 }).join(''))+block('Private buildings',s.privateSet.map(k=>{
   const tile=privateTiles[k];
   return `<div class="ref">${photo(k)}<div><b>${esc(k)} · ${tile.crafts} ${tile.crafts===1?'craftsman':'craftsmen'} · ${tile.vp} VP${tile.fee?' · £'+tile.fee+' fee':''}</b><p>${esc(designActions[k])}</p></div></div>`;
 }).join(''))+block('Trading posts',rows(posts.map(x=>[x.label,(x.cost?'£'+x.cost:'Free')+' · '+x.vp+' VP'+(x.reward?' · '+x.reward:'')])))+
 block('Harbours',rows(Object.values(harbours).map(h=>[h.name+' · £'+h.cost,h.description+(s.harbourmasters[h.id]?' · '+masters[s.harbourmasters[h.id]].join(' · '):'')])));
}
