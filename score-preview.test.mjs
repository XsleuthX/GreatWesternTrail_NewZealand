import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,choices,act,score} from './engine.js';
import {posts} from './ports.js';
import {scorePreview,previewHTML} from './score-preview.js';

function at(type,params={}){
  const s=newGame({seed:15});
  s.phase='action';
  s.pending=[{type,...params}];
  s.players[0].money=25;
  return s;
}
const offer=(s,id)=>choices(s).find(o=>o.id===id)||assert.fail('Missing '+id);
const preview=(s,id)=>scorePreview(s,offer(s,id));
const direct=s=>{
  const rows=score(s,0).rows;
  return Object.entries(rows).reduce((n,[k,v])=>n+(['Objectives','Harbourmasters','Pounds'].includes(k)?0:v),0);
};
function check(s,id){
  const item=preview(s,id),next=act(s,id);
  assert.equal(item.vp,direct(next)-direct(s),'Direct score of '+id);
  return next;
}

test('All 18 posts project the same printed, pair, Romney and disc VP as the final tally',()=>{
  for(const q of posts){
    const s=at('deliver',{n:24,wool:q.wool}),p=s.players[0];
    if(q.sea)p.harbourIds.push(q.sea);
    if(q.id==='sheep1')p.posts.push('sheep3');
    if(q.id==='sheep3')p.posts.push('sheep1');
    if(q.repeat)p.posts.push(q.id);
    const id='post:'+q.id,post=preview(s,id),disc=act(s,id);
    assert.equal(post.vp,direct(act(disc,'disc:aux0'))-direct(s),id);
    for(const {id:action} of choices(disc).filter(a=>a.id.startsWith('disc:'))){
      check(disc,action);
      // Online room snapshots strip the pending post ID and hidden piles.
      const room={...disc,pending:[{type:'postDisc'}],players:disc.players.map(p=>({...p,
        hand:[],deck:[],discard:[]}))};
      assert.deepEqual(scorePreview(room,offer(disc,action)),preview(disc,action));
    }
  }
});

test('The player sees the 0 post and 1 + 3 pair penalty before collecting income',()=>{
  const s=at('income'),p=s.players[0];
  p.hand=['Merino'];
  p.posts=['sheep1'];
  p.cert=1;
  assert.equal(preview(s,'reveal:breed').vp,-8);
  assert.equal(preview(s,'certs:1').vp,-3);
  const sale=act(act(s,'certs:1'),'reveal:breed');
  assert.match(previewHTML(sale,offer(sale,'post:sheep3')),/loss.*−3 VP.*Posts 0 → −3.*1 \+ 3/);
  assert.equal(preview(sale,'post:sheep0').vp,-8);
});

test('No phantom rewards when the flock supply runs out or no disc can be placed',()=>{
  const s=at('deliver',{wool:true,n:9});
  s.supply.Romney=0;
  const post=preview(s,'post:wool9');
  assert.match(post.note,/No Romney/);
  assert.equal(post.vp,1);
  const forced=at('deliver',{n:1,wool:false});
  forced.players[0].discs=[];
  assert.equal(preview(forced,'post:sheep0').vp,0);
  check(act(forced,'post:sheep0'),'disc:none');
});

test('Forced medium harbour transfers and harbourmaster appointments show their opportunity cost',()=>{
  const s=at('deliver',{n:1,wool:false}),p=s.players[0];
  p.discs=[];p.harbourIds=['h','p'];
  assert.equal(preview(s,'post:sheep1').vp,-3);
  const next=act(s,'post:sheep1');
  check(next,'disc:from-h');
  check(next,'disc:from-p');
  const appoint=at('master',{port:'h'});
  appoint.harbourmasters.h='hazard';
  appoint.players[0].workers.sailor=5;
  appoint.players[0].pathfinder=2;
  assert.equal(preview(appoint,'master:sailor').vp,-1);
  check(appoint,'master:sailor');
  check(appoint,'master:forfeit:sailor');
});

test('Transport and ability costs are both visible on the last disc choice',()=>{
  const s=at('deliver',{wool:false,n:12});
  const next=act(s,'post:sheep12');
  for(const {id} of choices(next).filter(o=>o.id.startsWith('disc:'))){
    const paid=act(next,id).players[0].money;
    if(paid!==next.players[0].money)assert.ok(preview(next,id).note.endsWith('£'+paid+' left'));
  }
});

test('New buildings, replacements, hand size, harbour links and store pairs show the net gain',()=>{
  const build=at('build',{rate:2});
  build.players[0].pathfinder=16;
  build.buildings.p03={tile:'1a',owner:0,crafts:1,vp:1};
  const placement=act(build,'build:3a');
  assert.equal(preview(placement,'place:p03').vp,2);
  check(placement,'place:p03');
  check(act(at('deliver',{n:12}),'post:sheep12'),'disc:hand2');
  const sea=at('upgradePort',{target:'u',remote:true}),p=sea.players[0];
  p.harbourIds=['aj','k'];
  p.storeSites=[1,3];p.houses=2;
  assert.equal(preview(sea,'house:2').vp,14);
  check(sea,'house:2');
  check(sea,'house:4');
});

test('Objectives explain the difference between holding and committing a card',()=>{
  const s=at('objective');
  s.objectiveDisplay=['Objective1'];
  const option=offer(s,'objective:Objective1');
  assert.match(previewHTML(s,option),/Up to 3 VP.*Optional/);
  s.pending=[];
  for(const id of ['Objective1','Bonus8']){
    s.players[0].hand=[id];
    const played=act(s,'play:'+id);
    const o=offer(played,'objective:effect');
    const publicState={...played,pending:[{type:'playObjective'}]};
    assert.match(previewHTML(played,o),id==='Bonus8'?/\+4 \/ −4 VP/:/\+3 \/ −3 VP/);
    assert.deepEqual(scorePreview(publicState,o),preview(played,o.id));
    assert.equal(preview(played,'objective:forfeit').risk,true);
  }
});

test('Market cards, the last worker, Pathfinder milestones and the market token use the live board',()=>{
  const s=at('market',{n:4});
  s.sheepMarket=['Suffolk','Hampshire'];
  const o=choices(s).find(x=>x.id.startsWith('buy:Suffolk:'));
  check(s,o.id);
  const job=at('hire',{mod:0});
  job.jobs.sailor=[0];
  job.players[0].workers.sailor=4;
  check(job,'hire:sailor:0');
  const path=at('aux',{n:1});
  path.players[0].pathfinder=4;path.players[0].aux[4]=1;
  check(path,'aux:path:1');
  const end=at('foresightB');
  end.marker=6;
  end.bonusMarket[6][2]={vp:3};
  check(end,'foresightB:0');
});

test('Any hidden card read or mutation fails the preview',()=>{
  const s=at('income'),o=offer(s,'reveal:breed');
  const expected=previewHTML(s,o);
  for(const p of s.players){
    for(const key of ['deck','discard','hand'])Object.defineProperty(p,key,{get(){throw Error('Read '+key)}});
    Object.freeze(p);
  }
  Object.freeze(s);
  assert.equal(previewHTML(s,o),expected);
});
