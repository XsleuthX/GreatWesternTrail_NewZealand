import test from 'node:test';
import assert from 'node:assert/strict';
import {act,choices,newGame} from './engine.js';
import {afterChoice,coach,tutorialGame} from './coach.js';
import {suggest} from './practice.js';
import {transfers} from './transfers.js';

const spot=x=>x.board+'/'+x.spot;
const steps=list=>list.map(t=>spot(t.from)+' → '+spot(t.to));
const run=(s,id,seat=s.actor)=>{
  const o=choices(s,seat).find(o=>o.id===id);
  assert.ok(o,'Missing choice '+id);
  return transfers(s,{...o,player:seat},act(s,id,seat));
};
function fixture(seat=0){
  const s=newGame({seed:3});
  s.active=s.actor=seat;s.phase='action';s.pending=[];
  return {s,p:s.players[seat]};
}

test('Both sides use real before and after slots through the entire tutorial',()=>{
  let {state:s,lesson}=tutorialGame();
  const seen=new Set();
  for(let n=0;n<600&&s.phase!=='end';n++){
    const options=choices(s),bot=s.actor!==0;
    const o=bot?suggest(s,options):coach(s,lesson,options).option;
    const t=act(s,o.id),snapshot=JSON.stringify([s,o,t]);
    const list=transfers(s,o,t);
    assert.equal(JSON.stringify([s,o,t]),snapshot);
    assert.ok(list.length<=3);
    assert.doesNotMatch(JSON.stringify(list),/undefined|NaN/);
    for(const x of list){
      seen.add(x.piece);
      assert.ok(x.label&&x.caption&&Number.isInteger(x.count)&&x.count>0);
      assert.ok(x.from.board&&x.from.spot&&x.to.board&&x.to.spot);
      if(x.cards){
        assert.ok(!bot);
        const state=x.from.board==='hand'&&x.from.spot.startsWith('hand:')?s:t;
        for(const face of x.cards)assert.equal(state.players[0].hand[face.index],face.art);
      }
    }
    if(s.turn===1&&o.id==='disc:aux2a')assert.deepEqual(steps(list),['station/disc:aux2a → path/path:0']);
    if(s.turn===1&&o.id==='hire:sailor:3'){
      assert.equal(steps(list)[0],'jobs/job:sailor:3 → station/worker:sailor:1');
      assert.equal(list[1].piece,'coin');assert.equal(list[1].count,6);
    }
    if(s.turn===1&&o.id==='trade:Shropshire'){
      assert.deepEqual(list[0].cards.map(x=>x.index),[0,2]);
      assert.equal(list[0].count,2);
    }
    if(s.turn===2&&o.id.startsWith('buy:'))assert.equal(steps(list)[0],'sheep/sheep:Dorset Horn → hand/discard');
    if(s.turn===3&&o.id==='house:8')assert.equal(steps(list)[0],'station/house:8 → harbours/port:a');
    if(s.turn===9&&o.id==='disc:aux4a')assert.equal(steps(list)[0],'station/disc:aux4a → posts/post:sea-a');
    if(s.turn===9&&o.id==='foresightA:1')assert.equal(steps(list)[0],'foresight/foresightA:1 → jobs/job:craftsman:3');
    if(s.turn===9&&o.id==='foresightB:1')assert.equal(steps(list)[0],'foresight/foresightB:1 → jobs/tile:2:2');
    if(!bot)lesson=afterChoice(lesson,s,o,t);
    s=t;
  }
  assert.equal(s.phase,'end');
  assert.deepEqual([...seen].sort(),['card','cert','coin','disc','exchange','gold','house','tile','worker']);
});

test('Rowan’s hand, discard choices and mystery objectives remain private',()=>{
  const {s,p}=fixture(1);
  p.hand=['Suffolk','Objective13','Ferry'];
  s.pending=[{type:'discard',n:1}];
  assert.deepEqual(run(s,'discard:Suffolk'),run(s,'discard:Objective13'));
  s.pending=[];p.deck=['Suffolk','Objective13'];p.hand=['Ferry','Suffolk'];
  const draw=run(s,'endTurn');
  assert.equal(draw[0].art,'');assert.ok(!draw[0].cards);
  assert.deepEqual(steps(draw),['hand/draw → hand/hand']);
  s.pending=[{type:'objective'}];
  assert.equal(run(s,'objective:draw')[0].art,'');
  assert.doesNotMatch(JSON.stringify(run(s,'objective:draw')),/Objective\d/);
});

test('Selecting an objective is only a preview. Commitment and its reward land separately',()=>{
  const {s,p}=fixture();
  p.hand=['Merino','Objective2'];
  assert.deepEqual(run(s,'play:Objective2'),[]);
  const next=act(s,'play:Objective2');
  const tx=run(next,'objective:effect');
  assert.deepEqual(steps(tx),['hand/hand:1 → collection/goal:Objective2','bank/coins → station/money']);
  assert.equal(tx[1].count,4);
  assert.equal(tx[0].art,'Objective2');
  assert.match(tx[0].caption,/3 VP/);
});

test('An action can replace itself, and a reshuffle can supply an entire refill',()=>{
  const {s,p}=fixture();
  p.hand=['Merino','Ferry'];p.deck=['Ferry'];
  s.pending=[{type:'playCard',card:'Ferry'}];
  const t=run(s,'card:money');
  assert.deepEqual(steps(t),['hand/hand:1 → hand/discard','hand/draw → hand/hand:1','bank/coins → station/money']);
  s.pending=[];p.deck=[];p.discard=['Merino','Southdown'];
  assert.deepEqual(steps(run(s,'endTurn')),['hand/discard → hand/draw','hand/draw → hand/hand:2']);
});

test('Clearing a hazard shows the collected tile, its actual reward and its cost',()=>{
  const {s}=fixture();
  s.pending=[{type:'hazard',cost:5}];s.hazards.rock1={type:'rock',fee:1,vp:3};
  const t=run(s,'clear:rock1');
  assert.deepEqual(steps(t),['trail/rock1 → collection/hazard:0','sheep/supply:Sheepdog → hand/discard','station/money → bank/coins']);
  s.supply.Sheepdog=0;
  assert.equal(run(s,'clear:rock1').length,2);
});

test('Public purchases identify the correct deck, duplicate counts and special worker reward',()=>{
  const {s,p}=fixture();
  p.money=20;s.sheepMarket=['Lincoln','Lincoln','Hampshire'];
  s.pending=[{type:'market',n:3}];
  const pair=run(s,'buy:Lincoln+Lincoln:3');
  assert.equal(pair[0].count,2);
  assert.equal(spot(pair[0].to),'hand/discard');
  s.pending=[{type:'specialSheep',cost:4}];
  assert.equal(steps(run(s,'buy:Hampshire:0'))[0],'sheep/sheep:Hampshire → hand/draw');
});

test('The playing seat supplies an off-turn exchange, even if the active seat differs',()=>{
  const {s}=fixture();
  const moves=run(s,'token:2',1);
  assert.deepEqual(steps(moves),['hand/draw → hand/hand','station/exchange → bank/exchange']);
  assert.equal(moves[0].count,2);
  assert.ok(!moves[0].cards);
});
