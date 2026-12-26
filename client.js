import art from './.art.json';
import {newGame,choices,act,score,cards} from './engine.js';
import {harbours} from './ports.js';
import {createWorld} from './world.js';
import {createTable} from './table.js';
import {suggest} from './practice.js';
import {tutorialGame,coach,afterChoice,reviews,availableReviews,nextReview} from './coach.js';
import {introduction,tutorialHeader,lessonPane,pinFocus,lessonFocus,quiz,notebook,finishLesson} from './tutorial-ui.js';
import {connectRoom} from './network.js';
import {esc,icon,cmd,photo,neutral,titleOf,tileOf,handCard,cardDetail,atlas} from './ui.js';
import {stationBoard,highlightPiece} from './station.js';
import {onCollectionClick} from './collection.js';
import {marketBoard,onMarketClick} from './markets.js';
import {shippingBoard,onShippingClick} from './shipping.js';
import {handbook,onBookClick} from './handbook.js';
import {describeMove} from './moments.js';
import {observePanel,turnNotes,recordStep,practicePanel} from './observe.js';
import {stage,celebrate,cancelEffects,scoreCeremony,scoreHeading} from './motion.js';
import {boardPaused,boardPlaying,onScreenMove,stopBoard,toggleFilm,selectFilmPart,playBoard,previewBoard,teachingMove,recoverMove} from './playback.js';
import {strategyView,strategyNote,strategyPick,rowanInsight,strategyFinish} from './strategy.js';
import {tokenGuide,tokenHint} from './token-guide.js';
import {helpLink,enhanceComponents,decorateInspection} from './piece-help.js';
import {clearTable,showTable} from './board-choice.js';
const $=id=>document.getElementById(id);
const app=$('app'),modal=$('dialog'),notice=$('notice');
const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem('trail.nz.1.'+key))??fallback}catch{return fallback}};
const write=(key,data)=>{try{localStorage.setItem('trail.nz.1.'+key,JSON.stringify(data));return true}catch{return false}};
const serverDefault=location.hostname.endsWith('.github.io')?'':location.protocol.startsWith('http')?(location.protocol==='https:'?'wss://':'ws://')+location.host+'/play':'ws://127.0.0.1:8787/play';
let s,mode,opts=[],world,manualSea=null,markers={},lastPoints={},net=null,remote=null;
let busy=false,aiTimer,noticeTimer,confirmId=null,history=[],boardMode=read('board',false);
let lesson=null,tip=null,playThrough=false,botResult=null,submitted=null;
let lastFilm=null,boardTimer,arrive=null,reviewing=false,autoBoards=read('autoBoards',true);
let liveBoards=read('liveBoards',true),clips=[],guideStack=[],restoreFocus=null;
const followBoards=()=>lesson?autoBoards:liveBoards;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let fast=read('fast',false)||reduced.matches;
reduced.addEventListener('change',e=>{if(e.matches){fast=true;cancelEffects();closeFilm()}});
const actor=()=>s.actor??s.active;
const player=()=>s.players[actor()];
const seat=()=>net?remote.seat:mode==='practice'||lesson?0:actor();
const myTurn=()=>seat()===actor();
const isBot=()=>!!(mode==='practice'||lesson)&&actor()!==0&&s.phase!=='end';
const watching=()=>!!lesson&&(lesson.watching||isBot());
const shown=()=>watching()?1:s.active;
const pending=()=>s.pending?.[0]?.type;
const seeSea=()=>manualSea??(watching()?!!lesson.rowan?.events.at(-1)?.sea:opts.some(o=>o.sea)||['sail','upgradePort','master','remote'].includes(pending()));
const point=(label,k,n)=>{
 const token=({goldcoin:'money',certificate:'cert',path:'rider',map:'path'})[k]||k;
 return `<button class="resource${lessonFocus(tip)===k?' teaching':''}" data-do="learn:${token}" data-stat="${k}" aria-label="${esc(label)} · ${n} · Learn more" title="${esc(tokenHint(token))}">${icon(k)}<b>${esc(n)}</b><small>${label}</small></button>`;
};
const tools=(key,label,i)=>cmd(key,'',i,'iconbtn',label);
function tell(text){notice.textContent=text;notice.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('show'),3500)}
function hide(){
  guideStack=[];
  boardPaused(false);
  world?.preview?.();
  modal.innerHTML='';modal.className='';confirmId=null;
  app.inert=false;
  if(restoreFocus?.isConnected)restoreFocus.focus({preventScroll:true});
  restoreFocus=null;
  if(s&&world)queueBot();
}
function open(title,content,locked=false,wide=false){
  if(!modal.className)restoreFocus=document.activeElement;
  boardPaused(true);
  clearTimeout(aiTimer);
  app.inert=true;
  modal.className='open'+(locked?' lock':'');
  modal.innerHTML=`<section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="sheet ${wide?'wide':''}">
  <header><h2>${esc(title)}</h2>${locked?'':tools('close','Close','close')}</header>
  <div class="paperbody">${content}</div></section>`;
  modal.querySelector('input,button')?.focus({preventScroll:true});
  if(s&&!fast&&!locked)modal.firstElementChild.animate([{opacity:.45,transform:'translateY(15px) scale(.98)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.22,.76,.3,1)'});
}
// Keep the actual inspector and its listeners when following a token link.
function drill(title,html,cls){
 const prior=modal.firstElementChild;
 if(prior&&!modal.classList.contains('lock')){
   const scrolls=[...prior.querySelectorAll('*')].filter(n=>n.scrollTop||n.scrollLeft).map(n=>[n,n.scrollTop,n.scrollLeft]);
   guideStack.push({prior,scrolls,focus:document.activeElement});
   if(guideStack.length>8)guideStack.shift();
 }
 open(title,html,false,true);
 const sheet=modal.firstElementChild;
 sheet.classList.add(cls);sheet.classList.toggle('quiet',fast);
 if(guideStack.length)sheet.querySelector('header').insertAdjacentHTML('afterbegin',tools('guideBack','Back to previous view','back'));
}
function dismiss(){
 const last=guideStack.pop();
 if(!last)return hide();
 modal.replaceChildren(last.prior);
 for(const [n,y,x] of last.scrolls)n.scrollTo(x,y);
 if(last.focus?.isConnected)last.focus.focus({preventScroll:true});
}
function leaveGuide(){
 if(guideStack.length){
   // The close control leaves the reference, while the arrow retraces each step.
   guideStack=guideStack.slice(0,1).filter(({prior})=>!prior.matches('.token-sheet,.vp-reference,.strategy-sheet:has(.vp-reference)'));
 }
 dismiss();
}
function explain(key){
 const path=key==='path'?cmd('station:flock','View Pathfinder track','map','outline tg-track'):'';
 drill('Token guide',tokenGuide(key,s,seat(),photo,icon)+path,'token-sheet');
}
const crest=`<svg class="crest" viewBox="0 0 126 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
  <circle cx="84" cy="17" r="12" fill="currentColor" stroke="none"/><path d="M3 42h120M17 48h85M7 38 39 7l21 21 8-9 22 19m-39-1 8-9m28 7 9-9 20 12M25 22l11-4 7 5 4-7M21 37h45m9 11 11-1"/></svg>`;
function home(){
  clearTimeout(boardTimer);clearTable();stopBoard();lastFilm=arrive=null;clips=[];reviewing=false;
  cancelEffects();playThrough=false;botResult=submitted=null;
  clearTimeout(aiTimer);net?.close();net=remote=null;
  world?.dispose();world=null;busy=false;manualSea=null;
  s=null;lesson=null;tip=null;hide();history=[];app.classList.remove('busy');
  const old=read('save'),room=read('seat'),saved=read('tutorial');
  app.innerHTML=`<main class="welcome">
    <div class="painting"></div><div class="shade"></div>
    <section class="home">
    <div class="nameplate">${crest}<div class="edition"><i></i>Great Western Trail<i></i></div>
    <h1>New Zealand</h1><div class="byline">A board game by Alexander Pfister</div></div>
    <div class="homeActions">
      ${old?cmd('continue','Continue · Turn '+old.state.turn,'next','solid'):''}
      ${cmd('tutorial',saved&&saved.state.phase!=='end'?'Resume tutorial · Turn '+saved.state.turn:'Learn to play · Tutorial','book',old?'light':'solid')}
      ${cmd('practice','Play against the computer','sun','light')}
      ${cmd('hotseat','Pass and play','people','light')}
      ${cmd('online','Online table','boat','light')}
      ${room?cmd('resume','Rejoin room '+esc(room.room),'next','light'):''}
      ${cmd('help','Player handbook','book','plain')}
    </div></section>
    <footer>South Island &nbsp; / &nbsp; Unofficial adaptation <span>1–4 players</span></footer>
  </main>`;
  app.querySelector('.painting').style.backgroundImage='url('+art.cover+')';
}
function setup(type){
  const online=type==='online',practice=type==='practice';
  const resume=read('save');
  open(online?'Online table':practice?'Practice game':'Pass and play',`
    <form id="setup">
    ${online&&location.hostname.endsWith('.github.io')?'<p class="fine">This site hosts the game only. For a shared room, enter the secure address of a <a href="https://github.com/XsleuthX/GreatWesternTrail_NewZealand#online-rooms" target="_blank" rel="noopener noreferrer">room server</a>.</p>':''}
    <p>${online?'Host a table or enter a room code from a friend. Everyone needs the same running game server.':practice?'Take on Rowan, a computer player using the standard two-player rules. This is a practice opponent, separate from Sarah.':'Share this screen between turns. Hands stay hidden during handoff.'}</p>
    <label>${online||practice?'Your name':'First runholder'}<input name="name" maxlength="22" required value="${esc(read('name',practice?'You':'Player 1'))}"></label>
    ${online?`<label>Room server<input name="url" required value="${esc(read('roomUrl',serverDefault))}" placeholder="wss://your-server/play"></label>
      <label>Join code · leave empty to host<input name="room" maxlength="12" autocomplete="off" placeholder="Create a new room"></label>`:''}
    ${!practice?`<label>Seats${online?' if hosting':''}<select name="count"><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option></select></label>`:''}
    ${type==='hotseat'?[2,3,4].map(n=>`<label data-seat="${n}" ${n>2?'hidden':''}>Runholder ${n}<input maxlength="22" name="name${n}" value="Player ${n}"></label>`).join(''):''}
    <label class="tick"><input name="shuffle" type="checkbox"> Shuffle neutral sites and private building faces</label>
    ${resume&&!online?'<p class="fine">Starting replaces the current local autosave.</p>':''}
    <button type="submit" class="solid">${online?'Connect to table':'Start game'}${icon('next')}</button></form>`);
  const form=$('setup');
  form.addEventListener('change',()=>form.querySelectorAll('[data-seat]').forEach(label=>label.hidden=+label.dataset.seat>+form.elements.count.value));
  form.onsubmit=ev=>{
    ev.preventDefault();
    const d=Object.fromEntries(new FormData(form));
    const name=d.name.trim()||'Player 1',count=+d.count||2,shuffle=!!d.shuffle;
    write('name',name);
    if(online){
      let url;
      try{url=new URL(d.url);if(!['ws:','wss:'].includes(url.protocol))throw Error();}catch{return tell('Enter a ws:// or wss:// server address.')}
      write('roomUrl',url.href);
      join(url.href,d.room.trim()?{type:'join',name,room:d.room.trim().toUpperCase()}:{type:'create',name,count,shuffle});
      return;
    }
    const names=practice?[name,'Rowan']:[name,...Array.from({length:count-1},(_,i)=>d['name'+(i+2)].trim()||'Player '+(i+2))];
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    loadLocal({mode:type,state:newGame({names,shuffle,seed})});
  };
}
function join(url,request){
  net?.close();
  open('Online table','<p>Connecting to the game server…</p>'+cmd('home','Cancel','back','outline'),true);
  mode='online';
  net=connectRoom(url,request,data=>{
    const initial=!s,changed=!remote||remote.revision!==data.revision;
    const nextStep=remote&&data.revision===remote.revision+1;
    remote=data;write('seat',{url,room:data.room,token:data.token});
    if(!data.state){
      open('Waiting for players',`<p>Share this room code with your friends.</p><div class="roomcode">${esc(data.room)}</div><p>${data.names.map(esc).join(' · ')} &nbsp; (${data.names.length}/${data.count})</p>${cmd('home','Leave lobby','back','outline')}`,true);
      return;
    }
    if(!initial&&!changed)return;
    if(initial||changed){hide();manualSea=null}
    const old=s;
    const before=!initial&&changed?stage(seat()):null;
    const action=before&&submitted&&submitted.revision+1===data.revision&&data.by===remote.seat?submitted.option:null;
    if(changed)submitted=null;
    s=data.state;
    if(!world)mount();
    if(before&&nextStep){
      const option={...data.move,...(Number.isInteger(data.foresightB)?{id:'foresightB:'+data.foresightB}:{}),...action,player:data.by??data.move?.player??old.actor};
      const result=describeMove(old,option,s);
      recordFilm(old,option,result);
      render(!busy?data.move:null,!!lastFilm&&liveBoards);
      present(before,option,old,result);
    }else{
      lastFilm=null;clips=[];render();
    }
  },(message,fatal)=>{submitted=null;if(fatal)home();tell(message)});
}
function loadLocal(save,resuming=false){
  hide();s=save.state;mode=save.mode;lesson=save.lesson??null;tip=null;history=[];
  lastFilm=lesson?recoverMove(save.replay,s):null;
  mount();render();persist();
  if(lastFilm&&watching()&&autoBoards&&!lesson.paused)replayMove(true);
  if(resuming&&mode==='hotseat'&&s.phase!=='end')handoff();
}
function persist(){
 const replay=lesson&&lastFilm?{before:lastFilm.before,option:lastFilm.option}:undefined;
 if(!net&&!write(lesson?'tutorial':'save',{mode,state:s,lesson,replay}))tell('Storage is unavailable. Keep this tab open to continue playing.');
}
function mount(){
  app.innerHTML=`<main class="game${lesson?' tutorial':''}">
    <header id="header"></header>
    <section class="view">
      <div id="scene"></div><div id="pins"></div>
      <div id="crumb"></div><div id="cam"></div><div id="message"></div><div id="activity" role="status" aria-live="polite" aria-atomic="true"></div>
      <div id="choice-table" role="region" aria-label="Choose on the board" hidden></div>
      <div id="demonstration" role="region" aria-label="Piece movements" hidden></div><div id="returnDemo"></div>
    </section>
    <aside id="panel"></aside><section id="tray"></section>
  </main>`;
  createRenderer();
}
function createRenderer(){
  cancelEffects();
  world?.dispose();busy=false;app.classList.remove('busy');lastPoints={};
  const callbacks={onProject(points){lastPoints=points;position()},
    onBusy(b){busy=b;app.classList.toggle('busy',b);if(!b&&s){const ready=arrive;arrive=null;ready?.();queueBot()}}};
  if(!boardMode)try{
    world=createWorld($('scene'),callbacks);
    return;
  }catch(err){console.warn('Using overhead map',err);tell('3D is unavailable. Using the overhead board.');boardMode=true}
  world=createTable($('scene'),callbacks);
}
function position(){
 for(const [id,pin] of Object.entries(markers)){
   const pt=lastPoints[id];
   pin.hidden=!pt?.visible;
   if(pt?.visible)pin.style.transform=`translate(${pt.x}px,${pt.y}px) translate(-50%,-100%)`;
 }
}
function mapView(move){
  const sea=seeSea(),p=s.players[shown()],focus=sea?p.ship:p.pos;
  const actions=watching()||isBot()?[]:opts.filter(x=>x.target&&!!x.sea===sea),targets=[...new Set(actions.map(o=>o.target))];
  const keys=sea?['dock',...Object.values(harbours).flatMap(x=>x.at)]:[...Object.keys(s.buildings),...Object.keys(s.hazards),'Wellington','start'];
  markers={};$('pins').replaceChildren();
  for(const id of new Set([...keys,...targets,...s.players.map(pl=>sea?pl.ship:pl.pos)])){
    const n=document.createElement('button');
    const target=targets.includes(id),h=s.hazards[id],site=s.buildings[id],isPlayer=s.players.filter(pl=>(sea?pl.ship:pl.pos)===id);
    const harbour=sea&&Object.values(harbours).find(u=>u.at.includes(id));
    const text=sea?(id==='dock'?'Dock':harbour?.id.toUpperCase()||id.toUpperCase()):h?'£'+h.fee:id==='start'?'Start':id==='Wellington'?id:site?.tile||id;
    const label=sea?harbour?.name||text:titleOf(s,id);
    const steps=actions.filter(x=>x.target===id).map(x=>x.steps).filter(Boolean);
    n.className='pin'+(target?' target':'')+(h?' hazard':'')+(isPlayer.length?' occupied':'')+(id==='Wellington'?' wellington':'');
    if(target&&tip?.option.target===id&&!!tip.option.sea===sea)n.classList.add('teaching');
    n.dataset.do='site:'+id;
    n.title=label+(target?' · Select':' · Inspect');
    n.setAttribute('aria-label',n.title);
    n.innerHTML=esc(text)+(steps.length?' <small>'+Math.min(...steps)+'</small>':'')+isPlayer.map(x=>`<i data-player="${x.id}" data-do="learn:${sea?'ship':'rider'}" title="${esc(x.name)} · ${sea?'Sailing':'Movement'}" style="background:${x.color}"></i>`).join('');
    if(sea&&harbour){
      for(const p of s.players)if(p.harbourIds.includes(harbour.id))n.innerHTML+='<i class="portFlag" style="background:'+p.color+'"></i>';
    }
    if(site?.owner>=0)n.style.borderColor=s.players[site.owner].color;
    if((id==='start'||id==='dock')&&!isPlayer.length&&!target)continue;
    $('pins').append(n);markers[id]=n;
  }
  $('crumb').innerHTML=(sea?icon('boat')+' Sea routes':icon('map')+' '+esc(titleOf(s,p.pos)))+(boardMode?' · 2D':'');
  $('cam').innerHTML=tools('plus','Zoom in','plus')+tools('minus','Zoom out','minus')+tools('follow','Follow player','follow')+tools('overview','Overview','map')+tools('sea',sea?'Return to trail':'Inspect sea routes',sea?'home':'boat');
  world.update({players:s.players,active:shown(),focus,sea,fast,move:fast?null:move,buildings:s.buildings,hazards:s.hazards,targets});
  if(tip?.option.path&&!busy&&!!tip.option.sea===sea)world.preview?.(tip.option.path);
  position();
}
const trailNames={rock1:'Foothills',p02:'South pasture',p04:'Coast road',p05:'Mountain pass',
  p06:'Open pasture',rock3:'Rocky ridge',p10:'West field',p11:'East field',p12:'Riverbank',
  p13:'Meadow',p14:'High road',flood2:'River crossing',p19:'Mill road',p20:'Clifftop'};
function roadDetail(o){
 const directions=o.path.slice(1).filter(k=>trailNames[k]).map(k=>trailNames[k]);
 return [o.detail.split(' · via ')[0],directions.join(' → ')].filter(Boolean).join(' · ');
}
function actionHTML(o,index=opts.indexOf(o)){
  const graphic=o.target&&s.buildings[o.target]?tileOf(s,o.target):o.card||o.id.split(':')[1]||'';
  const pic=art[graphic]?photo(graphic,'thumb'):'';
  const go=o.id==='endTurn'||o.id.startsWith('reveal:')&&!o.id.includes('toggle');
  const detail=o.id.startsWith('move:')?roadDetail(o):o.detail;
  return `<button class="choice ${go?'go':''}${tip?.option===o?' recommended':''}" data-do="pick:${index}" data-option="${esc(o.id)}">
    ${pic}<span>${esc(o.label)}${detail?'<small>'+esc(detail)+'</small>':''}</span>${icon(go?'check':'next')}</button>`;
}
function optionList(options=opts){
 const sets=new Map();
 for(const o of options){
  const group=o.group||'Choices';
  if(!sets.has(group))sets.set(group,[]);
  sets.get(group).push(o);
 }
 return [...sets].map(([k,a])=>{
   const body=a.map(o=>actionHTML(o)).join('');
   const collapse=a.every(o=>/^(token:|gold:)/.test(o.id))&&opts.length>a.length;
   return collapse?`<details><summary>${esc(k)} (${a.length})</summary>${body}</details>`:`${sets.size>1&&k!=='Turn'?'<h4>'+esc(k)+'</h4>':''}${body}`;
 }).join('');
}
function guidedOptions(){
 const rest=opts.filter(o=>o!==tip.option);
 const alternatives=rest.length?`<details class="others" ${tip.opening?'':'open'}><summary>Other choices (${rest.length})</summary>${optionList(rest)}</details>`:'';
 return `${lessonPane(tip)}<div class="recommendedLabel">${icon('star')}Suggested action</div>${actionHTML(tip.option)}${componentLink()}${strategyNote(s,lesson,opts,tip)}${alternatives}`;
}
function componentLink(){
 const has=re=>opts.some(o=>re.test(o.id));
 let link;
 if(has(/^(disc|house|aux):/))link=['station',has(/^house:/)?'Choose a storehouse':has(/^disc:/)?'See the disc slots':'See auxiliary actions','home'];
 else if(has(/^(post:|sail:|upgrade:)/))link=has(/^post:/)?['shipping:posts','Choose on the post board','bag']:['shipping:harbours','See the harbour chart','boat'];
 else if(has(/^(buy|hire|invest|objective|foresightA|foresightB):/))link=pending()==='playObjective'?['station:collection','Inspect objectives','star']:['markets','Choose on the market board','bag'];
 else if(has(/^(build|place):/))link=['station:collection','Review building tiles','home'];
 if(!link)return '';
 return cmd(...link,'componentLink');
}
function review(key){
 if(!lesson||!availableReviews(s).includes(key))return;
 lesson={...lesson,checks:{...lesson.checks,[key]:true}};persist();
 open(reviews[key].title,quiz(s,lesson,key));
 if(key==='delivery'&&!lesson.path&&!lesson.pathOffered){
   const next=modal.querySelector('.lessonReview [data-do="close"]');
   next.outerHTML=cmd('strategy','Compare paths to victory','star','solid vpAfter');
 }
}
function showStrategy(){
 if(!lesson)return;
 if(s.players[0].trips&&!lesson.pathOffered){lesson={...lesson,pathOffered:true};persist()}
 open('Paths to victory',strategyView(s,lesson)+(s.phase!=='end'?cmd('choosePath:open','Keep exploring without a focus','map','outline'):''),false,true);
 modal.querySelector('.sheet').classList.add('strategy-sheet');
}
function render(move=null,showing=false){
 if(!world||!s)return;
 reviewing=false;
 clearTimeout(boardTimer);clearTable();stopBoard();arrive=null;
 opts=net?remote.options:choices(s);
 const watch=watching();
 tip=watch?null:coach(s,lesson,opts);
 const focusPick=tip&&strategyPick(s,lesson,opts,tip);
 if(focusPick&&focusPick.option!==tip.option){
   tip={...coach(s,lesson,[focusPick.option]),alternative:tip.option};
 }
 const p=watch?s.players[1]:player(),mine=s.players[seat()],stats=(watch||isBot())?p:mine,end=s.phase==='end';
 const phase=pending()==='firstDisc'?'Pathfinder':s.phase==='first'?'Getting started':s.phase==='move'?'A · Movement':end?'Final scores':p.pos==='Wellington'?'Wellington':'B · Location';
 const local=s.buildings[p.pos],title=s.prompt||titleOf(s,p.pos);
 const localStop=s.phase==='action'&&!pending()&&local&&!s.closed;
 const heading=localStop&&local.owner<0?local.tile+' · '+titleOf(s,p.pos):title.split(' · ')[0];
 const subhead=localStop&&local.owner<0?'Choose local actions or one auxiliary action.':title.split(' · ').slice(1).join(' · ')||'Choose an available action.';
 $('header').innerHTML=`<div class="identity">${cmd('menu','','menu','iconbtn','Game menu')}<i class="pawn" style="--colour:${p.color}"></i><div><b>${esc(p.name)}</b><small>${watch?'Turn '+(lesson.rowan?.turn??s.turn):end?'Game over':'Turn '+s.turn} ${net?'· '+esc(remote.room):''}</small></div></div>
   <div class="resources" data-owner="${stats.id}">${point('Pounds','goldcoin','£'+stats.money)}${point('Gold','gold',stats.gold)}${point('Certificates','certificate',stats.cert)}${point('Exchange','exchange',stats.exchange)}${point('Steps','path',stats.steps)}${point('Pathfinder','map',stats.pathfinder)}</div>
   <div class="utility">${tools('log','Turn history','log')}${tools('learn:all','Token guide','eye')}${tools('help','Player handbook','book')}${tools('menu','Game menu','menu')}</div>`;
 const safe=myTurn()&&!isBot();
 const prompt=`<header class="prompt"><div class="kicker">${esc(phase)}${s.finalBy!=null&&!end?' · Last turn':''}</div>
   <h2>${esc(end?'The final tally':safe?heading:p.name+'’s turn')}</h2>
   <p>${esc(end?'All twelve categories scored.':safe?subhead:isBot()?'Rowan is planning the next move.':opts.length?'You can spend an exchange token while you wait.':'Waiting for the active player.')}</p>
   ${localStop&&neutral[tileOf(s,p.pos)]?'<p class="advice">'+esc(neutral[tileOf(s,p.pos)][1])+'</p>':''}
   </header>`;
 $('panel').classList.toggle('observing',watch);
 $('panel').innerHTML=watch?observePanel(s,lesson,playThrough):`${lesson&&!end?tutorialHeader(s,lesson,tip,isBot(),prompt):prompt}
   <div class="options ${tip?'lessonOptions':''}">
    ${end?cmd('score','View final scores','certificate','solid'):isBot()?practicePanel(botResult):tip?guidedOptions():componentLink()+optionList()}
   </div>
   <footer class="panelFoot"><button class="marketClock" data-do="learn:bonus" title="Learn how the bonus market ends the game">Bonus market &nbsp; ${s.marker===7?'Closed':(s.marker+1)+' / 7'}</button><div class="track">${s.bonusMarket.map((row,i)=>'<i class="'+(i<s.marker?'past':i===s.marker?'current':'')+'"></i>').join('')}</div>
   ${lesson?tools('notes','Tutorial notebook','book'):''}
   ${!net&&!end&&!isBot()?(!tip?tools('hint','Suggest a choice','help'):'')+tools('undo','Undo last decision','undo'):''}</footer>`;
 $('tray').innerHTML=`<div class="handinfo"><b>${esc(myTurn()||lesson||mode==='practice'?'Your flock':mine.name+'’s flock')}</b><small>${mine.deck.length} draw · ${mine.discard.length} out</small>
    ${cmd('station','Player board','home','tbutton','Player board')}</div>
   <div class="hand">${mine.hand.map(k=>handCard(k)).join('')||'<span>No cards in hand</span>'}</div>
   <div class="trayTools">${cmd('markets','Markets','bag','tbutton','Markets')}${cmd('shipping','Shipping','boat','tbutton','Trading posts and harbours')}${cmd('atlas','Guide','map','tbutton','Field guide')}</div>`;
 const focus=pinFocus(s,tip);
 document.querySelectorAll('#tray .card').forEach((el,i)=>el.classList.toggle('teaching',focus.includes(mine.hand[i])));
 $('message').textContent=watch?'':(tip&&lesson.last)||s.log.at(-1)||'';
 mapView(move);
 $('returnDemo').innerHTML=(lastFilm||clips.length)&&!lesson?.paused&&!end?cmd('filmReplay',lesson?'Replay move':'Replay pieces','undo','tt-reopen'):'';
 if(!showing&&!watch&&!end&&followBoards()){
   if(busy)arrive=showChoiceTable;
   else showChoiceTable();
 }
 if(watch){queueBot();return}
 if(end){showScore();return}
 const check=lesson&&nextReview(s,lesson);
 if(check&&!modal.className)return review(check);
 queueBot();
}
function showChoiceTable(){
 if(!s||!world||s.phase==='end'||isBot()||!myTurn()||!followBoards()||watching())return;
 if(lesson){if(tip)previewBoard(s,tip,fast);return}
 showTable(s,seat(),opts,(type,tab,attr,value)=>{
   components(type,tab);
   const item=modal.querySelector('['+attr+'="'+CSS.escape(value)+'"]');
   if(!item)return;
   if(attr==='data-spot'){item.open=true;item.querySelector('summary')?.focus({preventScroll:true})}
   else {item.focus({preventScroll:true});item.click()}
   item.scrollIntoView({block:'nearest',inline:'nearest'});
 },fast);
}
function recordFilm(old,o,result,passing=false){
 if(passing)clips=[];
 lastFilm=lesson?.paused?null:teachingMove(old,o,s,result,passing?-1:seat(),!lesson);
 if(!lesson&&lastFilm){
   clips.unshift(lastFilm);clips.length=Math.min(12,clips.length);
 }
}
function handoff(){
 open('Pass to '+player().name,`<p>Hand over the screen before showing the next flock.</p>${cmd('close','Show my hand','eye','solid')}`,true);
}
function run(o,automatic=false){
 if(!o||!s||busy||s.phase==='end')return;
 manualSea=null;
 if(net){submitted={revision:remote.revision,option:o};net.act(o.id,remote.revision);return}
 const old=s,before=stage(seat());
 try{s=act(s,o.id)}catch(err){tell(err.message);console.error(err);return}
 const result=describeMove(old,o,s);
 if(automatic&&lesson)result.insight=rowanInsight(old,o,s);
 if(!automatic){
   history.push({state:old,lesson});if(history.length>30)history.shift();
   if(lesson)lesson=afterChoice(lesson,old,o,s);
 }
 botResult=automatic?result:null;
 if(lesson){
   if(automatic)lesson=recordStep(lesson,old,o,s,result,!isBot());
   else if(isBot())lesson={...lesson,watching:true,rowan:{turn:s.turn,events:[]}};
 }
 const passing=mode==='hotseat'&&actor()!==(old.actor??old.active)&&s.phase!=='end';
 recordFilm(old,o,result,passing);
 if(automatic&&lesson&&lastFilm)lesson.rowan.events.at(-1).replay={before:old,option:o};
 persist();
 render(o.path?.length>1?{player:old.active,path:o.path,sea:!!o.sea}:null,!!lastFilm&&followBoards());
 if(passing){cancelEffects();handoff();return}
 present(before,o,old,result);
}
function present(before,o,old,result){
 if(s.phase==='end'&&!watching())return;
 if(!fast)world.celebrate?.(o,old,s);
 if(lastFilm&&followBoards()){
    if(busy)arrive=()=>replayMove();else replayMove();
    return;
 }
 celebrate(before,old,s,o,result,{fast,watch:watching()&&old.actor===1});
}
function closeFilm(){
 clearTimeout(boardTimer);clearTable();stopBoard();arrive=null;
 if(reviewing&&s)return render(null,true);
 if(s)queueBot();
}
function replayMove(stopped=false,record=lastFilm){
 if(!record||busy)return;
 clearTimeout(boardTimer);clearTimeout(aiTimer);cancelEffects();clearTable();
 const current=lastFilm;
 const done=()=>{
   if(!s||current!==lastFilm)return;
   if(!reviewing&&!watching()){
     boardTimer=setTimeout(()=>{
       if(current!==lastFilm||modal.className||boardPlaying()||onScreenMove()!==record)return;
       stopBoard();showChoiceTable();
     },lesson?(fast?2200:1450):fast?1800:1150);
   }
   queueBot();
 };
 playBoard(record,{fast,onEnd:done,stopped});
 if(modal.className)boardPaused(true);
 if(fast||stopped)done();
}
function stepBot(){
 clearTimeout(aiTimer);
 if(!world||!s||!isBot()||busy||modal.className)return;
 const o=suggest(s,opts);
 if(o)run(o,true);
 else tell('No available action. Try undoing the last turn.');
}
function queueBot(){
 clearTimeout(aiTimer);
 if(!world||!s||!isBot()||busy||modal.className)return;
 if(document.hidden||boardPlaying()||lesson&&!playThrough)return;
 const last=lesson?.rowan?.events.at(-1);
 const duration=last?Math.max(3600,(last.title.length+last.detail.length+last.why.length)*31):1450;
 aiTimer=setTimeout(stepBot,lesson?duration:fast?160:1500);
}
document.addEventListener('visibilitychange',queueBot);
function skipBot(){
 if(lesson)return;
 clearTimeout(aiTimer);
 if(busy){tell('Finishing travel…');return}
 for(let i=0;isBot()&&i<100;i++){
   const o=suggest(s);if(!o)break;s=act(s,o.id);
 }
 lastFilm=null;cancelEffects();persist();render();
}
function select(o){
 if(!o||busy||isBot()||watching())return;
 if(o.path?.length>1){
   confirmId=o.id;
   world.preview?.(o.path);
   const stops=o.sea?o.path:[o.path[0],...o.stops];
   open(o.label,`<p>${esc(o.sea?o.detail:roadDetail(o))}</p><div class="route">${stops.map(k=>esc(o.sea?k.toUpperCase():titleOf(s,k))).join(' &nbsp;→&nbsp; ')}</div>
     ${cmd('confirm',o.sea?'Confirm voyage':'Ride this route','next','solid')}`);
 }else run(o);
}
function showScore(){
 const totals=net?remote.scores:s.players.map((p,i)=>score(s,i)),best=Math.max(...totals.map(o=>o.total));
 const winners=s.players.filter((_,i)=>totals[i].total===best);
 cancelEffects();
 open('Final scores',`${scoreHeading(winners,best)}
 ${lesson?finishLesson(s,lesson,totals[0])+strategyFinish(s,lesson):''}
 <div class="scroll"><table><thead><tr><th>Category</th>${s.players.map(p=>'<th>'+esc(p.name)+'</th>').join('')}</tr></thead>
 <tbody>${Object.keys(totals[0].rows).map(key=>'<tr><td>'+esc(key)+'</td>'+totals.map(t=>'<td>'+t.rows[key]+'</td>').join('')+'</tr>').join('')}
 <tr><th>Total</th>${totals.map(t=>'<th>'+t.total+'</th>').join('')}</tr></tbody></table></div>
 ${cmd('home','Return to title','home','solid')}`,false,true);
 scoreCeremony(modal,fast);
}

function menu(){
 open('Game menu',`<div class="menu">
   <p>${net?'Room '+esc(remote.room)+' · '+esc(s.players[seat()].name):(lesson?'Tutorial':'Local')+' autosave · Turn '+s.turn}</p>
   ${lesson?cmd('notes','Tutorial notebook','book','outline')+(s.phase!=='end'?cmd('toggleTips',lesson.paused?'Resume tips':'Pause tips',lesson.paused?'next':'pause','outline'):'')+cmd('askRestart','Restart tutorial','undo','outline'):''}
   ${cmd('learn:all','Token guide','eye','outline')}${cmd(lesson?'strategy':'winning','Paths to victory','star','outline')}
   ${cmd('autoBoards',followBoards()?'Stop opening boards automatically':'Open boards automatically','map','outline')}
   ${cmd('fast',fast?'Enable action animations':'Reduce motion',fast?'follow':'fast','outline')}
   ${cmd('board',boardMode?'Switch to 3D':'Switch to overhead board','map','outline')}
   ${cmd('log','Turn history','log','outline')}
   ${cmd('help','Player handbook','book','outline')}
   ${cmd('home','Return to title','home','outline')}
 </div>`);
}
function inspectSite(id){
 const sea=seeSea(),town=Object.values(harbours).find(h=>h.at.includes(id));
 const tile=tileOf(s,id),b=s.buildings[id],h=s.hazards[id];
 const text=sea?(town?.description||'Sailing space'):h?`Pay up to £${h.fee} to the bank. Removal earns ${h.vp} VP.`:
   b?.owner>=0?`${s.players[b.owner].name} · Fee £${b.fee||0}`:
   neutral[tile]?.[1]||(id==='Wellington'?'Sell your flock and deliver to a trading post.':'Start the next trail here.');
 const actions=myTurn()&&!watching()?opts.filter(o=>o.target===id&&!!o.sea===sea):[];
 open(sea?(town?.name||id.toUpperCase()):titleOf(s,id),
   `<div class="detail">${sea?'':photo(h?.type||tile)}<p>${esc(text)}</p></div>${actions.map(o=>actionHTML(o)).join('')}
    ${helpLink(sea?'ship':'rider')}${sea&&town?helpLink('port:'+town.id):h?helpLink('hazard'):b?.owner>=0?helpLink('building'):''}`);
}
function inspectCard(id){
 const actions=myTurn()&&!watching()?opts.filter(o=>o.card===id):[];
 open(cards[id]?.name||id,`<div class="detail">${photo(id)}<p>${esc(cardDetail(id))}</p></div>${actions.map(o=>actionHTML(o)).join('')}${helpLink('card:'+id)}${helpLink('hand')}`);
}
function undo(){
 cancelEffects();
 if(!history.length)return tell('No earlier decision in this session.');
 lastFilm=null;clips=[];
 const prev=actor();
 const prior=history.pop();s=prior.state;
 if(lesson)lesson={...prior.lesson,paused:lesson.paused};
 manualSea=null;persist();render();
 if(mode==='hotseat'&&prev!==actor())handoff();
}
function preview(e){
 if(!world||busy||modal.className||isBot())return;
 const el=e.target.closest('.choice');
 if(!el)return;
 const o=opts[Number(el.dataset.do.split(':')[1])];
 world.preview?.(!!o?.sea===seeSea()?o?.path:null);
}
document.addEventListener('pointerover',preview);
document.addEventListener('focusin',preview);
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{
 if(!modal.className&&e.target.closest?.('.choice'))world?.preview?.(tip&&!!tip.option.sea===seeSea()?tip.option.path:null);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(modal.classList.contains('lock'))return;
  if(modal.className)dismiss();else if(s)menu();
 }
});
function showBook(chapter='turn'){
 if(modal.querySelector('.token-sheet,.strategy-sheet'))drill('Player handbook',handbook(chapter,s,s?seat():0),'handbook-sheet');
 else open('Player handbook',handbook(chapter,s,s?seat():0),false,true);
 modal.querySelector('.sheet').classList.add('handbook-sheet');
 modal.querySelector('.sheet').classList.toggle('quiet',fast);
}
function components(type,id){
 const available=myTurn()&&!watching()&&!isBot()&&s.phase!=='end'?opts:[];
 const html=type==='station'?stationBoard(s,seat(),available,id,tip?.option):
            type==='markets'?marketBoard(s,seat(),available,id):shippingBoard(s,seat(),available,id);
 open(type==='station'?s.players[seat()].name+' · Station':type==='markets'?'Markets':'Shipping',html,false,true);
 const sheet=modal.querySelector('.sheet');
 sheet.classList.add(type==='markets'?'market-sheet':type+'-sheet');
 sheet.classList.toggle('quiet',fast);
 const board=sheet.querySelector('.pb-surface');
 if(board){
   const recommended=board.querySelector('[data-offer="'+board.dataset.suggestion+'"]');
   if(recommended)highlightPiece(recommended,available);
   const look=e=>{
     const item=e.target.closest('.pb-cell');
     if(item&&e.pointerType!=='touch'&&(!recommended||e.type==='focusin')){
       highlightPiece(item,available);
       if(item.matches('.pb-selected'))decorateInspection(item);
     }
   };
   board.addEventListener('pointerover',look);board.addEventListener('focusin',look);
 }
 enhanceComponents(sheet);
}
document.addEventListener('click',e=>{
 if(e.target.closest('.handbook-sheet')&&onBookClick(e.target))return;
 if(e.target.closest('.market-sheet')&&onMarketClick(e.target))return decorateInspection(e.target.closest('[data-mk]'));
 if(e.target.closest('.shipping-sheet')&&onShippingClick(e.target))return decorateInspection(e.target.closest('[data-sh-piece]'));
 if(e.target.closest('.station-sheet')&&onCollectionClick(e.target))return;
 const piece=e.target.closest('.pb-cell');
 if(piece){highlightPiece(piece,opts,true);return decorateInspection(piece)}
 if(e.target===modal&&!modal.classList.contains('lock'))return leaveGuide();
 const el=e.target.closest('[data-do]');if(!el)return;
 const [k,...rest]=el.dataset.do.split(':'),id=rest.join(':');
 if(k==='close'||k==='guideBack'){
   if(modal.querySelector('.vpAfter'))return showStrategy();
   const pass=modal.classList.contains('lock')&&mode==='hotseat';
   if(k==='guideBack')dismiss();else leaveGuide();
   if(pass&&lastFilm&&liveBoards)replayMove();
   return;
 }
 if(k==='home')return home();
 if(k==='help'||k==='handbook')return showBook(id||'turn');
 if(k==='tutorial')return open('Learn to play',introduction(read('tutorial')));
 if(k==='askRestart')return open('Restart tutorial?',`<p>This will replace only your tutorial progress. Your regular saved game is safe.</p>${cmd('beginLesson','Restart tutorial','undo','solid')}${cmd('close','Cancel','back','outline')}`);
 if(k==='beginLesson'){if(s)home();return loadLocal(tutorialGame())}
 if(k==='continueLesson')return loadLocal(read('tutorial'),true);
 if(['practice','hotseat','online'].includes(k))return setup(k);
 if(k==='continue')return loadLocal(read('save'),true);
 if(k==='resume'){const {room,token,url}=read('seat');return join(url,{type:'resume',room,token})}
 if(!s)return;
 if(busy&&['pick','confirm','hint','undo','site','sea'].includes(k))return tell('Finishing travel…');
 switch(k){
   case 'learn':return explain(id);
   case 'winning':
     return drill('Paths to victory',strategyView(s,null,{focus:id,seat:seat()}),'strategy-sheet');
   case 'tableClose':return clearTable();
   case 'strategy':return showStrategy();
   case 'choosePath':
     if(!lesson||!['shepherd','shearer','builder','sailor','explorer','open'].includes(id))return;
     lesson={...lesson,path:id==='open'?null:id,paused:false};
     hide();persist();render();
     if(watching()&&lastFilm&&autoBoards)replayMove(true);
     return;
   case 'autoBoards':
     if(lesson){autoBoards=!autoBoards;write('autoBoards',autoBoards)}
     else {liveBoards=!liveBoards;write('liveBoards',liveBoards)}
     hide();closeFilm();
     if(followBoards()&&!lesson?.paused){if(watching())replayMove(true);else showChoiceTable()}
     return;
   case 'filmReplay':return replayMove(false,onScreenMove()||lastFilm||clips[0]);
   case 'recent':
     if(!clips[+id]||busy)return;
     hide();return replayMove(false,clips[+id]);
   case 'reviewMove':{
     const clip=lesson?.rowan?.events[+id]?.replay;
     if(!clip||busy)return;
     // Reconstruct this decision from its snapshot, without changing the live table.
     const record=recoverMove(clip,act(clip.before,clip.option.id));
     reviewing=true;playThrough=false;
     $('panel').classList.add('observing');
     $('panel').innerHTML=observePanel(s,lesson,false,+id);
     hide();return replayMove(false,record);
   }
   case 'filmPause':return toggleFilm();
   case 'filmPart':clearTimeout(aiTimer);clearTimeout(boardTimer);selectFilmPart(+id);queueBot();return;
   case 'filmClose':return closeFilm();
   case 'notes':if(lesson)open('Tutorial notebook',notebook(s,lesson,tip));return;
   case 'recap':if(lesson?.rowan)open('Rowan’s turn · '+lesson.rowan.turn,turnNotes(lesson.rowan));return;
   case 'stepBot':if(watching()&&!busy)stepBot();return;
   case 'autoBot':
     if(!watching()||!isBot())return;
     playThrough=!playThrough;
     $('panel').innerHTML=observePanel(s,lesson,playThrough);
     if(playThrough&&!lesson.rowan?.events.length&&!boardPlaying())stepBot();else queueBot();
     return;
   case 'returnTurn':
     if(!watching()||isBot()||busy)return;
     lesson={...lesson,watching:false};manualSea=null;cancelEffects();persist();render();return;
   case 'toggleTips':if(lesson){lesson={...lesson,paused:!lesson.paused};hide();persist();render()}return;
   case 'review':return review(id);
   case 'answer':{
     const [key,i]=rest;
     if(lesson&&reviews[key]&&lesson.answers[key]==null){
       lesson={...lesson,answers:{...lesson.answers,[key]:Number(i)}};review(key);
     }
     return;
   }
   case 'menu':return menu();
   case 'fast':fast=!fast;write('fast',fast);cancelEffects();hide();closeFilm();if(!busy)mapView();return tell(fast?'Reduced motion enabled.':'Action animations enabled.');
   case 'board':boardMode=!boardMode;write('board',boardMode);hide();createRenderer();return render();
   case 'log':{
     const replays=clips.length?`<details class="live-history"><summary>Replay recent transfers (${clips.length})</summary>
       ${clips.map((clip,i)=>cmd('recent:'+i,esc(clip.before.players[clip.seat].name+' · '+clip.moves[0].label),'undo','noteLine')).join('')}</details>`:'';
     return open('Turn history',replays+(lesson?.rowan?.events.length?cmd('recap','Review Rowan’s actions','eye','noteLine'):'')+'<ol class="events">'+s.log.slice().reverse().map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>');
   }
   case 'markets':case 'shipping':case 'station':return components(k,id);
   case 'atlas':return open('Field guide',atlas(s),false,true);
   case 'card':return inspectCard(id);
   case 'site':return inspectSite(id);
   case 'plus':return world.zoom(1.25);
   case 'minus':return world.zoom(.8);
   case 'follow':manualSea=null;mapView();return world.follow();
   case 'overview':return world.overview();
   case 'sea':manualSea=!seeSea();mapView();return world.overview();
   case 'undo':if(!net&&!isBot())undo();return;
   case 'hint':{
     if(net||isBot())return;
     const choice=suggest(s,opts);
     if(choice)open('Suggested choice','<p>Rowan would play this choice. Select it to proceed.</p>'+actionHTML(choice));
     return;
   }
   case 'pick':if(net||myTurn()){hide();select(opts[Number(id)])}return;
   case 'confirm':{
     const next=opts.find(o=>o.id===confirmId);hide();
     if(myTurn())run(next);
     return;
   }
   case 'skipBot':if(isBot())skipBot();return;
   case 'score':if(s.phase==='end')showScore();return;
 }
});
home();
