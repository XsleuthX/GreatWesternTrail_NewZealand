import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,choices,act,score,marketSize} from './engine.js'
import {suggest} from './practice.js'
import {rivals} from './rivals.js'
import {scorePreview} from './score-preview.js'
import {describeMove} from './moments.js'

test('A score challenge opens two market columns and only one player board',()=>{
  assert.throws(()=>newGame({names:[]}),/one to four/)
  const s=newGame({names:['Mara'],seed:12})
  assert.equal(s.players.length,1)
  assert.equal(marketSize(s),2)
  assert.equal(s.sheepMarket.length,9)
  assert.equal(Object.values(s.jobs).flat().length+Object.keys(s.hazards).length,16)
  assert.ok(s.bonusStacks.every(id=>s.supply[id]===3))
  assert.deepEqual(s.bonusMarket.slice(0,2).map(row=>row.map(Boolean)),
    [[false,false,true,true],[false,false,true,false]])
  assert.equal(s.marker,1)
  assert.equal(s.players[0].hand.length,4)
  const started=act(act(s,'disc:aux0'),'start:D')
  const next=act(started,'endTurn')
  assert.equal(next.phase,'move')
  assert.equal(next.turn,2)
  assert.equal(next.active,0)
})

for (const {id,name} of [...rivals,{name:'Human using hints'}]) {
  test(name+' finishes solo on the turn that closes the bonus market',()=>{
    for (const shuffle of [false,true]) {
      let s=newGame({names:[name],seed:2026,shuffle})
      let finalTurn,previews=[]
      for (let i=0;s.phase!=='end'&&i<1200;i++) {
        const options=choices(s),o=suggest(s,options,id)
        assert.ok(options.includes(o),'No legal choice at '+s.prompt)
        assert.equal(s.actor,0)
        if (s.marker===6 && o.id.startsWith('foresightB:'))
          previews.push(scorePreview(s,o)?.vp)
        const next=act(s,o.id)
        if (s.finalBy===null&&next.finalBy===0) {
          finalTurn=s.turn
          assert.match(describeMove(s,o,next).why,/End this turn/)
        }
        if (next.marker>s.marker && [3,5].includes(next.marker))
          assert.ok(next.sheepMarket.length>=9)
        if (next.phase==='end') {
          assert.deepEqual(next.players[0].hand,s.players[0].hand)
          assert.match(describeMove(s,o,next).why,/5 VP market token/)
        }
        s=i%19===0?JSON.parse(JSON.stringify(next)):next
      }
      assert.equal(s.phase,'end','Stalled at '+s.prompt)
      assert.equal(s.marker,7)
      assert.equal(s.players[0].trips,11)
      assert.deepEqual(previews,[undefined,5])
      assert.equal(s.turn,finalTurn)
      assert.deepEqual(s.winners,[0])
      assert.deepEqual(choices(s),[])
      const {rows,total}=score(s,0)
      assert.equal(rows['Market token'],5)
      assert.ok(Number.isFinite(total))
      assert.equal(total,Object.values(rows).reduce((a,b)=>a+b,0))
    }
  })
}
