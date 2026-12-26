import {cards, jobPrices} from './engine.js';
import {sockets, harbours, posts, storeBonuses} from './ports.js';

// This reference works at any table. No hand, draw order or hidden supply is
// required, even when the viewer is looking at another player's action.
const plans={shepherd:'Flock breeder',shearer:'Wool merchant',builder:'Trail builder',sailor:'Overseas trader',explorer:'Pathfinder'};
const chapters={turn:'A turn',stops:'Buildings',flock:'Your flock',sea:'Sailing',wellington:'Wellington',strategy:'Ways to win',score:'Scoring',symbols:'Symbols'};
const groups=[
  ['On the trail',['rider','building','hazard','path','aux']],
  ['Player board',['disc','money','gold','cert','exchange']],
  ['Workers',['shepherd','shearer','craftsman','sailor','master']],
  ['Cards & sales',['hand','sheep','wool','action','objective']],
  ['Shipping & scoring',['ship','house','port','post','foresight','bonus','vp']]
];
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const total=xs=>xs.reduce((sum,x)=>sum+(x.vp||0),0);
const worker=k=>(s,p)=>{
  const prices=s.jobs[k].map(i=>jobPrices[i]);
  return p.workers[k]+' of 5 at the station · '+(prices.length?'From £'+Math.min(...prices)+' at the regular rate':'None for hire right now');
};
const opened=(s,p)=>plural(p.harbourIds.length,'harbour')+' open · '+plural(p.posts.length,'delivery','deliveries');
const track=(s,p)=>{
  const levels=[[5,3],[9,7],[12,10],[14,13],[16,15]],next=levels.find(([n])=>p.pathfinder<n);
  return 'Space '+p.pathfinder+' · '+(next?plural(next[0]-p.pathfinder,'step')+' to '+next[1]+' VP total':'15 VP · Further steps pay £1 each');
};
const guide=(title,hint,live,steps,why,plan,chapter)=>({title,hint,live,steps,why,plan,chapter});
const entries={
  rider:guide('Rider','Follow the arrows. Buildings and hazards cost one step each. Empty plots are free.',
    (s,p)=>plural(p.steps,'step')+' per normal ride · '+plural(p.trips,'trip')+' completed',
    [['rider','Start at A'],['building','Empty plots'],['rider','B in 1 step']],
    'On the lower fork from A, reach B in one step while both plots are empty. A new building adds a stop and may charge rivals a fee.',
    ['builder','explorer'],'turn'),
  building:guide('Building tile','At D, spend £2 per craftsman required. Upgrading costs only the difference in craftsmen.',
    (s,p)=>{const owned=Object.values(s.buildings).filter(b=>b.owner===p.id);return plural(owned.length,'private building')+' · '+total(owned)+' building VP'},
    [['craftsman','2 craftsmen'],['money','Pay £4'],['building','Tile 3 · 3 VP']],
    'On a busy fork, a toll can fund your next build. Returning to your own building also gives you its local actions. Only the new tile scores after an upgrade.',
    ['builder'],'stops'),
  hazard:guide('Rockfall or flood','Crossing a hazard costs a step and can cost money. Clear it to keep its printed points.',
    (s,p)=>plural(Object.keys(s.hazards).length,'hazard')+' on the trail · '+total(p.hazards)+' VP collected',
    [['hazard','Find 4 VP'],['money','Pay £5 at H'],['vp','Keep 4 VP']],
    'At H, spending £5 on a four-point hazard beats keeping that £5 for one point. Check whether the shorter route will also help a rival.',
    ['explorer','builder'],'stops'),
  path:guide('Pathfinder disc','Advance this disc to open building plots and earn rewards. Only your highest scoring space counts.',
    track,[['path','Space 5'],['path','4 more steps'],['vp','7 VP total']],
    'Space 5 scores 3 VP. Reaching 9 raises that to 7. The track also gives gold at 3 and 8, and a permanent choice at 11.',
    ['explorer','builder'],'strategy'),
  aux:guide('Auxiliary action','Use one unlocked single action instead of local actions. A rival building or hazard offers only that single option.',
    (s,p)=>plural(p.aux.filter(n=>n>0).length,'row')+' open · '+plural(p.aux.filter(n=>n===2).length,'double action')+' unlocked',
    [['disc','Free the row'],['money','Spend £1'],['path','Advance 1']],
    'Uncover the Pathfinder row with a disc placement. A stop that offers little else can now get you closer to a scoring space. Use a double action only where allowed.',
    ['explorer','sailor'],'turn'),
  disc:guide('Player disc','Lifting a disc uncovers an ability. Its destination records a delivery, opens a medium harbour or tracks exploration.',
    (s,p)=>plural(p.discs.length,'disc')+' on the board · '+plural(p.posts.length,'delivery','deliveries'),
    [['disc','Lift hand disc'],['post','Mark a post'],['hand','Raise hand limit']],
    'A dark destination accepts either colour of corner. A white destination normally needs a white corner. Budget for the uncovered ability as well as transport.',
    ['sailor','shepherd'],'wellington'),
  money:guide('Pounds','Pay for workers, sheep, building work, tolls and transport. Every full £5 left at the end scores 1 VP.',
    (s,p)=>'£'+p.money+' in the purse · Worth '+Math.floor(p.money/5)+' VP if kept',
    [['money','£14 left'],['money','2 full fives'],['vp','2 VP']],
    'With £14, spending £4 on a three-point building still leaves £10 for two cash points. Check what you can afford before the last turn.',
    ['builder','shepherd'],'score'),
  gold:guide('Gold marker','Buy bonus cards for 3 to 5 gold. The track holds up to 5, so make room before earning more.',
    (s,p)=>{const costs=s.bonusStacks.map((id,i)=>s.supply[id]>0?[3,3,4,5][i]:Infinity);const low=Math.min(...costs);return p.gold+' of 5 gold · '+(Number.isFinite(low)?'Cheapest available stack costs '+low:'Bonus cards sold out')},
    [['cert','From 1 to 2'],['gold','Earn 1 gold'],['action','Save for a card']],
    'Crossing the second certificate space from below gives gold. Check the four available stacks for a sheep, action or objective that fits your plan.',
    ['shepherd','explorer'],'flock'),
  cert:guide('Certificate cube','Each certificate spent adds £1 and one delivery value to a Wellington flock sale. Permanent certificates apply every time.',
    (s,p)=>p.cert+' of '+p.certLimit+' temporary · '+p.permCert+' permanent',
    [['sheep','4 breeding'],['cert','Spend 1'],['post','Reach 5']],
    'If you opened harbour A, a five-value sale can reach its foreign sheep post for one gold. Save certificates when the next destination is still out of reach.',
    ['sailor','shepherd'],'wellington'),
  exchange:guide('Exchange token','Spend one token to draw one or two cards, then discard the same number.',
    (s,p)=>plural(p.exchange,'exchange token')+' available',
    [['exchange','Spend 1'],['hand','Draw 2'],['hand','Discard 2']],
    'Try exchanging duplicate breeds before a sale. Or spend two tokens to remove a Shropshire in your hand permanently and gain one gold.',
    ['shepherd','shearer'],'flock'),
  shepherd:guide('Shepherd','At F, combine shepherds to buy better sheep or lower their price. Workers stay at your station.',
    worker('shepherd'),[['shepherd','2 shepherds'],['money','Pay £10'],['Suffolk','Suffolk · 7 VP']],
    'A Suffolk adds 6 breeding when you sell it. Four shepherds lower the price to £4. Its 7 printed points count even if you never draw it.',
    ['shepherd'],'flock'),
  shearer:guide('Shearer','At E, each shearer can shear one different breed in your hand. Add permanent wool to the sale.',
    worker('shearer'),[['Merino','3 wool'],['English Leicester','2 wool'],['wool','Sell for £5']],
    'Two shearers let you sell this pair and qualify for a wool delivery. The shorn sheep go to your discard pile, so plan what to keep for Wellington.',
    ['shearer','shepherd'],'flock'),
  craftsman:guide('Craftsman','Your crew sets the size of a new building or the increase you can make to an existing one.',
    worker('craftsman'),[['building','1-craft stop'],['craftsman','Add 1 · £2'],['building','2-craft stop']],
    'At D, one craftsman can improve a one-craftsman building to a two-craftsman tile for £2. Compare the new score with the points you replace.',
    ['builder'],'stops'),
  sailor:guide('Sailor','On a crew sailing action, each sailor gives one step. Keep a final step available for an upgrade.',
    worker('sailor'),[['sailor','2 sailors'],['ship','Dock to A'],['house','Open A']],
    'One step reaches A from the dock. Spend the second to place a storehouse, making a foreign sheep delivery possible on the same trip.',
    ['sailor','shepherd'],'sea'),
  master:guide('Harbourmaster','When opening an eligible medium harbour, move a worker from a row with at least two to claim its tile.',
    (s,p)=>plural(p.masters.length,'tile')+' held · '+Object.values(s.harbourmasters).filter(Boolean).length+' still available',
    [['port','Medium port'],['sailor','Send 1 of 2'],['master','Keep the tile']],
    'Read the scoring condition before appointing. The Pathfinder tile, for instance, scores 2 VP per five spaces. Removing a fifth worker also breaks the row’s four-point bonus.',
    ['sailor','explorer'],'sea'),
  hand:guide('Hand & draw pile','At the end of a normal turn, keep your remaining cards and refill to your limit. Shuffle discards when the draw pile runs out.',
    (s,p)=>'Hand limit '+p.limit+' · '+(s.finalBy==null?'Normal refills':'No refill during final turns'),
    [['hand','Limit 4'],['Merino','Keep 1'],['hand','Draw 3']],
    'An extra hand slot gives you another chance at a different breed. The £8 hand upgrade also scores 3 VP.',
    ['shepherd','shearer'],'turn'),
  sheep:guide('Sheep card','At Wellington, count breeding once per breed. At the shearing shed, use wool instead. Printed VP count at the end.',
    s=>plural(s.sheepMarket.length,'sheep','sheep')+' available · '+plural(new Set(s.sheepMarket).size,'breed'),
    [['Merino','2 Merinos'],['Southdown','1 Southdown'],['money','£4 breeding']],
    'The two Merinos contribute 2 breeding together, and the Southdown adds 2. A third breed can improve that sale. A duplicate still keeps its printed VP.',
    ['shepherd','shearer'],'flock'),
  wool:guide('Wool value','Sell wool for pounds. A sale of 5 or more also lets you choose a wool post, if available.',
    (s,p)=>plural(p.workers.shearer,'shearer')+' · '+p.permWool+' permanent wool',
    [['wool','Sell 5 wool'],['money','Pay £2'],['post','2 VP']],
    'For local wool 5, pay £2 transport and release an eligible disc. Use a free disc to keep £3 of this sale. Skipping the delivery keeps all the wool income.',
    ['shearer','sailor'],'wellington'),
  action:guide('Action card','Play the card when offered. Discard it, resolve its effect and draw a replacement.',
    (s,p)=>'Hand limit '+p.limit+' · '+p.cert+' temporary certificates held',
    [['Sheepdog','Play Sheepdog'],['cert','Gain 1'],['hand','Replace card']],
    'Play Sheepdog before a Wellington sale if you have room for another certificate. Kōtare advances Pathfinder instead. A Ferry earns £2.',
    ['explorer','shepherd'],'flock'),
  objective:guide('Objective card','Playing a goal gives an immediate reward and commits you to its tasks. An unmet commitment loses its printed points.',
    (s,p)=>plural(p.objectives.length,'commitment')+' · '+s.objectiveDisplay.length+' face up to choose from',
    [['building','2 buildings'],['hazard','1 rockfall'],['objective','Goal 2 · 3 VP']],
    'Complete Objective 2 with two private buildings and a collected rockfall. Each task counts once across objectives. Unplayed goals can still score and carry no failure penalty.',
    ['builder','explorer'],'score'),
  ship:guide('Ship','Follow connected sea spaces. Sailing to a harbour and upgrading it are separate steps.',
    (s,p)=>(p.ship==='dock'?'At the dock':'Sea space '+p.ship.toUpperCase())+' · '+plural(p.workers.sailor,'sailor'),
    [['ship','Dock'],['ship','A · 1 step'],['port','B · 2 steps']],
    'Two sailing steps can get you to B. To open it too, you need a third step, an eligible disc and enough money for the harbour and disc.',
    ['sailor'],'sea'),
  house:guide('Storehouse','Move one from your board to open a small or large harbour. Uncover both ends of a printed link to earn its reward.',
    (s,p)=>p.houses+' of 10 placed · '+plural(storeBonuses.filter(([a,b])=>p.storeSites.includes(a)&&p.storeSites.includes(b)).length,'pair')+' completed',
    [['house','Place 9'],['house','Place 10'],['cert','+1 every sale']],
    'Storehouses 9 and 10 give a permanent certificate together. Pair 1 and 2 for permanent wool, or 4 and 5 for 4 VP.',
    ['sailor','shearer'],'sea'),
  port:guide('Harbour','Upgrade a small or large harbour with a storehouse. A medium harbour takes a disc and may offer a harbourmaster.',
    opened,[['house','Open Y'],['sheep','Sell for £13'],['post','Pay £4 · 8 VP']],
    'A large harbour opens a foreign post for you. Plan to reach its sale value later. Opening Y by itself does not score the eight delivery points.',
    ['sailor','shepherd'],'sea'),
  post:guide('Trading post','Choose a matching post up to your sale value. Pay transport and release an eligible disc. Foreign posts require your own harbour.',
    opened,[['sheep','Sell for £12'],['money','£4 transport'],['post','Local 12 · 4 VP']],
    'With a free eligible disc, local sheep 12 leaves £8 from the sale. Most posts take just one delivery per player. Check for an unlimited symbol before planning a return.',
    ['shepherd','sailor'],'wellington'),
  foresight:guide('Foresight tiles','After a Wellington delivery, choose one A tile for the trail or job market, then one B tile for the bonus market.',
    s=>s.marker===7?'Market closed · Final round':('Filling row '+(s.marker+1)+' of 7 · Building side '+(s.flipped?'II':'I')),
    [['foresight','Choose B'],['bonus','Fill row 7'],['vp','5 VP token']],
    'The fourth full row flips B, C, G and H to side II. Whoever fills the seventh claims 5 VP. Everyone else then gets one final turn.',
    ['builder','sailor'],'wellington'),
  bonus:guide('Bonus tile','Invest in a tile from a completed row. Pay the listed cost and check for any extra gold or money needed.',
    (s,p)=>plural(p.bonuses.length,'tile')+' held · '+total(p.bonuses)+' VP on those tiles',
    [['money','Pay row price'],['gold','Spend 4 gold'],['vp','8 VP tile']],
    'When the eight-point tile appears, save four gold as well as its price in pounds. Other tiles give lasting effects, extra cards or workers.',
    ['explorer','shearer'],'strategy'),
  vp:guide('Victory points','The highest total across all twelve categories wins. Some rewards score immediately on the board, others depend on your final position.',
    (s,p)=>plural(p.trips,'trip')+' completed · '+plural(Object.values(p.workers).filter(n=>n===5).length,'full worker row'),
    [['shearer','5 of one kind'],['vp','4 worker VP'],['money','£5 adds 1 VP']],
    'Keeping a full staff row and £5 at the end gives 5 points together. Compare the value of spending that £5 on a final building, market sheep or delivery.',
    ['builder','shepherd'],'score')
};

