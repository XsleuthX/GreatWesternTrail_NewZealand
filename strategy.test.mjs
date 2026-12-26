import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,choices,newGame} from './engine.js';
import {practiceRival} from './practice.js';
import {tutorialGame,coach,afterChoice} from './coach.js';
import {opening} from './lesson.js';
import {strategyView,strategyPick,strategyNote,strategyFinish,rowanInsight} from './strategy.js';

const paths=['shepherd','shearer','builder','sailor','explorer'];
test('Every scoring route offers real legal decisions after the guided trip and reaches final scoring',()=>{
 for(const path of paths){
   let {state:s,lesson}=tutorialGame();
   lesson.path=path;
   let n=0,alternatives=0,matching=0,insights=0;
   while(s.phase!=='end'){
     assert.ok(++n<600,path+' must not get stuck');
     const options=choices(s),tip=coach(s,lesson,options),pick=strategyPick(s,lesson,options,tip);
     const note=strategyNote(s,lesson,options,tip);
     if(s.actor===1){
       assert.equal(note,'');assert.equal(pick,null);
       const o=practiceRival(s,options),next=act(s,o.id);
       if(rowanInsight(s,o,next))insights++;
       s=next;
       continue;
     }
     assert.match(note,/data-do="strategy"/);
     if(lesson.index<opening.length){
       assert.equal(pick,null);assert.equal(tip.option.id,opening[lesson.index].id);
     }
     if(pick){
       assert.ok(options.includes(pick.option));
       assert.ok(pick.why.length>4);
       if(pick.option!==tip.option){
         alternatives++;assert.ok(note.includes('data-do="pick:'+options.indexOf(pick.option)+'"'));
       }else matching++;
     }
     const o=pick?.option||tip.option,next=act(s,o.id);
     lesson=afterChoice(lesson,s,o,next);s=next;
   }
   assert.equal(lesson.path,path);assert.equal(lesson.index,opening.length);
   assert.ok(lesson.progress.bought>0&&lesson.progress.wool>=3);
   assert.match(strategyFinish(s,lesson),/Practice goals/);
   assert.match(strategyFinish(s,lesson),/class="met"/);
   assert.ok(alternatives>0&&matching>0&&insights>0,path+' includes active comparisons');
   assert.doesNotMatch(strategyFinish(s,lesson),/undefined|NaN/);
   assert.doesNotMatch(strategyView(s,lesson),/choosePath:/);
 }
});
test('Hints, goals and opponent commentary never read a hidden pile or a rival hand',()=>{
 const s=newGame({seed:170}),p=s.players[0];
 s.phase='action';s.pending=[{type:'objective'}];s.actor=0;
 s.objectiveDisplay=['Objective2','Objective3','Objective4','Objective5'];
 const options=choices(s);
 const after=structuredClone(s);
 function conceal(obj,k){Object.defineProperty(obj,k,{get(){throw Error('Private '+k)}})}
 for(const state of [s,after]){
   for(const player of state.players)conceal(player,'deck');
   for(const k of ['hand','discard'])conceal(state.players[1],k);
   for(const k of ['bagA','bagB','objectiveDeck','sheepStack'])conceal(state,k);
 }
 for(const path of paths){
   const html=strategyView(s,{path});
   assert.equal((html.match(/data-do="choosePath:/g)||[]).length,5);
   assert.doesNotMatch(html,/NaN|undefined/);
   assert.equal(strategyNote(s,{path,paused:true},options,null),'');
   assert.equal(strategyPick(s,{path,paused:true},options,null),null);
 }
 assert.equal(strategyPick(s,{path:'builder'},options,null).option.id,'objective:Objective2');
 p.pathfinder=5;
 assert.equal(strategyPick(s,{path:'explorer'},options,null).option.id,'objective:Objective3');
 assert.deepEqual(p.objectives,[]);
 s.actor=1;
 after.players[1].pathfinder=5;
 assert.match(rowanInsight(s,{id:'local:path'},after),/3 VP/);
});
test('A route comparison reflects new thresholds, repeated wool destinations and current crew',()=>{
 const s=newGame({seed:170}),p=s.players[0];
 p.pathfinder=12;p.workers.shearer=2;p.hand=['Merino','Merino','English Leicester','Southdown'];
 const view=strategyView(s,{path:'explorer'});
 assert.match(view,/2 steps to reach 14 for 13 VP total/);
 assert.match(view,/2 shearers · 5 wool/);
 p.posts.push('wool5');p.pathfinder=16;
 const changed=strategyView(s,{path:'shearer'});
 assert.match(changed,/Local wool 5 is filled/);
 assert.match(changed,/15 track VP/);
});
