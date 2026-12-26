import test from 'node:test';
import assert from 'node:assert/strict';
import {act,choices,newGame,routes,score} from './engine.js';
import {hintFor,practiceRival} from './practice.js';
import {itinerary,objectivePlan} from './itinerary.js';
import {forecast} from './delivery.js';

const solo=seed=>act(newGame({names:['Taylor'],shuffle:true,seed}),'disc:aux2a');

test('Shuffled openings show actual tile faces and every later leg is reachable on the current board',()=>{
 const positions=new Set();
 for(let i=100;i<148;i++){
   const s=solo(Math.imul(i,2654435761)>>>0);
   const before=structuredClone(s);
   positions.add(Object.keys(s.buildings).find(k=>s.buildings[k].tile==='B'));
   const {option,trail}=hintFor(s);
   assert.deepEqual(s,before);
   assert.ok(['B','G'].includes(s.buildings[option.target].tile));
   assert.equal(trail[0],option.target);
   assert.equal(trail.at(-1),'Wellington');
   for(let j=1;j<trail.length;j++)assert.ok(routes(s,3,0,trail[j-1]).some(o=>o.target===trail[j]));
   assert.equal(hintFor(act(s,option.id)).option.id,'local:sail');
 }
 assert.equal(positions.size,8);
 assert.equal(solo(0).buildings.H.tile,'B');
 assert.equal(hintFor(solo(0)).option.id,'start:D');
 assert.equal(solo(60).buildings.D.tile,'B');
 assert.equal(hintFor(solo(60)).option.id,'start:D');
});

test('The plan responds to tolls and new buildings, using only visible information',()=>{
 const s=solo(0);
 s.phase='move';s.pending=[];
 const p=s.players[0],paths=choices(s).filter(o=>o.id.startsWith('move:'));
 const fee=paths.map(o=>({...o,cost:2}));
 const free={...fee[0],cost:0};
 const plan=itinerary(s,p,[fee[0],free],forecast(s,p));
 assert.equal(plan.option,free);
 s.buildings.p13={owner:1,tile:'3b',fee:1};
 const opts=choices(s),expected=hintFor(s,opts);
 const hide=(obj,key)=>Object.defineProperty(obj,key,{get(){throw Error('Unexpected read of '+key)}});
 for(const k of ['seed','bagA','bagB','sheepStack','objectiveDeck'])hide(s,k);
 for(const k of ['deck','discard'])hide(p,k);
 assert.deepEqual(hintFor(s,opts),expected);
});

test('G II uses the crew to finish C before the alternative action can forfeit the sails',()=>{
 let s=solo(7);
 Object.assign(s,{flipped:true,marker:4,phase:'action',pending:[]});
 Object.assign(s.players[0],{pos:'G',ship:'c',harbourIds:['a'],houses:1,storeSites:[8],
   posts:['sheep6','sea-a','sheep9'],hand:['Merino','Merino','Shropshire','Shropshire']});
 assert.equal(s.buildings.G.tile,'G');
 for(const move of ['local:sail','upgrade:c','house:9']){
   assert.equal(hintFor(s).option.id,move);
   s=act(s,move);
 }
 assert.equal(s.players[0].permCert,1);
 assert.ok(s.players[0].harbourIds.includes('c'));
 assert.equal(hintFor(s).option.id,'local:sail2');
 s=act(s,'endTurn');
 assert.match(choices(s).find(o=>o.target==='H').label,/B II/);
 assert.doesNotMatch(choices(s).find(o=>o.target==='H').label,/sail/i);
});

test('A saved certificate counts toward the shortfall and a double purchase needs cash and capacity',()=>{
 let s=newGame({names:['Taylor'],seed:1});
 for(const id of ['disc:aux2a','start:G','local:aux','aux:cert:1','endTurn'])s=act(s,id);
 const h=hintFor(s);
 assert.equal(h.sale.limit,4);
 assert.match(h.body,/£2 more.*£5.*£1 short/);
 s.players[0].aux[2]=2;
 s.flipped=true;
 assert.match(hintFor(s).body,/£4 for 2 certificates.*£6/);
 s.players[0].money=3;
 assert.match(hintFor(s).body,/£2 for 1 certificate/);
 s.players[0].money=5;s.players[0].certLimit=2;
 assert.match(hintFor(s).body,/£2 for 1 certificate/);
});

test('Objective planning rewards progress and reserves previously committed requirements',()=>{
 const s=solo(0),p=s.players[0];
 s.objectiveDisplay=['Objective2','Objective3'];
 p.pathfinder=5;p.houses=2;
 const opts=s.objectiveDisplay.map(card=>({card,id:'objective:'+card}));
 assert.equal(objectivePlan(s,p,opts).option.card,'Objective3');
 p.objectives=['Objective3'];
 s.buildings.p01={owner:0,tile:'1a'};
 s.buildings.p02={owner:0,tile:'2a'};
 p.hazards=[{type:'rock'}];
 assert.equal(objectivePlan(s,p,opts).option.card,'Objective2');
});

test('A safe last delivery secures the market token while a threatened sale keeps its warning',()=>{
 let s=solo(0);
 Object.assign(s,{phase:'move',pending:[],marker:6});
 Object.assign(s.players[0],{pos:'G',hand:['Merino','Southdown','Shropshire','Merino'],posts:[]});
 s.bonusMarket[6][2]={type:'token',vp:4};
 const h=hintFor(s);
 assert.equal(h.option.target,'Wellington');
 assert.match(h.why,/5 VP/);
 s.players[0].posts=['sheep1'];
 assert.notEqual(hintFor(s).option.target,'Wellington');
});

test('Replaying a shuffled game that formerly took both penalties leaves both avoidable losses out',()=>{
 let s=newGame({names:['Taylor','Hazel','Finn'],shuffle:true,seed:30});
 const plans=[null,'builder','sailor'];
 for(let i=0;i<1800&&s.phase!=='end';i++){
   const opts=choices(s);
   const o=s.actor===0?hintFor(s,opts).option:practiceRival(s,opts,plans[s.actor]);
   assert.ok(opts.includes(o));
   s=act(s,o.id);
 }
 assert.equal(s.phase,'end');
 const p=s.players[0];
 assert.ok(p.trips>=4);
 assert.ok(!p.posts.includes('sheep0'));
 assert.ok(!p.posts.includes('sheep1')||!p.posts.includes('sheep3'));
 assert.ok(score(s,0).rows['Trading posts']>0);
});
