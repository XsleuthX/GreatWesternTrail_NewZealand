import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {newGame} from './engine.js';

// Production injects a generated illustration atlas. Stub only the image URLs.
const {outputFiles}=await build({
  stdin:{contents:"export * from './player-view.js';export {stationBoard} from './station.js';",resolveDir:fileURLToPath(new URL('.',import.meta.url))},
  bundle:true,write:false,format:'esm',
  plugins:[{name:'test-art',setup(b){
    b.onResolve({filter:/^\.\/\.art\.json$/},()=>({path:'art',namespace:'test-art'}));
    b.onLoad({filter:/.*/,namespace:'test-art'},()=>({loader:'json',contents:JSON.stringify({Merino:'merino.webp',shepherd:'shepherd.webp'})}));
  }}]
});
const {seatStrip,playersView,stationBoard}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const game=()=>newGame({seed:123,names:['A <b>','Rowan','Kai','Ari']});

test('Acting, viewed and human seats are distinct, including follow and spectator modes',()=>{
  const s=game();
  s.actor=2;
  const html=seatStrip(s,1,0,[1,2,3],true);
  assert.equal((html.match(/data-do="viewSeat:/g)||[]).length,4);
  assert.match(html,/class="pv-seat pv-acting" data-do="viewSeat:2" aria-pressed="false"/);
  assert.match(html,/data-do="viewSeat:1" aria-pressed="true"/);
  assert.match(html,/data-do="followSeat" aria-pressed="true"/);
  assert.match(html,/data-do="allSeats"/);
  assert.match(html,/A &lt;b&gt; · You/);
  assert.match(html,/Rowan · AI/);
  assert.doesNotMatch(seatStrip(s,2,-1,[0,1,2,3]),/You/);
  s.phase='end';
  assert.doesNotMatch(seatStrip(s,2,-1,[0,1,2,3]),/pv-acting|followSeat/);
});

test('Open hands are inspect-only and never include cards from other piles',()=>{
  const s=game();
  const p=s.players[0];
  p.hand=['Merino','English Leicester','Merino'];
  p.deck=['unseen-deck'];
  p.discard=['unseen-discard'];
  p.workers.shepherd=3;
  s.players[1].hand=[];
  s.players[2].hand=[null,null];
  const html=playersView(s,3,-1,[0,1,2,3]);
  assert.equal((html.match(/data-do="viewBoard:/g)||[]).length,4);
  assert.equal((html.match(/data-do="viewSeat:/g)||[]).length,4);
  assert.equal((html.match(/data-do="openCard:0:Merino"/g)||[]).length,2);
  assert.match(html,/src="merino.webp"/);
  assert.match(html,/data-do="openCard:0:English Leicester"/);
  assert.match(html,/No cards in hand/);
  assert.match(html,/data-do="learn:shepherd" aria-label="Shepherd · 3 of 5/);
  assert.match(html,/A &lt;b&gt; · AI/);
  assert.doesNotMatch(html,/ · You<|unseen|data-do="card:|data-do="openCard:2:|data-option=|data-offer=/);
});

test('Flock hides masked piles, escapes names and preserves visible discard animation indices',()=>{
  const s=game(),p=s.players[0];
  p.hand=[null,null,null,null];
  p.discard=[null,null];
  const hidden=stationBoard(s,0,[],'flock');
  assert.match(hidden,/A &lt;b&gt;’s hand · 4/);
  assert.match(hidden,/Discard pile · 2/);
  assert.equal(hidden.match(/Face down/g).length,2);
  assert.doesNotMatch(hidden,/data-do="card:|null/);
  p.discard=['Merino','English Leicester'];
  const shown=stationBoard(s,0,[],'flock');
  assert.match(shown,/data-do="card:English Leicester" data-spot="discard:1".*data-do="card:Merino" data-spot="discard:0"/);
  assert.deepEqual(p.discard,['Merino','English Leicester']);
});
