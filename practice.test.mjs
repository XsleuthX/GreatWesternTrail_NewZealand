import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,act,choices,score} from './engine.js'
import {suggest} from './practice.js'

const rivals=['Rowan','Ari','Ben','Rose']

test('Four computer players occupy the entire table',()=>{
  assert.throws(()=>newGame({names:['You',...rivals]}),/one to four/)
})

for (const count of [2,3,4]) {
  for (const seed of [12,19,47]) {
    test(count+' computer players finish a practice game · seed '+seed,()=>{
      let s=newGame({names:rivals.slice(0,count),seed,shuffle:seed%2===1})
      const turns=Array(count).fill(0)
      const finalTurns=[]
      for (let i=0;s.phase!=='end'&&i<1600;i++) {
        const options=choices(s)
        const chosen=suggest(s,options)
        assert.ok(chosen&&options.some(o=>o.id===chosen.id),'Missing legal decision at '+s.prompt)

        // Revealing hands for spectators should never change an AI decision.
        const players=s.players.map(p=>({...p,deck:[],hand:p.id===s.actor?p.hand:[]}))
        assert.equal(suggest({...s,players},options)?.id,chosen.id)

        if (chosen.id==='endTurn') {
          turns[s.active]++
          if (s.finalBy!==null) finalTurns.push(s.active)
        }
        s=act(s,chosen.id)
      }
      assert.equal(s.phase,'end','Simulation stalled at '+s.prompt)
      assert.ok(turns.every(n=>n>0))
      assert.equal(s.marker,7)
      assert.deepEqual(finalTurns,turns.map((_,i)=>(s.finalBy+i)%count))
      const scores=s.players.map(p=>score(s,p.id).total)
      assert.ok(scores.every(Number.isFinite))
      assert.deepEqual(s.winners,s.players.filter(p=>scores[p.id]===Math.max(...scores)).map(p=>p.id))
    })
  }
}
