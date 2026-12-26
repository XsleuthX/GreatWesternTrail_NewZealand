// node delivery-benchmark.mjs [--start 0] [--seeds 12] [--spread] [--json]
// Seat 0 always takes the same unplanned suggestion as the Hint button.
// Each roster plays both layouts for every seed, in the game's rival order.
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {act,choices,newGame,score} from './engine.js';
import {suggest} from './practice.js';
import {rivals} from './rivals.js';

const {values}=parseArgs({options:{
  start:{type:'string',default:'0'},seeds:{type:'string',default:'12'},json:{type:'boolean'},spread:{type:'boolean'}
}});
const start=Number(values.start),seeds=Number(values.seeds);
assert.ok(Number.isInteger(start)&&start>=0&&Number.isInteger(seeds)&&seeds>0&&start+seeds<=2**32,
  'Choose a nonnegative starting seed and positive seed count within the 32-bit seed range.');
const lineups=Array.from({length:2**rivals.length},(_,mask)=>rivals.filter((_,i)=>mask&(1<<i)))
  .filter(group=>group.length===2||group.length===3);

function play(seed,shuffle,group){
  const names=['Hint',...group.map(r=>r.name)],plans=[null,...group.map(r=>r.id)];
  const moves=names.map(()=>0),turnsBySeat=names.map(()=>0);
  let s=newGame({seed,names,shuffle}),decisions=0;
  try{
    while(s.phase!=='end'){
      assert.ok(++decisions<=1800,'Decision limit exceeded');
      const seat=s.actor,options=choices(s);
      const choice=seat===0?suggest(s,options):suggest(s,options,plans[seat]);
      assert.ok(choice&&options.some(o=>o.id===choice.id),'Missing or illegal action');
      moves[seat]++;
      if(choice.id==='endTurn')turnsBySeat[seat]++;
      const next=act(s,choice.id);
      assert.ok(next.turn===s.turn||next.turn===s.turn+1,'Invalid turn transition');
      s=next;
    }
    assert.equal(s.marker,7);
    assert.equal(s.turn,turnsBySeat.reduce((a,b)=>a+b,0));
    const totals=s.players.map(p=>score(s,p.id)),scores=totals.map(t=>t.total),rows=totals.map(t=>t.rows);
    for(const t of totals){
      assert.ok(Number.isFinite(t.total));
      assert.equal(Object.values(t.rows).reduce((a,b)=>a+b,0),t.total);
    }
    assert.deepEqual(s.winners,s.players.filter(p=>scores[p.id]===Math.max(...scores)).map(p=>p.id));
    const trips=s.players.map(p=>p.trips),posts=s.players.map(p=>p.posts);
    const sheep0=posts.map(ids=>ids.filter(id=>id==='sheep0').length);
    const lowPair=posts.map(ids=>ids.includes('sheep1')&&ids.includes('sheep3'));
    return {count:group.length,names,plans,seed,shuffle,turns:s.turn,decisions,moves,turnsBySeat,
      winners:s.winners,scores,rows,trips,sheep0,lowPair,posts};
  }catch(error){
    throw new Error(JSON.stringify({seed,shuffle,names,decisions,turn:s.turn,actor:s.actor,prompt:s.prompt}),{cause:error});
  }
}

function summarize(games){
  const sum=f=>games.reduce((n,g)=>n+Number(f(g)),0);
  const mean=f=>Number((sum(f)/games.length).toFixed(3));
  return {games:games.length,zeroGames:sum(g=>g.sheep0[0]>0),zeroPosts:sum(g=>g.sheep0[0]),
    pairGames:sum(g=>g.lowPair[0]),either:sum(g=>g.sheep0[0]>0||g.lowPair[0]),
    postVP:mean(g=>g.rows[0]['Trading posts']),totalVP:mean(g=>g.scores[0]),trips:mean(g=>g.trips[0]),
    wins:sum(g=>g.winners.length===1&&g.winners[0]===0),ties:sum(g=>g.winners.length>1&&g.winners.includes(0))};
}

const games=[];
// Neighbouring seeds often give the same final neutral tile. Multiplying by
// an odd constant samples distant seeds without repeating a 32-bit value.
for(let i=start;i<start+seeds;i++){
  const seed=values.spread?Math.imul(i,2654435761)>>>0:i;
  for(const shuffle of [false,true])for(const group of lineups)games.push(play(seed,shuffle,group));
}
if(values.json)console.log(JSON.stringify(games));
else{
  console.log('Hint seat, '+(values.spread?'spread indices ':'seeds ')+start+'–'+(start+seeds-1)+'. Games with a zero post or the 1 + 3 pair can overlap.');
  console.log('VP and trips are averages. Wins exclude ties. Ties count only shared first places.');
  console.table({
    '2 AI':summarize(games.filter(g=>g.count===2)),
    '3 AI':summarize(games.filter(g=>g.count===3)),
    fixed:summarize(games.filter(g=>!g.shuffle)),
    shuffled:summarize(games.filter(g=>g.shuffle)),
    all:summarize(games)
  });
}
