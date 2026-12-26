import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,choices,score} from './engine.js';
import {suggest} from './practice.js';

const names=['Rowan','Hazel','Finn','Bea'];
const plans=['shepherd','builder','sailor','shearer'];

// Detect even a read of an unseen field. All opponents must work with either
// hand-visibility setting and without the shuffle seed or any future draws.
function visibleOnly(s){
  function hide(obj,keys){
    const copy={...obj};
    for(const key of keys)Object.defineProperty(copy,key,{get(){throw Error('Read hidden '+key)}});
    return copy;
  }
  const table=hide(s,['seed','sheepStack','objectiveDeck','bagA','bagB']);
  table.players=s.players.map(p=>hide(p,p.id===s.actor?['deck']:['hand','deck','discard']));
  return table;
}

test('The same hiring menu produces four distinct worker choices, independent of names or seat',()=>{
  const state=newGame({names,seed:5});
  state.phase='action';state.pending=[{type:'hire',mod:0}];state.players[0].money=22;
  const menu=choices(state);
  assert.deepEqual(plans.map(id=>suggest(visibleOnly(state),menu,id).id.split(':')[1]),
    ['shepherd','craftsman','sailor','shearer']);
  assert.equal(suggest(state,menu).id,suggest(state,menu,'unassigned').id);
});

test('All rivals avoid the negative post and adjacent low pair when another post is available',()=>{
  const s=newGame({names,seed:5});
  s.phase='action';s.pending=[{type:'deliver',n:6}];
  s.players[0].posts=['sheep3'];
  for(const plan of plans)assert.equal(suggest(s,choices(s),plan).id,'post:sheep6');
});

test('Four full spectator matches develop the four different income and scoring routes',()=>{
  const winners=new Set();
  for(const seed of [0,1,4,10]){
    let s=newGame({names,seed}),marketPoints=0,woolPosts=0;
    for(let i=0;s.phase!=='end'&&i<1600;i++){
      const options=choices(s),plan=plans[s.actor];
      const next=suggest(visibleOnly(s),options,plan);
      assert.ok(options.includes(next),'Rivals can only select offered actions');
      assert.equal(next,suggest(s,options,plan),'Opening hands cannot affect policy');
      if(plan==='shepherd'&&next.id.startsWith('buy:'))marketPoints+=next.vp;
      if(plan==='shearer'&&next.id.startsWith('post:wool'))woolPosts++;
      s=act(s,next.id);
    }
    assert.equal(s.phase,'end','Stalled at '+s.prompt);
    assert.ok(marketPoints>=7,'Breeder bought scoring sheep');
    assert.ok(score(s,1).rows.Buildings>=6,'Builder constructed a scoring network');
    assert.ok(s.players[2].harbourIds.length>=4,'Trader opened harbours');
    assert.ok(s.players[2].posts.some(post=>post.startsWith('sea-')),'Trader shipped overseas');
    assert.ok(woolPosts>=1,'Merchant sold enough wool to deliver');
    for(const id of s.winners)winners.add(id);
  }
  assert.equal(winners.size,4,'Each profile has a winning playthrough');
});
