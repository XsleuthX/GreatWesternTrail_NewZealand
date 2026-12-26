// The reference tiles are catalogued by printed ID. Colours identify owners.
import { boardTrace } from './board.js'

export const workerTypes=['shepherd','craftsman','sailor','shearer']
const stats=[
  [1,1,1],[1,1,1], [1,1],[1,1], [2,3],[2,3,1], [2,3,1],[2,3],
  [3,4],[3,4,1], [4,5,2],[4,5], [5,6],[5,6], [7,9,1],[6,8,2],
  [9,13],[8,12,1], [10,15],[10,15]
]
export const privateTiles=Object.fromEntries(stats.map(([crafts,vp,fee=0],i)=>
  [String(Math.floor(i/2)+1)+(i%2?'b':'a'),{crafts,vp,fee}]))
const grass=new Set(['p01','p03','p06','p07','p10','p12','p13','p14','p18','p20'])
const risk={p01:'gold',p05:'cash',p08:'gold',p09:'one',p12:'cash',p17:'cash',p18:'gold'}
const names={money:'Gain pounds',cycle:'Draw and discard',cert:'Gain certificates',sail:'Move your ship',path:'Advance on Pathfinder'}
export const designActions={
  '1a':'£2 per pasture building, auxiliary','1b':'Certificate per pasture building, auxiliary',
  '2a':'Single or double auxiliary, ride 1','2b':'Single auxiliary, ride 2',
  '3a':'Shear two breeds, invest','3b':'Trade a pair for £3, invest',
  '4a':'Hire at £2 off, cycle two cards','4b':'£2 per shepherd, cycle three cards',
  '5a':'Sail, ride 2','5b':'£1 per storehouse, ride 2',
  '6a':'£7 and two Pathfinder steps per hazard pair','6b':'Trade a sheep for £5 and gold, Pathfinder +3',
  '7a':'Shear three breeds, sail 3','7b':'£6 and a Romney',
  '8a':'£7, ride 3','8b':'Exchange token, £5, ride 3',
  '9a':'Hire at £3 off, invest, clear a hazard','9b':'Auxiliary, certificates, Pathfinder +4',
  '10a':'£7, deliver wool to post 13','10b':'Sail 3, remote storehouse within 7 steps'
}
const unique=arr=>[...new Set(arr)]
const pass=(label='Pass')=>({id:'skip',label,run:()=>{}})
const count=(n,noun)=>n+' '+noun+(n===1?'':'s')
const sheep=(p,c)=>unique(p.hand.filter(k=>c.cards[k]?.breed>0))
const discard=(p,id)=>p.discard.push(p.hand.splice(p.hand.indexOf(id),1)[0])

// The appendix supplies effects and VP. The number of copies of each face is
// not specified, so the scenario keeps the mix in one replaceable table.
const bonuses=[
  ['cert','Permanent certificate',2,3], ['wool','Permanent wool and one exchange',2,3],
  ['remove','Clear a hazard for £3',2,3], ['dog','Sheepdog and two gold',2,3],
  ['bird','Kōtare, one gold and two Pathfinder steps',0,3],
  ['tokens','Three exchanges and one gold',0,3], ['token','One exchange',4,3],
  ['points','Spend four gold for 8 VP',8,3], ['ferry','Ferry and two gold',2,3],
  ['romney','Replace a starter sheep and gain one gold',0,3],
  ['joker','Joker worker for one gold',0,4]
]
export const createBonusBag=()=>bonuses.flatMap(([type,name,vp,copies])=>
  Array.from({length:copies},()=>({type,name,vp})))

function auxOptions(s,p,e,c) {
  const list=[]
  Object.keys(names).forEach((type,i)=>{
    for (let n=Math.min(p.aux[i],e.n);n>=1;n--) {
      const cost=n*[0,0,2,1,1][i]
      if (p.money<cost || type==='cert' && p.cert>=p.certLimit) continue
      if (type==='cycle' && p.deck.length+p.discard.length<n) continue
      const label=['Gain £'+n,'Draw and discard '+n,'Gain '+count(Math.min(n,p.certLimit-p.cert),'certificate'),'Sail '+count(n,'step'),'Advance '+n+' on Pathfinder'][i]
      list.push({id:'aux:'+type+':'+n,label,cost,detail:(n===1?'Single':'Double')+(cost?' · Pay £'+cost:''),
        run:()=>{
          p.money-=cost
          c.push({type,n,prompt:names[type]})
        }})
    }
  })
  return list
}

