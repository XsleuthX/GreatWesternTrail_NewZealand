import test from 'node:test';
import assert from 'node:assert/strict';
import {act,choices,newGame} from './engine.js';
import {afterChoice,coach,tutorialGame} from './coach.js';
import {practiceRival} from './practice.js';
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
    const o=bot?practiceRival(s,options):coach(s,lesson,options).option;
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

// Same hidden zones as the room server. Nothing here can consult a draw
// pile, an opponent's card, or a pending choice's private arguments.
function roomView(s,viewer){
  const {seed,sheepStack,objectiveDeck,bagA,bagB,...publicState}=s;
  const mask=a=>Array(a.length).fill(null);
  return {...publicState,
    prompt:s.actor!==viewer&&['playCard','playObjective'].includes(s.pending[0]?.type)?'Choosing a card action':s.prompt,
    pending:s.pending.map(({type})=>({type})),
    players:s.players.map(p=>({...p,deck:mask(p.deck),hand:p.id===viewer?p.hand:mask(p.hand),
      discard:p.id===viewer?p.discard:mask(p.discard)}))};
}

test('Online viewers and local seats observe the same movements without sending private option IDs',()=>{
  let {state:s,lesson}=tutorialGame();
  const kinds=new Set();
  for(let i=0;s.phase!=='end'&&i<600;i++){
    const opts=choices(s),o=s.actor?practiceRival(s,opts):coach(s,lesson,opts).option;
    const next=act(s,o.id);
    for(const viewer of [0,1]){
      const event={player:s.actor,...(viewer===s.actor?o:o.path?{path:o.path,sea:!!o.sea}:o.id.startsWith('foresightB:')?{id:o.id}:{})};
      const observed=transfers(roomView(s,viewer),event,roomView(next,viewer),viewer);
      const expected=transfers(s,o,next,viewer);
      const signature=moves=>moves.map(({from,to,art,count,cards,piece})=>({from,to,art,count,cards,piece}));
      assert.deepEqual(signature(observed),signature(expected),o.id+' on turn '+s.turn);
      if(viewer!==s.actor){
        assert.ok(observed.every(t=>!t.cards));
        if(observed.length)kinds.add(o.id.split(':')[0]);
      }
    }
    if(!s.actor)lesson=afterChoice(lesson,s,o,next);
    s=next;
  }
  assert.equal(s.phase,'end');
  for(const kind of ['hire','buy','place','disc','house','foresightA','foresightB','endTurn'])assert.ok(kinds.has(kind));
});

test('A third seat sees its off-turn draw while observers and hotseat handoffs see backs',()=>{
  const s=newGame({names:['Anne','Ben','Cora','Dev'],seed:3});
  s.active=s.actor=0;s.phase='action';s.pending=[];
  const p=s.players[2];p.deck=['Objective17','Suffolk'];p.hand=['Sheepdog'];
  const next=act(s,'token:2',2);
  for(const viewer of [0,1,2,3,-1]){
    const event={player:2,...(viewer===2?{id:'token:2'}:{})};
    const local=transfers(s,event,next,viewer);
    const online=transfers(roomView(s,viewer),event,roomView(next,viewer),viewer);
    assert.deepEqual(online,local);
    assert.equal(local[0].count,2);
    if(viewer===2){
      assert.deepEqual(local[0].cards,[{index:1,art:'Suffolk'},{index:2,art:'Objective17'}]);
    }else{
      assert.ok(!local[0].cards);
      assert.doesNotMatch(JSON.stringify(local),/Objective17|Suffolk|Sheepdog/);
    }
    const end=act(next,'discard:Objective17',2);
    const discard=transfers(roomView(next,viewer),{player:2},roomView(end,viewer),viewer);
    assert.equal(discard[0].art,viewer===2?'Objective17':'');
  }
  const discard=act(s,'token:1',2);
  assert.equal(transfers(roomView(s,0),{},roomView(discard,0),0)[0].count,1);
});

test('An open room can animate a discarded pair without exposing either pile',()=>{
  const s=newGame({names:['Anne','Ben'],seed:8});
  s.active=s.actor=1;s.phase='action';s.pending=[{type:'trade'}];
  s.players[1].hand=['Merino','Shropshire','Merino','Sheepdog'];
  const next=structuredClone(s);
  next.players[1].hand=['Shropshire','Sheepdog'];
  next.players[1].discard.push('Merino','Merino');
  const before=roomView(s,0),after=roomView(next,0);
  before.players[1].hand=s.players[1].hand;
  after.players[1].hand=next.players[1].hand;
  assert.deepEqual(after.players[1].discard,[null,null]);
  const publicMove={player:1};
  assert.deepEqual(transfers(before,publicMove,after,1)[0].cards,[{index:0,art:'Merino'},{index:2,art:'Merino'}]);
  assert.equal(transfers(before,publicMove,after,0)[0].cards,undefined);
});

test('Public first-seat handoff hides private cards even when full state is available',()=>{
  const {s,p}=fixture();
  p.hand=['Merino','Objective1','Ferry'];p.deck=['Objective17'];
  const next=act(s,'endTurn');
  const handoff=transfers(s,'endTurn',next,-1);
  assert.equal(handoff[0].art,'');
  assert.ok(!handoff[0].cards);
  assert.doesNotMatch(JSON.stringify(handoff),/Objective|Ferry|Merino/);
});

test('A remote rider pays each owner and hazard along the chosen road',()=>{
  const {s,p}=fixture(1);
  s.phase='move';p.pos='A';p.money=8;
  s.buildings.p02={tile:'1a',owner:0,fee:1};
  s.hazards.p03={type:'flood',fee:2,vp:3};
  const ride=choices(s).find(o=>o.id==='move:A-p02-p03-B');
  const next=act(s,ride.id);
  const result=transfers(roomView(s,0),{player:1,path:ride.path,sea:false},roomView(next,0),0);
  assert.deepEqual(steps(result),['station/money → trail/p02','station/money → bank/coins']);
  assert.deepEqual(result.map(x=>x.count),[1,2]);
});

test('A room can show a worker reward purchase at the top of the player’s deck',()=>{
  const {s,p}=fixture(1);
  p.money=15;s.sheepMarket=['Hampshire'];s.pending=[{type:'specialSheep',cost:4}];
  const t=act(s,'buy:Hampshire:0');
  const result=transfers(roomView(s,0),{player:1},roomView(t,0),0);
  assert.equal(steps(result)[0],'sheep/sheep:Hampshire → hand/draw');
  assert.equal(result[0].art,'Hampshire');
});

test('Public Foresight B slot resolves an identical refill, with a fallback for older servers',()=>{
  const {s}=fixture(1);
  s.pending=[{type:'foresightB'},{type:'home'}];
  s.foresightB[1]=s.foresightB[0];
  s.bagB.push(s.foresightB[1]);
  const next=act(s,'foresightB:1');
  const beforeView=roomView(s,0),afterView=roomView(next,0);
  assert.deepEqual(beforeView.foresightB,afterView.foresightB);
  const [m]=transfers(beforeView,{player:1,id:'foresightB:1'},afterView,0);
  assert.equal(m.from.spot,'foresightB:1');
  assert.ok(m.to.spot.startsWith('tile:'));
  const [fallback]=transfers(beforeView,{player:1},afterView,0);
  assert.deepEqual(m.to,fallback.to);
  assert.equal(m.art,fallback.art);
});
