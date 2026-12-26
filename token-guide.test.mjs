import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './engine.js';
import {guideKey,tokenGuide,tokenHint} from './token-guide.js';

const keys='rider ship money gold cert exchange path disc house sheep objective building bonus hazard post port sailor shepherd craftsman shearer hand foresight master vp wool action aux'.split(' ');
const plans=['shepherd','shearer','builder','sailor','explorer'];
const photo=id=>'<img alt="" data-face="'+id+'">';
const icon=id=>'<svg data-symbol="'+id+'"></svg>';
const topics=html=>[...html.matchAll(/data-do="learn:([^"]+)"/g)].map(m=>m[1]);

test('The piece index reaches every scoring route and uses only reference links',()=>{
 const state=newGame({seed:170});
 const index=tokenGuide('all',state,0,photo,icon);
 assert.deepEqual(topics(index).sort(),[...keys].sort());
 const seen=new Set();
 for(const id of keys){
   const html=tokenGuide(id,state,0,photo,icon);
   assert.equal(guideKey(id),id);
   assert.ok(tokenHint(id).length>30);
   assert.match(html,/class="tg-example"/);
   assert.match(html,/data-do="winning:/);
   assert.match(html,/data-do="handbook:/);
   assert.doesNotMatch(html,/NaN|undefined|data-do="(?!(?:learn|winning|handbook):)/);
   for(const sub of topics(html))assert.ok(keys.includes(sub)||sub==='all',sub);
   for(const m of html.matchAll(/data-do="winning:([^"]+)"/g))seen.add(m[1]);
 }
 assert.deepEqual([...seen].sort(),plans.sort());
});
test('Token and action identifiers resolve to the right rule, price, bonus and piece',()=>{
 const s=newGame({seed:170});
 const expected={
   'job:sailor:3':'sailor','worker:shepherd:4':'shepherd','worker:craftsman:0':'craftsman','worker:shearer:1':'shearer',
   'gold:1':'gold','cert:3':'cert','coins':'money','ship':'ship','water:b':'ship','disc:capacity':'disc','ride':'rider',
   'path:7':'path','bird':'path','rock3':'hazard','flood2':'hazard','tile:4:2':'bonus','building:2a':'building',
   'house:8':'house','port:a':'port','post:sea-c':'post','foresightA:0':'foresight','foresightB:1':'foresight',
   'reveal:wool':'wool','card:Merino':'sheep','supply:Bonus8':'objective','Sheepdog':'action','goal:Objective4':'objective',
   'discard:0':'hand','hand:3':'hand','deck':'hand','aux:money':'aux','???':'all','__proto__':'all'
 };
 for(const [raw,key] of Object.entries(expected)){
    assert.equal(guideKey(raw),key,raw);
    assert.equal(tokenHint(raw),tokenHint(key));
 }
 assert.match(tokenGuide('disc:aux2a',s),/Certificate · White corners · Free/);
 assert.match(tokenGuide('disc:aux2a',s),/learn:cert.*Pay £2 for each temporary certificate/);
 assert.match(tokenGuide('disc:aux4a',s),/winning:explorer/);
 assert.match(tokenGuide('disc:wool2',s),/winning:shearer/);
 assert.match(tokenGuide('worker:sailor:1',s),/When hired, gain one gold/);
 assert.match(tokenGuide('job:sailor:3',s),/Market row 4 · £6/);
 assert.match(tokenGuide('house:8',s),/Pair with 10 for \+1 permanent certificate/);
 assert.match(tokenGuide('post:sea-y',s),/Foreign sheep 13 · £4 transport · 8 VP/);
 assert.match(tokenGuide('worker:sailor:1',s,0,photo,icon),/data-face="sailor"/);
});
test('Live stats are seat-specific, read only and safe for masked hands and untrusted names',()=>{
 const s=newGame({names:['One','<b>Player</b>','Three'],seed:14});
 const p=s.players[1];
 p.money=14;p.pathfinder=12;p.cert=2;p.permCert=1;
 const before=structuredClone(s);
 for(const k of keys)tokenGuide(k,s,1);
 assert.deepEqual(s,before);
 function hide(obj,k){Object.defineProperty(obj,k,{get(){throw Error('Read private '+k)}})}
 for(const q of s.players)for(const k of ['deck','discard','hand'])hide(q,k);
 for(const k of ['objectiveDeck','sheepStack','bagA','bagB','seed'])hide(s,k);
 for(const id of keys){
   const html=tokenGuide(id,s,1,photo,icon);
   assert.ok(html.includes('&lt;b&gt;Player&lt;/b&gt;'));
   assert.doesNotMatch(html,/NaN|undefined|<b>Player<\/b>/);
 }
 assert.match(tokenGuide('money',s,1),/£14.*Worth 2 VP/);
 assert.match(tokenGuide('cert',s,1),/2 of 3 temporary · 1 permanent/);
 assert.match(tokenGuide('path',s,1),/2 steps to 13 VP total/);
 assert.match(tokenGuide('money',s,0),/£7.*Worth 1 VP/);
});
