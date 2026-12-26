import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, act, choices, routes, score, cards } from './engine.js'
import { privateTiles } from './actions.js'
import { suggest } from './practice.js'

const players=['Mara','Ari','Ben','Rose']
const make=(count=2,seed=17,shuffle=false)=>newGame({names:players.slice(0,count),seed,shuffle})
const step=(s,...ids)=>ids.reduce((prev,id)=>act(prev,id),s)
const has=(s,id)=>choices(s).some(o=>o.id===id)
const site=id=>step(make(),'disc:aux0','start:'+id)

for (const count of [2,3,4]) {
  test(count+' seats · finite setup and opening sequence',()=>{
    let s=make(count)
    assert.equal(s.sheepMarket.length,[9,11,14][count-2])
    assert.equal(s.sheepMarket.length+s.sheepStack.length,37)
    assert.equal(s.bonusMarket.flat().filter(Boolean).length,2*count-1)
    assert.equal(s.bonusMarket.flat().filter(Boolean).length+s.bagB.length+s.foresightB.length,34)
    const jobs=Object.values(s.jobs).flat().length
    assert.equal(jobs+Object.keys(s.hazards).length,14+count)
    assert.equal(jobs+Object.keys(s.hazards).length+s.bagA.length+s.foresightA.length,44)
    assert.equal(s.marker,1)
    assert.equal(s.bonusStacks.length,4)
    assert.ok(s.bonusStacks.every(k=>s.supply[k]===[3,5,6][count-2]))
    assert.ok(s.players.every(p=>p.hand.length===4+p.id && p.hand.length+p.deck.length===14))
    for (let i=0;i<count;i++) {
      assert.equal(s.active,i)
      while (s.pending[0]?.type==='discard') s=act(s,choices(s)[0].id)
      assert.equal(s.players[i].hand.length,4)
      assert.equal(s.pending[0].type,'firstDisc')
      assert.equal(has(s,'disc:step'),false)
      s=step(s,'disc:aux0','start:D')
      assert.equal(s.phase,'action')
      assert.equal(s.players[i].aux[0],2)
      s=act(s,'endTurn')
    }
    assert.equal(s.phase,'move')
    assert.equal(s.active,0)
  })

  test(count+' seats · full practice game, saved choices and deterministic replay',()=>{
    const seed=210+count
    let s=make(count,seed,count!==2)
    const log=[]
    let lastMarker=1,finalTurn=null
    while (s.phase!=='end' && log.length<1600) {
      const options=choices(s)
      assert.ok(options.length,'Missing choice for '+s.prompt)
      assert.equal(new Set(options.map(o=>o.id)).size,options.length)
      const option=suggest(s,options)
      log.push(option.id)
      const next=act(s,option.id)
      if (s.finalBy!==null && option.id==='endTurn')
        assert.deepEqual(next.players[s.active].hand,s.players[s.active].hand,'No final refill')
      s=next
      if (s.marker!==lastMarker) {
        assert.equal(s.marker,lastMarker+1)
        lastMarker=s.marker
        assert.equal(s.flipped,s.marker>=4)
        if (s.marker===7) finalTurn=s.turn
      }
      if (log.length%11===0) s=JSON.parse(JSON.stringify(s))
      for(const p of s.players) {
        assert.ok(p.money>=0 && p.gold>=0 && p.gold<=5)
        assert.ok(p.cert>=0 && p.cert<=p.certLimit && p.pathfinder<=16)
        assert.ok([...p.hand,...p.discard,...p.deck].every(k=>cards[k]))
      }
    }
    assert.equal(s.phase,'end')
    assert.equal(s.turn,finalTurn+count-1)
    assert.equal(s.marker,7)
    assert.ok(s.winners.length>0)
    for(const p of s.players) {
      const points=score(s,p.id)
      assert.equal(Object.keys(points.rows).length,12)
      assert.equal(points.rows['Market token'],p.id===s.finalBy?5:0)
      assert.ok(Number.isFinite(points.total))
    }
    const replay=log.reduce((state,id)=>act(state,id),make(count,seed,count!==2))
    assert.deepEqual(JSON.parse(JSON.stringify(replay)),JSON.parse(JSON.stringify(s)))
  })
}