const aliases={
  ride:'rider',move:'rider',pawn:'rider',start:'rider',steps:'rider',route:'rider',pathfinder:'path',bird:'path',map:'path',permWool:'wool',permCert:'cert',
  water:'ship',boat:'ship',dock:'ship',sail:'ship',harbour:'port',upgrade:'port',store:'house',storehouse:'house',harbourmaster:'master',
  coins:'money',coin:'money',pounds:'money',goldcoin:'money',certificate:'cert',certs:'cert',cube:'cert',nugget:'gold',token:'exchange',tokens:'exchange',
  refill:'hand',draw:'hand',deck:'hand',discard:'hand',removed:'hand',cycle:'hand',card:'hand',flock:'sheep',market:'sheep',buy:'sheep',trade:'sheep',
  Wellington:'post',delivery:'post',deliver:'post',goal:'objective',build:'building',place:'building',clear:'hazard',rock:'hazard',flood:'hazard',
  foresightA:'foresight',foresightB:'foresight',tile:'bonus',invest:'bonus',marker:'foresight',actions:'aux',auxiliary:'aux',
  basic0:'aux',basic1:'aux',score:'vp',star:'vp',points:'vp',station:'disc'
};
const known=k=>Object.hasOwn(entries,k);
const cardKey=id=>Object.hasOwn(cards,id)?cards[id].type:null;
export function guideKey(spot){
  const [kind,id]=String(spot??'').split(':');
  if(['job','hire','worker','workers'].includes(kind))return ['shepherd','shearer','craftsman','sailor'].includes(id)?id:'all';
  if(kind==='supply'||kind==='play'||kind==='card'&&id)return cardKey(id)||'hand';
  if(kind==='reveal')return id==='wool'?'wool':'sheep';
  if(kind==='local')return guideKey(id);
  if(kind==='aux'&&id&&id!=='money'&&id!=='cycle')return known(id)?id:id==='sail'?'ship':'aux';
  if(known(kind))return kind;
  if(Object.hasOwn(aliases,kind))return aliases[kind];
  if(/^(rock|flood)\d+$/.test(kind))return 'hazard';
  if(/^(house|gold|cert|shearer|sailor|craftsman|shepherd)\d+$/.test(kind))return kind.replace(/\d+$/,'');
  if(/^p\d+$|^[1-9]0?[ab]$/.test(kind))return 'building';
  if(sockets.some(t=>t.id===kind))return 'disc';
  return cardKey(kind)||'all';
}
export function tokenHint(key){
  return entries[guideKey(key)]?.hint||'Explore pieces, actions and ways to score.';
}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const faces={building:'3a',hazard:'rock',path:'Kotare',sheep:'Merino',action:'Sheepdog',objective:'Objective2',
             shepherd:'shepherd',shearer:'shearer',craftsman:'craftsman',sailor:'sailor'};
