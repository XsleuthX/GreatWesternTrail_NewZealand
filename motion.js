import {esc,icon,photo} from './ui.js';
import {tokenHint} from './token-guide.js';

// One display lifetime per choice. A new action or an undo clears the previous
// effects without touching the authoritative card order, clocks or totals.
const find=q=>document.querySelector(q);
const all=q=>Array.from(document.querySelectorAll(q));
const at=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
const centre=el=>at(el.getBoundingClientRect());
const between=(n,a,b)=>Math.max(a,Math.min(b,n));
let layer=null,expiry,frame;
const active=new Set();
function animate(el,frames,duration,delay=0,easing='cubic-bezier(.23,.75,.25,1)'){
 if(!el?.animate)return;
 const a=el.animate(frames,{duration,delay,easing,fill:'backwards'});
 active.add(a);
 a.onfinish=()=>active.delete(a);
}
export function cancelEffects(){
 clearTimeout(expiry);cancelAnimationFrame(frame);
 active.forEach(a=>a.cancel());active.clear();
 layer?.remove();layer=null;find('#activity')?.replaceChildren();
 for(const b of all('[data-final]')){b.textContent=b.dataset.final;delete b.dataset.final}
}
export function stage(seat){
 cancelEffects();
 const hand=find('.hand')?.getBoundingClientRect();
 const cards=all('#tray .card').map(el=>({rect:el.getBoundingClientRect(),src:el.querySelector('img')?.src}));
 return {seat,cards,hand};
}
export function emblem(key){
 return `<span class="medal m-${esc(key)}">${icon(key)}</span>`;
}
export function changesHTML(changes){
 return changes.length?`<div class="resultChips">${changes.map(({key,delta,label},i)=>{
   const n=(delta>0?'+':delta<0?'−':'')+(key==='goldcoin'?'£':'')+(delta===0?'':Math.abs(delta));
   const topic=key==='people'?label.toLowerCase():label==='Sheep'?'sheep':
     ({path:'rider',map:'path',bag:'wool',home:'house',book:'objective',star:'vp',card:'hand',goldcoin:'money',certificate:'cert'})[key]||key;
   return `<button type="button" class="change ${delta<0?'spent':key==='star'?'won':''}" data-do="learn:${esc(topic)}" title="${esc(tokenHint(topic))}" style="--seq:${i}">${icon(key)}<strong>${n}</strong>${key==='goldcoin'?'':esc(label)}</button>`;
 }).join('')}</div>`:'';
}
function float(html,pos,cls=''){
 const el=document.createElement('div');
 el.className='flying '+cls;el.style.left=pos.x+'px';el.style.top=pos.y+'px';
 el.innerHTML=html;layer.append(el);return el;
}
function toss(el,from,to,delay,i,card=false){
 const x=to.x-from.x,y=to.y-from.y,side=(i%2?1:-1);
 const bend=side*(18+i*10),lift=between(Math.abs(y)*.22+18,20,84);
 animate(el,[
  {transform:'translate(-50%,-50%) scale(.48)',opacity:0},
  {offset:.16,transform:`translate(-50%,-50%) translate(${x*.06}px,${y*.06-12}px) scale(.96)`,opacity:1},
  {offset:.52,transform:`translate(-50%,-50%) translate(${x*.49+bend}px,${y*.5-lift}px) rotate(${side*15}deg) rotateY(${card?32:176}deg) scale(1.06)`,opacity:1},
  {offset:.92,opacity:1},
  {transform:`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${-12*side}deg) rotateY(${card?58:360}deg) scale(.38)`,opacity:0}
 ],card?680:540,delay,'cubic-bezier(.26,.03,.42,1)');
}
function glints(where,delay,amount=8){
 for(let i=0;i<amount;i++){
   const r=(i%2===0?42:29),a=i*2*Math.PI/amount;
   const spark=float('✦',where,'glint');
   animate(spark,[{opacity:0,transform:'translate(-50%,-50%) scale(.1)'},{opacity:1,offset:.3},
    {opacity:0,transform:`translate(-50%,-50%) translate(${Math.cos(a)*r}px,${Math.sin(a)*r}px) scale(1.3) rotate(80deg)`}],510,delay+i*12);
 }
}
// Match duplicate breeds in sequence, leaving kept cards stationary.
function deal(before,old,next,o,target){
 const p=old.players[before.seat],q=next.players[before.seat];
 if(!p||!q||!before.hand)return;
 const tray=all('#tray .card'),unmatched=new Set(q.hand.map((_,i)=>i));
 let out=0,inc=0;
 const played=o.id?.startsWith('card:')?old.pending?.[0]?.card:null;
 for(const [i,id] of p.hand.entries()){
   const j=[...unmatched].find(n=>q.hand[n]===id);
   if(j!=null&&!(played===id&&out===0)){unmatched.delete(j);continue}
   const from=before.cards[i];if(!from)continue;
   const start=at(from.rect);
   if(start.x<before.hand.left||start.x>before.hand.right)continue;
   const el=float(from.src?`<img src="${esc(from.src)}" alt="">`:icon('card'),start,'flyingCard');
   toss(el,start,target,out*85,out++,true);
 }
 for(const j of unmatched){
   const card=tray[j];if(!card)continue;
   animate(card,[
    {opacity:0,transform:'perspective(420px) translate(-35px,25px) rotateY(-85deg) rotateZ(-7deg) scale(.75)'},
    {opacity:1,transform:'perspective(420px) translate(0,-5px) rotateY(7deg) rotateZ(3deg) scale(1.025)',offset:.76},
    {opacity:1,transform:'none'}
   ],550,(out?390:40)+inc++*105);
 }
}
const stats={money:'goldcoin',gold:'gold',cert:'certificate',exchange:'exchange',steps:'path',pathfinder:'map'};
// Show the same piece leaving its mould and settling on its destination.
// Derive it from the committed board so this also works for other room seats.
function placement(a,b,event){
 const house=b.houses>a.houses,disc=b.discs.length<a.discs.length;
 if(house||disc){
   const stamp=house?'pb-house':'pb-disc';
   const symbol=house?String(b.storeSites.at(-1)+1):icon(event.icon);
   const label=house?'Placed a storehouse':'Placed a disc';
   return `<div class="transfer ${house?'houseTransfer':''}" style="--piece:${b.color}" role="img" aria-label="${label}">
    <span>${symbol}</span>${icon('next')}<span></span><i class="${stamp}"></i></div>`;
 }
 const job=Object.keys(a.workers).find(k=>a.workers[k]<b.workers[k]);
 if(job){
   const number=b.workers[job];
   return `<div class="hireRow" aria-label="${number} of 5">${Array.from({length:5},(_,i)=>`<i ${i===number-1?'class="joined"':''}>${i<number?photo(job):''}</i>`).join('')}</div>`;
 }
 return '';
}
function transactions(old,next,origin,sale){
 const owner=Number(find('.resources').dataset.owner);
 const a=old.players[owner],b=next.players[owner],tweens=[];
 if(!a||!b)return;
 for(const [key,k] of Object.entries(stats)){
   const d=b[key]-a[key];if(!d)continue;
   const el=find('[data-stat="'+k+'"]'),point=centre(el);
   const pay=d<0,n=Math.min(Math.abs(d),4);
   const delay=(pay?10:sale?460:150)+tweens.length*100;
   const from=pay?point:origin,to=pay?origin:point;
   const countAt=delay+(pay?50:395);
   for(let j=0;j<n;j++)toss(float(emblem(k),from),from,to,delay+j*74,j);
   const v=el.querySelector('b');
   v.dataset.final=v.textContent;
   tweens.push({v,from:a[key],to:b[key],delay:countAt,symbol:key==='money'?'£':''});
   animate(el,[{transform:'none'},{transform:'scale(1.19)',color:pay?'#ffa991':'#ffdb8e',offset:.4},{transform:'none'}],450,countAt);
   if(!pay)glints(point,delay+450,6);
 }
 const start=performance.now();
 function tick(t){
   let more=false;
   for(const {v,from,to,delay,symbol} of tweens){
     if(!v.isConnected)continue;
     const f=between((t-start-delay)/320,0,1);
     if(f===1){v.textContent=v.dataset.final;delete v.dataset.final;continue}
     v.textContent=symbol+Math.round(from+(to-from)*f);more=true;
   }
   if(more)frame=requestAnimationFrame(tick);
 }
 if(tweens.length)tick(start);
}
export function celebrate(before,old,next,o,event,{fast,watch}){
 cancelEffects();
 const who=o.player??old.actor??old.active;
 const person=old.players[who].name;
 const host=find('#activity');
 if(!host)return;
 const hasValue=event.changes.length>0,goal=event.icon==='book'||event.changes.some(c=>c.key==='book');
 const award=event.changes.some(c=>c.key==='star'&&c.delta>0);
 const receipt=!watch||!find('.watchEmblem');
 const substantial=hasValue||goal||o.path||/^(post|disc|start|foresight|place|sail|upgrade|clear|house|master)/.test(o.id||'');
 const piece=placement(old.players[who],next.players[who],event);
 const art=piece||(event.art&&photo(event.art,'resultArt'));
 if(receipt){
   host.innerHTML=`<div class="actionSlip${substantial?'':' short'}${goal?' contract':''}${award?' award':''}">
     <div class="actionSeal">${art||emblem(event.icon)}</div>
     <div class="actionCaption"><b>${esc(person)} · ${esc(event.title)}</b>
     ${(event.detail&&substantial&&(!hasValue||goal||award||piece))?`<small>${esc(event.detail)}</small>`:''}
     ${changesHTML(event.changes)}</div></div>`;
 }
 const ms=goal?3700:piece?2980:substantial?2380:1360;
 expiry=setTimeout(cancelEffects,ms+30);
 if(fast)return;
 layer=document.createElement('div');layer.className='travelLayer';layer.setAttribute('aria-hidden','true');
 document.body.append(layer);
 const seal=find(receipt?'.actionSeal':'.watchEmblem');
 const origin=centre(seal);
 const moved=seal.querySelector('.transfer>i');
 if(moved){
   const distance=seal.querySelector('.transfer').offsetWidth-moved.offsetWidth;
   animate(moved,[{transform:`translateX(-${distance}px)`},
     {transform:`translate(-${distance*.54}px,-23px) rotate(-13deg) scale(1.25)`,offset:.49},
     {transform:'translateY(3px) scale(.94)',offset:.89},{transform:'none'}],810,200,'ease-in-out');
   glints(centre(moved),965,6);
 }
 animate(seal.querySelector('.joined'),[{transform:'translate(9px,-23px) rotate(12deg) scale(1.25)',opacity:0},
   {transform:'translateY(2px) scale(.97)',opacity:1,offset:.78},{transform:'none'}],520,230);
 if(receipt){
   animate(host.firstElementChild,[
    {transform:'translateY(-14px) scale(.88)',opacity:0},
    {transform:'translateY(2px) scale(1.013)',opacity:1,offset:240/ms},
    {transform:'none',opacity:1,offset:370/ms},
    {transform:'none',opacity:1,offset:1-260/ms},
    {transform:'translateY(-7px)',opacity:0}
   ],ms,0,'linear');
 }
 animate(seal,[{transform:goal?'perspective(250px) rotateY(100deg)':'scale(.48) rotate(-18deg)',opacity:.12},
   {transform:'scale(1.09) rotate(3deg)',opacity:1,offset:.68},{transform:'none'}],540);
 if(award||goal)glints(origin,380,12);
 for(const [i,c] of all(receipt?'#activity .change':'.observed .change').entries()){
   animate(c,[{transform:'translateY(6px) scale(.78)',opacity:0},{opacity:1,transform:'scale(1.08)',offset:.75},{transform:'none'}],320,110+i*95);
   if(c.classList.contains('won'))glints(centre(c),280+i*95);
 }
 deal(before,old,next,o,origin);
 transactions(old,next,origin,/^(trade|reveal|discard):/.test(o.id||''));
 const pin=o.target?all('.pin').find(el=>el.dataset.do==='site:'+o.target):null;
 if(pin)animate(pin,[{boxShadow:'0 0 0 2px #ffe9a3'},{boxShadow:'0 0 0 24px #ffdc8d00'}],820,o.path?540:80);
 if(next.marker!==old.marker||next.finalBy!==old.finalBy){
   animate(find('.track'),[{transform:'scale(.91)'},{transform:'scale(1.15)',background:'#ffd679',offset:.47},{transform:'none'}],820,200);
 }
}
export function scoreHeading(winners,best,solo=false){
 const result=solo?'':winners.length>1?' tie':winners[0].name==='You'?' win':' wins';
 return `<div class="winning"><span class="rosette"><i></i>${emblem('star')}</span><div><div class="kicker">${solo?'Solo score challenge':'Final tally'}</div>
 <h3>${winners.map(p=>esc(p.name)).join(' &amp; ')}${result} · ${best} VP</h3></div></div>`;
}
export function scoreCeremony(modal,fast){
 modal.querySelector('.sheet').classList.add('results');
 const rows=[...modal.querySelectorAll('tbody tr')];
 const values=rows.flatMap(row=>Array.from(row.querySelectorAll('td:not(:first-child)'),el=>Math.abs(+el.textContent)));
 const max=Math.max(...values,1);
 rows.forEach((row,i)=>{
   const delay=80*i;
   for(const cell of row.querySelectorAll('td:not(:first-child)')){
     const n=Number(cell.textContent);if(!n)continue;
     const bar=document.createElement('i');bar.style.width=Math.abs(n)*90/max+'%';bar.setAttribute('aria-hidden','true');
     cell.classList.add(n<0?'minusVP':'plusVP');cell.append(bar);
     if(!fast)animate(bar,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],640,delay+90);
   }
   if(!fast)animate(row,[{opacity:.1,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],340,delay);
 });
 if(!fast){
   animate(modal.querySelector('.rosette'),[{transform:'scale(0) rotate(-60deg)'},{transform:'scale(1.24) rotate(8deg)',offset:.7},{transform:'none'}],600,930);
   animate(modal.querySelector('.winning h3'),[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],420,980);
 }
}
