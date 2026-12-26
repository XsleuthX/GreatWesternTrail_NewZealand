import {esc, icon, photo, neutral, tileOf} from './ui.js'
import {cards, jobPrices, spacesLeft} from './engine.js'
import {workerTypes} from './actions.js'

// Examples and public market comparisons never send moves or inspect hidden cards.
const contents = {
  turn: ['path','A turn'],
  stops: ['home','Buildings'],
  flock: ['card','Your flock'],
  sea: ['boat','Sailing'],
  wellington: ['certificate','Wellington'],
  strategy: ['map','Ways to win'],
  score: ['star','Scoring'],
  symbols: ['eye','Symbols']
}
const chapters = Object.keys(contents)
const link = (id, label) => `<button class="hb-link" data-do="handbook:${id}">${label}${icon('next')}</button>`
const note = (key,title,body) => `<div class="hb-row"><i>${icon(key)}</i><div><strong>${title}</strong><p>${body}</p></div></div>`
const tip = (body) => `<aside class="hb-note">${icon('sun')}<div>${body}</div></aside>`
const title = (heading,lead) => `<h3>${heading}</h3><p class="hb-lead">${lead}</p>`
const more = (heading,body) => `<details class="hb-more"><summary>${heading}</summary>${body}</details>`
const badge = (symbol,body) => `<span class="hb-badge">${icon(symbol)}${body}</span>`
const seq = (...items) => `<div class="hb-sequence">${items.map(([key,txt,label],i)=>`<div style="--hb-i:${i}">${photo(key)||icon(key)}<b>${txt}</b><small>${label}</small></div>`).join(icon('next'))}</div>`
const quiz = (question,answers,correct,why) => `<section class="hb-quiz" data-correct="${correct}">
  <h4>Quick check</h4><strong>${question}</strong><div>${answers.map((txt,i)=>`<button data-hb-answer="${i}">${txt}</button>`).join('')}</div>
  <p role="status"><b></b><span hidden>${why}</span></p></section>`
const demo = (name,labels,selected=0) => `<div class="hb-demo" data-hb-demo="${name}">
  <div class="hb-controls" role="group" aria-label="Compare examples">${labels.map((t,i)=>`<button data-hb-view="${i}" aria-pressed="${i===selected}">${t}</button>`).join('')}</div>
  <div class="hb-example" aria-live="polite" aria-atomic="true">${draw[name](selected)}</div></div>`
const caption=(headline,body)=>`<div class="hb-caption"><strong>${headline}</strong><p>${body}</p></div>`

