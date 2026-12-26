import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,choices,spacesLeft,routes} from './engine.js';
import {marketRace,questionFor,saleGroups} from './table-lessons.js';
import {advice} from './coach.js';
import {comparison,compareHTML} from './compare.js';
import {hintFor} from './practice.js';
import {portFit} from './itinerary.js';
import {posts} from './ports.js';

const play=(s,...ids)=>ids.reduce((state,id)=>act(state,id),s);
const solo=(seed=1)=>newGame({names:['Taylor'],seed});
const arrive=()=>play(solo(),'disc:aux2a','start:H','endTurn','move:H-Wellington');
const menu=(s,id)=>choices(s).find(o=>o.id===id);

test('The sailing lesson checks the actual flock against the foreign post',()=>{
 const p=arrive().players[0],target=posts.find(q=>q.id==='sea-a');
 assert.match(portFit(p,target),/£3, £2 short of Foreign sheep 5/);
 p.cert=2;
 assert.match(portFit(p,target),/with 2 saved certificates/);
 p.hand.push('Merino');
 assert.match(portFit(p,target),/£5 without spending/);
});

test('The two hand previews match the actual sale, including duplicates and omitted sheep',()=>{
 const s=arrive();
 for(const current of [s,act(s,'reveal:toggle:Southdown')]){
   const o=menu(current,'reveal:breed'),hand=current.players[0].hand;
   const {discard,keep}=saleGroups(current.players[0],o);
   const next=act(current,o.id).players[0];
   assert.deepEqual(next.hand,keep);
   assert.deepEqual(next.discard,discard);
   assert.equal(new Set(discard).size,discard.length);
   assert.equal(discard.length+keep.length,hand.length);
   assert.equal(questionFor(current,choices(current),o).answer,String(keep.length));
 }
 const wool=play(solo(0),'disc:aux2a','start:E','local:wool');
 const o=menu(wool,'reveal:wool');
 assert.equal(o.sale.selected.length,1);
 assert.equal(questionFor(wool,choices(wool),o).answer,'3');
 assert.deepEqual(saleGroups(wool.players[0],o).keep,act(wool,o.id).players[0].hand);
});

test('Before income Hint can rescue a sale with a Sheepdog. A selection closes that window',()=>{
 const s=arrive(),p=s.players[0];
 p.hand=['Shropshire','Shropshire','Sheepdog','Merino'];
 p.posts=['sheep1','sheep3'];
 assert.equal(hintFor(s).option.id,'play:Sheepdog');
 const locked=act(s,'reveal:toggle:Merino');
 assert.equal(menu(locked,'play:Sheepdog'),undefined);
 assert.notEqual(hintFor(locked).option.id,'play:Sheepdog');
 p.cert=2;
 const o=menu(s,'certs:1');
 assert.equal(questionFor(s,choices(s),o).answer,'£'+menu(act(s,o.id),'reveal:breed').sale.sum);
});

test('The clock ignores earlier holes and warns only about rivals within a normal ride',()=>{
 const s=newGame({seed:5,names:['Taylor','Sam','Pat']});
 const [p,r,t]=s.players;
 s.phase='move';s.pending=[];s.marker=6;
 s.bonusMarket[6]=[null,{vp:1},null,null];
 s.bonusMarket[0][3]=null;
 assert.equal(spacesLeft(s),2);
 p.pos='E';r.pos='H';t.pos='start';
 assert.equal(marketRace(s,p).close,false);
 t.pos='G';
 const race=marketRace(s,p);
 assert.equal(race.close,true);
 assert.match(race.text,/Sam, Pat/);
 const tip=hintFor(s);
 assert.ok(routes(s,p.steps,p.id,tip.option.target).some(r=>r.target==='Wellington'));
 assert.deepEqual(tip.trail,[tip.option.target,'Wellington']);
 r.hand=['Suffolk'];t.deck=[];
 assert.deepEqual(marketRace(s,p),race);
 assert.deepEqual(hintFor(s),tip);
 s.bonusMarket[6][2]={vp:1};p.pos='H';
 assert.equal(hintFor(s).option.target,'Wellington');
 assert.equal(marketRace(s,p).left,1);
 s.finalBy=1;
 assert.equal(marketRace(s,p),undefined);
});

test('One spare certificate space is shown honestly and Hint avoids a wasted double fee',()=>{
 const s=play(solo(),'disc:aux2a','start:C');
 const p=s.players[0];
 p.aux[2]=2;p.cert=2;
 const aux=act(s,'local:aux');
 assert.equal(menu(aux,'aux:cert:2').label,'Gain 1 certificate');
 assert.equal(hintFor(aux).option.id,'aux:cert:1');
});

test('All four seats can inspect live hints throughout a shuffled match without changing play',()=>{
 let s=newGame({seed:73,shuffle:true,names:['One','Two','Three','Four']});
 const asked=new Set(),compared=new Set();
 for(let i=0;s.phase!=='end';i++){
   assert.ok(i<1600);
   const before=JSON.stringify(s),opts=choices(s),tip=hintFor(s,opts),o=tip.option;
   assert.ok(opts.includes(o));
   const q=questionFor(s,opts,o);
   const details=tip.title?tip:advice(s,o);
   const alternate=comparison(s,null,opts,tip,null,true)?.alternate;
   const html=compareHTML(s,null,opts,tip,null,true);
   assert.doesNotMatch([details.body,details.why,html,JSON.stringify(q)].join(' '),/undefined|NaN/);
   if(q){asked.add(s.actor);assert.notEqual(q.answer,q.other)}
   if(alternate){
     compared.add(s.actor);
     assert.ok(opts.includes(alternate)&&alternate!==o);
     assert.ok(html.includes('data-do="pick:'+opts.indexOf(alternate)+'"'));
   }
   assert.equal(JSON.stringify(s),before);
   s=act(s,o.id);
 }
 assert.equal(asked.size,4);
 assert.equal(compared.size,4);
});