const marks={aux:'exchange',money:'goldcoin',exchange:'exchange',hand:'card',wool:'bag',ship:'boat',post:'map',
             master:'people',port:'home',foresight:'eye',bonus:'sun',vp:'star'};
const shapes={disc:'pb-disc',house:'pb-house',cert:'pb-cube',gold:'pb-nugget'};
const fallback={rider:'A',money:'£',gold:'◆',cert:'■',vp:'★',exchange:'⇄',ship:'⚓',disc:'●',aux:'1×'};
const normalColour=value=>/^#[0-9a-f]{6}$/i.test(value)?value:'#c24c37';
const benefits={
  aux0:['money','Double cash earns £2.'],aux1:['hand','Double draw lets you draw two and discard two.'],
  aux2:['cert','Pay £2 for each temporary certificate.'],aux3:['ship','Pay £1 per sailing step.'],
  aux4:['path','Pay £1 per Pathfinder step.'],capacity:['cert','Raise the temporary limit from three to five.'],
  step:['rider','Ride one step farther on normal turns.'],wool1:['wool','Add one wool every sale.'],
  wool2:['wool','Add two wool every sale.'],cert1:['cert','Add one certificate every Wellington sale.'],
  cert2:['cert','Add one certificate every Wellington sale.'],hand1:['hand','Refill to one more card.'],
  hand2:['hand','Refill to one more card and score 3 VP.']
};
const hiring={
  shepherd:[null,'Take one exchange token.','Pay £4 to put a reward sheep on top of the deck.','Take one exchange token.','Visit the sheep market with all five shepherds.'],
  sailor:[null,'Gain one gold.','Discard a sheep for a certificate.',null,'Sail up to five steps.'],
  shearer:[null,null,'Take a Pathfinder step.','Take a Romney if available.','Take a reward sheep if available.'],
  craftsman:[null,null,'Build at £2 per craftsman.',null,'Build at £1 per craftsman.']
};
function art(key,photo,icon){
  const face=faces[key]||(cardKey(key)?key:null);
  const shape=shapes[key];
  const inside=key==='rider'?'<i class="pawn"></i>':shape?'<i class="'+shape+'"></i>':
      (face&&photo(face))||icon(marks[key]||'card')||fallback[key]||esc(entries[key]?.title[0]||key[0]);
  return '<span class="tg-art tg-'+key.replaceAll(' ','-')+'" aria-hidden="true">'+inside+'</span>';
}
function selection(raw,p){
  const [kind,id,position]=String(raw).split(':');
  if(kind==='disc'){
    const slot=sockets.find(x=>x.id===id);
    if(slot)return slot.label+' · '+(slot.dark?'Dark':'White')+' corners · '+
      (!p.discs.includes(id)?'Uncovered':slot.cost<0?'Gain £'+(-slot.cost):slot.cost?'Pay £'+slot.cost:'Free to uncover');
  }
  if(kind==='house'&&/^\d$/.test(id)){
    const links=storeBonuses.filter(([a,b])=>a===+id||b===+id);
    return 'Storehouse '+(+id+1)+' · '+links.map(([a,b,name])=>'Pair with '+((a===+id?b:a)+1)+' for '+name).join(' · ');
  }
  if(kind==='post'){
    const q=posts.find(t=>t.id===id);
    if(q)return [q.label,'£'+q.cost+' transport',q.vp+' VP',q.reward].filter(Boolean).join(' · ');
  }
  if(kind==='port'&&Object.hasOwn(harbours,id)){
    const h=harbours[id];
    return h.name+' · '+(h.medium?'Disc':'Storehouse')+' · '+(h.cost?'£'+h.cost:'Free')+' · '+h.description;
  }
  if(kind==='job'&&/^[0-4]$/.test(position))return 'Market row '+(+position+1)+' · £'+jobPrices[position]+' before any hiring surcharge';
  if(kind==='worker'&&/^[0-4]$/.test(position)){
    const reward=hiring[id]?.[position];
    return 'Station slot '+(+position+1)+' · '+(reward?'When hired, '+reward[0].toLowerCase()+reward.slice(1):'A full row of five is worth 4 VP.');
  }
  return '';
}