// Miniatures use the same route and costs as the opening lesson. Re-selecting
// an example restarts its illustration. Motion is optional in handbook.css.
function sky(sea){
  return `<defs>
  <linearGradient id="hb-sky" x2="0" y2="1"><stop stop-color="#85c8d7"/><stop offset="1" stop-color="#fce5aa"/></linearGradient>
  <linearGradient id="hb-water" x2=".15" y2="1"><stop stop-color="#90d1c9"/><stop offset="1" stop-color="#459b9a"/></linearGradient>
  <g id="hb-tree"><ellipse cy="1" rx="12" ry="3" fill="#415734" opacity=".33"/><path d="M0 -18V1" stroke="#775743" stroke-width="4"/><path d="M0 -41Q-9 -33 -12 -16Q-14 -6 -1 -6Q15 -5 11 -18Q8 -30 0 -41" fill="#315f4d"/><path d="M0 -41Q-10 -31 -12 -16Q-10 -10 -4 -15L2 -25L5 -19Z" fill="#5b8b50"/></g>
  <g id="hb-cottage"><ellipse rx="39" ry="6" fill="#4c503f" opacity=".3"/><path d="M21 -24V-52H28V-24Z" fill="#975843"/>
  <path d="M-30 -25H31V0H-30Z" fill="#d9a567"/><path d="M-30 0V-27L-14 -45L1 -27V0Z" fill="#fff0c0"/><path d="M-36 -24L-15 -48H17L36 -24H-1L-15 -41L-30 -24Z" fill="#9e4535"/><path d="M-15 -48H16L32 -28H2Z" fill="#df7444"/>
  <path d="M-35 -24L-15 -48L3 -24H35" fill="none" stroke="#653c31" stroke-width="3"/><path d="M-21 0V-18H-9V0M-19 -26V-33H-12V-26M9 -10V-19H16V-10M20 -10V-19H27V-10" fill="#394d46"/></g>
  </defs>
  <path fill="url(#hb-sky)" d="M0 0H600V85H0Z"/>
  <circle fill="#ffedb2" cx="432" cy="26" r="19"/>
  <g fill="#fff8df" opacity=".84"><path d="M31 23Q50 13 62 16Q89 -6 112 15Q135 8 167 23ZM331 20Q345 11 363 13Q379 0 396 17L414 20Z"/></g>
  <path d="M0 55L50 38L85 56L158 19L174 26L201 10L243 39L266 28L341 58L390 34L472 55L516 25L600 57V95H0Z" fill="#759da1"/>
  <path d="M124 36L158 19L174 26L201 10L239 36L202 23L195 31L188 25L165 33L156 26Z" fill="#f7f1da"/>
  <path d="M0 39Q56 29 155 62Q286 28 375 60Q499 36 600 50V81H0Z" fill="#548974"/>
  ${sea?'':'<path d="M0 40Q115 68 168 62T344 58T600 33V160H0Z" fill="#a4bf69"/><path d="M0 66Q128 79 261 59T600 67V149H0Z" fill="#cfce79"/><path d="M0 94Q151 124 269 98T600 84V160H0Z" fill="#90b05c"/>'}`
}
const trees=triads=>triads.map(([x,y,r])=>`<use href="#hb-tree" transform="translate(${x} ${y}) scale(${r})"/>`).join('')
const mapLabel=(x,y,w,txt)=>`<g transform="translate(${x} ${y})"><rect x="${-w/2}" y="-16" width="${w}" height="29" rx="8" fill="#133c32" stroke="#ffe3a1" stroke-width="1.6"/><text fill="#fff5d4" text-anchor="middle" y="5" font-size="17" font-weight="700">${txt}</text></g>`
function road(rocks){
  const upper='M69 96Q173 50 291 63T531 96',lower='M69 96Q174 132 295 132T531 96'
  return `<svg class="hb-wide-art" viewBox="0 0 600 160" aria-hidden="true">${sky(false)}
    ${trees([[14,76,1.15],[27,82,.77],[124,45,.69],[382,51,.68],[409,52,.84],[583,84,1.2],[566,73,.8]])}
    ${[upper,lower].map(d=>`<path d="${d}" stroke="#b69060" stroke-width="19" fill="none"/><path d="${d}" stroke="#f3d49a" stroke-width="15" fill="none"/>`).join('')}
    <path d="${rocks?upper:lower}" class="hb-trace" pathLength="100" stroke="#935234" stroke-width="5" stroke-linecap="round" fill="none"/>
    ${trees([[33,137,1.2],[58,151,.92],[90,144,.7],[153,104,.82],[171,111,.62],[432,110,.77],[450,108,1],[525,157,.72],[544,160,1.15],[569,143,1.6],[589,157,.8]])}
    <g transform="translate(73 87)"><use href="#hb-cottage"/></g><g transform="translate(533 87)"><use href="#hb-cottage"/></g>
    <path d="M258 69L273 40L292 32L307 53L316 47L334 71Z" fill="#6f6b59"/>
    <path d="M258 69L273 40L292 32L286 51L297 57L280 68M298 69L316 47L311 68" fill="#9c9d8d"/>
    ${mapLabel(74,97,31,'A')}${mapLabel(534,97,31,'B')}${mapLabel(293,18,138,'Rockfall · £1')}
    <g class="${rocks?'hb-high':'hb-low'}"><ellipse rx="20" ry="6" fill="#382e22" opacity=".42"/><path d="M-12 -1V-7Q-13 -21 0 -21Q13 -21 12 -7V-1Z" stroke="#fff1be" stroke-width="2" fill="#bd462e"/><circle cy="-25" r="9" fill="#cf5735" stroke="#ffe6b2" stroke-width="2"/></g>
    </svg>` + (rocks?caption('Two steps · £1 to the bank','The rockfall costs a step and a fee on the way through. Stop at B to use its actions.'):
    caption('One step · No fee','Cross both empty plots for free. Only B costs a step. You can stop here even if you have steps left.'))
}
function ship(upgrade){
  return `<svg class="hb-wide-art" viewBox="0 0 600 160" aria-hidden="true">${sky(true)}
    <path fill="url(#hb-water)" d="M0 63H600V160H0Z"/>
    <path d="M9 91H50M460 131H528M270 71H340M532 146H580M93 138H145M212 127H270M364 145H413M132 76H189M183 145H224" stroke="#cae6d5" stroke-linecap="round" stroke-width="3"/>
    <g fill="#8d5f3f"><path d="M0 89H104V99H0Z"/><path d="M12 79H19V110H12ZM78 79H85V111H78Z" fill="#6d4934"/></g>
    <path d="M470 104Q470 78 518 69Q574 62 600 73V117Q486 128 470 104" fill="#f4d596" stroke="#eff9db" stroke-width="4"/>
    <path d="M479 98Q509 50 600 63V108Q511 116 479 98" fill="#99b05e"/>
    ${trees([[579,94,1.5],[591,106,.98],[506,85,.8]])}
    <path class="hb-trace" d="M108 100Q244 136 422 107" fill="none" stroke="#fcf5c9" stroke-width="4" pathLength="100"/>
    <g class="hb-voyage"><path d="M-41 -16H43L30 0H-29Z" fill="#8a4d33" stroke="#643e2c" stroke-width="2"/>
    <path d="M0 -16V-83" stroke="#6d4935" stroke-width="4"/><path d="M2 -82L25 -77L2 -71Z" fill="#cd4d31"/>
    <path d="M-4 -22H-42L-4 -73ZM4 -24Q25 -26 39 -24Q34 -54 4 -66Z" fill="#fff2cb" stroke="#be9156" stroke-width="1.5"/>
    <path d="M-48 6Q-35 0 -20 6T10 6T39 5" stroke-width="4" stroke="#d9f1df" fill="none"/></g>
    ${upgrade?'<g transform="translate(545 96)"><g class="hb-built"><use href="#hb-cottage"/></g></g>':''}
    ${mapLabel(59,54,77,'Dock')}${mapLabel(523,135,125,'Harbour A')}</svg>`+
    (upgrade?caption('Two steps · A new destination','Use the second step to place a storehouse at large harbour A. Foreign sheep 5 is now open to you at Wellington.'):
      caption('One step · Arrive offshore','The first step reaches A. If you stop here your ship stays, but the foreign post is still closed.'))
}

