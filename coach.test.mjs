import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,choices,score} from './engine.js';
import {practiceRival} from './practice.js';
import {opening} from './lesson.js';
import {tutorialGame,afterChoice,coach,nextReview} from './coach.js';

function simulate(branch){
 let {state:s,lesson:l}=tutorialGame(),n=0;
 const quizzes=[];
 while(s.phase!=='end'&&n++<700){
   const options=choices(s);
   assert.ok(options.length>0);
   const tip=coach(s,l,options);
   if(s.actor===1){
     assert.equal(tip,null);
     s=act(s,practiceRival(s,options).id);
     continue;
   }
   const key=nextReview(s,l);
   if(key){
     quizzes.push(key);l.checks[key]=true;
     assert.notEqual(nextReview(s,l),key);
   }
   assert.ok(tip&&options.includes(tip.option));
   assert.ok(tip.body&&tip.why&&tip.title);
   assert.doesNotMatch(tip.title+tip.body+tip.why,/undefined|NaN/);
   if(l.index===-1)assert.equal(tip.opening,false);
   let pick=tip.option;
   if(l.index===branch){
     pick=options.find(o=>o.id!==tip.option.id&&o.id!=='back')||pick;
   }
   const s2=act(s,pick.id);
   l=afterChoice(l,s,pick,s2);
   ({s,l}=JSON.parse(JSON.stringify({s:s2,l})));
 }
 assert.equal(s.phase,'end');
 assert.equal(coach(s,l),null);
 assert.equal(s.winners.includes(0),score(s,0).total>=score(s,1).total);
 return {s,l,quizzes};
}
test('Tutorial completes the scripted visit, all three checks and guided open play',()=>{
 const {s,l,quizzes}=simulate(null);
 assert.equal(l.index,opening.length);
 assert.equal(l.first.income,5);
 assert.equal(l.first.breeds,2);
 assert.equal(l.first.post,'Foreign sheep 5');
 assert.ok(l.learned.includes('build'));
 assert.ok(s.players[0].trips>1);
 assert.deepEqual(quizzes,['delivery','sides','late']);
});
test('Advice follows a different starting ability, first stop, route or sale to scoring',()=>{
 for(const branch of [0,1,8,26]){
   const {l}=simulate(branch);
   assert.equal(l.index,-1);
 }
});
test('Pausing hides the lesson and leaves legal options, cards and costs unchanged',()=>{
 const {state,lesson}=tutorialGame(),before=structuredClone(state);
 const options=choices(state);
 assert.equal(coach(state,{...lesson,paused:true}),null);
 assert.ok(coach(state,lesson).opening);
 assert.deepEqual(choices(state),options);
 assert.deepEqual(state,before);
});
test('The two certificate choices at 9b share a single action',()=>{
 const {state:s}=tutorialGame();
 s.pending=[];s.phase='action';s.players[0].pos='p02';s.buildings.p02={owner:0,tile:'9b'};
 for(const n of [1,2]){
   const next=act(s,n===1?'local:cert1':'local:cert');
   assert.equal(next.players[0].cert,n);
   assert.equal(choices(next).some(x=>x.id.startsWith('local:cert')),false);
 }
});
