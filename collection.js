import {esc,icon,photo,cmd} from './ui.js';
import {objectiveCards,records,masters} from './ports.js';
import {designActions,privateTiles} from './actions.js';

// Each printed target has a pictogram, a short caption and a rule on its reverse.
const tasks={
  tier2:['Lincoln','Corriedale','Lincoln or Corriedale','Buy either breed. Two copies of one breed also meet a two-card target.'],
  tier34:['Hampshire','Ryeland','Hampshire or Ryeland','Buy either breed. Sold sheep still count if they remain in your flock.'],
  suffolk:['Suffolk',null,'Suffolk','Combine at least two shepherds at the market to buy a Suffolk.'],
  ferry:['Ferry',null,'Ferry','A cleared flood can earn a Ferry. The Ferry charter bonus card counts too.'],
  building:['D',null,'Private building','Build on a trail plot. Upgrading replaces an existing building.'],
  craft2:['craftsman',null,'Building · 2+ craftsmen','Own a building with at least two printed craftsmen. Count its full size after an upgrade.'],
  craft4:['craftsman',null,'Building · 4+ craftsmen','Own a building with at least four printed craftsmen. Several smaller buildings cannot be combined.'],
  shearer:['shearer',null,'Shearer','Count the starting shearer and later hires still at your station.'],
  post:['certificate',null,'Post 13 or higher','Deliver to a sheep or wool post rated 13 or higher, including foreign posts.'],
  store:['home',null,'Storehouse','Place storehouses at small or large harbours.'],
  rock:['rock',null,'Rockfall','Clear the rockfall and keep its tile. Passing the rockfall alone earns no tile.'],
  flood:['flood',null,'Flood','Clear a flood and take the tile into your supply.'],
  path:['Kotare',null,'Pathfinder steps','Advance the bird track. A step used for one objective cannot also support another.']
};
const prize={
  '£4':['goldcoin','Collect £4.','cash'],
  'Sail 2':['boat','Sail up to two steps, including any harbour upgrade.','sea'],
  'Pathfinder +2':['map','Advance two spaces on Pathfinder.','trail'],
  '2 exchanges':['exchange','Take two exchange tokens.','swap'],
  'Certificates +2':['certificate','Take up to two temporary certificates within your limit.','seal']
};
const vp=n=>`<span class="co-vp">${icon('star')}${n} VP</span>`;
const section=(k,t,side='')=>`<div class="co-title">${icon(k)}<b>${t}</b>${side}</div>`;
const face=k=>photo(k)||icon(k);
function objective(id,counts,place){
 const c=objectiveCards[id],entries=Object.entries(c.tasks);
 const [symbol,info,hue]=prize[c.immediate];
 const locked=place==='Committed';
 const lines=entries.map(([k,need])=>{
   const [a,b,label]=tasks[k],seen=counts[k],got=Math.min(seen,need);
   return `<span class="co-task">
     <span class="co-fig${b?' co-two':''}">${face(a)}${b?face(b):''}</span>
     <span class="co-taskname">${label}<span class="co-slots" aria-hidden="true">${Array.from({length:need},(_,i)=>`<i class="${i<got?'co-filled':''}" style="--n:${i}"></i>`).join('')}</span></span>
     <span class="co-count${seen>=need?' co-hit':''}" aria-label="${got} of ${need} visible">${got}/${need}</span>
   </span>`;
 }).join('');
 return `<details class="co-card co-${hue}" data-goal="${id}"${locked?' data-spot="goal:'+id+'"':''}>
  <summary${locked?' data-token="card"':''}>
    <span class="co-crest">${icon(symbol)}<span>${esc(c.name)}<strong>${esc(c.immediate)}</strong></span>${vp('+'+c.points)}</span>
    <span class="co-tasks">${lines}</span>
    <span class="co-ribbon">${esc(place)}${locked?`<strong>−${c.points} if missed</strong>`:''}<i>${icon('help')}</i></span>
  </summary>
  <div class="co-tip"><p><b>When played</b> · ${info} ${locked?'You have already committed.':'Playing commits you even if you decline the reward.'}</p>
   ${entries.map(([k])=>`<p>${tasks[k][3]}</p>`).join('')}
   <p><b>At scoring</b> · Gain ${c.points} VP if fulfilled. Missing a commitment loses ${c.points} VP. An unplayed card carries no penalty.</p></div>
 </details>`;
}

const bonusFaces={cert:'certificate',wool:'bag',remove:'rock',dog:'Sheepdog',bird:'Kotare',
  tokens:'exchange',token:'exchange',points:'gold',ferry:'Ferry',romney:'Romney',joker:'people'};
const masterFaces={path:'Kotare',hazard:'flood',store:'home',goals:'book',cert:'certificate',
  build:'D',worker:'people',ferry:'Ferry'};
const tile=(kind,art,name,value,rule,index)=>`<details class="co-piece co-${kind}"${index!=null?' data-spot="'+kind+':'+index+'"':''}>
  <summary><span class="co-face"${index!=null?' data-token="tile"':''}>${face(art)}${value}</span>
    <span class="co-tilelabel">${esc(name)}${icon('help')}</span></summary>
  <div class="co-tip">${esc(rule)}</div></details>`;