function sale(mode) {
  const wool=mode===1, certificate=mode===2
  const herd=['Merino','English Leicester','Merino']
  const value=wool?'wool':'breed'
  const income=cards.Merino[value]+cards['English Leicester'][value]+Number(certificate)
  const hand=herd.map((key,i)=>`<div class="hb-fleece${i===2?' hb-copy':''}" style="--hb-i:${i}">
    ${photo(key)}<b>${key}</b><span>${i===2?'Duplicate':cards[key][value]+' '+value}</span></div>`).join('')
  return `<div class="hb-sale">${hand}<div class="hb-money">${icon('goldcoin')}<strong>£${income}</strong><small>${certificate?'With 1 certificate':'Income'}</small></div></div>`+
    (wool?caption('3 wool + 2 wool = £5','Two shearers sell one of each. Keep £5 or pay £2 transport to an unused Local wool 5 for 2 VP. Check the disc cost too.'):
     certificate?caption('2 + 2 + 1 certificate = £5','You now qualify for Foreign sheep 5 if you opened large harbour A. This delivery earns 1 gold.'):
     caption('2 breed + 2 breed = £4','Sell one Merino and one English Leicester. The second Merino stays in hand. You can reach a sheep post numbered 4 or lower.'))
}
function pledge(committed){
  return seq(['Objective2','Objective 2',committed?'Get £4 now':'Keep in deck'],['home','Two buildings','Own both at scoring'],['rock','One rockfall','Clear it first'],['star','+3 VP',committed?'Or −3 if missed':'Or 0 if missed'])+
    (committed?caption('Play the card · Take the risk','When this card reaches your hand, you can play it for £4. Your promise stands even if you forfeit the immediate reward.'):
      caption('Keep the card · Stay flexible','Leave this card unplayed and you can still earn 3 VP at scoring. You earn no cash now and lose nothing if the plan falls through.'))
}
const strategies = [
  ['Shepherd','Flock breeder','shepherd','Hire a shepherd','F','Buy a Suffolk','Suffolk','6 breed · 7 VP',
   'When your hand has pairs, add a stronger breed. A Suffolk costs £10 with two shepherds or £4 with four. It also gives an exchange token.',
   'New cards usually enter the discard pile. Buy early so you can draw them before your next big delivery.'],
  ['Shearer','Wool merchant','shearer','Hire a shearer','E','Sell two breeds','certificate','Wool 5 · 2 VP',
   'Bring Merino and English Leicester to the shearing shed with two shearers. Earn £5 and pay £2 transport to Local wool 5. Pick a free white disc to keep £3 of that income.',
   'These two sheep go to your discard pile. Leave time to refill before Wellington.'],
  ['Builder','Trail builder','craftsman','Grow your crew','D','Build or upgrade','3a','3a · 3 VP',
   'Two craftsmen can build 3a for £4 at the workshop. With one craftsman, upgrade a building that required one craftsman to 3a for £2 instead. Use 3a to shear and invest on later trips.',
   'Only the replacement scores. If 3b is in play instead, it trades a pair for £3 and also offers an investment.'],
  ['Sailor','Overseas trader','sailor','Hire a sailor','boat','Upgrade at A','gold','Sheep 5 · 1 gold',
   'Two sailors can reach and upgrade A in one crew action. Use a certificate to reach 5 on a weak sale. Later, open harbour Y for Foreign sheep 13, worth 8 VP for £4 transport.',
   'Choose storehouses 9 and 10 on two separate upgrades for a permanent certificate. Budget for the breeding value as well as the transport fee.'],
  ['Explorer','Pathfinder','Kotare','Advance the track','rock','Collect hazards','star','16 steps · 15 VP',
   'Use the harbour office and Kōtare cards to advance. At step 11, choose an extra movement step for fast trips or immunity to trail fees on busy routes.',
   'Clear rockfalls for points and a Sheepdog if available. Consider a matching objective or the harbourmaster who scores hazards.']
]
function strategy(i){
  const [,name,key1,t1,key2,t2,key3,t3,plan,pivot]=strategies[i]
  return seq([key1,t1,'Start'],[key2,t2,'Follow up'],[key3,t3,'Payoff'])+
    caption(name,plan)+`<p class="hb-caution"><strong>Plan ahead.</strong> ${pivot}</p>`
}
const draw={road,ship,sale,pledge,strategy,delivery:i=>sale(i===1?2:0)}
function turn(s,p){
  return title('Ride, act, refill','Win by earning the most victory points (VP). Each trip to Wellington pays for a better flock, buildings and trade routes. Come back stronger on the next trip.')+
    `<div class="hb-phases">
      <div>${badge('path','A · Ride')}<p>Move forward <b>${p?'1 to '+p.steps+' steps':'at least one step, up to your limit'}</b>. Count buildings, hazards and Wellington. Pay fees even when passing.</p></div>
      <div>${badge('home','B · Act')}<p>At your own or a neutral building, use <b>each local action once</b> in any order, or trade all of them for one single auxiliary action.</p></div>
      <div>${badge('card','C · Refill')}<p>Choose <b>End turn</b>. Keep remaining cards and draw back to ${p?.limit??'your limit (initially four)'}. Nobody refills during the final turns.</p></div>
    </div>`+
    `<h4>Example · Two routes from A to B</h4>`+demo('road',['Pasture','Via a rockfall'])+
    tip('<b>First turn only.</b> Keep four cards. Release a white-corner disc onto Pathfinder 0 to uncover an ability. Start at any neutral building and go straight to its actions.')+
    note('home','How many actions?', 'There is no fixed total. At the hiring hall you may sell a pair and use both hire actions if you can afford them. You may also end early. '+link('stops','Compare stops'))+
    note('exchange','At a hazard or a rival’s building','You can take one single auxiliary action. Wellington has its own four steps. '+link('wellington','See delivery'))+
    more('Extra actions and exceptions',note('card','When to play cards','On your turn, play action and objective cards before moving or just before or after a phase B action. All four Wellington steps count as one action. Finish playing cards before refill. Each action card draws a replacement even if you skip its effect.')+
      note('next','An extra ride','Use your other actions here first. If you ride, move at least one step and stay within the printed limit. Take phase B again at your new stop. <b>No refill between stops.</b>')+
      note('goldcoin','Running short','Pay a rival’s fee to its owner and a hazard fee to the bank, in travel order. You pay only what you have.'))+
    quiz('You ride past C and D to stop at E. Where can you take local actions?',['At all three','At E only'],1,'Only the stopping place offers actions. All three count as steps.')
}
function stops(s){
  const tiles=[...'ABCDEFGH'].map(id=>[s?.buildings?.[id]?.tile||id,s?.buildings?.[id]?tileOf(s,id):id])
  const flipped=s?.flipped
  return title('Read the stops','At a neutral building or one you own, choose any available local actions. A choice between two options counts as one action. A printed auxiliary action can be used alongside the others.')+
    demoForStop()+
    `<h4>${s?'Your table':'Opening layout'} · ${flipped?'Side II':'Side I'}</h4><div class="hb-buildings">${tiles.map(([loc,k])=>`<div>${photo(k)}<div><strong>${esc(loc)} · ${neutral[k][0]}</strong><p>${neutral[k][1]}</p></div></div>`).join('')}</div>`+
    tip('When the fourth bonus row fills, the harbour office, exchange, shipyard and trading house flip. '+(flipped?'You are using these new actions now.':'The shipyard then offers two full crew sails.'))+
    more('Private buildings and risk actions',note('home','Choose an empty plot','At the workshop pay £2 per craftsman required. An upgrade uses only the difference between the new and old requirements. Reach the printed Pathfinder threshold before building on a restricted plot.')+
      note('gold','Why own a building?','Earn its printed VP and use its actions on future visits. A fee symbol makes rivals pay you when passing. Some plots offer a separate risk action that lets the owner discard a sheep for cash or gold.'))+
    quiz('At the shearing shed, can you sell wool and gain a certificate?', ['Yes, if unlocked','Choose just one'],0,'Use the shed’s own auxiliary slot and pay £2 for the certificate. The separate alternative would replace every local action.')
}
function demoForStop(){
  return `<div class="hb-demo">${seq(['Shropshire','Trade a pair','Gain £2'],['sailor','Hire once','Pay row price'],['shepherd','Hire again','Row price + £3'])}${caption('Hiring hall · Up to three local actions','Sell two identical sheep first to raise cash. Each hire is a separate action. A worker’s immediate reward is extra.')}</div>`
}
function flock(){
  return title('One sheep, two values','Breeding value sets your sheep income at Wellington. Wool sets your shearing income. Each breed counts once per sale, even with duplicates.')+
    demo('sale',['Sell sheep','Shear wool'])+
    note('people','Shepherds buy, shearers sell','At the sheep market, assign shepherds to purchases. A Corriedale costs £5 with one shepherd or £2 with two. At the shearing shed each shearer can shear a different breed or draw and discard a card.')+
    note('card','Build the deck you want to draw','New cards usually join your discard pile. When the deck runs out, shuffle the discard pile to draw again. Sold sheep can come back. A sheep’s printed VP counts no matter which pile it is in.')+
    note('exchange','A hand full of duplicates?','Spend one token. Choose to draw one or two cards, then discard that many. Alternatively, spend two tokens to remove a Shropshire from your hand for good and gain 1 gold.')+
    note('eye','Exchange before the reveal','The rules allow exchanges even off turn. Local games offer them on your turn. Online tables also allow exchanges during other turns. Finish pending card choices and discards first. Collecting income fixes the sale value. <small>Rulebook pp. 18, 20</small>')+
    tip('At wool value 5 or above, collect your income first. Delivery is optional. Skip it to save the fee and disc. The sheep you revealed still go to your discard pile.')+
    quiz('Two Merinos and one Southdown, no certificates. What is your Wellington income?', ['£4','£6','£7'],0,'Count one Merino (2) and one Southdown (2). The extra Merino stays in hand.')
}
function sea(){
  return title('Save a step to upgrade','A crew sailing action gives one step per sailor. Each water space costs one. An upgrade costs one last step at your destination, even if you are already there.')+
    demo('ship',['Sail 1 step','Sail + upgrade'])+
    note('home','Small harbours · Storehouse','Pay the fee for points and a card while supplies last. Some upgrades send your ship back to the dock.')+
    note('people','Medium harbours · Disc','Release a station disc to unlock a benefit. If a harbourmaster is available, you may give up a worker beyond your first of that type for a bonus and a scoring rule.')+
    note('boat','Large harbours · Storehouse','Open a foreign sheep or wool post for later deliveries. You still need the required sale value and transport fee.')+
    tip('Look for a matching pair of storehouses. For example, removing both 1 and 2 from your station adds one permanent wool. Removing 4 and 5 earns 4 VP.')+
    quiz('Your ship is already beside a harbour. How many steps for the upgrade?', ['None','One','Two'],1,'You spend just the upgrade step. Check the placement cost before sailing.')
}
function wellington(){
  return title('From flock to trading post','Every visit follows four steps. Compare the same flock with and without the temporary certificate from the tutorial.')+
    demo('delivery',['Keep certificate','Spend 1 certificate'],1)+
    tip('<b>One action, four steps.</b> Play action or objective cards before step 1 or after step 4, before refill. Want a Sheepdog’s certificate for this sale? Play it before choosing sheep or certificates. <small>Rulebook p. 17 · Appendix p. 4</small>')+
    note('goldcoin','1 · Collect sheep income','Reveal up to one sheep of each breed. Add permanent certificates and any temporary ones you spend. Collect this total in pounds. Discard only the sheep you revealed and keep the rest.')+
    note('certificate','2 · Deliver and release a disc','Sheep delivery is required. Choose an open sheep post at or below the sale total. Check both transport and the cost of releasing your station disc. The disc uncovers a benefit.')+
    note('people','3 · Pick a foresight A tile','Add a worker to the market or a hazard to the trail. This changes the choices available to everyone.')+
    note('star','4 · Pick a foresight B tile','Fill the next bonus market space, then return to the trailhead. Players can buy bonuses from completed rows. Filling the final space earns the 5 VP token.')+
    more('Disc corners and repeat deliveries',note('certificate','Match the corners on the spaces','A disc from a white-corner station space fits any post or medium harbour. A dark-corner source normally needs a dark destination. Once all white-corner sources are empty, a dark source can fill a white destination too.')+
    note('boat','No disc you can release?','For a required placement, if your station is empty or you cannot pay to release a disc, move one of your discs from a medium harbour instead. You give up its harbour points and cannot upgrade it again. If you have none there, place no disc. <small>Rulebook pp. 15, 20</small>')+
    note('bag','Each post usually takes one disc per player','Local sheep 0 and 21 and local wool 13 allow repeats. Sheep 0 gives £6 but costs 8 VP each time. Using both local sheep 1 and 3 costs 3 VP for the pair.'))+
    quiz('Your flock sells for £5 and you already had £10. Can you deliver to sheep 12?', ['Yes','No'],1,'The sale value limits your destination. Cash pays transport and upgrades.')
}
function readTable(s){
  const jobs=s?.jobs??{shepherd:[0,1,2],craftsman:[0],sailor:[0,1,2,3],shearer:[0,1]}
  const hires=workerTypes.map(key=>{
    const rows=jobs[key],price=rows.length?'£'+Math.min(...rows.map(i=>jobPrices[i])):'Sold out'
    return `<div>${photo(key)}<span>${key}</span><b>${price}</b></div>`
  }).join('')
  const breeds=[...new Set(s?.sheepMarket??['Suffolk','Lincoln'])]
  const leading=value=>breeds.reduce((best,id)=>!best||cards[id][value]>cards[best][value]?id:best,null)
  const picks=[...new Set([leading('breed'),leading('wool')])].filter(Boolean)
  const flock=picks.map(id=>{
    const {name,breed,wool,vp}=cards[id]
    return `<div>${photo(id)}<span><b>${esc(name)} · ${vp} VP</b>${breed} breed · ${wool} wool</span></div>`
  }).join('')
  const pivot=!picks.length?'No sheep for sale. Check for a Romney reward or use a shepherd to reveal more sheep if the stack has cards.':
    breeds.includes('Suffolk')?'Two shepherds let you buy Suffolk for £10. Short on cash? Two shearers can earn £5 from Merino and English Leicester instead.':
    breeds.includes('Ryeland')?'No Suffolk? A Ryeland alone reaches wool 5 with one shearer. Buy it for £9 with one shepherd or £3 with three.':
    'No Suffolk? Choose a new breed for Wellington, or use two shearers to earn £5 from Merino and English Leicester.'
  const five=s?.privateSet?.includes('5b')?'5b':'5a'
  const yard=s?.flipped?'G2':'G'
  const combo=five==='5b'?'Use those sails to place storehouses. At your own 5b, collect £1 per storehouse you placed, then ride up to two steps.':
    'Need another voyage? At your own 5a, sail with your crew, then ride up to two steps.'
  // Only unfilled rows count. Earlier gaps are investments already taken.
  const gaps=s?spacesLeft(s):null
  const pace=!s?'Watch the last bonus row':!gaps?'The bonus market is full':
    gaps===1?'One more Wellington visit claims 5 VP':gaps+' bonus spaces left across the table'
  const advice=gaps===0?'The 5 VP token is claimed. Count points already earned, including sheep still in the discard pile.':
    'Each visit to Wellington fills one space. Before racing for the 5 VP token, check your delivery. A forced sheep 0 costs 8 VP.'
  return `<section class="hb-table"><h4>Read this table · ${s?'Current markets':'Example markets'}</h4>
    <div class="hb-hires">${hires}</div>
    <p>Lowest base price for each job. The hiring hall’s second hire costs £3 extra.</p>
    ${flock?`<div class="hb-picks">${flock}</div><p>Market leaders for breeding and wool. ${pivot}</p>`:`<p>${pivot}</p>`}
    <div class="hb-combo"><div>${photo(yard)}${photo(five)}</div>
      <div><strong>Shipyard ${s?.flipped?'II':'I'} + building ${five}</strong>
      <p>${s?.flipped?'The shipyard offers two crew sails.':'The shipyard offers a crew sail and a separate one-step sail.'} ${combo} You act again without refilling.</p></div></div>
    ${note('star',pace,advice)}</section>`
}
function routesToWin(s){
  return title('Choose a way to win','Pick a starting strength. Add a second way to score that uses the same workers or cards. Reconsider when a rival buys the sheep or hires the worker you wanted.')+
    demo('strategy',strategies.map(x=>x[0]))+
    readTable(s)+
    more('Strategy ideas from BoardGameGeek players',
      `<p>Players debate <a href="https://boardgamegeek.com/thread/3349235/very-heavily-skewed-towards-sheep-cards-and-sheari" target="_blank" rel="noopener noreferrer">sheep, shearing and sailing</a>. Before opening a foreign post, check how often your flock could actually reach it.</p>
      <p>In a <a href="https://boardgamegeek.com/thread/3497781/2p-variant-speed-and-interactivity" target="_blank" rel="noopener noreferrer">discussion of two-player pace</a>, some players report taking just two or three stops per lap. Try skipping one stop when your next delivery is ready.</p>`)
}
function scoring(s){
  const mark=s?.marker??0
  return title('What earns points?','The last bonus row sets the finish. Whoever fills it earns the 5 VP token. Everyone else gets one last turn. The highest total wins, and ties are shared.')+
    `<div class="hb-clock"><strong>${s?mark+' of 7 rows complete':'The seven bonus rows'}</strong><div>${Array.from({length:7},(_,i)=>`<span class="${i<mark?'hb-done':''}">${i+1}${i===6?' · 5 VP':''}</span>`).join('')}</div></div>`+
    `<h4>Try an objective</h4>`+demo('pledge',['Leave unplayed','Commit for £4'])+
    tip('One resource cannot fulfil two objective tasks. Two objectives each needing a rockfall require two cleared rockfalls. The game finds your best scoring combination. Regular objectives are worth ±3 VP when committed, bonus objectives ±4.')+
    `<h4>Final scoring checklist</h4>`+
    note('goldcoin','Pounds and upgrades','1 VP per full £5 left. The hand upgrade marked 3 VP scores once. Each worker type with five workers earns 4 VP. Storehouse pairs 2 + 3 and 4 + 5 earn 2 and 4 VP respectively.')+
    note('home','Buildings, cards and tiles','Add the VP on your current buildings, sheep and bonus cards, cleared hazards and bonus tiles. Count your objectives separately.')+
    note('boat','Trading posts and harbours','Count printed scores and post penalties. Harbour pairs AJ + U and U + K add 4 VP each. Apply each harbourmaster’s scoring rule.')+
    note('map','Pathfinder','Score only your highest reached threshold.')+
    `<div class="hb-ladder">${[[5,3],[9,7],[12,10],[14,13],[16,15]].map(([n,v])=>`<div><span>Step ${n}</span><b>${v} VP</b></div>`).join('')}</div>`+
    quiz('You end on Pathfinder 12. How many points does that track earn?', ['7 VP','10 VP','20 VP'],1,'Use the 12-step threshold by itself. Earlier rewards are not added to it.')
}
function symbols(s){
  const n=s?.players?.length
  return title('Read the symbols','These are the marks you see at the table. Your station records your workers, abilities and delivery history.')+
    `<div class="hb-dictionary">${[
      ['goldcoin','Pounds','Pay for workers, sheep, construction, fees and investments. Every £5 left earns 1 VP.'],
      ['gold','Gold','Store up to five. Spend 3 to 5 on bonus cards. Certain investments also need gold.'],
      ['certificate','Certificate','Add 1 to sheep income per certificate. Spent temporary ones are lost. Permanent ones return every sale.'],
      ['exchange','Exchange','Spend one token to draw and discard up to two cards. Two can remove a Shropshire.'],
      ['path','Steps','Your maximum ride this turn. Each occupied stop costs one. Empty plots cost nothing.'],
      ['map','Pathfinder','Unlock special building plots and score VP. '+(n?'Reach '+(n===3?4:6):'Reach 4 with three players or 6 otherwise')+' to raise your step limit.'],
      ['star','Victory points','The highest total wins. A pound of income is different from a victory point.'],
      ['boat','Ship','Switch to the sea view. Movement stays separate from the rider’s journey.'],
      ['follow','Follow','Return the camera to the active piece. Drag the map to look around. Scroll or pinch to zoom.'],
      ['card','Cards','Open a card to see its values and available actions. Check Markets for cards you can buy.']
    ].map(t=>note(...t)).join('')}</div>`+
    `<h4>Single auxiliary actions</h4><div class="hb-aux">${[['goldcoin','Gain £1'],['card','Draw 1, discard 1'],['certificate','£2 for 1'],['boat','£1 for 1 step'],['map','£1 for 1 step']].map(t=>badge(...t)).join('')}</div>`+
    tip('Cash and draw start open. Release discs to unlock or strengthen the other actions. A double action needs both a double unlock and a stop that allows it. Double the cost and effect.')
}
const pages={turn,stops,flock,sea,wellington,strategy:routesToWin,score:scoring,symbols}
export function handbook(chapter='turn',s=null,seat=0) {
  if(!chapters.includes(chapter))chapter='turn'
  const at=chapters.indexOf(chapter),next=chapters[(at+1)%chapters.length]
  const p=s?.players?.[seat]
  return `<div class="hb-book" data-chapter="${chapter}">
    <nav class="hb-nav" aria-label="Handbook chapters"><h4>Contents</h4>
      ${chapters.map(id=>`<button data-do="handbook:${id}" ${id===chapter?'aria-current="page"':''}>${icon(contents[id][0])}${contents[id][1]}</button>`).join('')}
    </nav>
    <article class="hb-paper">
      <div class="hb-folio">Chapter 0${at+1} <i></i> 0${at+1} / 08</div>
      ${pages[chapter](s,p)}
      <div class="hb-bottom">${at?`<button data-do="handbook:${chapters[at-1]}">${icon('back')} Previous</button>`:''}
        ${link(next,(at===chapters.length-1?'Back to ':'Next · ')+contents[next][1])}</div>
    </article></div>`
}
export function onBookClick(target) {
  const button=target.closest?.('[data-hb-view],[data-hb-answer]')
  if(!button)return false
  const example=button.closest('.hb-demo')
  if(example){
    for(const el of example.querySelectorAll('[data-hb-view]'))el.setAttribute('aria-pressed',String(el===button))
    example.querySelector('.hb-example').innerHTML=draw[example.dataset.hbDemo](Number(button.dataset.hbView))
  }else{
    const box=button.closest('.hb-quiz')
    const correct=button.dataset.hbAnswer===box.dataset.correct
    for(const el of box.querySelectorAll('[data-hb-answer]'))el.classList.remove('hb-right','hb-wrong')
    button.classList.add(correct?'hb-right':'hb-wrong')
    box.querySelector('p b').textContent=correct?'Correct. ':'Try again. '
    box.querySelector('p span').hidden=false
  }
  return true
}