// Each independent tile divider has one slot. Alternatives on either side
// of a slash share a slot. A submenu is reversible until the first commitment.
export function localChoices(s,p,c) {
  const result=[],b=s.buildings[p.pos],id=b?.tile
  const add=(key,label,detail,action,slot=key)=>{
    if (s.used.includes(slot)) return
    if (typeof action!=='function') {
      const entries=actionChoices(s,p,action,c)??c.portOptions(action).filter(o=>o.id!=='port:skip')
      if (entries && !entries.some(o=>o.id!=='skip')) return
      if (action.type==='objective' && !s.objectiveDisplay.length && !s.objectiveDeck.length) return
    }
    result.push({id:'local:'+key,slot,label,detail,group:'Building '+id,run:()=>{
      if (typeof action!=='function') c.push({prompt:label,...action,slot})
      else {
        s.used.push(slot)
        action()
      }
    }})
  }
  const hire=(mod=0)=>add('hire'+(mod||''),'Hire a worker',mod>0?'Pay £'+mod+' extra':mod<0?'Save £'+(-mod):'Pay the row price',{type:'hire',mod})
  const invest=(mod=0)=>add('invest'+(mod||''),'Invest in a bonus',mod?'Pay £'+mod+' extra':'Choose an unlocked tile',{type:'invest',mod})
  const path=(n,slot)=>add('path','Advance '+n+' on Pathfinder','Unlock new plots and bonuses',()=>c.path(n),slot)
  const objective=(slot)=>add('objective','Gain an objective','Choose a card or take the top card',{type:'objective'},slot)
  const aux=(n,slot)=>add('aux','Use an auxiliary action',n===2?'Single or double':'Single only',{type:'aux',n},slot)
  const sail=(n=p.workers.sailor,key='sail')=>add(key,'Sail up to '+count(n,'step'),'Move or upgrade a harbour',{type:'sail',n})
  const wool=(n,cycle=false)=>add('wool','Shear up to '+n+' sheep','Different breeds'+(cycle?' · Spare shearers can cycle cards':''),{type:'wool',n,cycle})
  const hazard=(cost=0)=>add('hazard','Clear a hazard',cost?'Pay £'+cost:'Free',{type:'hazard',cost})
  const move=n=>add('ride','Ride up to '+count(n,'step'),'Leave now and use the new stop',{type:'ride',n})
  const cash=n=>{if(n) add('money','Gain £'+n,'Collect from the bank',()=>{p.money+=n})}
  const pair=n=>add('pair','Discard a matching pair','Gain £'+n,{type:'trade',mode:'pair',money:n})
  const sell=(card,money)=>{
    if (p.hand.includes(card)) add('discard','Discard '+card,'Gain £'+money,()=>{discard(p,card);p.money+=money})
  }
  const pasture=Object.entries(s.buildings).filter(([key,v])=>v.owner===p.id && grass.has(key)).length
  if (b && (b.owner<0 || b.owner===p.id)) {
    const face=s.flipped && ['B','C','G','H'].includes(id)?id+'2':id
    switch (face) {
      case 'A': pair(2);hire();hire(3);break
      case 'B': path(2,'choice');objective('choice');sail();break
      case 'B2': aux(1,'choice');objective('choice');path(2);break
      case 'C': add('gold','Gain 1 gold','Store up to five',()=>c.gold(1));aux(2);invest();break
      case 'C2': aux(2);invest();invest(3);break
      case 'D': sell('English Leicester',2);add('build','Build or upgrade','£2 per craftsman',{type:'build',rate:2});break
      case 'E': wool(p.workers.shearer,true);aux(1);break
      case 'F': sell('Southdown',3);add('market','Buy sheep',count(p.workers.shepherd,'shepherd')+' available',{type:'market',n:p.workers.shepherd});break
      case 'G': sail();sail(1,'sail1');aux(1);break
      case 'G2': sail();sail(p.workers.sailor,'sail2');break
      case 'H': wool(1);invest();hazard(5);break
      case 'H2': aux(2,'choice');objective('choice');hazard(5);break
      case '1a': cash(2*pasture);aux(1);break
      case '1b': {
        const max=Math.min(pasture,p.certLimit-p.cert)
        for(let n=max;n>=1;n--)
          add(n===max?'cert':'cert'+n,'Gain '+count(n,'certificate'),'One per pasture building, up to your limit',()=>c.cert(n),'cert')
        aux(1)
        break
      }
      case '2a': aux(2);move(1);break
      case '2b': aux(1);move(2);break
      case '3a': wool(2);invest();break
      case '3b': pair(3);invest();break
      case '4a': hire(-2);add('cycle','Draw and discard','Up to two cards',{type:'cycleChoice',n:2});break
      case '4b': cash(2*p.workers.shepherd);add('cycle','Draw and discard','Up to three cards',{type:'cycleChoice',n:3});break
      case '5a': sail();move(2);break
      case '5b': cash(p.houses);move(2);break
      case '6a': {
        const n=Math.floor(p.hazards.length/2)
        if (n) add('hazards','Gain £'+7*n+' and advance '+2*n+' on Pathfinder','For '+n+' hazard pairs',()=>{p.money+=7*n;c.path(2*n)})
        break
      }
      case '6b': add('discard','Discard one sheep','Gain £5 and 1 gold',{type:'trade',money:5,gold:1});path(3);break
      case '7a': wool(3);sail(3);break
      case '7b': cash(6);if (s.supply.Romney) add('romney','Take a Romney','Add a sheep to your flock',()=>c.supply('Romney'));break
      case '8a': cash(7);move(3);break
      case '8b': add('exchange','Gain an exchange token','Draw and discard later',()=>p.exchange++);cash(5);move(3);break
      case '9a': hire(-3);invest();hazard();break
      case '9b':
        aux(2)
        for(let n=Math.min(2,p.certLimit-p.cert);n>=1;n--)
          add(n===2?'cert':'cert1','Gain '+count(n,'certificate'),'Up to your limit',()=>c.cert(n),'cert')
        path(4)
        break
      case '10a': cash(7);if(p.money>=7) add('post13','Deliver to wool post 13','Pay £7 and take a Romney',{type:'post13'});break
      case '10b': sail(3);add('remote','Place a distant storehouse','Up to 7 steps including placement',{type:'remote',n:7});break
    }
    if (risk[p.pos]) {
      const reward=risk[p.pos]
      add('risk','Risk · Discard one sheep',reward==='gold'?'Gain 1 gold':reward==='cash'?'Gain £2':'Gain £1',
        {type:'trade',money:reward==='cash'?2:reward==='one'?1:0,gold:reward==='gold'?1:0})
    }
  }
  if (!s.used.length) result.push({id:'auxiliary',label:'Use one auxiliary action',
    detail:result.length?'Forfeit all local actions':'Choose an unlocked action',group:'Alternative',
    run:()=>c.push({type:'aux',n:1,slot:'alternative',prompt:'Use one auxiliary action'})})
  return result
}

