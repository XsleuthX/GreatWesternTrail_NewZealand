import test from 'node:test';
import assert from 'node:assert/strict';
import {portChoices, initPorts, portScore, objectiveCards, harbours} from './ports.js';
import {newGame, act, choices} from './engine.js';

// Check the port rules without a canvas, networking or a particular shuffle.
function table(){
  const p={id:0,hand:[],deck:[],discard:[],hazards:[],cert:0,gold:1,exchange:1,pathfinder:0,steps:3,limit:4,money:0,
    workers:{sailor:1,shearer:1,shepherd:1,craftsman:1}};
  const s={players:[p],buildings:{},bonusStacks:['Bonus1','Bonus3','Bonus8','Bonus10'],pending:[]};
  const values={'English Leicester':[2,2],Corriedale:[3,2],'Dorset Horn':[3,3],Merino:[2,3],Lincoln:[2,4],Shropshire:[1,1]};
  const cards={...objectiveCards,...Object.fromEntries(Object.entries(values).map(([name,[breed,wool]])=>[name,{name,breed,wool}]))};
  const gain=id=>p.discard.push(id);
  const ctx={shuffle:a=>a,log:()=>{},gain,supply:gain,cards,push:(...next)=>s.pending.unshift(...next),
    path:n=>p.pathfinder+=n,gold:n=>p.gold+=n,cert:n=>p.cert+=n};
  initPorts(s,ctx);
  const request=(type,n)=>s.pending.unshift({type,n});
  const choices=()=>portChoices(s,p,s.pending[0],ctx);
  const has=id=>choices().some(c=>c.id===id);
  function play(...ids){
    for(const id of ids){
      const options=choices();
      const selected=options.find(c=>c.id===id);
      assert.ok(selected,id+' unavailable in '+s.pending[0]?.type+' '+options.map(o=>o.id));
      s.pending.shift();
      selected.run();
    }
  }
  return {p,s,has,request,choices,play,score:()=>portScore(s,p)};
}

test('Setup offers only affordable white discs and seeds five distinct harbourmasters',()=>{
  const {p,s,has,request,play}=table();
  request('firstDisc');
  assert.equal(new Set(Object.values(s.harbourmasters)).size,5);
  assert.equal(p.discs.length,16);
  assert.equal(s.objectiveDisplay.length,4);
  assert.equal(s.objectiveDeck.length,20);
  assert.equal(has('disc:step'),false);
  assert.equal(has('disc:cert1'),false);
  play('disc:aux3a');
  assert.equal(p.aux[3],1);
  assert.equal(p.discs.length,15);
});

test('pp. 9–10: three distinct breeds, two temporary certificates, post 9, objective and duplicate kept',()=>{
  const {p,s,has,request,play}=table();
  p.hand=['English Leicester','English Leicester','Dorset Horn','Corriedale'];
  p.cert=3;
  request('income');
  play('certs:2','reveal:breed');
  assert.deepEqual(p.hand,['English Leicester']);
  assert.equal(p.cert,1);
  assert.equal(p.money,10);
  assert.equal(has('post:sheep12'),false);
  assert.equal(has('post:sea-a'),false);
  play('post:sheep9');
  assert.equal(has('disc:hand2'),false);
  play('disc:aux1');
  assert.equal(has('objective:draw'),false);
  play('objective:Objective1');
  assert.equal(p.money,7);
  assert.equal(p.discard.at(-1),'Objective1');
  assert.equal(s.objectiveDisplay.length,4);
  assert.equal(s.objectiveDeck.length,19);
  request('deliver',10);
  assert.equal(has('post:sheep9'),false);
});

test('p. 16: wool 9, £5 transport, disc and Romney',()=>{
  const {p,request,play,has,score}=table();
  p.hand=['Merino','Lincoln','Shropshire','Merino'];
  p.permWool=1;
  request('wool',3);
  play('reveal:wool');
  assert.equal(p.money,9);
  assert.equal(has('post:sheep9'),false);
  play('post:wool9','disc:cert2');
  assert.equal(p.permCert,1);
  assert.equal(p.money,4);
  assert.equal(p.discard.at(-1),'Romney');
  assert.deepEqual(p.hand,['Merino']);
  assert.equal(score().posts,1);
});

test('p. 15: sailing two steps requires a third step to upgrade, and the same harbour cannot be upgraded twice',()=>{
  const {p,s,request,play,has,choices}=table();
  p.ship='a';
  p.money=2;
  request('sail',2);
  assert.equal(has('upgrade:v'),false);
  assert.equal(has('sail:v'),true);
  s.pending[0].n=3;
  assert.equal(choices().find(c=>c.id==='upgrade:v').path,undefined);
  play('upgrade:v');
  assert.deepEqual(choices().find(c=>c.id==='house:0').path,['a','b','v']);
  play('house:0');
  assert.equal(p.ship,'v');
  assert.equal(p.money,0);
  assert.equal(p.houses,1);
  assert.deepEqual(p.discard,['Kotare']);
  p.money=5;
  request('sail',3);
  assert.equal(has('upgrade:v'),false);
});

