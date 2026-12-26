import {act,cards} from './engine.js';
import {harbours} from './ports.js';
import {bonusFace,cardFace} from './markets.js';
import {esc,icon,cmd,photo} from './ui.js';
import {changesHTML,emblem} from './motion.js';
import {lens,boardTitle,placeName} from './teaching-table.js';
import {transfers} from './transfers.js';
import {describeMove} from './moments.js';
import {tokenButton,transferKey} from './piece-help.js';

const bound=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi));
const smooth=x=>x*x*(3-2*x);
const tilt=p=>Math.sin(Math.PI*p);
const amount=t=>t.count>1?(t.piece==='coin'?'£'+t.count:'×'+t.count):'';
const pathName=t=>boardTitle(t.from)+' to '+boardTitle(t.to);
const hasPreview=/^(disc|house|hire|buy|invest|place|clear|foresightA|foresightB|gold|master|objective|trade|aux|reveal|post|upgrade):/;
const setup={
  hire:'Choose a worker to add to this row.',buy:'New sheep improve future hands and can add printed points.',
  house:'Lift the storehouse to open the harbour.',post:'Check the sale threshold before releasing a disc.',
  disc:'The disc leaves its ability uncovered.',trade:'The sheep go to your discard pile. You can draw them again.',
  foresightA:'The new tile changes the board for both players.',foresightB:'Fill the next market space. The last row sets the end of the game.',
  place:'The building becomes a stop on the trail.',upgrade:'Spend a sailing step here to open this harbour.'
};
export function teachingMove(before,o,after,result,viewer=0,live=false){
 const moves=transfers(before,o,after,viewer);
 if(!moves.length)return null;
 const seat=o.player??before.actor??before.active;
 return {before,after,seat,viewer,live,option:o,moves,result};
}
export function recoverMove(data,after,viewer=0){
 if(!data?.before||!data?.option)return null;
 return teachingMove(data.before,data.option,after,describeMove(data.before,data.option,after),viewer);
}
function plan(s,tip){
 const o=tip?.option;
 if(!o||!hasPreview.test(o.id)||o.id.includes('back')||o.id.includes('toggle'))return null;
 const [kind,id]=o.id.split(':');
 // No projected cards, deck order, rolls or future market draws are displayed.
 // The choice runs only on a throwaway engine copy to find the public slots.
 let moves=[];
 if(kind==='post'||kind==='upgrade'){
   const harbour=kind==='upgrade';
   const inventory=harbour?'Choose a harbour piece':'Choose a station disc';
   const after=act(s,o.id);
   const candidate=after.pending[0]?.type;
   if(!['postDisc','upgradePort'].includes(candidate))return null;
   const spot=harbour?'port:'+Object.values(harbours).find(h=>h.at.includes(id))?.id:'post:'+id;
   moves=[{piece:'target',from:{board:harbour?'harbours':'posts',spot},to:{board:harbour?'harbours':'posts',spot},label:inventory}];
 }else{
   if(o.id==='objective:draw')return null;
   moves=transfers(s,o,act(s,o.id));
 }
 if(!moves.length)return null;
 const first=moves[0];
 if(first.to.board==='hand'&&first.to.spot.startsWith('hand:')||first.to.board==='collection')return null;
 return {before:s,after:s,seat:0,preview:true,comparing:tip.comparing,option:o,moves:[first],result:{title:o.label,changes:[]},
   hint:setup[kind]||tip.why};
}
function token(t,i,colour,state){
 const art=t.cards?.[i]?.art||t.art;
 const [area,row,col]=t.from.spot.split(':');
 const bonus=area==='foresightB'?state.foresightB[row]:area==='tile'&&t.piece==='tile'?state.bonusMarket[row]?.[col]:null;
 const mark=bonus?bonusFace(bonus):art?photo(art):'';
 let body;
 switch(t.piece){
   case 'disc':body='<i class="pb-disc"></i>';break;
   case 'house':body='<i class="pb-house"></i>';break;
   case 'gold':body='<i class="pb-nugget"></i>';break;
   case 'cert':body='<i class="pb-cube"></i>';break;
   case 'card':body=cards[art]?.type==='objective'?cardFace(art):mark||'<i class="tt-back">'+icon('card')+'</i>';break;
   case 'coin':{
     const value=t.count<=3?1:t.count<5?t.count:i===0?Math.floor(t.count/5)*5:t.count%5;
     body=value>1?'<span class="medal m-goldcoin"><b>£'+value+'</b></span>':emblem('goldcoin');
     break;
   }
   case 'exchange':body=emblem('exchange');break;
   default:body=mark||emblem('star');
 }
 return `<div class="tt-floating tt-f-${esc(t.piece)}" style="--piece:${colour}" aria-hidden="true">${body}</div>`;
}
const instance=()=>document.getElementById('demonstration');
let film=null,frame=0,resize=null;
export function boardPlaying(){return !!film&&!film.data.preview&&!film.finished}
export function onScreenMove(){return film&&!film.data.preview?film.data:null}
export function stopBoard(){
 const el=instance();
 cancelAnimationFrame(frame);resize?.disconnect();resize=null;film=null;
 if(el){el.replaceChildren();el.hidden=true}
}
export function boardPaused(paused){
 if(!film)return;
 film.interrupted=paused;film.lastTime=performance.now();
}
function bar(data,index,fast){
 const move=data.moves[index],preview=data.preview;
 const controls=preview?'':(fast?'':cmd('filmPause','','pause','iconbtn','Pause animation'))+cmd('filmReplay','','undo','iconbtn','Replay this move');
 const name=data.before.players[data.seat].name;
 return `<div class="tt-top"><div><i class="pawn" style="--colour:${data.before.players[data.seat].color}"></i><strong>${esc(name)}</strong><small>${data.comparing?'Alternative':preview?'Next move':'Turn '+data.before.turn}</small></div>
   <span class="tt-controls">${controls}${cmd('filmClose','Trail','map','tt-exit','Return to the trail')}</span></div>
   <div class="tt-subject"><h2>${esc(preview?data.result.title:move.label)}</h2>
   ${!preview&&data.moves.length>1?`<div class="tt-chapter">${data.moves.map((m,i)=>`<button data-do="filmPart:${i}" title="${esc(m.label)}" aria-label="${esc(m.label)}" aria-pressed="${i===index}">${i+1}</button>`).join('')}</div>`:''}</div>`;
}
function section(e,side,m){
 return `<section class="tt-box tt-${side}"><div class="tt-board-name">${esc(boardTitle(e))}</div><div class="tt-window" aria-hidden="true"></div><div class="tt-label">${esc(placeName(e))}</div>${tokenButton(transferKey(e,m),'tt-help')}</section>`;
}
function loadPart(f,index,resizeOnly=false){
 const {data,fast}=f,m=data.moves[index],host=instance();
 if(!host)return;
 f.index=index;f.elapsed=0;f.finished=false;f.phase=null;
 const single=m.piece==='target';
 host.hidden=false;host.dataset.owner=data.seat;host.dataset.mode=data.preview?'preview':fast?'still':'playing';
 host.dataset.move=data.seat===(data.viewer??0)?data.option.id||'public':data.option.id?.split(':')[0]||'public';
 host.dataset.part=index;delete host.dataset.phase;
 const changes=data.result.changes;
 host.innerHTML=`${bar(data,index,fast)}
   <div class="tt-frames${single?' tt-single':''}">${section(m.from,'source',m)}
   ${single?'':'<div class="tt-between">'+icon('next')+'</div>'+section(m.to,'target',m)}</div>
   <div class="tt-summary" role="status">
    <p>${esc(data.preview?data.hint:m.caption)}</p>
    ${changes?.length?'<div class="actionSlip tt-receipt">'+changesHTML(changes)+'</div>':''}
   </div>
   <div class="tt-progress"><i></i></div>`;
 const source=host.querySelector('.tt-source .tt-window');
 const target=host.querySelector('.tt-target .tt-window');
 const a=lens(source,m.from,data.before,data.after,data.seat,true,data.preview,m,data.viewer);
 const b=single?null:lens(target,m.to,data.before,data.after,data.seat,false,data.preview,m,data.viewer);
 f.a=a;f.b=b;
 const stage=host.querySelector('.tt-frames');
 const size=stage.getBoundingClientRect();
 const at=(box,c)=>{const r=box.getBoundingClientRect();return {x:r.left+c.x-size.left,y:r.top+c.y-size.top}};
 const start=at(source,a),end=single?start:at(target,b);
 if(!fast&&!resizeOnly){
   host.querySelectorAll('.tt-box').forEach((box,i)=>{
     box.animate([{transform:'translate('+((i?1:-1)*16)+'px,11px) scale(.96)',opacity:.25},
       {transform:'none',opacity:1}],{duration:240,delay:i*45,fill:'backwards',easing:'cubic-bezier(.22,.83,.26,1)'});
   });
 }
 if(single){f.finished=true;return}
 const bead=host.querySelector('.tt-between');
 const atPreview=data.preview;
 if(atPreview||fast){
   if(fast&&!atPreview){a.show('landed');b.show('landed')}
   f.finished=true;
   if(atPreview)bead.classList.add('tt-wait');
   return;
 }
 const actor=data.before.players[data.seat];
 const n=m.piece==='coin'&&m.count>3?1+Number(m.count>5&&m.count%5!==0):Math.min(m.count||1,m.piece==='card'?6:3);
 const trail=document.createElementNS('http://www.w3.org/2000/svg','svg');
 trail.setAttribute('class','tt-curve');trail.setAttribute('aria-hidden','true');
 const height=bound(Math.min(start.y,end.y)*.41,8,Math.min(85,size.height*.23));
 const path=document.createElementNS(trail.namespaceURI,'path');
 path.setAttribute('d',`M${start.x},${start.y} Q${(start.x+end.x)/2},${(start.y+end.y)/2-2*height} ${end.x},${end.y}`);
 trail.append(path);stage.append(trail);
 const pieces=[];
 const maxSize=Math.min(m.piece==='coin'?56:78,size.height*(m.piece==='card'?.19:.23),size.width*(n>1?.12:.16));
 const faceSize=bound(Math.max(a.diameter,b.diameter)*.94,22,maxSize);
 for(let i=0;i<n;i++){
   stage.insertAdjacentHTML('beforeend',token(m,i,actor.color,data.before));
   const piece=stage.lastElementChild;
   const topic=m.piece==='worker'?m.art:m.piece==='tile'?transferKey(m.from,m):m.piece==='card'?transferKey(m.from,m):m.piece;
   piece.dataset.do='learn:'+topic;
   const isCard=m.piece==='card';
   piece.style.setProperty('--tile',faceSize+'px');
   const src=a.cardPoint?.(i);
   const dst=b.cardPoint?.(i);
   pieces.push({piece,start:src?at(source,src):start,end:dst?at(target,dst):end,isCard});
 }
 const count=amount(m);
 if(count)bead.innerHTML='<b>'+esc(count)+'</b>';
 f.geometry={pieces,height,faceSize,trail,start,end};
 f.length=1660+110*(n-1)+(index<data.moves.length-1?410:0);
 f.progress=host.querySelector('.tt-progress i');f.lastTime=performance.now();f.phase='';
 paint(f);
}
function paint(f){
 const {elapsed:t,geometry:g,a,b}=f;
 const depart=400,flight=965,arrival=depart+flight+(g.pieces.length-1)*110;
 const state=t<depart?'ready':t<arrival?'airborne':'landed';
 if(state!==f.phase){
   a.show(state);b.show(state);f.phase=state;
   instance().dataset.phase=state;
 }
 g.trail.style.opacity=state==='landed'?'0':'.82';
 f.progress.style.transform='scaleX('+bound(t/f.length)+')';
 for(const [i,{piece,start,end,isCard}] of g.pieces.entries()){
   const v=bound((t-depart-i*110)/flight);
   const u=smooth(v),lift=4*u*(1-u);
   // Stagger the cards across the arc and fan their faces between the slots.
   const fan=isCard&&g.pieces.length>1?(i/(g.pieces.length-1)-.5)*lift:0;
   const x=start.x+(end.x-start.x)*u+fan*g.faceSize*1.28;
   const y=start.y+(end.y-start.y)*u-g.height*lift+fan*g.faceSize*.55;
   const scale=(1-u)*bound(a.diameter/g.faceSize,.44,1.14)+u*bound(b.diameter/g.faceSize,.4,1.12)+.4*tilt(v);
   piece.style.opacity=state==='airborne'?String(Math.min(1,(1-v)*16+.18)):0;
   piece.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${tilt(v)*(-8+i*5)}deg) rotateY(${tilt(v)*(isCard?21:12)}deg) scale(${scale})`;
   piece.style.filter=`drop-shadow(0 ${5+lift*13}px ${2+lift*6}px #0b1e1bb0)`;
 }
}
function cycle(now){
 const f=film;
 if(!f||f.finished)return;
 frame=requestAnimationFrame(cycle);
 const delta=bound(now-f.lastTime,0,120);f.lastTime=now;
 if(f.paused||f.interrupted||document.hidden)return;
 f.elapsed+=delta*(f.slow ? 0.89 : f.data.live?1.32:1);paint(f);
 if(f.elapsed<f.length)return;
 if(f.index+1<f.data.moves.length){
   loadPart(f,f.index+1);return;
 }
 f.finished=true;
 const host=instance();host.dataset.mode='settled';
 host.querySelector('[data-do=filmPause]')?.remove();
 f.onEnd?.();
}
export function playBoard(data,{fast=false,onEnd=null,part=0,stopped=false,slow=false}={}){
 stopBoard();
 const host=instance();if(!host||!data)return;
 const f=film={data,index:part,fast,onEnd,slow,interrupted:false,paused:false,finished:false};
 loadPart(f,part);
 if(stopped&&f.geometry){f.elapsed=f.length;paint(f);f.finished=true;host.dataset.mode='settled';host.querySelector('[data-do=filmPause]')?.remove()}
 let w=host.clientWidth,h=host.clientHeight;
 resize=new ResizeObserver(()=>{
   if(f!==film||w===host.clientWidth&&h===host.clientHeight)return;
   w=host.clientWidth;h=host.clientHeight;
   const elapsed=f.elapsed,done=f.finished;
   loadPart(f,f.index,true);
   if(f.geometry){f.elapsed=elapsed;paint(f)}
   f.finished=done;
   if(done&&!data.preview){host.dataset.mode='settled';host.querySelector('[data-do=filmPause]')?.remove()}
   if(f.paused)pauseButton(f);
 });resize.observe(host);
 if(!f.finished)frame=requestAnimationFrame(cycle);
}
function pauseButton(f){
 const el=instance().querySelector('[data-do=filmPause]');
 if(!el)return;
 el.innerHTML=icon(f.paused?'next':'pause');
 el.title=f.paused?'Resume animation':'Pause animation';el.setAttribute('aria-label',el.title);
}
export function toggleFilm(){
 if(!film||film.finished)return;
 film.paused=!film.paused;pauseButton(film);
}
export function selectFilmPart(n){
 const f=film;if(!f?.data.moves[n])return;
 playBoard(f.data,{fast:f.fast,onEnd:f.onEnd,part:n,slow:f.slow});
}
export function previewBoard(state,tip,fast){
 const data=plan(state,tip);
 if(data){playBoard(data,{fast});return true}
 stopBoard();return false;
}
