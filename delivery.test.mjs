import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,choices,score} from './engine.js';
import {hintFor,suggest} from './practice.js';
import {forecast} from './delivery.js';
import {coach} from './coach.js';
import {strategyPick} from './strategy.js';

function income(patch={},pending={}){
 const s=newGame({seed:3,names:['A','B']});
 const p=s.players[0];
 Object.assign(p,{pos:'Wellington',hand:['Merino','Southdown','Shropshire','Merino'],exchange:0,posts:['sheep1']},patch);
 s.phase='action';s.pending=[{type:'income',...pending}];
 return s;
}
function takeHint(s,id){
 const options=choices(s),hint=hintFor(s,options);
 assert.ok(options.includes(hint.option));
 assert.equal(hint.option.id,id);
 assert.doesNotMatch([hint.title,hint.body,hint.why].join(' '),/undefined|NaN/);
 return act(s,id);
}
test('Count duplicates once, bridge 5 to 6 and keep unused certificates',()=>{
 let s=income({cert:3});
 const {base,spend,current,best}=forecast(s,s.players[0]);
 assert.deepEqual([base,spend,current.vp,best.vp],[5,1,-3,0]);
 s=takeHint(s,'certs:1');
 s=takeHint(s,'reveal:breed');
 assert.equal(s.players[0].cert,2);
 assert.deepEqual(s.players[0].hand,['Merino']);
 s=takeHint(s,'post:sheep6');
 s=act(s,'disc:aux0');
 assert.equal(score(s,0).rows['Trading posts'],0);
});
test('Correct an excessive certificate setting and include a deselected breed',()=>{
 let s=income({cert:3},{certs:3,selected:['Shropshire','Merino']});
 s=takeHint(s,'reveal:toggle:Southdown');
 s=takeHint(s,'certs:1');
 s=takeHint(s,'reveal:breed');
 assert.equal(s.pending[0].n,6);
});
test('An open foreign post avoids the pair. Occupied and inaccessible posts do not count',()=>{
 for(const [harbourIds,posts,id] of [
  [['a'],['sheep3'],'sea-a'],[[],['sheep3'],'sheep1'],[['a'],['sheep1','sea-a'],'sheep3']
 ]){
   const s=takeHint(income({posts,harbourIds}),'reveal:breed');
   takeHint(s,'post:'+id);
 }
});
test('Try an exchange if necessary and available. Never exchange after locking the price',()=>{
 let s=income({exchange:1});
 takeHint(s,'token:2');
 s.players[0].deck=['Merino'];s.players[0].discard=[];
 takeHint(s,'token:1');
 s=act(s,'reveal:breed');
 assert.match(hintFor(s).body,/3 VP/);
 s=takeHint(s,'post:sheep3');
 assert.notEqual(suggest(s).id,'post:back');
});
test('When a player picked a losing post, change it before releasing a disc',()=>{
 for(const id of ['sheep0','sheep3']){
   let s=act(income({permCert:1}),'reveal:breed');
   s=act(s,'post:'+id);
   s=takeHint(s,'post:back');
   s=takeHint(s,'post:sheep6');
   assert.ok(suggest(s).id.startsWith('disc:'));
 }
});
test('Forced losses are priced honestly, including a lost harbour disc',()=>{
 const s=income({posts:['sheep1','sheep3'],discs:[],harbourIds:['x','b']});
 const sale=forecast(s,s.players[0]);
 assert.equal(sale.best.vp,-9);
 const locked=takeHint(s,'reveal:breed');
 const selected=takeHint(locked,'post:sheep0');
 const after=takeHint(selected,'disc:from-b');
 assert.equal(score(after,0).total-score(locked,0).total,-9+Math.floor(after.players[0].money/5)-Math.floor(locked.players[0].money/5));
 const empty=income({discs:[],harbourIds:[]});
 assert.ok(forecast(empty,empty.players[0]).best.empty);
});
test('A post requires both transport and a usable disc even when the sale value qualifies',()=>{
 const s=income({posts:['sheep6'],permCert:4,discs:['hand2'],money:2});
 assert.equal(forecast(s,s.players[0]).best.q.id,'sheep9');
 assert.notEqual(forecast(s,s.players[0],1).best.q.id,'sheep9');
});
test('Before the ride, explain a safe detour. On the last turn a stop can avoid delivery',()=>{
 const s=income({pos:'G',aux:[1,1,1,0,0]});
 s.pending=[];s.phase='move';
 const opts=choices(s),h=hintFor(s,opts);
 assert.equal(h.option.target,'H');
 assert.match(h.body,/certificate/i);
 const l={index:-1,path:'explorer',learned:[]};
 const guide=coach(s,l,opts);
 assert.equal(guide.option,h.option);
 assert.ok(guide.urgent);
 assert.equal(strategyPick(s,l,opts,guide),null);
 const atStop=act(s,h.option.id);
 takeHint(takeHint(atStop,'auxiliary'),'aux:cert:1');
 s.finalBy=1;
 assert.equal(suggest(s).target,'H');
});
test('No future draw, shuffle seed or opponent hand is read, whichever seat asks',()=>{
 const s=income({cert:2});
 s.active=s.actor=1;
 s.players.reverse().forEach((p,id)=>p.id=id);
 const opts=choices(s),before=structuredClone(s),expected=hintFor(s,opts);
 assert.deepEqual(s,before);
 const hide=(obj,key)=>Object.defineProperty(obj,key,{get(){throw Error('Read '+key)}});
 for(const key of ['seed','objectiveDeck','sheepStack','bagA','bagB'])hide(s,key);
 for(const p of s.players){hide(p,'deck');hide(p,'discard')}
 hide(s.players[0],'hand');
 assert.deepEqual(hintFor(s,opts),expected);
});

test('A safe low post leaves room for a lesson goal, but a penalty takes priority',()=>{
 const s=income({pos:'H',money:3,aux:[1,1,1,0,1],posts:[]});
 s.pending=[{type:'aux',n:1}];
 const l={index:-1,path:'builder',learned:[]};
 const options=choices(s);
 assert.equal(strategyPick(s,l,options,coach(s,l,options)).option.id,'aux:money:1');
 s.players[0].posts.push('sheep1');
 const guide=coach(s,l,options);
 assert.equal(guide.option.id,'aux:cert:1');
 assert.equal(strategyPick(s,l,options,guide),null);
});
