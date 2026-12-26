import {esc,icon,photo,cmd} from './ui.js';
import {posts,harbours,masters} from './ports.js';
import {boardTrace} from './board.js';
import {cards} from './engine.js';
import {previewHTML} from './score-preview.js';

// Island centres in the same board coordinates as the overhead illustration.
// H, P and R each have two sea approaches, but only one harbour placement.
const islands={aj:[355,91],u:[638,99],k:[915,98],g:[1250,78],t:[912,440],
  v:[1677,788],ac:[505,1174],h:[1445,405],p:[994,793],r:[337,757],
  b:[1776,642],x:[1608,1154],a:[2323,603],c:[2376,343],d:[2370,120],
  f:[1664,227],y:[1282,1164],ab:[757,1165]};
const anchor='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="5" r="3"/><path d="M12 8v13M7 10h10M3 14Q5 20 12 21Q19 20 21 14M2 18l1-4 4 2m10 0 4-2 1 4"/></svg>';
const lock='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/></svg>';
const fleece='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M6 6q8 3 14 11M4 9q8 3 14 11M9 4q7 3 11 9M4 16l3-5m-1 8 4-6m0 8 3-5"/></svg>';
const ram='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M5 7C-1 7 1 14 6 12m13-5c6 0 4 7-1 5M6 9Q6 21 12 21T18 9M9 12v1m6-1v1m-4 4h2M6 9c-4-1-3-7 2-6q4-3 7 0c6-1 7 5 3 6q-3 2-6-1-2 3-6 1Z"/></svg>';
const at=([x,y])=>'left:'+x/25.92+'%;top:'+y/12.96+'%';
const playerName=p=>'<span class="sh-name">'+disc(p) +esc(p.name)+'</span>';
function disc(p,n=1,kind='disc'){
  return `<i class="sh-token sh-${kind}" data-token="${p.id}" style="--peg:${p.color}" aria-hidden="true">${kind==='ship'?icon('boat'):n>1?n:''}</i>`;
}
const where=(players,id)=>players.flatMap(p=>{
  const n=p.posts.filter(x=>x===id).length;
  return n?[{p,n}]:[];
});
const red=n=>n?'<span class="sh-fee">−£'+n+'</span>':'';
const vp=n=>n?'<span class="sh-vp'+(n<0?' sh-loss':'')+'">'+icon('star')+n+'</span>':'';
function reward(q){
  const k=q.reward;
  if(!k)return '';
  if(k==='Objective')return icon('book');
  if(k==='Romney'||k==='Ferry')return photo(k,'sh-prize');
  if(k.includes('gold'))return (k.startsWith('£')?'+£2':'')+icon('gold');
  return '+'+k;
}
// Only the legal options supplied by the client can create an action button.
// Browsing a piece never submits a move.
function pick(options,o,text){
  return cmd('pick:'+options.indexOf(o),esc(text),'next','solid');
}
function piece(id,cls,style,label,body,detail,spot=''){
  return `<button type="button" class="sh-piece ${cls}" data-sh-piece="${id}"${spot?' data-spot="'+spot+'"':''} aria-pressed="false" aria-controls="sh-inspect" title="${esc(label)}" aria-label="${esc(label)}" style="${style}">${body}</button><template data-sh-info="${id}">${detail}</template>`;
}
function readout(title,tip,pieces,actions=''){
  return `<div class="sh-label"><b>${esc(title)}</b><div>${pieces}</div></div><div class="sh-text">${tip}</div>${actions?'<div class="sh-actions">'+actions+'</div>':''}`;
}
function saleState(s){
 const pending=s.pending[0]||{};
 const wool=pending.wool??s.prompt?.includes('Wool value');
 const amount=pending.n??Number(s.prompt?.match(/value (\d+)/)?.[1]);
 return {pending,wool:wool||pending.type==='post13',amount,choosing:['deliver','post13'].includes(pending.type)};
}
function postPiece(s,p,q,options){
  const o=options.find(o=>o.id==='post:'+q.id),used=where(s.players,q.id);
  const open=!q.sea||p.harbourIds.includes(q.sea),logged=p.posts.includes(q.id);
  const {pending,wool,amount,choosing}=saleState(s);
  const onDeck=pending.type==='postDisc'&&(pending.post===q.id||s.prompt?.startsWith(q.label+' ·'));
  const fee=q.cost?'Pay £'+q.cost+' for transport.':'No transport fee.';
  const why=!open?'Place a storehouse at harbour '+q.sea.toUpperCase()+' to unlock this post.':
    logged&&!q.repeat?'Your disc is already here. Each player may use this post once.':
    o?'Choose this post, then release a disc from your board.':
    onDeck?'Next, release a disc from your board.':
    !choosing||s.actor!==p.id?'Reach '+q.n+' in a '+(q.wool?'wool':'sheep')+' sale.':
    q.wool!==wool?'This is a '+(q.wool?'wool':'sheep')+' post.':
    pending.type==='post13'?'This building delivers to local wool 13 only.':
    amount<q.n?'Your sale value is '+amount+'. You need '+q.n+'.':
    'There is no available disc at this price.';
  const pair=['sheep1','sheep3'].includes(q.id)?' Using both local sheep 1 and 3 costs 3 VP.':'';
  const more=q.reward?(' Gain '+q.reward+(q.reward==='Objective'?' from the display':q.reward==='Romney'||q.reward==='Ferry'?' if available':'')+'.'):'';
  const info=why+' '+fee+more+(q.repeat?' Repeat deliveries allowed.':'')+pair;
  const label=q.label+' · '+fee+' '+(q.vp?q.vp+' VP. ':'')+(q.reward||'')+' '+why;
  const occupants=used.map(({p,n})=>playerName(p)+(n>1?' ×'+n:'')).join(' ');
  const actions=o?pick(options,o,'Choose post'):onDeck&&options.some(a=>a.id.startsWith('disc:'))?cmd('station','Choose a disc','home','solid'):'';
  const detail=readout(q.label,esc(info)+previewHTML(s,o,p.id)+(occupants?'<div class="sh-owners">'+occupants+'</div>':''),
    (q.dark?'Either corner':'White first')+(q.vp?' · '+q.vp+' VP':''),actions);
  const top=`<span class="sh-tariff">${red(q.cost)}${reward(q)}${vp(q.vp)}</span>`;
  const stack=`<span class="sh-socket ${q.dark?'sh-dark':''}"><span class="sh-well" data-spot="post:${q.id}">${used.map(({p,n})=>disc(p,n)).join('')||(!open?lock:'')}</span></span>`;
  const stamp=`<span class="sh-number">${q.sea?'<small>'+q.sea.toUpperCase()+'</small>':''}${q.n}${q.repeat?'<small>∞</small>':''}</span>`;
  const classes='sh-post'+(o?' sh-legal':'')+(onDeck?' sh-selected':'')+(!open?' sh-locked':'')+(q.wool?' sh-wool':'')+(logged?' sh-placed':'');
  return piece(q.id,classes,'',label,top+stack+stamp,detail);
}
function trading(s,p,options){
  const rack=(wool,sea)=>posts.filter(q=>q.wool===wool&&!!q.sea===sea).sort((a,b)=>b.n-a.n);
  const group=(wool,foreign,title)=>`<section class="sh-rack ${foreign?'sh-other':''}"><h4>${wool?fleece:ram}${title}</h4><div class="sh-plank">${rack(wool,foreign).map(q=>postPiece(s,p,q,options)).join('')}</div></section>`;
  return `<div class="sh-docks">${group(false,false,'Local sheep')}
    <div class="sh-two">${group(true,false,'Local wool')}${group(false,true,'Foreign sheep')}${group(true,true,'Foreign wool')}</div>
    <div class="sh-key"><span><i></i> White corners first</span><span><i class="sh-dark"></i> Either corner</span><span><b>∞</b> Repeatable</span><span>${lock} Open harbour first</span><span>${icon('star')} Victory points</span></div></div>`;
}
function harbourPiece(s,p,h,options){
  const placed=s.players.filter(o=>o.harbourIds.includes(h.id));
  const open=placed.includes(p),medium=h.medium;
  const rewardId=typeof h.reward==='number'?s.bonusStacks[h.reward]:h.reward;
  const card=rewardId?cards[rewardId]?.name||rewardId:'';
  const master=masters[s.harbourmasters[h.id]];
  const action=options.filter(o=>o.id.startsWith('upgrade:')&&h.at.includes(o.target));
  const label=h.name+' · '+(medium?'Disc':'Storehouse')+' · '+(h.cost?'£'+h.cost:'Free')+' · '+h.description+(open?' · Open':'');
  const token=medium?'Release a disc '+(h.dark?'from either corner':'from a white corner first'):'Place a storehouse';
  const placing=s.pending[0]?.type==='upgradePort'&&options.some(o=>h.at.includes(o.target));
  const available=open?'You have upgraded here.':token+' for '+(h.cost?'£'+h.cost:'free')+'.';
  const bonus=h.type==='Large'?h.description+'.':(card?card+' · '+(s.supply[rewardId]||0)+' left. ':'')+h.vp+' VP.';
  const extra=master?' Trade a spare worker for the harbourmaster. '+master.join(' · ')+'.':'';
  const pair=['aj','u','k'].includes(h.id)?' Earn 4 VP for each pair, AJ with U or U with K.':'';
  const text=available+' '+bonus+(h.reset?' Return to dock.':'')+extra+pair;
  const go=action.map(o=>pick(options,o,'Upgrade'+(action.length>1?' via '+o.target.toUpperCase():'')+' · '+o.steps+' step'+(o.steps===1?'':'s'))).join('')+
    (placing?cmd('station',medium?'Choose a disc':'Choose a storehouse','home','solid'):'');
  const detail=readout(h.name,esc(text)+previewHTML(s,action[0],p.id)+(placed.length?'<div class="sh-owners">'+placed.map(playerName).join(' ')+'</div>':''),medium?'Disc · '+(master?'Master available':'No master'):'Storehouse',go);
  const post=posts.find(q=>q.sea===h.id);
  const cost=post?(post.wool?fleece:ram)+post.n:red(h.cost)+vp(h.vp);
  const tile=`<span class="sh-portLabel"><strong>${h.id.toUpperCase()}</strong>${cost}</span>
    <span class="sh-berth" data-spot="port:${h.id}">${placed.map(x=>disc(x,1,medium?'disc':'house')).join('')|| (medium?anchor:icon('home'))}</span>`;
  return piece('port-'+h.id,'sh-port'+(action.length?' sh-legal':'')+(open?' sh-placed':'')+(placing?' sh-selected':''),at(islands[h.id]),label,tile,detail);
}
function chart(s,p,options){
  const pins=Object.values(harbours).map(h=>harbourPiece(s,p,h,options)).join('');
  const spaces=Object.entries(boardTrace.water).map(([id,coords])=>{
    const ships=s.players.filter(x=>x.ship===id);
    const action=options.find(o=>o.id==='sail:'+id);
    // Empty spaces are passive anchors for the tutorial's sailing animation.
    if(!ships.length&&!action)return `<span aria-hidden="true" data-spot="water:${id}" style="position:absolute;pointer-events:none;width:22px;height:22px;transform:translate(-50%,-50%);${at(coords)}"></span>`;
    const label=id==='dock'?'Departure dock':'Sea space '+id.toUpperCase();
    const body=ships.map(x=>disc(x,1,'ship')).join('')||String(action.steps);
    const desc=ships.map(playerName).join(' ')+(action?' Sail here without upgrading.':'');
    const detail=readout(label,desc,action?action.steps+' sailing step'+(action.steps===1?'':'s'):'Current position',action?pick(options,action,'Sail here'):'');
    return piece('water-'+id,'sh-site'+(action?' sh-legal':''),at(coords),label+' · '+(action?action.detail:ships.map(x=>x.name).join(', ')),body,detail,'water:'+id);
  }).join('');
  return `<div class="sh-mapWindow"><div class="sh-map" dir="ltr">${photo('map','sh-chart')}${pins}${spaces}</div></div>`;
}
export function shippingBoard(s,seat,options=[],section=''){
  const p=s.players[seat];
  const showSea=section==='harbours'||(!section&&options.some(o=>o.sea));
  const {choosing,amount,wool,pending}=saleState(s);
  const nav=(id,title,k)=>`<button data-do="shipping:${id}" ${showSea===(id==='harbours')?'aria-current="page"':''}>${icon(k)}${title}</button>`;
  const sale=choosing&&pending.type==='deliver'&&amount>=0?(wool?'Wool':'Sheep')+' · '+amount:'';
  const message=showSea?'Select a harbour to see its upgrade. A ship moves one space per step. Save one final step for the upgrade.':
    'Select a post to see its fee and reward. The number below the slot is the minimum sale value. '+(choosing&&options.some(o=>o.id.startsWith('post:'))?'The highlighted posts are available now.':'');
  const start=readout(sale|| (showSea?'Sailing chart':'Trading posts'),message,(showSea?'Storehouses left · '+(10-p.houses):p.discs.length+' discs left'));
  return `<div class="sh-board"><nav class="sh-nav">${nav('posts','Trading posts','bag')}${nav('harbours','Harbours','boat')}
    <span>${playerName(p)}<b>£${p.money}</b></span></nav>
    <div class="sh-scroll">${showSea?chart(s,p,options):trading(s,p,options)}</div>
    <section id="sh-inspect" class="sh-info" aria-live="polite">${start}</section>
  </div>`;
}
export function onShippingClick(target){
  const button=target.closest('[data-sh-piece]');
  if(!button)return false;
  const board=button.closest('.sh-board');
  for(const other of board.querySelectorAll('[data-sh-piece]'))other.setAttribute('aria-pressed',String(other===button));
  const desc=board.querySelector('template[data-sh-info="'+button.dataset.shPiece+'"]');
  board.querySelector('#sh-inspect').replaceChildren(desc.content.cloneNode(true));
  return true;
}
