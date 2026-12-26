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
import {observePanel,turnNotes,recordStep,practicePanel,pacePicker} from './observe.js';
import {stage,celebrate,cancelEffects,scoreCeremony,scoreHeading} from './motion.js';
import {boardPaused,boardPlaying,onScreenMove,stopBoard,toggleFilm,selectFilmPart,playBoard,previewBoard,teachingMove,recoverMove} from './playback.js';
import {strategyView,strategyNote,strategyPick,rowanInsight,strategyFinish} from './strategy.js';
import {tokenGuide,tokenHint} from './token-guide.js';
import {helpLink,enhanceComponents,decorateInspection} from './piece-help.js';
import {clearTable,showTable} from './board-choice.js';
import {seatStrip,playersView} from './player-view.js';
import {rivals,rosterHTML,trackPlan,planBadge,plansHTML,marginHTML} from './rivals.js';
import {turnStatus,turnHTML,turnHelp} from './turn-track.js';
import {previewHTML,decoratePreviews} from './score-preview.js';
import {compareHTML} from './compare.js';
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
let openHand=false,pinned=null,following=false,spectator=false,pace='normal',aiPaused=false,aiReview=null;
let plans=[],planNotes={};
const openOption=(checked=false)=>`<label class="tick open-mode"><input name="openHand" type="checkbox" ${checked?'checked':''}><span><b>Open hands</b><small>Everyone can inspect every hand, player board and token. Draw piles stay face down.</small></span></label>`;
const followBoards=()=>lesson?autoBoards:liveBoards;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let fast=read('fast',false)||reduced.matches;
reduced.addEventListener('change',e=>{if(e.matches){fast=true;cancelEffects();closeFilm()}});
const actor=()=>s.actor??s.active;
const player=()=>s.players[actor()];
// Viewing another flock never changes who can act.
const seat=()=>spectator?-1:net?remote.seat:mode==='practice'||lesson?0:actor();
const myTurn=()=>seat()===actor();
const botSeats=()=>mode==='practice'||lesson?s.players.filter(p=>spectator||p.id!==0).map(p=>p.id):[];
const isBot=()=>!!(mode==='practice'||lesson)&&(spectator||actor()!==0)&&s.phase!=='end';
const observingAI=()=>mode==='practice'&&(isBot()||!!aiReview);
const watching=()=>!!lesson&&(lesson.watching||isBot());
const shown=()=>watching()?1:aiReview?.seat??s.active;
const onStage=()=>watching()?1:aiReview?.seat??actor();
const viewedSeat=()=>openHand&&following?onStage():(openHand?pinned:null)??(spectator?onStage():seat());
function viewState(){
 if(net||(!openHand&&!spectator))return s;
 const mask=a=>a.map(()=>null);
 return {...s,players:s.players.map(p=>p.id===seat()?p:{...p,deck:mask(p.deck),discard:mask(p.discard),hand:openHand?p.hand:mask(p.hand)})};
}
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
   guideStack=guideStack.slice(0,1).filter(({prior})=>!prior.matches('.players-sheet,.token-sheet,.vp-reference,.strategy-sheet:has(.vp-reference)'));
 }
 dismiss();
}
function guideSeat(el=modal.firstElementChild){
 const ref=Number(el?.closest('[data-inspect]')?.dataset.inspect);
 return openHand&&s.players[ref]?ref:viewedSeat();
}
function explain(key,viewed=guideSeat()){
 const path=key==='path'?cmd('station:flock','View Pathfinder track','map','outline tg-track'):'';
 drill('Token guide',tokenGuide(key,viewState(),viewed,photo,icon)+path,'token-sheet');
 modal.firstElementChild.dataset.inspect=viewed;
}
const crest=`<svg class="crest" viewBox="0 0 126 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
  <circle cx="84" cy="17" r="12" fill="currentColor" stroke="none"/><path d="M3 42h120M17 48h85M7 38 39 7l21 21 8-9 22 19m-39-1 8-9m28 7 9-9 20 12M25 22l11-4 7 5 4-7M21 37h45m9 11 11-1"/></svg>`;