function hireWorker(s,p,type,c) {
  const n=++p.workers[type]
  c.log(p.name+' hired a '+type+'.')
  const bonus=(effect,prompt)=>c.push({...effect,prompt,optional:true})
  const benefit=(effect,label)=>bonus({type:'workerBenefit',effect,label},'Use your new '+type+'’s immediate action?')
  if (type==='shepherd') {
    if (n===2 || n===4) benefit('exchange','Take an exchange token')
    if (n===3) bonus({type:'specialSheep',cost:4},'Pay £4 for a sheep on top of your deck')
    if (n===5) bonus({type:'market',n:p.workers.shepherd},'Use the sheep market')
  } else if (type==='craftsman') {
    if (n===3 || n===5) bonus({type:'build',rate:n===3?2:1},'Build once · £'+(n===3?2:1)+' per craftsman')
  } else if (type==='sailor') {
    if (n===2) benefit('gold','Gain 1 gold')
    if (n===3) bonus({type:'trade',cert:1},'Discard one sheep for a certificate')
    if (n===5) bonus({type:'sail',n:5},'Sail up to five steps')
  } else {
    if (n===3) benefit('path','Advance on Pathfinder')
    if (n===4) bonus({type:'takeRomney'},'Take a Romney')
    if (n===5) bonus({type:'specialSheep',cost:0},'Choose your shearer reward')
  }
}
function hires(s,p,e,c) {
  const list=[]
  for (const type of workerTypes) {
    if (p.workers[type]===5) continue
    for (const row of [...s.jobs[type]].reverse()) {
      const cost=c.jobPrices[row]+e.mod
      if (cost>p.money) continue
      list.push({id:'hire:'+type+':'+row,label:'Hire '+type,cost,
        detail:'£'+cost+' · Market row '+(row+1)+' · Worker '+(p.workers[type]+1)+' of 5',
        run:()=>{
          p.money-=cost
          s.jobs[type].splice(s.jobs[type].indexOf(row),1)
          hireWorker(s,p,type,c)
        }})
    }
  }
  return list
}

