import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,choices,act,score} from './engine.js';
import {turnStatus,turnHelp} from './turn-track.js';
import {suggest} from './practice.js';
import {rivals,trackPlan,planMetric,marginHTML,plansHTML} from './rivals.js';

const at=(s,extra)=>turnStatus(s,choices(s),extra);

test('The two faces of B each have a shared either/or slot and one other action',()=>{
 let s=newGame({seed:47});
 assert.equal(at(s).labels[0],'Set up');
 s=act(s,'disc:aux2a');
 assert.match(at(s).note,/first stop/);
 s=act(s,'start:B');
 for(const flipped of [false,true]){
   const state={...s,flipped};
   const tracker=at(state);
   assert.equal(tracker.index,1);
   assert.equal(tracker.local.length,2);
   assert.ok(tracker.aux);
   assert.equal(tracker.local.flat().length,3);
   assert.match(turnHelp(tracker),/ or /);
   const again=act(act(state,'local:objective'),'back');
   assert.deepEqual(at(again),tracker);
   const after=act(state,'local:path');
   assert.equal(at(after).aux,false);
   assert.equal(at(after).used,1);
   assert.equal(at(after).local.length,1);
   const hidden=at(state,{showChoices:false});
   assert.equal(hidden.local.length,0);
 }
});

test('Alternative closes the location, refill respects final turns, movement returns next trip',()=>{
 let s=act(act(newGame({seed:10}),'disc:aux0'),'start:D');
 s=act(s,'auxiliary');
 s=act(s,choices(s).find(o=>o.id.startsWith('aux:money')).id);
 assert.ok(at(s).ready);
 assert.equal(at(s).index,2);
 assert.ok(at(s).finish);
 assert.equal(at({...s,finalBy:0}).labels[2],'No refill');
 assert.equal(at(s,{review:true}).index,3);
 assert.equal(at({...s,phase:'move'}).index,0);
});

test('A complete AI game records the four stages of Wellington and only public strategy outcomes',()=>{
 let s=newGame({names:rivals.map(r=>r.name),seed:8}),notes={};
 const ids=rivals.map(r=>r.id),stages=new Set();
 for(let n=0;s.phase!=='end'&&n<1400;n++){
   const plan=ids[s.actor],opts=choices(s),step=turnStatus(s,opts);
   const o=suggest(s,opts,plan);
   if(step.port!=null)stages.add(step.port);
   const after=act(s,o.id);
   const previous=JSON.stringify(notes);
   const event=trackPlan(notes,s,o,after,plan);
   assert.equal(JSON.stringify(notes),previous);
   assert.doesNotMatch(String(event.reason),/undefined|NaN/);
   notes=event.notes;s=after;
 }
 assert.equal(s.phase,'end');
 assert.deepEqual([...stages],[0,1,2,3]);
 const totals=s.players.map(p=>score(s,p.id));
 assert.ok(notes[0].marketVP>0);
 assert.ok(notes[3].sales>0);
 assert.match(planMetric(s,1,'builder',notes),new RegExp(totals[1].rows.Buildings+' building VP'));
 const html=plansHTML(s,ids,notes,0,totals);
 assert.doesNotMatch(html,/undefined|NaN/);
 for(const p of s.players)assert.ok(html.includes(totals[p.id].total+' VP total'));
 assert.ok(marginHTML(s,totals));
});

test('The final comparison separates overall margin from the biggest category advantage',()=>{
 const s=newGame({names:['<Rowan>','Bea','Finn'],seed:9});
 const totals=[{total:35,rows:{Posts:6,Others:29}},{total:12,rows:{Posts:0,Others:12}},{total:17,rows:{Posts:-19,Others:36}}];
 const html=marginHTML(s,totals);
 assert.match(html,/&lt;Rowan&gt; led Finn by 18 VP/);
 assert.match(html,/25 VP gap/);
});