test('p. 7 · both roads to B cost three steps. £2 runs out before the second fee',()=>{
  const s=make(3)
  s.phase='move'
  s.pending=[]
  s.players[0].pos='A'
  s.players[0].money=2
  s.hazards={rock1:{type:'rock',fee:2,vp:2},rock2:{type:'rock',fee:1,vp:3}}
  s.buildings.p02={owner:1,tile:'6a',...privateTiles['6a']}
  s.buildings.p03={owner:2,tile:'1a',...privateTiles['1a']}
  const roads=routes(s).filter(o=>o.target==='B')
  assert.equal(roads.length,2)
  assert.ok(roads.every(r=>r.steps===3 && r.cost===2))
  const river=act(s,'move:A-rock1-rock2-p01-B')
  const pasture=act(s,'move:A-p02-p03-B')
  assert.deepEqual(river.players.map(p=>p.money),[0,8,9])
  assert.deepEqual(pasture.players.map(p=>p.money),[0,10,9])
  assert.equal(s.players[0].money,2,'act must not mutate the original')
  assert.throws(()=>act(s,'move:A-H'))
  delete s.hazards.rock1
  assert.equal(routes(s).find(o=>o.target==='B').steps,2)
})

test('A local auxiliary action preserves other actions. A substitute closes the building.',()=>{
  const atC=site('C')
  const local=step(atC,'local:aux','aux:money:2')
  assert.equal(local.players[0].money,9)
  assert.ok(has(local,'local:gold'))
  assert.ok(!has(local,'local:aux') && !has(local,'auxiliary'))
  const substitute=act(atC,'auxiliary')
  assert.equal(has(substitute,'aux:money:2'),false)
  assert.deepEqual(choices(act(substitute,'back')),choices(atC))
  assert.ok(!has(act(substitute,'aux:money:1'),'local:gold'))
})

test('Pathfinder unlocks new plots, gold and the permanent fork at 11',()=>{
  let s=site('B')
  s.players[0].pathfinder=9
  s=act(s,'local:path')
  assert.equal(s.pending[0].type,'path11')
  assert.ok(act(s,'path:free').players[0].feeFree)
  assert.equal(act(s,'path:step').players[0].steps,4)
  const b=site('B')
  b.players[0].pathfinder=1
  const advanced=act(b,'local:path')
  assert.equal(advanced.players[0].gold,2)
  assert.equal(has(advanced,'local:objective'),false)
  const d=site('D')
  const choose=step(d,'local:build','build:1a')
  assert.equal(has(choose,'place:p04'),false)
  const built=act(choose,'place:p02')
  assert.equal(built.players[0].money,5)
  assert.equal(built.buildings.p02.tile,'1a')
  built.used=[]
  const upgrade=step(built,'local:build','build:3a','place:p02')
  assert.equal(upgrade.players[0].money,3)
  assert.equal(upgrade.buildings.p02.crafts,2)
  assert.equal(upgrade.players[0].available.length,8)
})

test('Extra movement leads to another location action without a hand refill',()=>{
  const s=site('A')
  s.players[0].pos='p02'
  s.players[0].hand=['Merino']
  s.buildings.p02={owner:0,tile:'2a',...privateTiles['2a']}
  const next=step(s,'local:ride','move:p02-p03-B')
  assert.equal(next.players[0].hand.length,1)
  assert.deepEqual(next.used,[])
  assert.ok(has(next,'local:path'))
})

test('An exchange by another seat pauses and then restores the pending action',()=>{
  const s=act(site('F'),'local:market')
  const before=choices(s)
  const interrupted=act(s,'token:2',1)
  assert.equal(interrupted.active,0)
  assert.equal(interrupted.actor,1)
  assert.equal(choices(interrupted,0).length,0)
  let restored=interrupted
  for (let i=0;i<2;i++) restored=act(restored,choices(restored)[0].id,1)
  assert.equal(restored.actor,0)
  assert.equal(restored.players[1].exchange,0)
  assert.deepEqual(choices(restored),before)
})

