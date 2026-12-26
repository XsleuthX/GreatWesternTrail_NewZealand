import {icon,cmd,esc,photo,handCard} from './ui.js';
import {opening} from './lesson.js';
import {topics,reviews,availableReviews} from './coach.js';

const bird=`<span class="kotare">${photo('Kotare')}</span>`;
const bar=(a,b)=>`<progress max="${b}" value="${a}" aria-label="Lesson progress"></progress>`;
export function introduction(saved,openOption=''){
 const resume=saved?.state&&saved.state.phase!=='end';
 return `<div class="training-start">
    <div class="introPair">${handCard('Merino').replace('<button','<button disabled')}<div><h3>Read a sheep card</h3>
    <p><b>2 breeding</b> adds £2 to a flock sale in Wellington.</p>
    <p><b>3 wool</b> earns £3 when you shear this Merino.</p></div></div>
    <p>Play a complete game against Rowan. Watch each decision at your own pace, then take your turn. The player with the most victory points wins.</p>
    <ol class="lessonPath"><li><b>First delivery</b> · Follow the marked actions or choose your own route.</li>
    <li><b>Follow the pieces</b> · Watch the boards open for both players. Pause or replay any transfer.</li>
    <li><b>Later trips</b> · Choose a scoring plan. Compare its next move with other routes.</li>
    <li><b>Final scores</b> · See where you earned your points.</li></ol>
    ${resume?'':openOption}
    ${resume?cmd('continueLesson','Resume tutorial · Turn '+saved.state.turn,'next','solid'):''}
    ${cmd(resume?'askRestart':'beginLesson',resume?'Start tutorial over':'Start tutorial',resume?'undo':'next',resume?'outline':'solid')}
    ${saved?.state.phase==='end'?cmd('continueLesson','Review last score','certificate','outline'):''}
    <small>Saved separately from your regular game. Pause tips at any time.</small>
  </div>`;
}
export function tutorialHeader(s,l,tip,bot,normal){
 const k=l.paused?'Tutorial paused':bot?'Rowan’s turn':tip?.opening?'First trip · '+(l.index+1)+' / '+opening.length:'Trip '+Math.max(1,s.players[0].trips+(s.closed&&s.players[0].pos==='start'?0:1));
 const badge=`<div class="trainingTop">${bird}
   <button class="study" data-do="notes" title="Open tutorial notebook"><b>Tutorial</b><span>${k}</span></button>
   ${cmd('toggleTips',l.paused?'Resume':'Pause',l.paused?'next':'pause','tipSwitch',l.paused?'Resume tutorial tips':'Pause tutorial tips')}
   ${tip?.opening?bar(l.index+1,opening.length):''}</div>`;
 if(!tip)return badge+normal;
 return badge;
}
export function lessonPane(tip){
 return `<section class="lessonCard" aria-live="polite">
    <div class="kicker">${esc(tip.phase)}</div>
    <h2>${esc(tip.title)}</h2>
    <p>${esc(tip.body)}</p>
    <details class="why"><summary>Why this move?</summary><p>${esc(tip.why)}</p></details>
  </section>`;
}
export function pinFocus(s,tip){
 if(!tip)return [];
 const {id,card}=tip.option;
 if(/^trade:|^discard:|^play:/.test(id))return [card];
 if(id==='local:pair')return s.players[0].hand.filter((c,i,a)=>a.indexOf(c)!==i);
 if(id==='local:discard')return [s.buildings[s.players[0].pos]?.tile==='F'?'Southdown':'English Leicester'];
 if(tip.opening&&/Merino|Southdown/.test(tip.body)&&id==='endTurn')return [tip.body.includes('Merino')?'Merino':'Southdown'];
 if(/^reveal:/.test(id)){
  const e=s.pending[0];
  if(e?.selected)return e.selected;
  if(tip.opening)return id==='reveal:wool'?['Merino']:['English Leicester','Merino'];
 }
 return [];
}
export function lessonFocus(tip){
 if(!tip)return '';
 const id=tip.option.id;
 if(/cert/.test(id)||id==='disc:aux2a')return 'certificate';
 if(/^move:/.test(id))return 'path';
 if(/path/.test(id))return 'map';
 if(/gold/.test(id))return 'gold';
 if(/token:/.test(id))return 'exchange';
 if(/^(buy|hire|place|trade|post|reveal|invest):/.test(id))return 'goldcoin';
 return '';
}
const lessonResult=(s,l,key)=>{
 if(key==='delivery'){
  const f=l.first;
  return `Your sale earned £${f?.income??0}${f?.post?' and you delivered to '+esc(f.post):''}. You keep your upgrades. Each new trip starts at the trailhead and follows the arrows.`;
 }
 if(key==='sides')return 'B, C, G and H now show their second face. For example, B offers Pathfinder and a choice of an auxiliary action or an objective. Check Guide before you ride.';
 return s.finalBy===null?'The last row is filling. The player who completes it earns 5 VP. Each other player gets one last turn, without a hand refill.':'This is your last turn. You won’t refill your hand. Check your objectives before you finish.';
};
export function quiz(s,l,key){
 const q=reviews[key],a=l.answers[key],done=a!=null;
 return `<div class="lessonReview"><div class="receipt">${bird}<p>${lessonResult(s,l,key)}</p></div>
    <div class="kicker">Optional practice</div><h3>${q.question}</h3>
    <div class="quizChoices">${q.options.map((label,i)=>`<button data-do="answer:${key}:${i}" class="outline ${done&&i===q.correct?'right':a===i?'wrong':''}" ${done?'disabled':''}>${done&&i===q.correct?icon('check'):''}${label}</button>`).join('')}</div>
    ${done?`<p class="reason" role="status"><b>${a===q.correct?'Exactly.':'The answer is '+q.options[q.correct]+'.'}</b> ${q.reason}</p>`:''}
    ${cmd('close',done?'Back to the trail':'Skip question','next',done?'solid':'plain')}
  </div>`;
}
export function notebook(s,l,tip){
 const p=s.players[0];
 const checks=availableReviews(s);
 const count=l.learned.length;
 return `<div class="studybook">
   <div class="receipt">${bird}<div><h3>${p.trips} ${p.trips===1?'delivery':'deliveries'} · £${l.gross} earned</h3>
     <span>Wellington income only · £${l.spent} paid in trail fees</span></div></div>
   ${tip?`<h3>${esc(tip.title)}</h3><p>${esc(tip.why)}</p>`:''}
   ${s.phase==='end'?'':cmd('toggleTips',l.paused?'Resume tips':'Play without tips',l.paused?'next':'pause','outline')}
   ${cmd('help','Player handbook','book','noteLine')}
   ${cmd('strategy','Paths to victory','star','noteLine')}
   ${l.rowan?.events?.length?cmd('recap','Review Rowan’s turn · '+l.rowan.turn,'eye','noteLine'):''}
   ${checks.length?`<h3>Practice questions</h3>${checks.map(k=>cmd('review:'+k,reviews[k].title,l.answers[k]==null?'help':'check','noteLine')).join('')}`:''}
   <h3>Lessons encountered · ${count} of ${Object.keys(topics).length}</h3>
   ${bar(count,Object.keys(topics).length)}
   ${Object.entries(topics).map(([id,[name,text]])=>`<details class="chapter"><summary>${l.learned.includes(id)?icon('check'):icon('book')}${esc(name)}</summary><p>${esc(text)}</p></details>`).join('')}
   ${l.summary.length?'<h3>Recent decisions</h3>'+l.summary.map(x=>`<div class="decision"><b>${x.turn} · ${esc(x.label)}</b><p>${esc(x.text)}</p></div>`).join(''):''}
  </div>`;
}
export function finishLesson(s,l,total){
 const rows=Object.entries(total.rows).sort((a,b)=>b[1]-a[1]);
 const [name,value]=rows[0],penalty=rows.find(x=>x[1]<0);
 const line=value>0?`Your strongest category was ${name.toLowerCase()} at ${value} VP.`:'Check the breakdown for your next game.';
 const next=penalty?` Review ${penalty[0].toLowerCase()} (${penalty[1]} VP) before your next game.`:'';
 return `<div class="lessonFinish"><div class="receipt">${bird}<div><div class="kicker">Tutorial complete</div>
    <p>${s.players[0].trips} deliveries · £${l.gross} in Wellington income</p><p>${esc(line+next)}</p></div></div>
    ${cmd('notes','Review your lessons','book','noteLine')}</div>`;
}
