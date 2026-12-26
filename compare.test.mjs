import test from 'node:test';
import assert from 'node:assert/strict';
import {act,choices} from './engine.js';
import {tutorialGame,coach,afterChoice} from './coach.js';
import {strategyPick} from './strategy.js';
import {practiceRival} from './practice.js';
import {comparison,compareHTML} from './compare.js';

test('Opening choices explain the value of a trade, hire, certificate and delivery before committing',()=>{
 let {state:s,lesson}=tutorialGame();
 const seen=[];
 for(let i=0;i<150&&s.players[0].trips===0;i++){
   const opts=choices(s);
   if(s.actor){s=act(s,practiceRival(s,opts).id);continue}
   const tip=coach(s,lesson,opts),o=tip.option,data=comparison(s,lesson,opts,tip);
   if(o.id==='local:pair'){
     assert.match(data.first,/£9/);assert.match(data.second,/£7/);seen.push('order');
   }
   if(o.id==='trade:Shropshire'){
     assert.match(data.first,/£2 in breeding/);assert.match(data.second,/£1 in breeding/);seen.push('pair');
   }
   if(o.id==='hire:sailor:3'){
     assert.match(data.first,/£6 · £3 left/);assert.match(data.first,/crew/);seen.push('hire');
   }
   if(o.id==='certs:1'){
     assert.match(data.first,/£5 income/);assert.match(data.second,/£4 income/);
     assert.match(data.lesson,/Foreign sheep 5/);seen.push('sale');
   }
   if(o.id==='post:sea-a'){
     assert.equal(data.alternate.id,'post:sheep0');assert.match(data.first,/1 gold/);
     assert.match(data.second,/-8 VP.*£6/);seen.push('post');
   }
   const next=act(s,o.id);
   lesson=afterChoice(lesson,s,o,next);s=next;
 }
 assert.deepEqual(seen,['order','pair','hire','sale','post']);
});

test('The suggested plot is compared with a different road and the current hazard fees',()=>{
 const {state:s,lesson}=tutorialGame();
 const p=s.players[0];
 p.pos='D';p.pathfinder=6;p.gold=1;
 s.phase='action';s.pending=[{type:'build',tile:'1a',rate:2}];
 s.hazards.flood1={type:'flood',fee:2,vp:3};
 const opts=choices(s),tip={option:opts.find(x=>x.id==='place:p03')};
 const a=comparison(s,lesson,opts,tip);
 assert.equal(a.alternate.id,'place:p12');
 assert.match(a.first,/A → B · next trip · \+1 gold.*£2 on each 1a/);
 assert.match(a.second,/E → F · ahead · \+2 gold.*risk action/);
 assert.match(a.lesson,/£2 in hazard fees/);
 const html=compareHTML(s,lesson,opts,tip);
 assert.match(html,/lesson-compare" open/);
 assert.match(html,new RegExp('Compare '+opts.filter(o=>o.id.startsWith('place:')).length+' plots'));
 assert.equal(act(s,a.alternate.id).buildings.p12.tile,'1a');
 p.gold=5;
 assert.match(comparison(s,lesson,opts,tip).first,/gold storage full/);
 p.feeFree=true;
 assert.doesNotMatch(comparison(s,lesson,opts,tip).lesson,/hazard fees/);
 assert.equal(compareHTML(s,{...lesson,paused:true},opts,tip),'');
 assert.equal(compareHTML(s,lesson,[tip.option],tip),'');
});

test('Every comparison points at an actual legal alternative and ignores hidden information',()=>{
 for(const path of ['builder','shearer','shepherd','sailor','explorer']){
   let {state:s,lesson}=tutorialGame();
   lesson.path=path;
   let count=0;
   for(let i=0;i<650&&s.phase!=='end';i++){
     const opts=choices(s),tip=coach(s,lesson,opts);
     if(s.actor){
       assert.equal(compareHTML(s,lesson,opts,tip),'');
       s=act(s,practiceRival(s,opts).id);continue;
     }
     const pick=strategyPick(s,lesson,opts,tip);
     const shown=pick&&pick.option!==tip.option?{...tip,option:pick.option,alternative:tip.option}:tip;
     const html=compareHTML(s,lesson,opts,shown);
     if(html){
       count++;
       assert.doesNotMatch(html,/NaN|undefined|null|Infinity/);
       const idx=Number(html.match(/data-do="pick:(\d+)"/)[1]);
       const alternate=opts[idx];
       assert.ok(alternate&&alternate!==shown.option);
       assert.doesNotThrow(()=>act(s,alternate.id));
       const masked={...s,seed:null,objectiveDeck:null,bagA:null,bagB:null,sheepStack:null,
         players:s.players.map(p=>({...p,deck:null,hand:p.id?null:p.hand,discard:p.id?null:p.discard}))};
       assert.equal(compareHTML(masked,lesson,opts,shown),html);
     }
     const next=act(s,shown.option.id);
     lesson=afterChoice(lesson,s,shown.option,next);s=next;
   }
   assert.equal(s.phase,'end');assert.ok(count>35,path+' should offer repeated comparisons');
 }
});