test('p. 17 · Play cards before Wellington and after all four steps, never between them',()=>{
  const s=site('H')
  s.phase='move'
  s.players[0].hand=['English Leicester','English Leicester','Merino','Objective1']
  let at=act(s,'move:H-Wellington')
  assert.equal(at.pending[0].type,'income')
  assert.ok(has(at,'play:Objective1'))
  assert.deepEqual(step(at,'play:Objective1','back'),at)
  at=act(at,'reveal:breed')
  assert.equal(at.pending[0].type,'deliver')
  assert.equal(has(at,'play:Objective1'),false)
  at=act(at,'post:sheep3')
  assert.equal(at.pending[0].type,'postDisc')
  assert.equal(has(at,'play:Objective1'),false)
  at=act(at,'disc:aux1')
  assert.equal(at.pending[0].type,'foresightA')
  assert.equal(has(at,'play:Objective1'),false)
  at=act(at,'foresightA:0')
  assert.equal(at.pending[0].type,'foresightB')
  assert.equal(has(at,'play:Objective1'),false)
  at=act(at,'foresightB:0')
  assert.equal(at.pending.length,0)
  assert.equal(at.players[0].pos,'start')
  assert.equal(at.players[0].trips,1)
  assert.deepEqual(at.players[0].hand,['English Leicester','Objective1'])
  assert.equal(has(at,'play:Objective1'),true)
  assert.equal(at.marker,2)
})

test('A pre-sale card resolves and redraws before Wellington recalculates the flock',()=>{
  const s=site('H')
  s.phase='move'
  Object.assign(s.players[0],{hand:['Merino','Sheepdog','Objective8'],deck:['Dorset Horn']})
  s.players[1].hand=['Sheepdog']
  const arrived=act(s,'move:H-Wellington')
  assert.equal(choices(arrived,1).some(o=>o.id.startsWith('play:')),false)
  assert.throws(()=>act(arrived,'play:Sheepdog',1))
  const interrupted=act(arrived,'token:1',1)
  assert.throws(()=>act(interrupted,'play:Sheepdog',0))
  const resumed=act(interrupted,'discard:Sheepdog',1)
  assert.deepEqual(choices(resumed),choices(arrived))
  const card=act(resumed,'play:Sheepdog')
  assert.deepEqual(card.pending.slice(1),arrived.pending)
  assert.throws(()=>act(card,'reveal:breed'))
  const ready=act(card,'card:cert')
  assert.deepEqual(ready.pending,arrived.pending)
  assert.deepEqual(ready.players[0].hand,['Merino','Objective8','Dorset Horn'])
  assert.equal(ready.players[0].cert,1)
  const sailing=step(ready,'play:Objective8','objective:effect')
  assert.equal(sailing.pending[0].type,'sail')
  const restored=act(sailing,'port:skip')
  assert.deepEqual(restored.pending,arrived.pending)
  assert.deepEqual(restored.players[0].objectives,['Objective8'])
  const sold=step(restored,'certs:1','reveal:breed')
  assert.equal(sold.pending[0].n,6)
  assert.ok(has(sold,'post:sheep6'))
})

test('Changing certificates or the reveal closes the pre-sale window even on reverting or resuming',()=>{
  const s=site('H')
  s.phase='move'
  Object.assign(s.players[0],{hand:['Merino','Ferry','Objective1'],cert:1,gold:5})
  const arrived=act(s,'move:H-Wellington')
  const toggle='reveal:toggle:Merino'
  for(const ids of [['certs:1'],['certs:1','certs:0'],[toggle],[toggle,toggle]]){
    const changed=JSON.parse(JSON.stringify(step(arrived,...ids)))
    assert.equal(choices(changed).some(o=>o.id.startsWith('play:')),false)
    assert.throws(()=>act(changed,'play:Ferry'))
    assert.throws(()=>act(changed,'play:Objective1'))
    assert.ok(has(changed,'gold:'+changed.bonusStacks[0]))
    assert.ok(has(changed,'reveal:breed'))
  }
})

