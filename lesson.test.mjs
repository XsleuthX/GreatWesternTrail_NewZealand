import {test} from 'node:test'
import assert from 'node:assert/strict'
import {act, choices, newGame, score} from './engine.js'
import {practiceRival,suggest} from './practice.js'
import {tutorialSeed, opening} from './lesson.js'

function takeRivalTurn(s) {
  for(let n=0;s.actor===1&&s.phase!=='end';n++){
    assert.ok(n<100, 'Rowan must finish the turn')
    s=act(s,practiceRival(s).id)
  }
  return s
}

function playLesson(resume=false) {
  let s=newGame({seed:tutorialSeed, names:['Learner','Rowan'], shuffle:false})
  for(const [index,step] of opening.entries()){
    s=takeRivalTurn(s)
    if(resume)s=JSON.parse(JSON.stringify(s))
    const action=choices(s).find(c=>c.id===step.id)
    assert.ok(action, 'Missing lesson choice '+(index+1)+' '+step.id)
    const p=s.players[0]
    if(step.id==='hire:sailor:3')assert.equal(action.cost,6)
    if(step.id.startsWith('move:'))assert.equal(action.cost,0)
    if(step.id==='certs:1'){
      assert.equal(p.cert,1)
      assert.deepEqual(p.hand,['English Leicester','English Leicester','Merino','Merino'])
      const withoutCert=act(s,'reveal:breed')
      assert.equal(withoutCert.players[0].money-p.money,4)
      assert.ok(!choices(withoutCert).some(o=>o.id==='post:sea-a'))
    }
    s=act(s,action.id)
    if(step.id==='reveal:wool')assert.equal(s.players[0].money-p.money,3)
    if(step.id==='reveal:breed')assert.equal(s.players[0].money-p.money,5)
    if(step.id==='disc:aux4a')assert.equal(s.players[0].gold,3)
  }
  return s
}

test('The guided trip earns the advertised rewards using normal moves and Rowan turns',()=>{
  const s=playLesson(),p=s.players[0]
  assert.equal(p.trips,1)
  assert.equal(p.pos,'start')
  assert.equal(p.hand.length,p.limit)
  assert.equal(p.money,7)
  assert.equal(p.gold,0)
  assert.equal(p.pathfinder,2)
  assert.equal(p.workers.sailor,2)
  assert.deepEqual(p.storeSites,[8])
  assert.deepEqual(p.harbourIds,['a'])
  assert.deepEqual(p.posts,['sea-a'])
  assert.ok(p.discard.includes('Corriedale')&&p.discard.includes('Bonus3'))
  assert.equal(score(s,0).rows['Flock and bonus cards'],3)
  assert.equal(s.bonusMarket[s.marker][2].type,'tokens')
})

test('Resuming each lesson choice preserves the deal and the next trip reaches final scoring',()=>{
  let s=playLesson(true)
  assert.deepEqual(s,playLesson())
  s=takeRivalTurn(s)
  assert.equal(s.phase,'move')
  assert.equal(s.actor,0)
  for(let i=0;i<900&&s.phase!=='end';i++)s=act(s,(s.actor?practiceRival(s):suggest(s)).id)
  assert.equal(s.phase,'end')
  assert.ok(s.players.every(p=>p.trips>1&&Number.isInteger(score(s,p.id).total)))
})
