// Rules live entirely in JSON state. Choice callbacks are rebuilt on demand and
// never serialized. All randomness, including a reshuffle, advances the same seed.
import { boardTrace } from './board.js'
import { initPorts, objectiveCards, portChoices, portScore } from './ports.js'
import { actionChoices, localChoices, freeChoices, privateTiles, workerTypes, createBonusBag } from './actions.js'

const flock = {
  Shropshire: [1,1,0,5], Southdown: [2,1,0,3], 'English Leicester': [2,2,0,3], Merino: [2,3,0,3]
}
const market = {
  'Dorset Horn': [3,3,1,5], Lincoln: [2,4,2,7], Corriedale: [3,2,2,7],
  Hampshire: [4,2,3,6], Ryeland: [2,5,4,6], Suffolk: [6,3,7,6]
}
const sheep = { ...flock, ...market, Romney: [3,2,3], Bonus3: [3,2,1], Bonus7: [3,4,1] }
const actions = {
  Ferry: ['Ferry','Gain £2'], Sheepdog: ['Sheepdog','Gain one certificate'], Kotare: ['Kōtare','Advance one Pathfinder step'],
  Bonus1: ['Ferry charter','Gain £1 per committed objective'], Bonus2: ['Kōtare survey','Gain £1 and one Pathfinder step'],
  Bonus4: ['Runholder','Gain £1 or put new cards on your draw stack this turn'],
  Bonus5: ['Coastal ship','Gain £1 or place a nearby storehouse'],
  Bonus6: ['Homestead','Gain £2 or replace a building by one craftsman']
}
export const cards = {
  ...Object.fromEntries(Object.entries(sheep).map(([id,[breed,wool,vp]]) =>
    [id,{name:({Bonus3:'Border Leicester',Bonus7:'Halfbred'})[id] || id,type:'sheep',breed,wool,vp}])),
  ...Object.fromEntries(Object.entries(actions).map(([id,[name,detail]]) =>
    [id,{name,detail,type:'action',breed:0,wool:0,vp:id.startsWith('Bonus')?1:0}])),
  ...objectiveCards
}
const fromCounts = source => Object.entries(source).flatMap(([id,values]) => Array(values[3]).fill(id))
const repeat = (n,make) => Array.from({length:n},(_,i)=>make(i))
export const palette = ['#c24c37','#2973ad','#e5aa29','#ece4cb']
const sites = [...'ABCDEFGH']
export const siteNames = {
  A:'Hire workers', B:'Explore and sail', C:'Invest in bonuses', D:'Build on the trail',
  E:'Shear sheep', F:'Buy market sheep', G:'Sail and trade', H:'Trade and clear hazards',
  B2:'Explore and use an auxiliary action or objective', C2:'Invest twice',
  G2:'Sail twice', H2:'Clear hazards and use an auxiliary action or objective'
}
export const activeFace=(s,tile)=>s.flipped && siteNames[tile+'2'] ? tile+'2' : tile
const stepTarget = n => n===3 ? 4 : 6
// A lone rider plays for a score on the two-player markets. Turn order
// always uses the actual number of players, with no dummy opponent.
export const marketSize = s => Math.max(2,s.players.length)
// Bought tiles leave holes in finished rows. They never extend the game.
export const spacesLeft = s => s.bonusMarket.slice(s.marker).reduce((n,row)=>
  n+row.slice(-marketSize(s)).filter(tile=>!tile).length,0)
const sheepTarget = n => [0,0,9,11,14][n]
export const bonusPrices = [7,6,8,5,8,7,6]
export const jobPrices = [8,7,7,6,5]

