import {cards,activeFace,newGame,choices} from './engine.js';
import {posts,harbours} from './ports.js';
import {hintFor} from './practice.js';
import {opening,tutorialSeed} from './lesson.js';
import {practiceProgress} from './strategy.js';

// Teaching data is kept outside the engine. Only act() may advance the table.
export function tutorialGame(){
  return {mode:'tutorial',state:newGame({seed:tutorialSeed,names:['You','Rowan']}),
    lesson:{index:0,paused:false,learned:[],summary:[],steps:0,spent:0,gross:0,
      last:'',checks:{},answers:{},first:null}};
}
export const topics={
  disc:['Unlock abilities','Each disc you release uncovers a player-board benefit. White corners limit your choice. Check the cost of releasing the disc as well as the fee at its destination.'],
  work:['Hire your crew','Each worker stays with you. Shepherds buy sheep, sailors move your ship, shearers earn wool income and craftsmen construct buildings. More workers can unlock immediate bonuses.'],
  route:['Read the trail','Each building, hazard or Wellington costs one step. Empty plots cost none. Hand symbols charge a fee as you pass or stop, limited by the money you have.'],
  build:['Build on the trail','A private building adds a stop. You can use its local actions on future visits. An opponent can only take a single auxiliary action there and may owe you a fee.'],
  wool:['Sell wool','The smaller side number on a sheep is wool. Each shearer can shear one different breed. The sheep you use leave your hand, so think about your next delivery.'],
  market:['Improve the flock','New sheep normally go into the discard pile. When you need a card and the draw stack is empty, the discard pile becomes your new deck.'],
  sea:['Open a harbour','Count each water space you enter. Budget one additional sailing step to upgrade a harbour. Large harbours unlock foreign trading posts. Medium ones can offer a harbourmaster.'],
 path:['Explore with Pathfinder','Your disc opens plots, adds gold at 3 and 8 and improves movement at 4 with three riders or 6 otherwise. At 11 choose an extra step or protection from fees.'],
  cards:['Manage the hand','Play action cards between actions for a benefit and a replacement card. Spend an exchange token to draw and discard up to two cards. Keeping several breeds helps at Wellington.'],
  goal:['Plan an objective','Taking an objective adds it to your deck. Playing it gives its effect and commits you to its task. An unfinished commitment costs points. Optional goals can still score at the end.'],
  sale:['Earn income','At Wellington each different breed can count once. Add its breeding value, then add permanent certificates and any temporary ones you choose to spend. The total is your income in pounds.'],
  delivery:['Make a delivery','Your income also sets the highest post value you can reach. The post number is a requirement. You pay only its transport fee and any cost to release a disc.'],
 clock:['Watch the market','Choose one tile from each pair in Wellington. The second pair advances the bonus market. B, C, G and H flip after row four. Filling row seven gives everyone else one final turn.'],
  bonus:['Choose a bonus','Gold buys bonus cards. Pounds buy bonus tiles from completed rows. Gold is capped at five, so check the available cards before you collect more.']
};
const short=(n,s)=>n+' '+s+(n===1?'':'s');
const postBy=id=>posts.find(q=>q.id===id);
function topicFor(s,o){
  const [t,k]=o.id.split(':'),e=s.pending[0]?.type;
  if(t==='disc')return e==='postDisc'?'delivery':'disc';
  if(t==='reveal')return k==='wool'?'wool':'sale';
  if(t==='aux'&&k==='path'||t==='path'||o.id==='local:path')return 'path';
  if(t==='aux'&&k==='cert'||t==='certs')return 'sale';
  if(t==='start'||t==='move')return 'route';
  if(t==='hire'||t==='worker')return 'work';
  if(t==='place'||t==='build')return 'build';
  if(t==='buy'||t==='market')return 'market';
  if(t==='sail'||t==='upgrade'||t==='house'||t==='master'||t==='store')return 'sea';
  if(t==='post')return 'delivery';
  if(t==='objective'||t==='play'&&cards[k]?.type==='objective')return 'goal';
  if(t==='foresightA'||t==='foresightB')return 'clock';
  if(t==='gold'||t==='invest'||o.id==='local:gold')return 'bonus';
  return 'cards';
}
const sign=n=>(n>0?'+':'−')+Math.abs(n);
export function afterChoice(lesson,before,o,after){
  const p=before.players[0],q=after.players[0],e=before.pending[0],t=topicFor(before,o);
  const follow=opening[lesson.index]?.id===o.id;
  const diff=[];
  const delta=(key,label)=>{if(q[key]!==p[key])diff.push(sign(q[key]-p[key])+' '+label)};
  if(q.money!==p.money)diff.push((q.money>p.money?'+':'−')+'£'+Math.abs(q.money-p.money));
  for(const [key,name] of [['gold','gold'],['cert','certificates'],['exchange','exchanges'],['pathfinder','Pathfinder'],['steps','steps'],['limit','hand size'],['permCert','permanent certificate'],['permWool','permanent wool']])delta(key,name);
  for(const w of Object.keys(p.workers))if(q.workers[w]>p.workers[w])diff.push('+1 '+w);
  if(q.hand.length!==p.hand.length)diff.push(sign(q.hand.length-p.hand.length)+' in hand');
  if(q.posts.length>p.posts.length)diff.push(postBy(q.posts.at(-1)).label);
  if(q.harbourIds.length>p.harbourIds.length)diff.push('Harbour '+q.harbourIds.at(-1).toUpperCase()+' opened');
  if(o.id.startsWith('buy:'))diff.push((cards[o.card]?.name||'Sheep')+' acquired');
  if(o.id.startsWith('place:'))diff.push('Built '+qTile(after,o.target));
  const last=diff.length?diff.join(' · '):after.log.length&&after.log.at(-1)!==before.log.at(-1)?after.log.at(-1):'';
   const next={...lesson,progress:practiceProgress(lesson.progress,before,o,after),
     index:follow?lesson.index+1:lesson.index>=opening.length?lesson.index:-1,
    last,steps:lesson.steps+1,spent:lesson.spent+(o.id.startsWith('move:')?o.cost:0),
    gross:lesson.gross+(o.id==='reveal:breed'?q.money-p.money:0)};
  if(!/^(local:|back|skip|port:skip|endTurn|auxiliary|reveal:toggle|post:back|build:back|upgrade:back)/.test(o.id)&&!lesson.learned.includes(t))
    next.learned=[...lesson.learned,t];
  if(last)next.summary=[{turn:before.turn,label:o.label,text:last},...lesson.summary].slice(0,8);
  if(!p.trips&&o.id==='reveal:breed')next.first={income:q.money-p.money,breeds:p.hand.length-q.hand.length,cert:p.cert-q.cert+p.permCert};
  if(!p.trips&&e?.type==='postDisc'&&o.id.startsWith('disc:')&&!postBy(e.post).wool)
    next.first={...next.first,post:postBy(e.post).label};
  return next;
}
const qTile=(s,key)=>s.buildings[key]?.tile||'a new stop';
const workTips={
  shepherd:'Each shepherd can help buy a sheep. A team can bring down the price or make a Suffolk affordable.',
  sailor:'Each sailor gives you one step on a crew sailing action. Save the last step if you want to upgrade a harbour.',
  craftsman:'You can build up to your craftsmen count or use that many extra craftsmen to replace a smaller building.',
  shearer:'Each shearer can handle a different breed. At E, spare shearers can draw and discard instead.'
};
const siteTips={
 A:'Add a worker to improve actions for the rest of the game.',
 B:'Advance on Pathfinder. That track unlocks new building plots and extra movement.',
 C:'Check the completed rows in Markets for a bonus tile you can afford.',
 D:'Build a stop on a fork you expect to use again. A hand symbol can earn fees from other players.',
 E:'Turn a high wool value into cash before the sheep market.',
 F:'Look for a breed missing from your flock. New cards enter circulation after a reshuffle.',
 G:'Use your sailors to reach a harbour and leave a step to upgrade it.',
 H:'Check the cost of removing a hazard. You earn its points and open up a faster path.',
 B2:'Advance Pathfinder twice. Choose between an auxiliary action and an objective.',
 G2:'Both sailing actions now use your crew size. Save the last step for an upgrade.'
};
function choose(s,options,lesson,base){
  const p=s.players[0];
  if(!base)return options[0];
  // Subsequent trips introduce construction and investment when affordable.
  if(!s.pending.length&&s.phase==='move'&&p.trips>0&&s.finalBy===null&&
     !/^(play|token):/.test(base.id)){
    const go=tile=>options.filter(x=>x.id.startsWith('move:')&&s.buildings[x.target]?.tile===tile).sort((a,b)=>a.cost-b.cost)[0];
    if(!lesson.learned.includes('build')&&go('D')&&p.money-go('D').cost>=2)return go('D');
    if(p.trips>=2&&!lesson.learned.includes('bonus')&&go('C')&&p.money>=8)return go('C');
  }
  if(base.id==='back'&&options.some(o=>o.id==='skip'))return options.find(o=>o.id==='skip');
  return base;
}
export function advice(s,o){
 const p=s.players[s.actor??s.active],e=s.pending[0], [t,k]=o.id.split(':');
 const end=s.finalBy!==null;
 const where=s.buildings[o.target];
 const topic=topicFor(s,o);
 const skill=(title,body,why=topics[topic][1])=>({title,body,why});
 if(t==='move'){
   const label=where?.owner>=0?'Building '+where.tile:o.label;
   const cost=o.cost?'£'+o.cost+' in fees':'no fees';
   const purpose=o.target==='Wellington'?'Prepare a sale using different breeds.':where?.owner===-1?siteTips[activeFace(s,where.tile)]||siteTips[where.tile]:where?.owner===p.id?'Your own building gives access to its local actions.':'You can take one auxiliary action here.';
   return skill('Ride to '+label,short(o.steps,'step')+' and '+cost+'. '+purpose,
    'This path counts '+o.stops.map(id=>s.buildings[id]?.tile||id).join(' → ')+'. '+topics.route[1]);
 }
 if(t==='start')return skill('Choose a first stop','Start on any neutral building and use its actions. The first turn skips the ride.','Try A to hire workers, D to build or F to buy sheep. Later you will follow the trail arrows and pay any fees along the way.');
 if(t==='disc'){
   if(k.startsWith('from-')){
     const old=harbours[k.slice(5)];
     return skill('Move a harbour disc','Moving this disc gives up '+old.vp+' VP at '+old.name+'.',
       'A transfer leaves your station unchanged. The harbour you leave cannot be upgraded again.');
   }
   if(k==='none')return skill('Finish without a disc','You cannot supply a disc. The sale income stays, but this post gives no reward or points.',
     'Check your remaining discs and their release costs when planning a delivery.');
   const title=e?.type==='firstDisc'?'Choose a starting ability':e?.type==='postDisc'?'Complete the delivery':'Upgrade a harbour';
   return skill(title,'Release a disc to unlock its benefit. '+(k.startsWith('hand')?'A larger hand can hold more breeds.':k.startsWith('cert')?'A permanent certificate adds to every flock sale.':k.startsWith('aux')?'This improves your auxiliary actions.':'Check the cost and benefit below.'),topics.disc[1]);
 }
 if(t==='endTurn')return skill(end?'Finish your final turn':'Refill your hand',end?'There is no final refill. Check your remaining objectives before you finish.':
  p.hand.length<p.limit?'Draw '+short(p.limit-p.hand.length,'card')+' to reach your hand limit of '+p.limit+'.':'Your hand is already full. End the turn to continue.',
  'Phase C fills empty spaces in your hand. You keep the cards you didn’t play. When the draw stack runs out, the next draw shuffles your discards.');
 if(o.sale){
   const {wool,selected,permanent,used}=o.sale,value=wool?'wool':'breed';
   const pts=selected.map(id=>cards[id][value]);
   const bonus=permanent+used;
   const total=pts.reduce((a,b)=>a+b,0)+bonus;
   return skill(wool?'Collect wool income':'Calculate your sale',(pts.join(' + ')||'0')+(bonus?' + '+bonus+(wool?' permanent wool':' in certificates'):'')+' = £'+total+'. '+(wool?'Wool posts start at 5.':'This also unlocks posts up to '+total+'.'),
     (selected.map(id=>cards[id].name+' '+cards[id][value]).join(', ')||'No sheep selected')+'. '+topics[topic][1]);
 }
 if(t==='post'&&k!=='back'){
    const q=postBy(k);
    return skill('Choose a trading post',q.id==='sheep0'?'Post 0 gives £6 but costs 8 VP. Consider an exchange before your next sale.':
      'Your sale reached '+(e.n??13)+'. This post requires '+q.n+' and '+(q.cost?'costs £'+q.cost+' for transport':'has free transport')+'. '+(q.reward?'Reward · '+q.reward:short(q.vp,'victory point')+'.'));
 }
 if(t==='foresightA')return skill('Change the shared board','Choose a worker or hazard for everyone. Workers expand the job market. Hazards add stops and fees.');
 if(t==='foresightB')return skill('Advance the market',end?'The market has closed. Set aside a tile and finish your visit.':'Add a tile to row '+(s.marker+1)+' of 7. When a row fills, its tiles become available for investment.');
 if(t==='token')return skill('Improve your hand',k==='remove'?'Spend two tokens to remove one Shropshire permanently and gain 1 gold.':'Choose one or two cards to draw before seeing either. Then discard exactly that many. Look for a new breed.');
 if(t==='discard')return skill('Decide what to keep',p.hand.filter(id=>id===o.card).length>1?'You have another copy of this card. One copy is enough to contribute to a sale.':'Keep a mix of different breeds and compare breeding values before discarding.');
 if(t==='certs')return skill('Raise your sale value','Spend '+short(+k,'certificate')+' to raise your income and reach higher posts. You can also save them for a later sale.');
 if(t==='hire')return skill('Hire a '+k,workTips[k]);
 if(t==='build'&&k!=='back')return skill('Choose a building','Your '+(p.workers.craftsman===1?'craftsman':p.workers.craftsman+' craftsmen')+' can build this tile. Compare its fee, points and local actions before choosing a plot.');
 if(t==='place')return skill('Choose a plot','Pay £'+o.cost+' to '+(s.buildings[k]?'replace your old building.':'put a new stop on the trail.')+' A bird on a plot can earn gold.');
 if(t==='buy'){
   const sheep=k.split('+'),best=key=>[...new Set(sheep)].reduce((sum,id)=>sum+cards[id][key],0);
   const note=sheep.length>1?'Each copy scores. You need two different breeds and two shearers to use both in one wool sale.':
     best('wool')>best('breed')?'This sheep is stronger for shearing. A wool sale of at least £5 lets you deliver wool and release a disc.':
     'Use this for Wellington. A second copy scores its printed VP but adds nothing to the same sale.';
   return skill('Invest in your flock','Spend £'+o.cost+' for '+o.label+' and '+o.vp+' VP. Different breeds here total '+best('breed')+' breeding and '+best('wool')+' wool.',note);
 }
 if(t==='sail')return skill('Sail to a new space','Move '+short(o.steps,'step')+' without placing anything. You can upgrade from here on another sailing action.');
 if(t==='upgrade'&&k!=='back')return skill('Choose a harbour','This option includes the placement step. Compare the harbour reward with its cost before choosing a piece.');
 if(t==='house')return skill('Place a storehouse','Clear a space on your player board. Clearing linked neighbours completes a pair and unlocks its printed benefit.');
 if(t==='master')return skill('Appoint a harbourmaster','You can give up a hired worker for a benefit and a scoring opportunity. Check what the worker still does for you.');
 if(t==='objective')return skill(e?.type==='playObjective'?'Commit to a task':'Choose a future goal',e?.type==='playObjective'?'Once you play an objective, its task will score or cost points. Check your progress before committing.':'Pick a task that fits your plans. It joins your deck and can be played when it reaches your hand.');
 if(t==='play')return skill('Play a card',cards[k]?.type==='objective'?topics.goal[1]:'Take the effect, then draw a replacement. Resolve this card completely before playing another.');
 if(t==='gold')return skill('Spend gold','This card costs '+o.gold+' gold. Your pounds are separate. Check what you gain before buying.');
 if(t==='invest')return skill('Invest in a tile','This bonus comes from a completed row. Check the cost and any extra requirements before paying.');
 if(t==='clear')return skill('Clear a hazard','Take the reward and remove this stop for everyone. Future trips along that fork will be faster.','Rockfalls give Sheepdogs and floods give Ferries while supplies last. A cleared hazard also contributes points.');
 if(t==='auxiliary'||t==='aux')return skill('Use an auxiliary action',t==='auxiliary'?'Take one single auxiliary action instead of the local actions. This is useful when the stop offers little else.':'Select an unlocked benefit. Releasing more discs on your board improves the choices here.','Open Station to check the actions you have unlocked. Double actions require both the upgrade and a location that allows them.');
 if(t==='trade')return skill('Trade a sheep','Compare what the trade pays now with the breeding value you give up until your hand refills.');
 if(t==='local'){
  const detail={
   pair:'Trade two matching sheep for cash. You can only count one copy of a breed at Wellington.',
   path:'Advance Pathfinder as shown. Each new threshold can unlock a reward or a better plot.',
   build:'Use your craftsmen to add a stop or improve an existing one. The cost depends on the extra craftsmen needed.',
   wool:'Check the wool on each breed. Sheared cards go to the discard pile. Your next refill may bring different sheep.',
   discard:'Trade the indicated sheep for cash. A normal refill comes at the end of the turn.',
   market:'Use your shepherds to choose new breeds. Check the price and how many shepherds each offer uses.',
   invest:'Open the completed market rows to see which bonuses you can afford.',
   hazard:'The cleared hazard scores for you and the stop disappears for everyone. Compare the fees each rider would save.',
   gold:'Gold buys bonus cards. Use it before reaching the limit of five.',
   aux:'An auxiliary action printed here can be combined with other local actions.',
   sail:'Use the ship to reach a new harbour. Upgrading takes a step of its own.',
   objective:'Choose an objective that matches the buildings, sheep or workers you plan to collect.'
  };
  const body=detail[k]||detail[k.replace(/[0-9-]+$/,'')]||'You can use this action once this visit. Look at the other options before deciding the order.';
  return skill('Use this stop',body,'Each available local action can be used once in any order. Taking one rules out the separate alternative of a single auxiliary action.');
 }
 if(t==='path')return skill('Pick a lasting benefit','An extra step gives more routes. Fee protection saves money whenever your rider passes a hand symbol.');
 if(t==='back'||k==='back'||t==='skip'||o.id==='port:skip')return skill('Review your options','You can leave this choice and continue the turn. Check the remaining actions before finishing.');
 return skill('Resolve the action',o.detail||'Finish this choice before starting a new action. Your available moves will update immediately.');
}
export function coach(s,lesson,options=choices(s)){
 if(!lesson||lesson.paused||s.actor!==0||s.phase==='end'||!options.length)return null;
 const step=opening[lesson.index],fixed=step&&options.find(o=>o.id===step.id);
 const hint=!fixed&&hintFor(s,options);
 const option=fixed||(hint.urgent?hint.option:choose(s,options,lesson,hint.option));
 const phase=s.finalBy!=null?'Final turn':s.pending[0]?.type==='firstDisc'?'Setup':s.phase==='first'?'First stop':s.players[0].pos==='Wellington'?'Wellington':s.phase==='move'?'A · Move':option.id==='endTurn'?'C · Refill':'B · Actions';
 const guidance=fixed?step:hint.title&&hint.option===option?hint:advice(s,option);
 return {...guidance,option,phase,opening:!!fixed,total:opening.length};
}
export const reviews={
 delivery:{title:'First delivery complete',question:'Two Merinos and a Southdown each show 2 breeding. With no certificates, how much could you collect?',options:['£6','£4','£2'],correct:1,reason:'A Merino and a Southdown contribute 2 each. Keep the extra Merino in your hand for a later trip.'},
 sides:{title:'The buildings have changed',question:'Your path goes through an empty plot and a rockfall to reach a building. How many steps does that cost?',options:['1 step','3 steps','2 steps'],correct:2,reason:'The rockfall and the building cost one step each. An empty plot is free until someone builds there.'},
 late:{title:'The last market row',question:'You finish the game with £14. How many points does that cash earn?',options:['2 VP','3 VP','14 VP'],correct:0,reason:'Every complete £5 is worth one victory point. Compare that with what a final purchase could score.'}
};
export function availableReviews(s){
 const keys=[];
 if(s.players[0].trips)keys.push('delivery');
 if(s.flipped)keys.push('sides');
 if(s.marker>=6)keys.push('late');
 return keys;
}
export function nextReview(s,lesson){
 if(lesson.paused||s.actor!==0||s.phase==='end'||s.phase!=='move'||s.pending.length)return null;
 return availableReviews(s).find(k=>!lesson.checks[k])||null;
}