test('A hire can use any affordable row. An immediate worker benefit may be declined.',()=>{
  const s=site('A')
  s.jobs.sailor=[0,2,4]
  const menu=act(s,'local:hire')
  assert.equal(has(menu,'hire:sailor:0'),false)
  assert.ok(has(menu,'hire:sailor:2') && has(menu,'hire:sailor:4'))
  const next=act(menu,'hire:sailor:4')
  assert.equal(next.players[0].money,2)
  assert.deepEqual(next.jobs.sailor,[0,2])
  assert.equal(next.players[0].workers.sailor,2)
  assert.equal(act(next,'skip').players[0].gold,1)
  assert.equal(act(next,'worker:gold').players[0].gold,2)
})

test('Clearing a hazard grants the corresponding card without relocating a rider on it',()=>{
  const s=site('H')
  s.hazards={rock1:{type:'rock',vp:2,fee:1},rock2:{type:'rock',vp:4,fee:2}}
  s.players[1].pos='rock1'
  const next=step(s,'local:hazard','clear:rock1')
  assert.equal(next.players[1].pos,'rock1')
  assert.equal(routes(next,1,1)[0].target,'rock2')
  assert.equal(next.hazards.rock1,undefined)
  assert.equal(next.players[0].money,2)
  assert.equal(next.players[0].discard.at(-1),'Sheepdog')
  assert.equal(next.supply.Sheepdog,11)
  assert.equal(score(next,0).rows['Hazards and bonuses'],2)
})

test('Exhausted stack reshuffles only on demand. A free card never consumes the local action.',()=>{
  const s=site('C')
  Object.assign(s.players[0],{hand:['Kotare'],deck:['Merino'],discard:['Ferry']})
  const next=step(s,'play:Kotare','card:path')
  assert.equal(next.players[0].pathfinder,1)
  assert.deepEqual(next.players[0].hand,['Merino'])
  assert.deepEqual(next.players[0].deck,[])
  assert.deepEqual(next.players[0].discard,['Ferry','Kotare'])
  assert.ok(has(next,'local:gold') && has(next,'auxiliary'))
  const after=act(next,'endTurn')
  assert.equal(after.players[0].hand.length,3)
  assert.deepEqual(after.players[0].discard,[])
})

test('Shepherds split across purchases and cannot be used twice',()=>{
  const s=site('F')
  s.players[0].workers.shepherd=3
  s.sheepMarket=['Dorset Horn','Lincoln','Lincoln','Suffolk']
  const next=step(s,'local:market','buy:Lincoln:2')
  assert.equal(next.pending[0].n,1)
  assert.equal(has(next,'buy:Lincoln:2'),false)
  const bought=act(next,'buy:Dorset Horn:1')
  assert.equal(bought.players[0].money,2)
  assert.deepEqual(bought.players[0].discard,['Lincoln','Dorset Horn'])
  assert.deepEqual(bought.sheepMarket,['Lincoln','Suffolk'])
  assert.equal(has(bought,'local:market'),false)
})

test('Only completed market rows can be purchased and investments do not rewind the marker',()=>{
  const s=site('C')
  s.bonusMarket[0][2]={name:'Permanent wool',type:'wool',vp:2}
  s.bonusMarket[1][2]={name:'Permanent certificate',type:'cert',vp:2}
  const invest=act(s,'local:invest')
  assert.ok(!choices(invest).some(o=>o.id.startsWith('invest:1:')))
  const option=choices(invest).find(o=>o.id.startsWith('invest:0:2'))
  const next=act(invest,option.id)
  assert.equal(next.players[0].money,0)
  assert.equal(next.players[0].permWool,1)
  assert.equal(next.players[0].exchange,2)
  assert.equal(next.marker,1)
  assert.equal(next.bonusMarket[0][2],null)
})