function shuffle(s,a) {
  for (let i=a.length-1;i>0;i--) {
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
    const j=Math.floor(s.seed/4294967296*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function draw(s,p,n) {
  let drawn=0
  while (drawn<n) {
    if (!p.deck.length) p.deck=shuffle(s,p.discard.splice(0))
    if (!p.deck.length) break
    p.hand.push(p.deck.pop())
    drawn++
  }
  return drawn
}
function record(s,message) {
  s.log.push(message)
  if (s.log.length>120) s.log.shift()
}
function context(s,p) {
  const ctx={
    cards, shuffle:a=>shuffle(s,a), draw:n=>draw(s,p,n),
    log:message=>record(s,message), push:(...effects)=>s.pending.unshift(...effects),
    gain:id=>{ (p.topDeck?p.deck:p.discard).push(id) },
    supply:id=>{
      if (!(s.supply[id]>0)) return false
      s.supply[id]--
      ctx.gain(id)
      return true
    },
    gold:n=>{p.gold=Math.max(0,Math.min(p.gold+n,5))},
    cert:n=>{
      if (p.cert<2 && p.cert+n>=2) ctx.gold(1)
      p.cert=Math.min(p.certLimit,Math.max(0,p.cert+n))
    },
    path:n=>{
      const prev=p.pathfinder
      p.pathfinder=Math.min(16,prev+n)
      p.money+=Math.max(0,prev+n-16)
      for (const at of [3,8]) if (prev<at && prev+n>=at) ctx.gold(1)
      const target=stepTarget(s.players.length)
      if (prev<target && prev+n>=target) p.steps++
      if (prev<11 && prev+n>=11) ctx.push({type:'path11',prompt:'Pathfinder 11 · Choose a permanent benefit'})
    },
    routes:n=>routeChoices(s,p,n), portOptions:e=>portChoices(s,p,e,ctx), privateTiles, bonusPrices, jobPrices
  }
  return ctx
}
function refill(s) {
  while (s.sheepStack.length && s.sheepMarket.length<sheepTarget(marketSize(s)))
    s.sheepMarket.push(s.sheepStack.pop())
  const breeds=Object.keys(market)
  s.sheepMarket.sort((a,b)=>breeds.indexOf(a)-breeds.indexOf(b))
}
// Multiplicities of the individual hazard faces are not given in the booklet.
// Keep the physical section totals separate from the scenario's face mix.
function supplyA() {
  return [
    ...workerTypes.flatMap(type=>repeat(6,()=>({type}))),
    ...['rock','flood'].flatMap(type=>repeat(type==='rock'?9:7,i=>({
      type,fee:i%2+1,vp:[3,3,4,4,3,3,2,2,3][i]
    })))
  ]
}
function placeA(s,tile) {
  if (workerTypes.includes(tile.type)) {
    const slots=s.jobs[tile.type]
    const i=jobPrices.findIndex((_,row)=>!slots.includes(row))
    if (i<0) return false
    slots.push(i)
    slots.sort((a,b)=>a-b)
  } else {
    const key=Object.keys(boardTrace.land).find(k=>k.startsWith(tile.type) && !s.hazards[k])
    if (!key) return false
    s.hazards[key]=tile
  }
  return true
}
function placeB(s,tile) {
  if (s.finalBy!==null) return
  const row=s.bonusMarket[s.marker]
  const col=row.indexOf(null,4-marketSize(s))
  if (col<0) throw Error('No open space in active bonus row')
  row[col]=tile
  if (col!==3) return
  s.marker++
  if (s.marker===3 || s.marker===5) {
    refill(s)
    record(s,'The sheep market has been replenished.')
  }
  if (s.marker===4) {
    s.flipped=true
    record(s,'B, C, G and H now offer their side II actions.')
  }
  if (s.marker===7) {
    s.finalBy=s.active
    record(s,s.players[s.active].name+' claimed the 5-point market token. '+
      (s.players.length===1?'Finish this turn to score.':'Each other player has one last turn.'))
  }
}
export function newGame({names=['Player 1','Player 2'],seed=Date.now(),shuffle:randomSetup=false}={}) {
  if (!Array.isArray(names) || names.length<1 || names.length>4) throw Error('Choose one to four players')
  const s={
    seed:Number(seed)>>>0,turn:1,round:1,active:0,phase:'first',pending:[],log:[],prompt:'',
    finalBy:null,flipped:false,buildings:{},hazards:{},marker:0,used:[],closed:false,
    jobs:Object.fromEntries(workerTypes.map(type=>[type,[0]])),bonusMarket:repeat(7,()=>Array(4).fill(null)),
    sheepMarket:[],supply:{Romney:18,Sheepdog:12,Ferry:14,Kotare:12},
    players:names.map((name,id)=>({
      id,name:String(name).trim() || 'Player '+(id+1),color:palette[id],pos:'start',ship:'dock',
      hand:[],deck:[],discard:[],objectives:[],money:7+id,gold:1,cert:0,certLimit:3,limit:4,
      permCert:0,permWool:0,exchange:1,steps:names.length===4?4:3,pathfinder:0,
      aux:[1,1,0,0,0],houses:0,workers:Object.fromEntries(workerTypes.map(t=>[t,1])),
      bonuses:[],hazards:[],feeFree:false,topDeck:false,trips:0
    }))
  }
  const neutral=randomSetup?shuffle(s,[...sites]):sites
  sites.forEach((site,i)=>{s.buildings[site]={tile:neutral[i],owner:-1}})
  s.privateSet=repeat(10,i=>String(i+1)+(randomSetup?shuffle(s,['a','b'])[0]:'a'))
  for (const p of s.players) {
    p.available=[...s.privateSet]
    p.deck=shuffle(s,fromCounts(flock))
    draw(s,p,4+p.id)
  }
  s.sheepStack=shuffle(s,fromCounts(market))
  refill(s)
  s.bonusStacks=shuffle(s,repeat(10,i=>i+1)).slice(0,4).sort((a,b)=>a-b).map(i=>'Bonus'+i)
  const size=marketSize(s)
  for (const id of s.bonusStacks) s.supply[id]=[0,0,3,5,6][size]
  s.bagA=shuffle(s,supplyA())
  s.bagB=shuffle(s,createBonusBag())
  for (let count=0;count<10+size;) {
    const tile=s.bagA.pop()
    if (placeA(s,tile)) count++
    else {
      // A full section at setup returns the tile to the random draw (p. 4).
      // During Wellington overflow tiles instead leave the game (p. 10).
      s.bagA.push(tile)
      shuffle(s,s.bagA)
    }
  }
  for (let i=0;i<2*size-1;i++) placeB(s,s.bagB.pop())
  s.foresightA=[s.bagA.pop(),s.bagA.pop()]
  s.foresightB=[s.bagB.pop(),s.bagB.pop()]
  initPorts(s,context(s,s.players[0]))
  begin(s)
  return settle(s)
}

const edges={}
for (const chain of boardTrace.paths) {
  for(let i=0;i<chain.length-1;i++) (edges[chain[i]]??=[]).push(chain[i+1])
}
function location(s,key) {
  const b=s.buildings[key]
  if (b) {
    if (b.owner>=0) return b.tile+' · '+s.players[b.owner].name
    const face=activeFace(s,b.tile)
    return b.tile+(face===b.tile?'':' II')+' · '+siteNames[face]
  }
  const h=s.hazards[key]
  if (h) return (h.type==='rock'?'Rockfall ':'Flood ')+key.at(-1)
  return key
}
// A physical bend costs nothing. A route bills each occupied stop in traversal
// order. Different roads to the same destination can benefit different owners.
export function routes(s,limit=s.players[s.active].steps,player=s.active,from=s.players[player].pos) {
  const p=s.players[player], found=[]
  function visit(key,path,stops,fees,money) {
    if (stops.length>=limit) return
    for (const next of edges[key]||[]) {
      const road=[...path,next],b=s.buildings[next],h=s.hazards[next]
      if (!b && !h && next!=='Wellington') {
        visit(next,road,stops,fees,money)
        continue
      }
      const full=p.feeFree?0:h?.fee || (b && b.owner>=0 && b.owner!==p.id ? b.fee||privateTiles[b.tile]?.fee||0 : 0)
      const paid=Math.min(money,full)
      const charges=full?[...fees,{site:next,owner:b?.owner??-1,paid,full}]:fees
      const counted=[...stops,next]
      found.push({path:road,stops:counted,fees:charges,cost:p.money-money+paid,steps:counted.length,target:next})
      visit(next,road,counted,charges,money-paid)
    }
  }
  visit(from,[from],[],[],p.money)
  return found.sort((a,b)=>a.steps-b.steps || a.cost-b.cost)
}
function routeChoices(s,p,n) {
  return routes(s,n,p.id).map(route=>{
    const {path,steps,fees,target}=route
    const tolls=fees.map(f=>'£'+f.paid+' to '+(f.owner<0?'bank':s.players[f.owner].name)).join(', ')
    return {...route,id:'move:'+path.join('-'),label:location(s,target),group:'Ride',
      detail:steps+' step'+(steps===1?'':'s')+' · '+(tolls||'No fee')+(path.length>2?' · via '+path.slice(1,-1).join(' → '):''),
      run:()=>{
        for (const f of fees) {
          p.money-=f.paid
          if (f.owner>=0) s.players[f.owner].money+=f.paid
        }
        record(s,p.name+' rode to '+location(s,target)+(tolls?' · '+tolls:'')+'.')
        arrive(s,p,target)
      }}
  })
}
function arrive(s,p,target) {
  p.pos=target
  s.used=[]
  s.closed=false
  s.phase='action'
  if (target==='Wellington') s.pending.unshift(
    {type:'income',prompt:'Wellington · 1 of 4 · Reveal different breeds for income'},
    {type:'foresightA',prompt:'Wellington · 3 of 4 · Place a worker or hazard'},
    {type:'foresightB',prompt:'Wellington · 4 of 4 · Place a bonus tile'},
    {type:'home'})
}
function begin(s) {
  const p=s.players[s.active]
  s.used=[]
  s.closed=false
  s.pending=[]
  if (s.turn<=s.players.length) {
    s.phase='first'
    if (p.hand.length>4) s.pending.push({type:'discard',n:p.hand.length-4,prompt:'Keep four cards · Choose one to discard'})
    s.pending.push({type:'firstDisc',prompt:'Open a white-corner ability · Place its disc on Pathfinder 0'},
      {type:'start',prompt:'Choose your first stop · Start at any neutral building'})
  } else {
    s.phase='move'
  }
}
function endTurn(s) {
  const p=s.players[s.active]
  p.topDeck=false
  if (s.finalBy===null) draw(s,p,p.limit-p.hand.length)
  const next=(s.active+1)%s.players.length
  if (next===s.finalBy) {
    s.phase='end'
    s.prompt='Final scores'
    const totals=s.players.map((_,i)=>score(s,i).total)
    s.winners=s.players.filter(p=>totals[p.id]===Math.max(...totals)).map(p=>p.id)
    record(s,s.players.length===1?'Final score · '+p.name+' scored '+totals[0]+' VP.':
      'Final scores · '+s.winners.map(i=>s.players[i].name).join(' and ')+' won with '+Math.max(...totals)+' VP.')
    return
  }
  s.active=next
  s.turn++
  if (!next) s.round++
  begin(s)
}

function foresight(s,e) {
  const bonus=e.type==='foresightB', display=s[e.type]
  const options=[]
  display.forEach((tile,i)=>{
    if (!tile) return
    const detail=bonus?(s.finalBy===null?'Bonus row '+(s.marker+1)+' · '+tile.vp+' VP':'Market closed · Return to box'):
      tile.fee?'£'+tile.fee+' fee · '+tile.vp+' VP':'Job market'
    const label=tile.name || (tile.type==='rock'?'Rockfall':tile.type[0].toUpperCase()+tile.type.slice(1))
    options.push({id:e.type+':'+i,label,detail,group:bonus?'Foresight B':'Foresight A',run:()=>{
      display[i]=null
      if (bonus) placeB(s,tile)
      else if (!placeA(s,tile)) record(s,label+' supply is full. The tile returns to the box.')
    }})
  })
  return options.length?options:[{id:'empty',label:'Supply exhausted',run:()=>{}}]
}
// Only deterministic effects run here. Persisting a pending choice in the middle
// of Wellington, a re-entrant local action or a card exchange is always safe.
function settle(s) {
  while (s.phase!=='end') {
    const e=s.pending[0]
    s.actor=e?.player??s.active
    const p=s.players[s.actor],c=context(s,p)
    if (!e) {
      s.prompt=s.phase==='move'?'Choose a route · Up to '+p.steps+' steps':
        s.closed?'Finish the turn or play a card':location(s,p.pos)
      return s
    }
    const auto={
      home:()=>{
        p.pos='start'
        p.trips++
        s.closed=true
        for (const key of ['A','B']) {
          const row=s['foresight'+key]
          for (let i=0;i<row.length;i++) if (!row[i]) row[i]=s['bag'+key].pop()??null
        }
        c.log(p.name+' returned to the trailhead.')
      },
      draw:()=>c.draw(e.n), gain:()=>c.supply(e.card),
      gold:()=>c.gold(e.n), path:()=>c.path(e.n), cert:()=>c.cert(e.n),
      money:()=>{p.money+=e.n}, exchange:()=>{p.exchange+=e.n},
      cycle:()=>{
        const n=c.draw(e.n)
        if (n) c.push({type:'discard',n,player:p.id})
      }
    }
    if (Object.hasOwn(auto,e.type)) {
      s.pending.shift()
      auto[e.type]()
    } else {
      s.prompt=e.prompt || (e.type==='discard'?'Discard '+e.n+' card'+(e.n===1?'':'s'):'Choose an action')
      return s
    }
  }
  s.actor=s.active
  return s
}
function effectChoices(s,p,e,c) {
  switch (e.type) {
    case 'start': return sites.map(site=>({
      id:'start:'+site, label:location(s,site),target:site,group:'First stop',run:()=>{
        c.log(p.name+' started at '+location(s,site)+'.')
        arrive(s,p,site)
      }}))
    case 'discard': return [...new Set(p.hand)].map(id=>({
      id:'discard:'+id,label:'Discard '+cards[id].name,card:id,detail:cards[id].detail||'Breeding '+cards[id].breed+' · Wool '+cards[id].wool,
      run:()=>{
        p.discard.push(p.hand.splice(p.hand.indexOf(id),1)[0])
        if (e.n>1 && p.hand.length) c.push({...e,n:e.n-1})
      }}))
    case 'foresightA': case 'foresightB': return foresight(s,e)
    case 'path11': return [
      {id:'path:step',label:'One extra step per turn',run:()=>{p.steps++}},
      {id:'path:free',label:'Pay no more hand fees',run:()=>{p.feeFree=true}}]
    default: return actionChoices(s,p,e,c) ?? portChoices(s,p,e,c)
  }
}
function tokens(s,p,c) {
  if (!p.exchange || s.phase==='end' || ['discard','playCard','playObjective'].includes(s.pending[0]?.type)) return []
  // The reveal itself resolves atomically. A player may still exchange before
  // committing to it. Nested exchanges cannot pre-empt the required discards.
  const opts=[]
  for (let n=1;n<=Math.min(2,p.deck.length+p.discard.length);n++) {
    opts.push({id:'token:'+n,label:'Exchange '+n+' card'+(n===1?'':'s'),detail:'Spend 1 token · Draw then discard',group:'Exchange',run:()=>{
      p.exchange--
      c.draw(n)
      c.push({type:'discard',n,player:p.id})
    }})
  }
  if (p.exchange>=2 && p.hand.includes('Shropshire')) opts.push({id:'token:remove',label:'Remove a Shropshire',card:'Shropshire',
    detail:'Spend 2 tokens · Gain 1 gold',group:'Exchange',run:()=>{
      p.exchange-=2
      p.hand.splice(p.hand.indexOf('Shropshire'),1)
      c.gold(1)
    }})
  return opts
}
function menu(s,index) {
  if (s.phase==='end' || !s.players[index]) return []
  const p=s.players[index],c=context(s,p),e=s.pending[0]
  if (index!==(e?.player??s.active)) return tokens(s,p,c)
  const result=[]
  if (e) {
    const pending=effectChoices(s,p,e,c)
    if (e.slot!==undefined) {
      const filtered=pending.filter(o=>o.id!=='port:skip' && o.id!=='skip')
      result.push(...filtered.map(o=>({...o,consume:true})))
      result.push({id:'back',label:'Back to location',run:()=>{}})
    } else {
      result.push(...pending.map(o=>({...o,consume:true})))
    }
    if (index===s.active && s.phase!=='first' && e.type!=='discard') {
      // The four Wellington steps are one action (p. 17). A card can go
      // ahead of an untouched income prompt, leaving it queued underneath.
      // An explicit zero certificates or empty selection still counts as begun.
      const beforeSale=e.type==='income' && e.selected===undefined && e.certs===undefined
      result.push(...freeChoices(s,p,c).filter(o=>beforeSale || o.id.startsWith('gold:')))
    }
  } else {
    if (s.phase==='move') result.push(...routeChoices(s,p,p.steps))
    else if (!s.closed) result.push(...localChoices(s,p,c))
    result.push(...freeChoices(s,p,c))
    if (s.phase==='action') result.push({id:'endTurn',label:'End turn',primary:true,
      detail:s.finalBy!==null?'Final turn · no refill':'Draw back to '+p.limit+' cards',group:'Turn',run:()=>endTurn(s)})
  }
  if (result.length && !result.some(o=>o.primary)) result[0].primary=true
  result.push(...tokens(s,p,c))
  return result
}
const visible=({run,consume,...data})=>data
export function choices(s,index=s.actor??s.active) {
  return menu(s,index).map(visible)
}
export function exchangeChoices(s,index) {
  return choices(s,index).filter(o=>o.id.startsWith('token:')||o.id.startsWith('discard:'))
}
export function act(state,id,index=state.actor??state.active) {
  const s=structuredClone(state)
  const option=menu(s,index).find(o=>o.id===id)
  if (!option) throw new Error('Choice is no longer available: '+id)
  if (option.consume || id==='back') {
    const e=s.pending.shift()
    if (id!=='back' && e.slot!==undefined && e.slot!=='card' && !option.preserveSlot) {
      s.used.push(e.slot)
      if (e.slot==='alternative') s.closed=true
    }
  }
  option.run()
  return settle(s)
}
export function score(s,index) {
  const p=s.players[index],port=portScore(s,p)
  const tally=(arr,fn)=>arr.reduce((a,v)=>a+fn(v),0)
  const rows={
    'Pounds':Math.floor(p.money/5),
    'Buildings':tally(Object.values(s.buildings),b=>b.owner===index?(b.vp??privateTiles[b.tile]?.vp??0):0),
    'Trading posts':port.posts,
    'Harbours':port.harbours,
    'Pathfinder':[[16,15],[14,13],[12,10],[9,7],[5,3],[0,0]].find(([at])=>p.pathfinder>=at)[1],
    'Hazards and bonuses':tally([...p.hazards,...p.bonuses],t=>t.vp),
    'Flock and bonus cards':tally([...p.hand,...p.deck,...p.discard],id=>cards[id].vp||0),
    'Objectives':port.objectives,
    'Harbourmasters':port.masters,
    'Hand upgrade':port.hand,
    'Workers and stores':4*Object.values(p.workers).filter(n=>n===5).length+port.stores,
    'Market token':s.finalBy===index?5:0
  }
  return {rows,total:tally(Object.values(rows),n=>n)}
}
