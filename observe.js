import {cmd,icon,esc,photo} from './ui.js';
import {emblem,changesHTML} from './motion.js';

// Store captions with the lesson. Returning to a paused turn never replays a move.
export function recordStep(l,old,o,s,result,done){
 const previous=l.rowan?.turn===old.turn?l.rowan.events:[];
 const sea=!!o.sea||['sail','upgradePort','master','remote'].includes(s.pending[0]?.type)||
   /^(upgrade|house|master|port|store):/.test(o.id);
 const phase=old.phase==='first'?'First stop':o.id==='endTurn'?'C · Refill':
   old.players[1].pos==='Wellington'?'Wellington':old.phase==='move'?'A · Move':'B · Actions';
 const event={...result,phase,sea};
 return {...l,watching:true,rowan:{turn:old.turn,done,events:[...previous,event]}};
}
function banner(event){
 const artwork=event?.art&&photo(event.art,'watchArt');
 return `<div class="watchScene" aria-hidden="true">
 <svg viewBox="0 0 360 114" preserveAspectRatio="xMidYMid slice">
 <path fill="#f9d481" d="M249 63a27 27 0 1 1 54 0 27 27 0 1 1-54 0"/>
 <g fill="#fff9e4" opacity=".76" class="wCloud">
 <path d="M-8 32q8-6 16-6c4-10 14-8 19-7 9-13 33-14 38 0q12-1 16 5 11 2 14 8Z"/>
 <path d="M260 25q4-3 14-4 4-6 12-5 11-15 24-1 11 0 12 6 10 0 11 4Z"/></g>
 <path fill="#7aa6a2" d="M0 47 18 38 35 45 65 24 87 46 106 36 150 69 210 56 230 32 275 70 315 44 333 52 360 37V114H0"/>
 <path fill="#fffce8" d="m41 41 24-17 17 17-10-4-6 2-4-5-6 5-5-1Zm170 14 19-23 19 16-11-4-4 3-5-6Z"/>
 <path fill="#4b8078" d="M0 56Q77 42 159 82 245 80 293 64T360 63V114H0"/>
 <path fill="${event?.sea?'#53a6ad':'#92ac75'}" d="M0 83Q76 65 158 84T360 70V114H0"/>
 <path fill="${event?.sea?'#2b8592':'#588357'}" d="M0 72Q70 79 129 104T360 83V114H0"/>
 <g fill="none" stroke="#28565c" stroke-width="2" stroke-linecap="round" class="wBird"><path d="M91 22q6-3 10 3 2-6 9-6m-30 9q4-3 9 1 2-4 6-4"/></g>
 ${event?.sea?'<path d="M11 87h36m42 11h20m170-7h30m6 9h23M54 88h7m265-5h23" stroke="#f3f2d4" stroke-width="2"/>':
 '<path fill="#295943" d="M16 90l12-38 9 38zm18 11 12-32 9 32zm287-1 10-55 13 55zm-18 0 8-34 9 34z"/><path stroke="#ffebaf" stroke-width="3" stroke-dasharray="5 7" fill="none" d="M0 104q64-22 92-7t108 9l160-22"/>'}
 </svg><div class="watchEmblem">${artwork||emblem(event?.icon||'eye')}</div></div>`;
}
function caption(event){
 return `<div class="observed" aria-live="polite">
 <div class="kicker">${esc(event.phase)}</div><h2>${esc(event.title)}</h2>
 ${event.detail?`<p>${esc(event.detail)}</p>`:''}
 ${changesHTML(event.changes)}
 <div class="teachWhy">${icon('sun')}<span>${esc(event.why)}</span></div>
 ${event.insight?`<div class="watchStrategy">${esc(event.insight)}<button data-do="strategy">Compare paths to victory →</button></div>`:''}</div>`;
}
export function observePanel(s,lesson,auto,replay=null,openHand=false){
 const log=lesson.rowan,steps=log?.events||[],latest=steps[replay??steps.length-1];
 if(replay!==null)return `<header class="watchHead"><div>
   <div class="kicker">Replay · ${replay+1} of ${steps.length}</div><h2>Rowan’s turn ${log.turn}</h2></div></header>
   <div class="watchBody">${banner(latest)}${caption(latest)}</div>
   <footer class="watchControls">${cmd('recap','Review turn','log','watchRecap')}
   ${cmd('filmClose','Return to live game','next','solid')}</footer>`;
 const done=log?.done,final=s.phase==='end';
 return `<header class="watchHead"><div><div class="kicker">Tutorial · Turn ${log?.turn??s.turn}</div>
 <h2>Rowan’s turn</h2></div>${cmd('help','','book','iconbtn','Player handbook')}</header>
 <div class="watchBody">${banner(latest)}
 ${latest?caption(latest):`<div class="observed"><div class="kicker">Watch and learn</div>
 <h2>Follow Rowan</h2><p>Take one decision at a time. ${openHand?'Use the eye to see whose hand and resources you are viewing. Follow turn switches them automatically.':'The counters above now show Rowan’s resources. Your flock stays below.'}</p>
 <div class="teachWhy">${icon('eye')}<span>${s.phase==='first'?'Look for the building Rowan starts at and what a new sheep costs.':'Follow the route and watch how each stop changes the next choice.'}</span></div></div>`}
 </div>
 <footer class="watchControls">
 ${steps.length?cmd('recap',done?'Review all '+steps.length+' decisions':'Decision '+steps.length+' · Review turn','log','watchRecap'):''}
 ${done?cmd('returnTurn',final?'See final scores':'Take my turn','next','solid'):
   cmd('stepBot',steps.length?'Show next action':'Watch first action','next','solid')+
   cmd('autoBot',auto?'Pause autoplay':'Watch automatically',auto?'pause':'fast','watchAuto')}
 </footer>`;
}
export function turnNotes(log){
 return `<ol class="rowanLog">${log.events.map((event,i)=>`<li>
 <div class="noteSeal">${emblem(event.icon)}</div><div><small>${i+1} · ${esc(event.phase)}</small>
 <b>${esc(event.title)}</b><p>${esc(event.detail)}</p>${changesHTML(event.changes)}
 <p class="noteWhy">${esc(event.why)}</p>${event.insight?'<p>'+esc(event.insight)+'</p>':''}
 ${event.replay?cmd('reviewMove:'+i,'Replay pieces','undo','tt-replayLink'):''}</div></li>`).join('')}</ol>${cmd('close','Back to the table','back','outline')}`;
}
export function pacePicker(pace){
 return `<div class="pace-picker" role="group" aria-label="AI pace">${[['normal','Normal'],['slow','Slow'],['step','Step by step']].map(([id,label])=>
   `<button data-do="pace:${id}" aria-pressed="${id===pace}">${label}</button>`).join('')}</div>`;
}
export function practicePanel(person,event,pace,paused,review,next,spectator,badge='',intro=''){
 const manual=pace==='step';
 const status=paused?'Paused':manual?'Waiting for you':pace==='slow'?'Slow playback':'Automatic';
 return `<header class="watchHead ai-head"><div><div class="kicker">${spectator?'Spectating':'AI'} · ${status}</div>
 <h2>${esc(person.name)}${review?' finished':'’s turn'}</h2></div>
 ${cmd('log','','log','iconbtn','Turn history')}</header>
 ${badge}<div class="watchBody">${banner(event)}
 ${event?caption(event):`<div class="observed"><div class="kicker">Watch and learn</div>
 <h2>Follow ${esc(person.name)}</h2><p>${esc(intro||'Watch the pieces move, then check what changed and why.')}</p>
 <div class="teachWhy">${icon('eye')}<span>Slow gives you time to read after each action. Step by step waits for you every time.</span></div></div>`}</div>
 <footer class="ai-controls${manual?' manual':''}">
 ${pacePicker(pace)}
 ${cmd('nextAI',review?esc(next):'Next action','next','solid')}
 ${manual?'':cmd('pauseAI',paused?'Resume':'Pause',paused?'next':'pause','watchAuto')}
 ${review?'':cmd('skipBot','Finish turn','fast','watchAuto')}
 </footer>`;
}