function home(){
  clearTimeout(boardTimer);clearTable();stopBoard();lastFilm=arrive=null;clips=[];reviewing=false;
  cancelEffects();playThrough=false;botResult=submitted=null;
  openHand=following=spectator=aiPaused=false;pinned=aiReview=null;pace='normal';
  plans=[];planNotes={};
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
      ${cmd('practice','Play or watch · 1–4 AIs','sun','light')}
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
    <p>${online?'Host a table or join a friend. Everyone needs the same running game server.':practice?'Play against up to three opponents, or watch four AIs play a complete game.':'Share this screen. With private hands, the next player reveals their flock after each handoff.'}</p>
    ${practice?`<label>Computer players<select name="aiCount">${rivals.map((_,i)=>`<option value="${i+1}">${i===3?'4 AIs · Watch a game':'You + '+(i+1)+' AI'+(i?'s':'')}</option>`).join('')}</select></label>
    ${rosterHTML()}`:''}
    <label>${online||practice?'Your name':'First runholder'}<input name="name" maxlength="22" required value="${esc(read('name',practice?'You':'Player 1'))}"></label>
    ${practice?`<label>AI pace<select name="aiPace"><option value="normal">Normal · Automatic</option><option value="slow">Slow · Time to read each action</option><option value="step">Step by step · Wait for me</option></select></label>`:''}
    ${online?`<label>Room server<input name="url" required value="${esc(read('roomUrl',serverDefault))}" placeholder="wss://your-server/play"></label>
      <label>Join code · leave empty to host<input name="room" maxlength="12" autocomplete="off" placeholder="Create a new room"></label>`:''}
    ${!practice?`<label>Seats${online?' if hosting':''}<select name="count"><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option></select></label>`:''}
    ${type==='hotseat'?[2,3,4].map(n=>`<label data-seat="${n}" ${n>2?'hidden':''}>Runholder ${n}<input maxlength="22" name="name${n}" value="Player ${n}"></label>`).join(''):''}
    ${openOption()}
    <label class="tick"><input name="shuffle" type="checkbox"> Shuffle neutral sites and private building faces</label>
    ${resume&&!online?'<p class="fine">Starting replaces the current local autosave.</p>':''}
    <button type="submit" class="solid">${online?'Connect to table':'Start game'}${icon('next')}</button></form>`);
  const form=$('setup');
  const fields=form.elements;
  function refresh(e){
    form.querySelectorAll('[data-seat]').forEach(label=>label.hidden=+label.dataset.seat>+fields.count.value);
    if(practice){
      const roster=[...form.querySelectorAll('[name=opponent]')];
      if(!e||e.target===fields.aiCount)roster.forEach((el,i)=>el.checked=i<Number(fields.aiCount.value));
      if(e?.target.name==='opponent'){
        if(!roster.some(el=>el.checked))e.target.checked=true;
        fields.aiCount.value=roster.filter(el=>el.checked).length;
      }
      const watch=Number(fields.aiCount.value)===4;
      fields.name.disabled=fields.name.parentElement.hidden=watch;
      form.querySelector('[type="submit"]').firstChild.textContent=watch?'Watch game':'Start game';
      if((e?.target===fields.aiCount||e?.target.name==='opponent')&&!fields.openHand.dataset.edited)fields.openHand.checked=watch;
      if(e?.target===fields.openHand)fields.openHand.dataset.edited='yes';
    }
    if(online)for(const field of [fields.count,fields.openHand,fields.shuffle]){
      field.disabled=field.parentElement.hidden=!!fields.room.value.trim();
    }
  }
  form.addEventListener('input',refresh);refresh();
  form.onsubmit=ev=>{
    ev.preventDefault();
    const fields=new FormData(form),d=Object.fromEntries(fields);
    const name=d.name?.trim()||'Player 1',count=+d.count||2,shuffle=!!d.shuffle,openHand=!!d.openHand;
    const spectator=practice&&+d.aiCount===4;
    if(!spectator)write('name',name);
    if(online){
      let url;
      try{url=new URL(d.url);if(!['ws:','wss:'].includes(url.protocol))throw Error();}catch{return tell('Enter a ws:// or wss:// server address.')}
      write('roomUrl',url.href);
      join(url.href,d.room.trim()?{type:'join',name,room:d.room.trim().toUpperCase()}:{type:'create',name,count,shuffle,openHand});
      return;
    }
    const chosen=rivals.filter(r=>fields.getAll('opponent').includes(r.id));
    const names=practice?[...(spectator?[]:[name]),...chosen.map(r=>r.name)]:[name,...Array.from({length:count-1},(_,i)=>d['name'+(i+2)].trim()||'Player '+(i+2))];
    const plans=practice?[...(spectator?[]:[null]),...chosen.map(r=>r.id)]:[];
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    loadLocal({mode:type,state:newGame({names,shuffle,seed}),spectator,openHand,pace:d.aiPace,plans});
  };
}
function join(url,request){
  net?.close();
  open('Online table','<p>Connecting to the game server…</p>'+cmd('home','Cancel','back','outline'),true);
  mode='online';
  net=connectRoom(url,request,data=>{
    if(data.type==='openHandNotice'){
      open('Open-hand table',`<p>Everyone in room <b>${esc(data.room)}</b> can see your hand, tokens and player board throughout the game. Draw piles stay hidden.</p>
        ${cmd('acceptOpenHand','Join with my hand visible','eye','solid')}${cmd('home','Cancel','back','outline')}`,true);
      modal.querySelector('[data-do="acceptOpenHand"]').onclick=()=>join(url,{...request,acceptOpenHand:true});
      return;
    }
    openHand=data.openHand===true;
    const initial=!s,changed=!remote||remote.revision!==data.revision;
    const nextStep=remote&&data.revision===remote.revision+1;
    remote=data;write('seat',{url,room:data.room,token:data.token});
    if(!data.state){
      open('Waiting for players',`<p>${openHand?'Open hands · Everyone sees all hands.':'Private hands'} Share this room code with your friends.</p><div class="roomcode">${esc(data.room)}</div><p>${data.names.map(esc).join(' · ')} &nbsp; (${data.names.length}/${data.count})</p>${cmd('home','Leave lobby','back','outline')}`,true);
      return;
    }
    if(!initial&&!changed)return;
    if(initial||changed){hide();manualSea=null}
    const old=s;
    const before=!initial&&changed?stage(viewedSeat()):null;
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
  openHand=!!save.openHand;spectator=mode==='practice'&&!!save.spectator;
  plans=save.plans??[];planNotes=save.planNotes??{};
  pace=save.pace||'normal';aiPaused=!!save.aiPaused;aiReview=save.aiReview??null;botResult=save.botResult??null;
  pinned=save.pinned??null;following=openHand&&(save.following??true);
  lastFilm=recoverMove(save.replay,s,openHand?save.replay?.before.actor:seat());
  mount();render();persist();
  if(lastFilm&&watching()&&autoBoards&&!lesson.paused)replayMove(true);
  if(lastFilm&&observingAI()&&liveBoards)replayMove(true);
  if(resuming&&mode==='hotseat'&&!openHand&&s.phase!=='end')handoff();
}
function persist(){
 const replay=(lesson||observingAI())&&lastFilm?{before:lastFilm.before,option:lastFilm.option}:undefined;
 if(!net&&!write(lesson?'tutorial':'save',{mode,state:s,lesson,replay,openHand,spectator,pace,aiPaused,aiReview,botResult,pinned,following,plans,planNotes}))tell('Storage is unavailable. Keep this tab open to continue playing.');
}
function mount(){
  app.innerHTML=`<main class="game${lesson?' tutorial':''}${openHand?' open-table':''}">
    <header id="header"></header>
    ${openHand?'<nav id="seats" aria-label="Open hands"></nav>':''}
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
  const actions=watching()||observingAI()?[]:opts.filter(x=>x.target&&!!x.sea===sea),targets=[...new Set(actions.map(o=>o.target))];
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
    ${pic}<span>${esc(o.label)}${detail?'<small>'+esc(detail)+'</small>':''}${previewHTML(s,o,seat())}</span>${icon(go?'check':'next')}</button>`;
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
 const comparison=compareHTML(s,lesson,opts,tip);
 return `${lessonPane(tip)}<div class="recommendedLabel">${icon('star')}Suggested action</div>${actionHTML(tip.option)}${comparison}${componentLink()}${strategyNote(s,lesson,opts,tip,!!comparison)}${alternatives}`;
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
function centerSeat(){
 const list=$('seats')?.querySelector('.pv-scroll'),sel=list?.querySelector('[aria-pressed=true]');
 if(sel)list.scrollLeft=sel.offsetLeft-list.offsetLeft-(list.clientWidth-sel.offsetWidth)/2;
}
window.addEventListener('resize',centerSeat);
function drawView(){
 const mine=s.players[viewedSeat()];
 const stats=openHand?mine:watching()||observingAI()?s.players[onStage()]:mine;
 const bar=$('header').querySelector('.resources');
 bar.dataset.owner=stats.id;
 bar.setAttribute('aria-label',stats.name+' · Resources');
 bar.innerHTML=point('Pounds','goldcoin','£'+stats.money)+point('Gold','gold',stats.gold)+point('Certificates','certificate',stats.cert)+point('Exchange','exchange',stats.exchange)+point('Steps','path',stats.steps)+point('Pathfinder','map',stats.pathfinder);
 if(openHand){
   // The resource counters belong to the inspected station. The Turn flag and
   // decision panel continue to identify the player who is actually moving.
   const identity=$('header').querySelector('.identity');
   identity.querySelector('b').textContent=mine.name;
   identity.querySelector('.pawn').style.setProperty('--colour',mine.color);
   identity.querySelector('small').textContent=mine.id!==onStage()?'Viewing':s.phase==='end'?'Game over':
     'Turn '+(aiReview?.turn??(watching()?lesson.rowan?.turn:null)??s.turn)+(net?' · '+remote.room:'');
   $('seats').innerHTML=seatStrip({...s,actor:onStage()},mine.id,seat(),botSeats(),following);
   centerSeat();
   const back=$('panel').querySelector('.return-hand');
   if(back)back.hidden=mine.id===seat();
 }
 const hidden=spectator&&!openHand;
 const label=openHand||hidden||mode==='hotseat'?mine.name+'’s flock':'Your flock';
 const faces=hidden?`<span class="closed-cards">${icon('card')}${mine.hand.length} cards · Private hand</span>`:mine.hand.map(k=>handCard(k)).join('');
 $('tray').innerHTML=`<div class="handinfo"><b>${esc(label)}</b><small>${mine.deck.length} draw · ${mine.discard.length} out</small>
    ${cmd('station','Player board','home','tbutton',openHand?mine.name+' · Player board':'Player board')}</div>
   <div class="hand">${faces||'<span>No cards in hand</span>'}</div>
   <div class="trayTools">${cmd('markets','Markets','bag','tbutton','Markets')}${cmd('shipping','Shipping','boat','tbutton','Trading posts and harbours')}${cmd('atlas','Guide','map','tbutton','Field guide')}</div>`;
 const focus=tip&&mine.id===seat()?pinFocus(s,tip):[];
 document.querySelectorAll('#tray .card').forEach((el,i)=>el.classList.toggle('teaching',focus.includes(mine.hand[i])));
}
function viewPlayer(id,follow=false){
 if(!openHand||!s.players[id])return;
 following=follow;pinned=follow?null:id;
 if(observingAI()&&!follow&&pace!=='step')aiPaused=true;
 if(lesson&&watching()&&!follow&&playThrough){
   playThrough=false;$('panel').innerHTML=turnStrip()+observePanel(s,lesson,false,null,openHand);
 }
 drawView();if(observingAI())drawAI();
 persist();queueBot();
}
function currentTurn(){
 return turnStatus(s,opts,{review:!!aiReview||!!(watching()&&lesson.rowan?.done),
   showChoices:myTurn()||openHand&&!net});
}
const turnStrip=()=>s.phase==='end'&&!watching()&&!aiReview?'':turnHTML(currentTurn());
function drawAI(){
 const who=s.players[onStage()];
 const plan=plans[who.id],intro=rivals.find(r=>r.id===plan)?.route;
 $('panel').innerHTML=turnStrip()+practicePanel(who,botResult,pace,aiPaused,aiReview,
   s.phase==='end'?'See final scores':isBot()?'Watch '+player().name:'Take my turn',spectator,
   planBadge(s,who.id,plan,planNotes),intro);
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
 const p=s.players[onStage()],end=s.phase==='end',ai=observingAI();
 const phase=pending()==='firstDisc'?'Pathfinder':s.phase==='first'?'Getting started':s.phase==='move'?'A · Movement':end?'Final scores':p.pos==='Wellington'?'Wellington':'B · Location';
 const local=s.buildings[p.pos],title=s.prompt||titleOf(s,p.pos);
 const localStop=s.phase==='action'&&!pending()&&local&&!s.closed;
 const heading=localStop&&local.owner<0?local.tile+' · '+titleOf(s,p.pos):title.split(' · ')[0];
 const subhead=localStop&&local.owner<0?
   opts.some(o=>o.id==='auxiliary')?'Use local actions in any order or take one auxiliary action.':
     opts.some(o=>o.id.startsWith('local:'))?'Use another available action or end your turn.':'You can finish this visit now.':
   title.split(' · ').slice(1).join(' · ')||'Choose an available action.';
 $('header').innerHTML=`<div class="identity">${cmd('menu','','menu','iconbtn','Game menu')}<i class="pawn" style="--colour:${p.color}"></i><div><b>${esc(p.name)}</b><small>${watch?'Turn '+(lesson.rowan?.turn??s.turn):end?'Game over':'Turn '+(aiReview?.turn??s.turn)} ${net?'· '+esc(remote.room):''}</small></div></div>
   <div class="resources"></div>
   <div class="utility">${tools('log','Turn history','log')}${tools('learn:all','Token guide','eye')}${tools('help','Player handbook','book')}${tools('menu','Game menu','menu')}</div>`;
 const safe=myTurn()&&!isBot();
 const prompt=`<header class="prompt"><div class="kicker">${esc(phase)}${s.finalBy!=null&&!end?' · Last turn':''}</div>
   <h2>${esc(end?'The final tally':safe?heading:p.name+'’s turn')}</h2>
   <p>${esc(end?'All twelve categories scored.':safe?subhead:opts.length?'You can spend an exchange token while you wait.':'Waiting for the active player.')}</p>
   ${localStop&&neutral[tileOf(s,p.pos)]?'<p class="advice">'+esc(neutral[tileOf(s,p.pos)][1])+'</p>':''}
   </header>`;
 $('panel').classList.toggle('observing',watch||ai);
 if(ai)drawAI();
 else $('panel').innerHTML=watch?turnStrip()+observePanel(s,lesson,playThrough,null,openHand):`${turnStrip()}${lesson&&!end?tutorialHeader(s,lesson,tip,isBot(),prompt):prompt}
   <div class="options ${tip?'lessonOptions':''}">
    ${openHand&&safe&&!end?cmd('followSeat',mode==='hotseat'?esc(p.name)+'’s turn · Show hand':'Your turn · Show my hand','card','return-hand'):''}
    ${end?cmd('score','View final scores','certificate','solid'):tip?guidedOptions():componentLink()+optionList()}
   </div>
   <footer class="panelFoot"><button class="marketClock" data-do="learn:bonus" title="Learn how the bonus market ends the game">Bonus market &nbsp; ${s.marker===7?'Closed':(s.marker+1)+' / 7'}</button><div class="track">${s.bonusMarket.map((row,i)=>'<i class="'+(i<s.marker?'past':i===s.marker?'current':'')+'"></i>').join('')}</div>
   ${lesson?tools('notes','Tutorial notebook','book'):''}
   ${!net&&!end&&!isBot()?(!tip?tools('hint','Suggest a choice','help'):'')+tools('undo','Undo last decision','undo'):''}</footer>`;
 drawView();
 $('message').textContent=watch?'':(tip&&lesson.last)||s.log.at(-1)||'';
 mapView(move);
 $('returnDemo').innerHTML=(lastFilm||clips.length)&&!lesson?.paused&&!end?cmd('filmReplay',lesson?'Replay move':'Replay pieces','undo','tt-reopen'):'';
 if(!showing&&!watch&&!ai&&!end&&followBoards()){
   if(busy)arrive=showChoiceTable;
   else showChoiceTable();
 }
 if(watch||ai){queueBot();return}
 if(end){showScore();return}
 const check=lesson&&nextReview(s,lesson);
 if(check&&!modal.className)return review(check);
 queueBot();
}
function showChoiceTable(){
 if(!s||!world||s.phase==='end'||observingAI()||!myTurn()||!followBoards()||watching())return;
 if(lesson){if(tip)previewBoard(s,tip,fast);return}
 showTable(s,seat(),opts,(type,tab,attr,value)=>{
   components(type,tab,seat());
   const item=modal.querySelector('['+attr+'="'+CSS.escape(value)+'"]');
   if(!item)return;
   if(attr==='data-spot'){item.open=true;item.querySelector('summary')?.focus({preventScroll:true})}
   else {item.focus({preventScroll:true});item.click()}
   item.scrollIntoView({block:'nearest',inline:'nearest'});
 },fast);
}
function recordFilm(old,o,result,passing=false){
 if(passing)clips=[];
 const viewer=openHand?(o.player??old.actor??old.active):passing?-1:seat();
 lastFilm=lesson?.paused?null:teachingMove(old,o,s,result,viewer,!lesson);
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
 const old=s,before=stage(viewedSeat());
 try{s=act(s,o.id)}catch(err){tell(err.message);console.error(err);return}
 const result=describeMove(old,o,s);
 if(automatic&&lesson)result.insight=rowanInsight(old,o,s);
 if(!automatic){
   history.push({state:old,lesson,planNotes});if(history.length>30)history.shift();
   if(lesson)lesson=afterChoice(lesson,old,o,s);
 }
 const who=old.actor??old.active;
 if(automatic&&plans[who]){
   const seen=trackPlan(planNotes,old,o,s,plans[who]);
   planNotes=seen.notes;
   if(seen.reason)result.why=seen.reason;
 }
 botResult=automatic&&!lesson?{...result,phase:o.id==='endTurn'?'C · Refill':old.pending[0]?.type==='firstDisc'?'Setup':old.phase==='first'?'First stop':old.phase==='move'?'A · Move':old.players[who].pos==='Wellington'?'Wellington':'B · Actions',sea:!!o.sea}:null;
 if(botResult&&(actor()!==who||s.phase==='end'||old.turn!==s.turn)){
   aiReview={seat:who,turn:old.turn};
 }
 if(lesson){
   if(automatic)lesson=recordStep(lesson,old,o,s,result,!isBot());
   else if(isBot())lesson={...lesson,watching:true,rowan:{turn:s.turn,events:[]}};
 }
 const passing=mode==='hotseat'&&!openHand&&actor()!==who&&s.phase!=='end';
 recordFilm(old,o,result,passing);
 if(automatic&&lesson&&lastFilm)lesson.rowan.events.at(-1).replay={before:old,option:o};
 persist();
 render(o.path?.length>1?{player:old.active,path:o.path,sea:!!o.sea}:null,!!lastFilm&&followBoards());
 if(passing){cancelEffects();handoff();return}
 present(before,o,old,result);
}
function present(before,o,old,result){
 if(s.phase==='end'&&!watching()&&!aiReview)return;
 if(!fast)world.celebrate?.(o,old,s);
 if(lastFilm&&followBoards()){
    if(busy)arrive=()=>replayMove();else replayMove();
    return;
 }
 if(viewedSeat()!==before.seat)before.cards=[];
 celebrate(before,old,s,o,result,{fast,watch:watching()&&old.actor===1||observingAI()&&!!botResult});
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
   if(!reviewing&&!watching()&&!(observingAI()&&botResult&&(pace!=='normal'||aiPaused))){
     boardTimer=setTimeout(()=>{
       if(current!==lastFilm||modal.className||boardPlaying()||onScreenMove()!==record)return;
       stopBoard();showChoiceTable();
     },lesson?(fast?2200:1450):fast?1800:1150);
   }
   queueBot();
 };
 playBoard(record,{fast,onEnd:done,stopped,slow:observingAI()&&pace!=='normal'});
 if(modal.className)boardPaused(true);
 if(fast||stopped)done();
}
function stepBot(){
 clearTimeout(aiTimer);
 if(!world||!s||busy||modal.className)return;
 if(aiReview){
   aiReview=botResult=null;
   if(!isBot())aiPaused=false;
   persist();render();return;
 }
 if(!isBot())return;
 const o=suggest(s,opts,plans[actor()]);
 if(o)run(o,true);
 else tell('No available action. Try undoing the last turn.');
}
function queueBot(){
 clearTimeout(aiTimer);
 if(!world||!s||(!isBot()&&!aiReview)||busy||modal.className)return;
 if(document.hidden||boardPlaying()||lesson&&!playThrough||aiPaused||pace==='step')return;
 const last=lesson?.rowan?.events.at(-1);
 const duration=last?Math.max(3600,(last.title.length+last.detail.length+last.why.length)*31):1450;
 const reading=botResult?Math.max(5000,[botResult.title,botResult.detail,botResult.why].join(' ').length*42):3200;
 aiTimer=setTimeout(stepBot,lesson?duration:pace==='slow'?reading:fast?160:1500);
}
document.addEventListener('visibilitychange',queueBot);
function skipBot(){
 if(!observingAI()||aiReview)return;
 clearTimeout(aiTimer);
 if(busy){tell('Finishing travel…');return}
 const original=actor(),turn=s.turn;
 for(let i=0;isBot()&&actor()===original&&s.turn===turn&&i<100;i++){
   const old=s,plan=plans[actor()];
   const o=suggest(s,undefined,plan);if(!o)break;s=act(s,o.id);
   if(plan)planNotes=trackPlan(planNotes,old,o,s,plan).notes;
 }
 if(!isBot())aiPaused=false;
 lastFilm=botResult=null;manualSea=null;cancelEffects();persist();render();
}
function select(o){
 if(!o||busy||observingAI()||watching()||spectator)return;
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
 ${marginHTML(s,totals)}
 ${plans.length?cmd('plans','How each strategy scored','star','outline plan-end'):''}
 ${lesson?finishLesson(s,lesson,totals[0])+strategyFinish(s,lesson):''}
 <div class="scroll"><table><thead><tr><th>Category</th>${s.players.map(p=>'<th>'+esc(p.name)+'</th>').join('')}</tr></thead>
 <tbody>${Object.keys(totals[0].rows).map(key=>'<tr><td>'+esc(key)+'</td>'+totals.map(t=>'<td>'+t.rows[key]+'</td>').join('')+'</tr>').join('')}
 <tr><th>Total</th>${totals.map(t=>'<th>'+t.total+'</th>').join('')}</tr></tbody></table></div>
 ${cmd('home','Return to title','home','solid')}`,false,true);
 scoreCeremony(modal,fast);
}

