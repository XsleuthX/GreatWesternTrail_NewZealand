import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, newGame } from './engine.js'

function atPasture(cert=0) {
  const s=newGame({names:['Mara','Ari'],seed:17})
  s.phase='action'
  s.pending=[]
  Object.assign(s.players[0],{pos:'p03',cert})
  Object.assign(s.buildings,{
    p03:{owner:0,tile:'1b'},p06:{owner:0,tile:'2a'},p07:{owner:0,tile:'3a'},
    p02:{owner:0,tile:'4a'},p10:{owner:1,tile:'5a'}
  })
  return s
}
const rewards=s=>choices(s).filter(o=>o.id.startsWith('local:cert')).map(o=>o.id)

test('Appendix p. 3 and rulebook p. 12 · 1b allows a partial reward once, leaving its auxiliary action',()=>{
  const s=atPasture()
  s.players[0].certLimit=5
  assert.deepEqual(rewards(s),['local:cert','local:cert2','local:cert1'])
  for(const n of [1,2,3]){
    const next=act(s,n===3?'local:cert':'local:cert'+n)
    assert.equal(next.players[0].cert,n)
    assert.equal(next.players[0].gold,s.players[0].gold+Number(n>=2))
    assert.deepEqual(rewards(next),[])
    assert.ok(choices(next).some(o=>o.id==='local:aux'))
  }
})

test('1b keeps the full legal reward on local:cert and offers no excess or duplicate gains',()=>{
  const s=atPasture(1)
  assert.deepEqual(rewards(s),['local:cert','local:cert1'])
  assert.equal(act(s,'local:cert').players[0].cert,3)
  assert.deepEqual(rewards(atPasture(2)),['local:cert'])
  assert.deepEqual(rewards(atPasture(3)),[])
})