function builds(s,p,e,c) {
  const result=[]
  for (const tile of p.available) {
    if (e.tile && e.tile!==tile) continue
    const def=privateTiles[tile],places=[]
    for (const site of Object.keys(boardTrace.land).filter(k=>k[0]==='p')) {
      const old=s.buildings[site]
      if (old && old.owner!==p.id) continue
      if ((boardTrace.pathfinderMinimum[site]||0)>p.pathfinder) continue
      const diff=def.crafts-(old?.crafts||0)
      if (e.special?(!old || diff!==1):(diff<=0 || diff>p.workers.craftsman)) continue
      const cost=e.special?0:diff*e.rate
      if (cost>p.money) continue
      const extraGold=old?0:([ 'p03','p14' ].includes(site)?1:['p04','p12'].includes(site)?2:0)
      const detail=['£'+cost,extraGold?'+'+extraGold+' gold':'',grass.has(site)?'Lush grass':'',risk[site]?'Risk action':''].filter(Boolean).join(' · ')
      places.push({id:'place:'+site,label:(old?'Upgrade '+old.tile:'Build '+tile)+' at '+site,
        target:site,cost,vp:def.vp-(old?.vp||0),detail,run:()=>{
          p.money-=cost
          c.gold(extraGold)
          s.buildings[site]={tile,owner:p.id,...def}
          p.available.splice(p.available.indexOf(tile),1)
          if (site===p.pos && s.used.length) s.closed=true
          c.log(p.name+' built '+tile+' at '+site+' for £'+cost+'.')
        }})
    }
    if (e.tile) result.push(...places)
    else if (places.length) result.push({id:'build:'+tile,label:'Building '+tile,
      detail:def.crafts+' crafts · '+def.vp+' VP'+(def.fee?' · £'+def.fee+' fee':'')+' · '+designActions[tile],
      vp:def.vp,cost:Math.min(...places.map(a=>a.cost)),run:()=>{
        const {slot,...base}=e
        c.push({...base,tile,prompt:'Place '+tile+' on the trail'})
      }})
  }
  if (e.tile) result.push({id:'build:back',label:'Choose a different building',run:()=>{
    const {tile,...base}=e
    c.push({...base,prompt:'Choose a building'})
  }})
  return result
}