// Gallery and detail pages use the same physical pieces and portraits as
// station.js. The callbacks keep this read-only reference usable in Node too.
export function tokenGuide(raw,s,seat=0,photo=()=>'',icon=()=>''){
  const key=guideKey(raw),p=s?.players?.[seat];
  const render=id=>art(id,photo,icon);
  const shell=html=>'<div class="tg" style="--piece:'+normalColour(p?.color)+'">'+html+'</div>';
  const link=(id,name,cls)=>'<button type="button" class="'+cls+'" data-do="'+id+'">'+name+'</button>';
  if(key==='all')return shell(
    '<p class="tg-intro">Choose a piece to see what it does, where it moves and how it can earn points.</p>'+
    groups.map(([heading,ids])=>'<section class="tg-group"><h3>'+heading+'</h3><div>'+
      ids.map(id=>link('learn:'+id,render(id)+'<span>'+entries[id].title+'</span>','tg-card')).join('')+
    '</div></section>').join(''));
  let t=entries[key];
  const slot=p?selection(raw,p):'';
  const benefit=key==='disc'&&benefits[String(raw).split(':')[1]?.replace(/^(aux\d)[ab]$/,'$1')];
  if(Array.isArray(benefit)){
    const related=entries[benefit[0]];
    t={...t,steps:related.steps,why:related.why,plan:related.plan,chapter:related.chapter};
  }
  const steps=t.steps.map(([id,label],i)=>{
    const target=guideKey(id),body=render(id)+'<span>'+label+'</span>';
    const content=key===target||target==='all'?'<div class="tg-step">'+body+'</div>':
      '<button type="button" class="tg-step" title="Learn about '+esc(entries[target].title)+'" data-do="learn:'+target+'">'+body+'</button>';
    return (i?'<i class="tg-arrow" aria-hidden="true">'+(icon('next')||'→')+'</i>':'')+content;
  }).join('');
  const pathways=t.plan.map(id=>link('winning:'+id,render(({builder:'craftsman',explorer:'path'})[id]||id)+
       '<span>'+plans[id]+'</span>'+icon('next'),'tg-plan')).join('');
  return shell(
    '<section class="tg-lead">'+render(key)+'<div><h3>'+t.title+'</h3><p>'+t.hint+'</p></div></section>'+
    (slot?'<p class="tg-selected">'+esc(slot)+'</p>':'')+
    (Array.isArray(benefit)?link('learn:'+benefit[0],render(benefit[0])+benefit[1]+icon('next'),'tg-benefit'):'')+
    (p?'<div class="tg-now"><b>'+esc(p.name)+'</b><span>'+esc(t.live(s,p))+'</span></div>':'')+
    '<section class="tg-example"><h4>Example play</h4><div class="tg-steps">'+steps+'</div><p>'+t.why+'</p></section>'+
    '<section class="tg-ways"><h4>Paths to victory</h4><div>'+pathways+'</div></section>'+
    '<nav class="tg-foot" aria-label="Learn more">'+link('learn:all',icon('eye')+'All pieces','tg-link')+
      link('handbook:'+t.chapter,icon('book')+chapters[t.chapter],'tg-link')+'</nav>');
}