test('Two approaches, one disc. Harbourmaster costs a hired worker.',()=>{
  const {p,s,request,play,has,score}=table();
  p.ship='m';
  p.workers.sailor=2;
  p.money=9;
  s.harbourmasters.h='worker';
  request('sail',1);
  play('upgrade:m','disc:aux2a','master:sailor');
  assert.equal(p.permCert,1);
  assert.equal(p.workers.sailor,1);
  assert.equal(s.harbourmasters.h,null);
  assert.equal(score().masters,2);
  assert.equal(p.discard.at(-1),'Bonus3');
  p.ship='h';
  request('sail',1);
  assert.equal(has('upgrade:h'),false);
  assert.equal(Object.keys(harbours).length,18);
});

test('Remote placement leaves the vessel in place. Pairing houses unlocks permanent wool and foreign posts.',()=>{
  const {p,request,has,play}=table();
  request('remote',3);
  assert.equal(has('upgrade:b'),false);
  assert.equal(has('sail:a'),false);
  assert.equal(has('upgrade:c'),false);
  play('upgrade:a','house:0');
  assert.equal(p.ship,'dock');
  request('remote',4);
  play('upgrade:c','house:1');
  assert.equal(p.permWool,1);
  request('deliver',5);
  play('post:sea-a','disc:aux0');
  assert.equal(p.gold,2);
});

test('Objective optimisation keeps commitments, allocates repeated tasks once, and avoids optional penalties',()=>{
  const {p,s,score}=table();
  p.objectives=['Objective4','Objective3'];
  p.hazards.push({type:'flood'});
  p.pathfinder=5;
  p.houses=4;
  p.hand.push('Bonus9','Bonus8');
  assert.equal(score().objectives,4);
  p.houses=5;
  assert.equal(score().objectives,6);
  p.objectives=['Objective21','Objective22'];
  p.workers.shearer=2;
  p.hand=['Lincoln'];
  s.buildings.p11={owner:0,crafts:4};
  assert.equal(score().objectives,0);
  s.buildings.p12={owner:0,crafts:1};
  assert.equal(score().objectives,6);
});

test('Scoring sees local adjacency, repeat deliveries, terminal harbour pairs and two storehouse rewards',()=>{
  const {p,score}=table();
  p.posts=['sheep1','sheep3','sheep0','sheep0','sheep21','wool13','wool13','sea-ab'];
  p.harbourIds=['aj','u','k'];
  p.storeSites=[1,2,3,4];
  assert.equal(score().posts,-3-16+13+6+17);
  assert.equal(score().harbours,6+4+4+4+4);
  assert.equal(score().stores,6);
});

test('p. 17 example: 12 Pathfinder spaces and two buildings yield 9 VP, dropping to 3 without the post',()=>{
  const {p,s,score}=table();
  p.objectives=['Objective11','Objective14','Objective22'];
  p.pathfinder=12;
  p.deck=['Lincoln'];
  s.buildings.p03={owner:0,crafts:4};
  s.buildings.p13={owner:0,crafts:1};
  p.posts=['wool13'];
  assert.equal(score().objectives,9);
  p.posts=[];
  assert.equal(score().objectives,3);
});

test('Common and bonus objectives resolve their own rewards and matching task requirements',()=>{
  const {p,s,has,request,play,score}=table();
  assert.equal(Object.keys(objectiveCards).length,27);
  request('objective');
  assert.ok(has('objective:draw'));
  play('objective:draw');
  assert.equal(p.discard.pop(),'Objective24');
  p.hand=['Objective21','Bonus8','Bonus9','Bonus10'];
  for(const id of [...p.hand]){
    s.pending.push({type:'playObjective',card:id});
    play(id==='Objective21'?'objective:one':'objective:effect');
  }
  assert.equal(p.money,12);
  assert.equal(p.cert,1);
  assert.equal(p.hand.length,0);
  assert.equal(score().objectives,-15);
  p.discard=['Corriedale','Bonus1'];
  p.houses=4;
  p.pathfinder=3;
  p.workers.shearer=2;
  s.buildings.p18={owner:0,crafts:1};
  assert.equal(score().objectives,15);
});

test('All eight harbourmaster conditions use independent resources, including optional objectives and Set 1 ferries',()=>{
  const {p,s,score}=table();
  p.objectives=['Objective1'];
  p.hand=['Bonus10','Bonus1','Ferry','Bonus2'];
  p.houses=5;
  p.cert=3;
  p.permCert=1;
  p.hazards=[{type:'rock'},{type:'flood'}];
  p.pathfinder=16;
  p.workers.sailor=4;
  s.buildings.p03={owner:0,crafts:1};
  s.buildings.p13={owner:1,crafts:6};
  for(const [id,n] of Object.entries({worker:3,ferry:2,path:6,cert:4,goals:2,build:1,hazard:2,store:2})){
    p.masters=[id];
    assert.equal(score().masters,n,id);
  }
  assert.equal(score().objectives,1);
});