function marketOptions(s,p,e,c) {
  const list=[],special=e.type==='specialSheep'
  const offer=(ids,needed,cost)=>{
    if (cost>p.money || (!special&&needed>e.n)) return
    const supply=s.sheepMarket.slice()
    for (const id of ids) {
      if (!supply.includes(id)) return
      supply.splice(supply.indexOf(id),1)
    }
    list.push({id:'buy:'+ids.join('+')+':'+needed,label:ids.join(' + '),card:ids[0],cost,
      vp:ids.reduce((a,id)=>a+c.cards[id].vp,0),
      detail:'£'+cost+(special?' · Worker bonus':' · '+count(needed,'shepherd'))+(ids.includes('Suffolk')?' · +1 exchange':''),
      run:()=>{
        p.money-=cost
        for(const id of ids) {
          s.sheepMarket.splice(s.sheepMarket.indexOf(id),1)
          if (special && cost) p.deck.push(id)
          else c.gain(id)
          if (id==='Suffolk') p.exchange++
        }
        c.log(p.name+' took '+ids.join(' and ')+' from the sheep market.')
        if (!special && needed<e.n) c.push({type:'market',n:e.n-needed,prompt:'Use remaining shepherds or finish'})
      }})
  }
  for (const id of unique(s.sheepMarket)) {
    if (special) {
      if (['Hampshire','Ryeland'].includes(id)) offer([id],0,e.cost)
      continue
    }
    if (id==='Dorset Horn') {offer([id],2,1);offer([id],1,3)}
    else if (id==='Lincoln'||id==='Corriedale') {offer([id],2,2);offer([id],1,5)}
    else if (id==='Suffolk') {offer([id],4,4);offer([id],2,10)}
    else {offer([id],3,3);offer([id],1,9)}
  }
  if (!special || !e.cost) for (const ids of [['Lincoln','Lincoln'],['Corriedale','Corriedale'],['Lincoln','Corriedale']])
    offer(ids,special?0:3,special?0:3)
  if (!special && s.sheepStack.length) list.push({
    id:'market:more',label:'Reveal more sheep',detail:'Use one shepherd · Add up to two market cards',
    run:()=>{
      for(let i=0;i<2&&s.sheepStack.length;i++) s.sheepMarket.push(s.sheepStack.pop())
      if (e.n>1) c.push({type:'market',n:e.n-1,prompt:'Choose sheep · '+count(e.n-1,'shepherd')+' left'})
    }})
  if (e.slot===undefined) list.push(pass('Finish shopping'))
  return list
}
function takeHazard(s,p,key,c) {
  const tile=s.hazards[key]
  p.hazards.push(tile)
  delete s.hazards[key]
  c.supply(tile.type==='rock'?'Sheepdog':'Ferry')
  c.log(p.name+' cleared '+key+' · '+tile.vp+' VP.')
}
function hazards(s,p,e,c) {
  if (e.cost>p.money) return []
  return Object.entries(s.hazards).map(([key,tile])=>({id:'clear:'+key,target:key,
    label:(tile.type==='rock'?'Rockfall ':'Flood ')+key.at(-1),vp:tile.vp,cost:e.cost,
    detail:'£'+e.cost+' · '+tile.vp+' VP · '+(tile.type==='rock'?'Sheepdog':'Ferry'),
    run:()=>{p.money-=e.cost;takeHazard(s,p,key,c)}}))
}
function investments(s,p,e,c) {
  const list=[]
  s.bonusMarket.forEach((row,i)=>row.forEach((tile,j)=>{
    if (!tile || i>=s.marker) return
    const {type,name,vp}=tile
    const cost=c.bonusPrices[i]+e.mod+(type==='remove'?3:0)
    const gold=type==='points'?4:type==='joker'?1:0
    if (cost>p.money || gold>p.gold) return
    const options=type==='romney'?unique(p.hand.filter(id=>['English Leicester','Southdown','Merino'].includes(id))):
      type==='joker'?workerTypes.filter(w=>p.workers[w]<5):
      type==='remove'?Object.keys(s.hazards):['']
    for (const choice of options) list.push({
      id:'invest:'+i+':'+j+':'+choice,label:name+(choice?' · '+choice:''),cost,vp,
      detail:'£'+cost+(gold?' + '+gold+' gold':'')+' · '+vp+' VP',run:()=>{
        p.money-=cost
        p.gold-=gold
        p.bonuses.push(tile)
        row[j]=null
        switch (type) {
          case 'cert': p.permCert++;break
          case 'wool': p.permWool++;p.exchange++;break
          case 'remove': takeHazard(s,p,choice,c);break
          case 'dog': c.supply('Sheepdog');c.gold(2);break
          case 'bird': c.supply('Kotare');c.gold(1);c.path(2);break
          case 'tokens': p.exchange+=3;c.gold(1);break
          case 'token': p.exchange++;break
          case 'ferry': c.supply('Ferry');c.gold(2);break
          case 'romney': p.hand.splice(p.hand.indexOf(choice),1);c.supply('Romney');c.gold(1);break
          case 'joker': hireWorker(s,p,choice,c);break
        }
        c.log(p.name+' invested in '+name+'.')
      }})
  }))
  return list
}
function trades(s,p,e,c) {
  const n=e.mode==='pair'?2:1
  return sheep(p,c).filter(id=>p.hand.filter(v=>v===id).length>=n).map(id=>({
    id:'trade:'+id,label:'Discard '+n+' × '+c.cards[id].name,card:id,
    detail:[e.money?'£'+e.money:'',e.gold?'1 gold':'',e.cert?'1 certificate':''].filter(Boolean).join(' · '),
    run:()=>{
      for(let i=0;i<n;i++) discard(p,id)
      p.money+=e.money||0
      c.gold(e.gold||0)
      c.cert(e.cert||0)
    }}))
}
function play(s,p,e,c) {
  const id=e.card, list=[]
  const option=(key,label,action)=>list.push({id:'card:'+key,label,run:()=>{
    // The replacement card is drawn only once the chosen effect has resolved.
    discard(p,id)
    c.push({type:'draw',n:1})
    action()
  }})
  const money=n=>option('money','Gain £'+n,()=>p.money+=n)
  switch (id) {
    case 'Sheepdog': option('cert','Gain a certificate',()=>c.cert(1));break
    case 'Ferry': money(2);break
    case 'Kotare': option('path','Advance on Pathfinder',()=>c.path(1));break
    case 'Bonus1': money(p.objectives.length);break
    case 'Bonus2': option('path','Gain £1 and advance on Pathfinder',()=>{p.money++;c.path(1)});break
    case 'Bonus4': money(1);option('top','New cards go on top of your deck this turn',()=>{p.topDeck=true});break
    case 'Bonus5': money(1);option('remote','Place a nearby storehouse',()=>c.push({type:'remote',n:3,prompt:'Place a storehouse within three steps'}));break
    case 'Bonus6':
      money(2)
      if (builds(s,p,{special:true},c).length) option('upgrade','Upgrade by one craftsman',()=>c.push({type:'build',special:true,prompt:'Upgrade a building'}))
      break
  }
  option('draw','Forfeit the effect and draw',()=>{})
  return list
}
export function freeChoices(s,p,c) {
  const result=[]
  for (const id of unique(p.hand)) {
    const card=c.cards[id]
    if (card.type==='sheep') continue
    const objective=card.type==='objective'
    result.push({id:'play:'+id,label:'Play '+card.name,detail:card.detail,card:id,group:'Hand',
      run:()=>c.push({type:objective?'playObjective':'playCard',card:id,prompt:card.name,slot:'card'})})
  }
  s.bonusStacks.forEach((id,i)=>{
    const cost=[3,3,4,5][i],card=c.cards[id]
    if (p.gold>=cost && s.supply[id]>0) result.push({
      id:'gold:'+id,label:'Buy '+card.name,card:id,group:'Spend gold',gold:cost,
      detail:cost+' gold · '+(card.detail||'Breeding '+card.breed+' · Wool '+card.wool),run:()=>{
        p.gold-=cost
        c.supply(id)
        c.log(p.name+' spent '+cost+' gold on '+card.name+'.')
      }})
  })
  return result
}
export function actionChoices(s,p,e,c) {
  let list
  switch (e.type) {
    case 'aux': list=auxOptions(s,p,e,c);break
    case 'hire': list=hires(s,p,e,c);break
    case 'build': list=builds(s,p,e,c);break
    case 'trade': list=trades(s,p,e,c);break
    case 'invest': list=investments(s,p,e,c);break
    case 'market': case 'specialSheep': list=marketOptions(s,p,e,c);break
    case 'hazard': list=hazards(s,p,e,c);break
    case 'ride': list=c.routes(e.n);break
    case 'playCard': list=play(s,p,e,c);break
    case 'workerBenefit': list=[{id:'worker:'+e.effect,label:e.label,run:()=>c.push({type:e.effect,n:1})}];break
    case 'takeRomney': list=s.supply.Romney?[{id:'take:Romney',label:'Take a Romney',run:()=>c.supply('Romney')}]:[];break
    case 'cycleChoice': {
      list=[]
      for (let n=Math.min(e.n,p.deck.length+p.discard.length);n>0;n--)
        list.push({id:'cycle:'+n,label:'Draw and discard '+n,run:()=>c.push({type:'cycle',n})})
      break
    }
    default:return null
  }
  if (e.optional && !list.some(o=>o.id==='skip')) list.push(pass('Forfeit worker reward'))
  return list
}
