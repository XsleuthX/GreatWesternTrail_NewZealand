import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,choices} from './engine.js';
import {tutorialGame,coach,afterChoice} from './coach.js';
import {practiceRival} from './practice.js';
import {describeMove} from './moments.js';

const pick=(s,id,seat=s.actor)=>choices(s,seat).find(o=>o.id===id);
const resolve=(s,id,seat=s.actor)=>describeMove(s,{...pick(s,id,seat),player:seat},act(s,id,seat));
const delta=(m,key)=>m.changes.find(c=>c.key===key)?.delta||0;
function masked(s){
  return {...s,seed:undefined,pending:s.pending.map(({type})=>({type})),
    players:s.players.map(p=>({...p,hand:p.hand.map(()=>null),deck:p.deck.map(()=>null),discard:p.discard.map(()=>null)}))};
}

test('Tutorial captions cover both sides through final scoring without modifying a turn',()=>{
  let {state:s,lesson}=tutorialGame();
  const seen=new Set();
  for(let i=0;i<600&&s.phase!=='end';i++){
    const opts=choices(s),rival=s.actor===1;
    const o=rival?practiceRival(s,opts):coach(s,lesson,opts).option;
    const t=act(s,o.id),before=JSON.stringify([s,o,t]);
    const m=describeMove(s,o,t);
    assert.equal(JSON.stringify([s,o,t]),before);
    for(const key of ['title','why','icon','detail'])assert.ok(m[key],o.id+' '+key);
    assert.doesNotMatch(JSON.stringify(m),/undefined|NaN|Chose an action/);
    assert.ok(m.changes.every(c=>c.key&&c.label&&Number.isFinite(c.delta)));
    assert.equal(delta(m,'goldcoin'),t.players[s.actor].money-s.players[s.actor].money);
    const observer=describeMove(masked(s),o.path?{path:o.path,sea:o.sea,player:s.actor}:null,masked(t));
    assert.deepEqual(observer.changes,m.changes,o.id);
    if(rival)seen.add(o.id.split(':')[0]);
    else lesson=afterChoice(lesson,s,o,t);
    s=t;
  }
  assert.equal(s.phase,'end');
  for(const type of ['discard','disc','move','buy','reveal','endTurn'])assert.ok(seen.has(type),type);
});

test('Private discards, face-down objectives and tentative hand choices stay private',()=>{
  const s=newGame({seed:7}),p=s.players[0];
  s.phase='action';
  p.hand=['Suffolk','Ferry','Objective2'];
  s.pending=[{type:'discard',n:1}];
  assert.deepEqual(resolve(s,'discard:Suffolk'),resolve(s,'discard:Objective2'));
  s.pending=[];
  const play=resolve(s,'play:Ferry');
  assert.doesNotMatch(JSON.stringify(play),/Ferry/);
  assert.deepEqual(play.changes,[]);
  s.pending=[{type:'objective'}];
  const draw=resolve(s,'objective:draw');
  assert.equal(draw.art,'');
  assert.doesNotMatch(JSON.stringify(draw),/Objective\s*\d/);
});

test('A pending delivery has no effect until disc placement, including the 1 and 3 penalty',()=>{
  const s=newGame({seed:1}),p=s.players[0];
  p.posts=['sheep1'];
  s.phase='action';s.pending=[{type:'deliver',n:5,wool:false}];
  assert.deepEqual(resolve(s,'post:sheep3').changes,[]);
  const chosen=act(s,'post:sheep3'),m=resolve(chosen,'disc:aux2a');
  assert.equal(delta(m,'star'),-3);
  assert.equal(m.art,'Ferry');
  assert.match(m.why,/3 VP/);
});

test('Buying sheep shows public card and price changes independent of hidden card points',()=>{
  const s=newGame({seed:2}),p=s.players[0];
  p.workers.shepherd=3;p.hand=['Objective7','Suffolk'];p.money=10;
  s.phase='action';s.sheepMarket=['Lincoln','Lincoln'];s.pending=[{type:'market',n:3}];
  const id='buy:Lincoln+Lincoln:3',m=resolve(s,id);
  assert.equal(delta(m,'star'),4);
  assert.equal(delta(m,'goldcoin'),-3);
  assert.equal(delta(m,'card'),2);
  assert.deepEqual(describeMove(masked(s),null,masked(act(s,id))).changes,m.changes);
});

test('A player exchanging outside their turn gets the correct receipt',()=>{
  const s=newGame({seed:21});
  s.phase='move';s.pending=[];
  const t=act(s,'token:2',1);
  const m=resolve(s,'token:2',1);
  assert.equal(delta(m,'exchange'),-1);
  assert.equal(delta(m,'card'),2);
  assert.deepEqual(describeMove(masked(s),null,masked(t)),m);
});

test('Committing an objective shows its task and immediate effect without booking conditional VP',()=>{
  const s=newGame({seed:8}),p=s.players[0];
  s.phase='action';s.pending=[{type:'playObjective',card:'Objective2'}];p.hand=['Objective2'];
  const m=resolve(s,'objective:effect');
  assert.match(m.title,/Objective 2/);
  assert.match(m.detail,/rockfall/);
  assert.equal(delta(m,'goldcoin'),4);
  assert.equal(delta(m,'book'),1);
  assert.equal(delta(m,'star'),0);
});