function keepsakes(p){
 const hazards=p.hazards.map((t,i)=>{
   const rock=t.type==='rock';
   return tile('hazard',t.type,rock?'Rockfall':'Flood',vp(t.vp),
     'A cleared '+(rock?'rockfall can add a Sheepdog':'flood can add a Ferry')+' while supplies last. Keep the tile for its printed points and objectives.',i);
 });
 const bonuses=p.bonuses.map((t,i)=>tile('bonus',bonusFaces[t.type]||'star',t.name,vp(t.vp),
   'This bonus was bought from a completed row. Its printed points count at the end. Buying the tile is the only time to take its immediate reward.',i));
 const officers=p.masters.map((id,i)=>tile('master',masterFaces[id],'Harbourmaster',
   '<span class="co-anchor">'+icon('boat')+'</span>',masters[id][1]+' at final scoring. Appointment reward if taken · '+masters[id][0]+'.',i));
 const empty=(art,name,text)=>tile('empty',art,name,'',text);
 return `<div class="co-tiles">
   ${hazards.join('')||empty('rock','Hazards','Clear a flood or rockfall to take its tile. It scores the points on its shield.')}
   ${bonuses.join('')||empty('gold','Bonuses','Use an investment action to buy a bonus from a completed row.')}
   ${officers.join('')||empty('boat','Harbourmasters','At a medium harbour with a harbourmaster, appoint a worker beyond the first of that type to gain a scoring rule.')}
 </div>`;
}
function buildings(s,p){
 const placed=Object.entries(s.buildings).filter(([,b])=>b.owner===p.id);
 return `<div class="co-tiles co-stock">${s.privateSet.map(id=>{
   const {crafts,fee,vp:points}=privateTiles[id];
   const site=placed.find(([,b])=>b.tile===id)?.[0];
   const state=site?'Built':p.available.includes(id)?'Supply':'Replaced';
   const label=site?'On the trail at '+site+'. ':state==='Replaced'?'This tile was upgraded. Only its replacement scores. ':'Use the workshop to build or upgrade. ';
   return `<details class="co-piece co-building" data-stock="${state}" data-spot="building:${id}">
    <summary><span class="co-face" data-token="tile">${photo(id)}<b>${id}</b>${vp(points)}</span>
    <span class="co-tilelabel"><span>${icon('people')}${crafts}</span>${state}${icon('help')}</span></summary>
    <div class="co-tip">${label}${esc(designActions[id])}. ${fee?'A passing rival owes up to £'+fee+'.':''}</div></details>`;
 }).join('')}</div>`;
}
export function collection(s,seat){
 const p=s.players[seat];
 // Keep the draw pile private even when playing offline. The score engine
 // counts every pile at the end and resolves conflicts between commitments.
 const counts=records(s,p,[...p.hand,...p.discard]);
 const own=[
  ...p.objectives.map(id=>objective(id,counts,'Committed')),
  ...p.hand.filter(id=>objectiveCards[id]).map(id=>objective(id,counts,'In hand')),
  ...p.discard.filter(id=>objectiveCards[id]).map(id=>objective(id,counts,'Discard'))
 ];
 const tabs=[
   ['mine','My cards',own,'No visible objectives yet. Take one at the harbour office or earn one from a delivery.'],
   ['display','Market',s.objectiveDisplay.map(id=>objective(id,counts,'On display')),'The objective display is empty.'],
   ['all','All 27',Object.keys(objectiveCards).map(id=>objective(id,counts,'Reference')),'']
 ];
 const initial=own.length?'mine':'display';
 return `<div class="co-tray">
  ${section('book','Objectives',cmd('handbook:score','Scoring','star','co-lesson'))}
  <div class="co-tabs">${tabs.map(([k,label])=>`<button data-co-tab="${k}" aria-pressed="${initial===k}">${label}</button>`).join('')}</div>
  <p class="co-info">Tap a card for tips. Green dots track each card separately using your board, hand and discards. Final scoring checks the draw pile too. Each piece or step can satisfy only one objective.</p>
  ${tabs.map(([k,,contents,empty])=>`<div class="co-sleeves" data-co-list="${k}" ${initial===k?'':'hidden'}>${contents.join('')||`<p>${empty}</p>`}</div>`).join('')}
  ${section('star','Collected tiles')}
  <p class="co-info">Faded spaces show where future rewards go. Select a piece to read its effect.</p>
  ${keepsakes(p)}
  ${section('home','Private buildings')}
  <p class="co-info">The worker symbol shows how many craftsmen you need. When upgrading, pay for the difference in size.</p>
  ${buildings(s,p)}
 </div>`;
}
export function onCollectionClick(target){
 const button=target.closest?.('[data-co-tab]');
 if(!button)return false;
 const root=button.closest('.co-tray');
 for(const el of root.querySelectorAll('[data-co-tab]'))el.setAttribute('aria-pressed',String(el===button));
 for(const el of root.querySelectorAll('[data-co-list]'))el.hidden=el.dataset.coList!==button.dataset.coTab;
 return true;
}