test('p. 20: a forced delivery may use a dark disc on white or transfer a medium harbour disc',()=>{
  const {p,request,play,has,score}=table();
  p.discs=['step'];
  p.harbourIds=['p','v'];
  request('deliver',1);
  play('post:sheep1','disc:step');
  assert.equal(p.money,5);
  assert.equal(p.steps,4);
  request('deliver',3);
  play('post:sheep3');
  assert.equal(has('disc:from-v'),false);
  play('disc:from-p');
  assert.deepEqual(p.harbourIds,['v']);
  assert.equal(score().harbours,2);
  assert.equal(score().posts,-3);
});

test('pp. 15, 20: a medium harbour can use a real transfer after its fee leaves too little for removal',()=>{
  const {p,request,play,has,score}=table();
  p.ship='b';
  p.money=2;
  p.discs=['cert1'];
  p.harbourIds=['v','x','h'];
  request('sail',1);
  play('upgrade:b');
  assert.ok(has('disc:from-h'));
  assert.ok(has('disc:from-x'));
  assert.equal(has('disc:from-v'),false);
  assert.equal(has('disc:none'),false);
  assert.equal(has('disc:cert1'),false);
  play('disc:from-x');
  assert.equal(p.money,0);
  assert.deepEqual(p.discs,['cert1']);
  assert.equal(p.permCert,0);
  assert.deepEqual(p.harbourIds,['v','h','b']);
  assert.deepEqual(p.discard,['Bonus1']);
  assert.equal(score().harbours,2+3+1);
});

test('A transfer cannot bypass the harbour fee, an empty board, an affordable disc, or a stricter delivery cost',()=>{
  const {p,request,play,has}=table();
  p.ship='b';
  p.discs=['cert1'];
  p.harbourIds=['x'];
  p.money=1;
  request('sail',1);
  assert.equal(has('upgrade:b'),false);
  p.money=2;
  p.discs=[];
  assert.equal(has('upgrade:b'),false);
  p.discs=['cert1'];
  p.harbourIds=['v'];
  assert.equal(has('upgrade:b'),false,'No transferable disc');
  p.harbourIds=['x'];
  p.money=6;
  play('upgrade:b');
  assert.ok(has('disc:cert1'));
  assert.equal(has('disc:from-x'),false);
  play('upgrade:back','port:skip');
  request('deliver',9);
  assert.equal(has('post:sheep9'),false,'A £3 transport cost cannot force a transfer when removal alone costs £4');
  assert.ok(has('post:sheep6'));
});

test('p. 15: a vacated harbour stays upgraded through both approaches after saving and resuming',()=>{
  for(const destination of ['delivery','harbour']){
    let s=newGame({names:['Mara','Ari'],seed:17});
    s.phase='action';
    s.pending=[{type:'sail',n:1}];
    const p=s.players[0];
    delete p.vacatedHarbours; // Saved before upgrade history was introduced.
    Object.assign(p,{ship:'h',money:4,discs:['aux0','cert1']});
    p.workers.sailor=2;
    for(const id of ['upgrade:h','disc:aux0','port:skip'])s=act(s,id);
    if(destination==='delivery'){
      s.pending=[{type:'deliver',n:3}];
      s=act(s,'post:sheep3');
    }else{
      Object.assign(s.players[0],{ship:'b',money:2});
      s.pending=[{type:'sail',n:1}];
      s=act(s,'upgrade:b');
    }
    s=act(JSON.parse(JSON.stringify(s)),'disc:from-h');
    s=JSON.parse(JSON.stringify(s));
    assert.equal(s.players[0].harbourIds.includes('h'),false);
    assert.ok(s.harbourmasters.h,'The original harbourmaster was forfeited');
    s.pending=[{type:'sail',n:1}];
    s.players[0].money=12;
    for(const approach of ['h','m']){
      s.players[0].ship=approach;
      const ids=choices(s).map(o=>o.id);
      assert.ok(ids.some(id=>id.startsWith('sail:')));
      assert.ok(!ids.includes('upgrade:'+approach));
    }
  }
});

test('Annex H requires a sheep, while E offers the spare shearer draw',()=>{
  const {p,s,request,has,play}=table();
  p.permWool=2;
  request('wool',1);
  assert.equal(has('reveal:wool'),false);
  play('port:skip');
  p.hand=['Merino','Lincoln'];
  request('wool',1);
  assert.equal(has('reveal:toggle:Lincoln'),false);
  play('reveal:toggle:Merino','reveal:wool','port:skip');
  assert.deepEqual(p.hand,['Lincoln']);
  assert.equal(p.money,5);
  s.pending.push({type:'wool',n:1,cycle:true});
  assert.ok(has('wool:draw'));
});

test('Finishing a route resets the ship, takes the compass card and offers each immediate storehouse bonus',()=>{
  const {p,s,request,play}=table();
  p.money=6;
  p.ship='k';
  p.storeSites=[5,7];
  p.houses=2;
  request('sail',1);
  play('upgrade:k','house:6');
  assert.equal(p.ship,'dock');
  assert.deepEqual(p.discard,['Bonus10']);
  assert.equal(s.pending.length,2);
  play('port:skip','store:gain');
  assert.equal(p.exchange,1);
  assert.equal(p.money,5);
});