function menu(){
 open('Game menu',`<div class="menu">
   <p>${net?'Room '+esc(remote.room)+' · '+esc(s.players[seat()].name):(lesson?'Tutorial':spectator?'Spectator':'Local')+' autosave · Turn '+s.turn} · ${openHand?'Open hands':'Private hands'}</p>
   ${mode==='practice'&&s.phase!=='end'?'<b>AI pace</b>'+pacePicker(pace):''}
   ${plans.length?cmd('plans','Compare AI strategies','star','outline'):''}
   ${openHand?cmd('allSeats','All players','people','outline'):''}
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
 const actions=myTurn()&&!watching()&&!observingAI()?opts.filter(o=>o.target===id&&!!o.sea===sea):[];
 open(sea?(town?.name||id.toUpperCase()):titleOf(s,id),
   `<div class="detail">${sea?'':photo(h?.type||tile)}<p>${esc(text)}</p></div>${actions.map(o=>actionHTML(o)).join('')}
    ${helpLink(sea?'ship':'rider')}${sea&&town?helpLink('port:'+town.id):h?helpLink('hazard'):b?.owner>=0?helpLink('building'):''}`);
}
function inspectCard(id,inspectOnly=false){
 const actions=!inspectOnly&&seat()===viewedSeat()&&myTurn()&&!watching()&&!observingAI()?opts.filter(o=>o.card===id):[];
 const title=cards[id]?.name||id,body=`<div class="detail">${photo(id)}<p>${esc(cardDetail(id))}</p></div>${actions.map(o=>actionHTML(o)).join('')}${helpLink('card:'+id)}${helpLink('hand')}`;
 if(inspectOnly)return drill(title,body,'open-card');
 open(title,body);
}
function undo(){
 cancelEffects();
 if(!history.length)return tell('No earlier decision in this session.');
 lastFilm=botResult=aiReview=null;aiPaused=false;clips=[];
 const prev=actor();
 const prior=history.pop();s=prior.state;planNotes=prior.planNotes??{};
 if(lesson)lesson={...prior.lesson,paused:lesson.paused};
 manualSea=null;persist();render();
 if(mode==='hotseat'&&!openHand&&prev!==actor())handoff();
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
 const book=handbook(chapter,s?viewState():s,s?guideSeat():0);
 if(modal.querySelector('.token-sheet,.strategy-sheet'))drill('Player handbook',book,'handbook-sheet');
 else open('Player handbook',book,false,true);
 modal.querySelector('.sheet').classList.add('handbook-sheet');
 modal.querySelector('.sheet').classList.toggle('quiet',fast);
}
function components(type,id,viewed=viewedSeat()){
 const available=viewed===seat()&&myTurn()&&!watching()&&!observingAI()&&s.phase!=='end'?opts:[];
 const state=viewState();
 const html=type==='station'?stationBoard(state,viewed,available,id,available.length?tip?.option:null):
            type==='markets'?marketBoard(state,viewed,available,id):shippingBoard(state,viewed,available,id);
 const title=type==='station'?s.players[viewed].name+' · Station':type==='markets'?'Markets':'Shipping';
 if(modal.querySelector('.players-sheet'))drill(title,html,'station-sheet');
 else open(title,html,false,true);
 const sheet=modal.querySelector('.sheet');
 sheet.dataset.inspect=viewed;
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
       decoratePreviews(sheet,s,available,viewed);
       if(item.matches('.pb-selected'))decorateInspection(item);
     }
   };
   board.addEventListener('pointerover',look);board.addEventListener('focusin',look);
 }
 enhanceComponents(sheet);
 decoratePreviews(sheet,s,available,viewed);
}
document.addEventListener('change',e=>{
 const select=e.target.closest('.lc-picker select');
 if(!select||!lesson||!tip||busy||!myTurn())return;
 const option=opts[+select.value];
 if(!option?.id.startsWith('place:'))return;
 const menu=select.closest('.lesson-compare');
 const comparison=compareHTML(s,lesson,opts,tip,option);
 if(!comparison)return;
 menu.outerHTML=comparison;
 $('panel').querySelector('.lc-picker select').focus({preventScroll:true});
 clearTimeout(boardTimer);clearTable();
 previewBoard(s,{option,comparing:option!==tip.option},fast);
});
document.addEventListener('click',e=>{
 if(e.target.closest('.handbook-sheet')&&onBookClick(e.target))return;
 if(e.target.closest('.market-sheet')&&onMarketClick(e.target)){
   decoratePreviews(modal,s,opts,guideSeat());
   return decorateInspection(e.target.closest('[data-mk]'));
 }
 if(e.target.closest('.shipping-sheet')&&onShippingClick(e.target))return decorateInspection(e.target.closest('[data-sh-piece]'));
 if(e.target.closest('.station-sheet')&&onCollectionClick(e.target))return;
 const piece=e.target.closest('.pb-cell');
 if(piece){highlightPiece(piece,opts,true);decoratePreviews(modal,s,opts,guideSeat());return decorateInspection(piece)}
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
 if(k==='tutorial')return open('Learn to play',introduction(read('tutorial'),openOption()));
 if(k==='askRestart')return open('Restart tutorial?',`<p>This will replace only your tutorial progress. Your regular saved game is safe.</p>${openOption(s?openHand:read('tutorial')?.openHand)}${cmd('beginLesson','Restart tutorial','undo','solid')}${cmd('close','Cancel','back','outline')}`);
 if(k==='beginLesson'){
   const openHand=!!modal.querySelector('[name=openHand]')?.checked;
   if(s)home();return loadLocal({...tutorialGame(),openHand});
 }
 if(k==='continueLesson')return loadLocal(read('tutorial'),true);
 if(['practice','hotseat','online'].includes(k))return setup(k);
 if(k==='continue')return loadLocal(read('save'),true);
 if(k==='resume'){const {room,token,url}=read('seat');return join(url,{type:'resume',room,token})}
 if(!s)return;
 if(busy&&['pick','confirm','hint','undo','site','sea'].includes(k))return tell('Finishing travel…');
 switch(k){
   case 'turnGuide':return open('This turn',turnHelp(currentTurn()));
   case 'plans':{
     if(!plans.length)return;
     const totals=s.phase==='end'?s.players.map(p=>score(s,p.id)):null;
     return drill('AI strategies',plansHTML(s,plans,planNotes,id===''?onStage():+id,totals),'plans-sheet');
   }
   case 'rivalPath':{
     if(!plans[+id])return;
     const table=viewState();
     const players=table.players.map(p=>p.id===seat()||openHand?p:{...p,hand:p.hand.map(()=>null)});
     drill('Paths to victory',strategyView({...table,players},null,{focus:plans[+id],seat:+id}),'strategy-sheet');
     modal.firstElementChild.dataset.inspect=+id;
     return;
   }
   case 'allSeats':
     if(!openHand)return;
     return drill('All players · Open hands',playersView({...s,actor:onStage()},viewedSeat(),seat(),botSeats()),'players-sheet');
   case 'followSeat':return viewPlayer(onStage(),true);
   case 'viewBoard':case 'viewSeat':
     if(!openHand||!s.players[+id])return;
     viewPlayer(+id);
     if(k==='viewBoard')return components('station');
     if(modal.className)hide();
     return;
   case 'openCard':{
     const key=rest.slice(1).join(':');
     if(openHand&&s.players[+rest[0]]?.hand.includes(key)){
       inspectCard(key,true);modal.firstElementChild.dataset.inspect=+rest[0];
     }
     return;
   }
   case 'pace':
     if(mode!=='practice'||!['normal','slow','step'].includes(id))return;
     pace=id;aiPaused=false;
     if(modal.className)hide();
     if(observingAI())drawAI();
     persist();queueBot();return;
   case 'pauseAI':
     if(!observingAI())return;
     aiPaused=!aiPaused;drawAI();persist();queueBot();return;
   case 'nextAI':
     if(!observingAI())return;
     if(busy||boardPlaying())return tell('Watch the move finish, or close the animation to move on.');
     return stepBot();
   case 'learn':return explain(id,guideSeat(el));
   case 'winning':
     return drill('Paths to victory',strategyView(viewState(),null,{focus:id,seat:guideSeat(el)}),'strategy-sheet');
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
     const record=recoverMove(clip,act(clip.before,clip.option.id),openHand?1:0);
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
     $('panel').innerHTML=turnStrip()+observePanel(s,lesson,playThrough,null,openHand);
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
   case 'markets':case 'shipping':case 'station':return components(k,id,el.closest('#panel .componentLink')?seat():guideSeat(el));
   case 'atlas':return open('Field guide',atlas(s),false,true);
   case 'card':return inspectCard(id);
   case 'site':return inspectSite(id);
   case 'plus':return world.zoom(1.25);
   case 'minus':return world.zoom(.8);
   case 'follow':manualSea=null;mapView();return world.follow();
   case 'overview':return world.overview();
   case 'sea':manualSea=!seeSea();mapView();return world.overview();
   case 'undo':if(!net&&!observingAI()&&!spectator)undo();return;
   case 'hint':{
     if(net||observingAI()||spectator)return;
     const choice=suggest(s,opts);
     if(choice)open('Suggested choice','<p>Select this action to proceed or close to compare your options.</p>'+actionHTML(choice));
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
