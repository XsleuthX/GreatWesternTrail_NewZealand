import {esc,icon,photo} from './ui.js';
import {marketBoard,cardFace} from './markets.js';
import {stationBoard,pathBoard} from './station.js';
import {shippingBoard} from './shipping.js';
import {collection} from './collection.js';
import {boardTrace} from './board.js';
import {cards} from './engine.js';
import {posts,sockets} from './ports.js';

// The two cameras render the same board components as the interactive sheets.
// Use a fixed physical scale even on narrow screens, then frame the active slot.
const spot=(node,key)=>[...node.querySelectorAll('[data-spot]')].find(e=>e.dataset.spot===key);
let rules;
export function decorate(root){
 if(!rules){
   const source=[...document.querySelectorAll('head style')].map(s=>s.textContent).join('\n');
   rules=new CSSStyleSheet();rules.replaceSync(source);
   for(let i=rules.cssRules.length-1;i>=0;i--){
     if(rules.cssRules[i].type===CSSRule.MEDIA_RULE)rules.deleteRule(i);
   }
 }
 root.adoptedStyleSheets=[rules];
}
const compact=k=>k?.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,m=>m.toUpperCase())||'';
export function boardTitle({board,spot:key}){
 return ({station:'Player board',path:'Pathfinder',jobs:key.startsWith('tile:')?'Bonus market':'Job market',
   sheep:key.startsWith('supply:')?'Supply':'Sheep market',foresight:'Wellington',
   cards:key.startsWith('objective:')?'Objectives':'Bonus cards',collection:'Personal supply',
   posts:'Trading posts',harbours:'Harbours',bank:'Bank',trail:'On the trail',hand:'Flock'})[board]||'Table';
}
export function placeName({board,spot:key}){
 const [k,n,i]=key.split(':');
 switch(k){
   case 'disc':return sockets.find(o=>o.id===n)?.label||'Disc';
   case 'path':return 'Space '+n;
   case 'port':return 'Harbour '+n.toUpperCase();
   case 'water':return n.toUpperCase();
   case 'post':return posts.find(p=>p.id===n)?.label||n;
   case 'worker':return compact(n)+' · Slot '+(+i+1);
   case 'job':return compact(n)+' · Row '+(+i+1);
   case 'tile':return 'Row '+(+n+1)+' · Space '+(+i+1);
   case 'house':return 'Storehouse '+(+n+1);
   case 'gold':return 'Gold · '+n;
   case 'cert':return 'Certificates · '+n;
   case 'foresightA':case 'foresightB':return 'Foresight '+k.at(-1)+' · '+(+n+1);
   case 'building':return 'Building '+n;
   case 'hand':return 'Hand';
   case 'sheep':case 'objective':case 'supply':case 'goal':return compact(n)||'Supply';
   case 'draw':return 'Draw pile';
   case 'discard':return 'Discard pile';
   case 'money':return 'Purse';
   case 'removed':return 'Out of play';
   case 'coins':return 'Coin supply';
   case 'exchange':return 'Exchange tokens';
   default:return board==='trail'&&k.startsWith('p')?'Plot '+Number(k.slice(1)):compact(k);
 }
}
const frameWidths={station:874,path:980,posts:1010,harbours:1060,collection:790,sheep:650,foresight:585,jobs:382,cards:640,bank:360,trail:1037,hand:495};
const back=`<i class="tt-back">${icon('card')}</i>`;
function pile(key,n,face,subtitle){
 return `<div class="tt-stack" data-spot="${key}"><div>${n?face:'<i class="tt-empty">'+icon('card')+'</i>'}</div>
 <b>${esc(subtitle)}</b><small>${n} ${n===1?'card':'cards'}</small></div>`;
}
function hand(p,focus,viewer){
 const privateHand=p.id!==viewer;
 const face=k=>cards[k]?.type==='objective'?cardFace(k):photo(k,'tt-face')||back;
 const handCount=Math.max(1,p.hand.length);
 const spread=Array.from({length:handCount},(_,i)=>{
   const empty=i>=p.hand.length,k=privateHand?null:p.hand[i];
   return `<div data-spot="hand:${i}" class="tt-held">${empty?'<i class="tt-empty"></i>':!k?back:face(k)}
     <strong>${empty?'Empty':!k?'Face down':esc(cards[k]?.name||k)}</strong></div>`;
 }).join('');
 return `<div class="tt-flock">
 <div data-spot="hand" class="tt-hand" style="--cols:${Math.min(5,handCount)}">${spread}</div>
 <div class="tt-piles">${pile('draw',p.deck.length,back,'Draw')}${pile('discard',p.discard.length,privateHand?back:face(p.discard.at(-1)),'Discard')}
 ${focus==='removed'?pile('removed',0,back,'Returned'):''}</div></div>`;
}
function bank(){
 return `<div class="tt-bank">${['coins','gold','exchange','supply'].map((k,i)=>
   `<div><div class="tt-coffer" data-spot="${k}">${Array.from({length:5},(_,j)=>`<i class="medal m-${['goldcoin','gold','exchange','bag'][i]}" style="--j:${j}">${icon(['goldcoin','gold','exchange','bag'][i])}</i>`).join('')}</div>
    ${['Pounds','Gold','Exchanges','Supply'][i]}</div>`).join('')}</div>`;
}
function trail(s){
 return `<div class="tt-map">${photo('map')}${Object.entries(boardTrace.land).map(([id,[x,y]])=>{
   const b=s.buildings[id],h=s.hazards[id],piece=b?.tile||h?.type;
   return `<div data-spot="${esc(id)}" style="left:${x/25.92}%;top:${y/38.87}%">${piece?photo(piece):icon('home')}</div>`;
 }).join('')}</div>`;
}
function snapshot(endpoint,state,seat,viewer){
 const {board,spot:key}=endpoint,p=state.players[seat];
 // Only public areas can appear in the opponent's collection or station.
 const clean={...state,players:state.players.map(q=>q.id===viewer?q:{...q,hand:[],discard:[],deck:[]})};
 let html='',pick='';
 switch(board){
   case 'station':case 'path':
     html=board==='path'?pathBoard(clean):stationBoard(clean,seat,[],'board');
     pick=board==='path'?'.pb-path':key==='money'?'.pb-funds':'.pb-frame';break;
   case 'jobs':case 'sheep':case 'cards':case 'foresight':
     html=marketBoard(clean,seat,[],board==='jobs'?'boards':board);pick='.mk-board';break;
   case 'posts':case 'harbours':
     html=shippingBoard(clean,seat,[],board);pick=board==='posts'?'.sh-docks':'.sh-map';break;
   case 'collection':html=collection(clean,seat);pick='.co-tiles,.co-sleeves';break;
   case 'hand':html=hand(p,key,viewer);break;
   case 'bank':html=bank();break;
   case 'trail':html=trail(state);break;
 }
 const frag=document.createElement('template');frag.innerHTML=html;
 const anchor=spot(frag.content,key);
 if(!anchor)return null;
 const region=pick?anchor.closest(pick):frag.content.firstElementChild;
 if(!region)return null;
 const el=document.createElement('div');
 el.className='tt-specimen tt-'+board+'-surface'+(board==='collection'?' co-tray':'')+(['posts','harbours'].includes(board)?' sh-board':'');
 el.style.width=(key==='money'?308:frameWidths[board])+'px';
 region.removeAttribute('hidden');el.append(region);
 el.querySelectorAll('template,.mk-legend,.sh-key,.co-tip').forEach(q=>q.remove());
 el.querySelectorAll('[aria-pressed]').forEach(q=>q.removeAttribute('aria-pressed'));
 el.querySelectorAll('[data-do]').forEach(q=>q.removeAttribute('data-do'));
 return {el,anchor};
}
const cap=(x,min,max)=>Math.max(min,Math.min(x,max));
const preferred={station:73,path:57,jobs:87,cards:122,hand:95,bank:93,collection:120,posts:68,harbours:83,foresight:106,trail:74,sheep:116};
function locate(snapshot,endpoint,seat){
 const {anchor,el}=snapshot,{spot:key}=endpoint;
 let target=anchor;
 if(key.startsWith('post:'))target=anchor.querySelector('.sh-socket')||anchor;
 if(key.startsWith('port:'))target=anchor.querySelector('.sh-berth')||anchor;
 if(key.startsWith('path:'))target=anchor.querySelector('em')||anchor;
 if(key.startsWith('hand'))target=el.querySelector('.tt-hand')||anchor;
 if(['discard','removed','draw'].includes(key))target=anchor.firstElementChild||anchor;
 if(['gold','cert','disc','house','worker','path','port','post'].includes(key.split(':')[0])){
   target=target.querySelector('[data-token="'+seat+'"]')||(endpoint.board==='station'&&target.querySelector('[data-token]'))||target;
 }
 const parent=el.getBoundingClientRect(),r=target.getBoundingClientRect();
 return {x:r.left+r.width/2-parent.left,y:r.top+r.height/2-parent.top,w:r.width,h:r.height,
         fullW:parent.width,fullH:parent.height};
}
// Reserve the same visual coordinates for both states. The overlay never
// draws into the game canvas, and cannot become another way to change state.
export function lens(host,endpoint,before,after,seat,source,preview,move,viewer=0){
 const root=host.attachShadow({mode:'closed'});decorate(root);
 const isHand=endpoint.board==='hand'&&endpoint.spot.startsWith('hand');
 const first=snapshot(endpoint,before,seat,viewer);
 const last=preview?null:snapshot(endpoint,after,seat,viewer)||(source&&isHand?snapshot({...endpoint,spot:'hand'},after,seat,viewer):null);
 const main=(source?first:last)||first||last;
 const {board,spot:key}=endpoint;
 const mount=document.createElement('div');mount.className='tt-lens';root.append(mount);
 const fallback=!main;
 if(fallback){
   const empty=document.createElement('div');empty.className='tt-blank';
   empty.innerHTML=`${icon(({hand:'card',collection:'bag',trail:'map',bank:'goldcoin'})[board]||'home')}<b>${esc(placeName(endpoint))}</b>`;
   mount.append(empty);
 }
 for(const snap of [first,last])if(snap)mount.append(snap.el);
 const cursor=document.createElement('i');cursor.className='tt-cursor';mount.append(cursor);
 const width=host.clientWidth,height=host.clientHeight;
 const mobile=width<260;
 const centre=main?locate(main,endpoint,seat):null;
 const held=isHand&&main?[...main.el.querySelectorAll('.tt-held')]:[];
 const selected=move.cards?.length?move.cards.map(c=>held[c.index]).filter(Boolean):held.slice(-move.count);
 const rings=[cursor];
 if(held.length&&selected.length){
   // Frame the entire hand so a matching pair always lifts from both slots.
   const a=main.el.querySelector('.tt-hand').getBoundingClientRect(),r=main.el.getBoundingClientRect();
   centre.x=a.left-r.left+a.width/2;centre.y=a.top-r.top+a.height/2;
   centre.w=selected[0].offsetWidth;centre.h=selected[0].offsetHeight;
 }
 let x=width/2,y=height/2,diameter=Math.min(width,height)*.35;
 if(centre){
   const m=centre;
   const ideal=(preferred[board]||76)*(mobile?.7:1);
   const native=Math.max(1,m.w,m.h*.8);
   const fit=Math.min((width-8)/m.fullW,(height-8)/m.fullH);
   const scale=held.length?Math.min((width-5)/m.fullW,(height-6)/(main.el.querySelector('.tt-hand').offsetHeight+26),1.35)
      :cap(Math.max(fit,ideal/native),.18,board==='path'?1.92:1.64);
   const margin=12;
   function offset(pos,length,box){
     return length*scale<box?(box-length*scale)*.5:cap(box*.5-pos*scale,box-length*scale-margin,margin);
   }
   const tx=offset(m.x,m.fullW,width),ty=offset(m.y,m.fullH,height);
   x=tx+m.x*scale;y=ty+m.y*scale;diameter=cap(Math.max(m.w,m.h)*scale,24,Math.min(width,height)*.81);
   for(const snap of [first,last])if(snap){
     const r=locate(snap,endpoint,seat);
     snap.el.style.transform=`translate(${x-r.x*scale}px,${y-r.y*scale}px) scale(${scale})`;
   }
   const ringW=Math.min(width*.92,Math.max(m.w*scale+8,28)),ringH=Math.min(height*.92,Math.max(m.h*scale+8,28));
   Object.assign(cursor.style,{width:ringW+'px',height:ringH+'px',left:x+'px',top:y+'px',borderRadius:(['disc','path','gold','post'].includes(key.split(':')[0])?'50%':'10px')});
 }else cursor.hidden=true;
 // Empty cells which only exist in one of the two snapshots (a card in
 // a new pile, a newly acquired tile) keep a recessed outline while empty.
 if(!first&&last)last.el.classList.add('tt-new');
 const token=first?.anchor.querySelector('[data-token="'+seat+'"]')||first?.anchor.querySelector('[data-token]');
 const cardsAt=selected.map((c,i)=>{
   const r=c.getBoundingClientRect(),base=host.getBoundingClientRect();
   const point={x:r.left+r.width*.5-base.left,y:r.top+r.height*.5-base.top};
   if(i){const extra=cursor.cloneNode();mount.append(extra);rings.push(extra)}
   else {x=point.x;y=point.y}
   Object.assign(rings[i].style,{left:point.x+'px',top:point.y+'px',width:r.width+4+'px',height:r.height+4+'px',boxShadow:'0 0 9px #ffd270',borderWidth:mobile?'2px':'3px'});
   return point;
 });
 function show(phase){
   const final=phase==='landed';
   if(first)first.el.style.visibility=final&&last?'hidden':'visible';
   if(last)last.el.style.visibility=final||!first?'visible':'hidden';
   if(!first&&last)last.anchor.style.visibility=final?'visible':'hidden';
   if(first&&!last&&!preview)first.anchor.style.opacity=final?'.14':'1';
   const departing=phase==='airborne'&&source;
   if(token&&source&&last)token.style.visibility=departing?'hidden':'';
   if(first&&source&&!token&&!isHand&&phase!=='landed')first.anchor.style.opacity=departing?'.22':'1';
   if(isHand)for(const card of selected){
     if(source)card.style.opacity=departing?'.12':'1';
     else card.style.visibility=final?'':'hidden';
   }
   for(const node of rings)node.hidden=final&&source&&isHand;
   mount.classList.toggle('tt-active',phase==='landed'?!source:phase==='airborne'||source);
 }
 show('ready');host.dataset.board=board;host.dataset.spot=key;
 host.dataset.anchored=String(!fallback);
 return {x,y,diameter,show,cardPoint:i=>cardsAt[i]};
}
