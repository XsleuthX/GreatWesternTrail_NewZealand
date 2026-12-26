import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WebSocket} from 'ws';
import {createRoomServer} from './server.mjs';

// Independent connections use only the same protocol that the web UI sees.
async function table(t){
  const storage=mkdtempSync(join(tmpdir(),'gwt-nz-'));
  let server,base;
  const sockets=new Set();
  async function start(){
    server=createRoomServer({storage});
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    base='127.0.0.1:'+server.address().port;
  }
  async function stop(){
    for(const ws of sockets)ws.terminate();
    sockets.clear();
    if(server?.listening)await new Promise(done=>server.close(done));
  }
  t.after(async()=>{await stop();rmSync(storage,{recursive:true,force:true})});
  async function connect(){
    const ws=new WebSocket('ws://'+base+'/play');
    sockets.add(ws);
    const queue=[],waiters=[];
    ws.on('message',data=>{
      const msg=JSON.parse(data.toString());
      if(waiters.length)waiters.shift()(msg);
      else queue.push(msg);
    });
    await once(ws,'open');
    return {
      send:data=>ws.send(JSON.stringify(data)),
      read:()=>queue.length?Promise.resolve(queue.shift()):new Promise(done=>waiters.push(done))
    };
  }
  await start();
  return {connect,start,stop,base,storage};
}

test('An open table requires consent, reveals only hands and retains seat permissions after restart',{timeout:15000},async t=>{
  const {connect,start,stop}=await table(t);
  const host=await connect(),guest=await connect(),third=await connect();
  host.send({type:'create',count:3,name:'Riley',openHand:true});
  const lobby=await host.read(),room=lobby.room;
  assert.equal(lobby.openHand,true);
  assert.equal(lobby.state,null);
  const invitation={type:'join',room,name:'Sam'};
  for(const wrong of [{},{openHand:true},{acceptOpenHand:'true'}]){
    guest.send({...invitation,...wrong});
    assert.deepEqual(await guest.read(),{type:'openHandNotice',room,openHand:true});
  }
  guest.send({type:'act',id:'disc:aux2a',revision:lobby.revision});
  assert.equal((await guest.read()).type,'error');
  guest.send({...invitation,acceptOpenHand:true});
  const waiting=await Promise.all([host.read(),guest.read()]);
  for(const snapshot of waiting){
    assert.equal(snapshot.openHand,true);
    assert.equal(snapshot.state,null);
    assert.equal(snapshot.revision,lobby.revision+1);
    assert.deepEqual(snapshot.names,['Riley','Sam']);
  }
  third.send({type:'join',room,name:'Ash'});
  assert.equal((await third.read()).type,'openHandNotice');
  third.send({type:'join',room,name:'Ash',acceptOpenHand:true,openHand:false});
  const all=clients=>Promise.all(clients.map(client=>client.read()));
  const members=[host,guest,third];
  const initial=await all(members);
  const verify=views=>{
    for(const [i,msg] of views.entries()){
      assert.equal(msg.seat,i);
      assert.equal(msg.openHand,true);
      for(const p of msg.state.players){
        assert.deepEqual(p.hand,views[p.id].state.players[p.id].hand);
        assert.ok(p.hand.every(Boolean));
        assert.ok(p.deck.length>0&&p.deck.every(card=>card===null));
        if(p.id!==i)assert.ok(p.discard.every(card=>card===null));
      }
      for(const key of ['seed','bagA','bagB','objectiveDeck','sheepStack'])assert.ok(!(key in msg.state));
    }
  };
  verify(initial);
  assert.deepEqual(initial[0].state.players.map(p=>p.hand.length),[4,5,6]);
  let current=initial;
  async function play(i,id){
    assert.ok(current[i].options.some(o=>o.id===id),id);
    members[i].send({type:'act',revision:current[i].revision,id,openHand:false});
    current=await all(members);
    verify(current);
  }
  const reject=async(client,revision,seat,id)=>{
    client.send({type:'act',revision,seat,id});
    assert.equal((await client.read()).type,'error');
  };
  await reject(guest,current[1].revision,0,'disc:aux2a');
  await play(0,'disc:aux2a');
  await play(0,'start:A');
  await play(0,'endTurn');
  const discard=current[1].options.find(o=>o.id.startsWith('discard:')).id;
  await reject(host,current[0].revision,1,discard);
  await play(1,discard);
  assert.ok(current[1].state.players[1].discard[0]);
  assert.deepEqual(current[0].state.players[1].discard,[null]);
  await stop();await start();
  const resumed=await Promise.all(initial.map(()=>connect()));
  resumed.forEach((client,i)=>client.send({type:'resume',room,token:initial[i].token,openHand:false}));
  assert.deepEqual(await all(resumed),current);
  await reject(resumed[2],current[2].revision,1,'disc:aux2a');
});

test('A private online table survives restart and plays through final scoring',{timeout:30000},async t=>{
  const {connect,start,stop,base,storage}=await table(t);
  const first=await connect(),second=await connect();
  first.send({type:'create',name:'Pia',count:2,shuffle:false});
  const lobby=await first.read();
  assert.equal(lobby.state,null);
  assert.equal(lobby.seat,0);
  assert.match(lobby.room,/^[A-Z2-9]{6}$/);
  const room=lobby.room;
  second.send({type:'join',name:'Morgan',room:room.toLowerCase(),openHand:true,acceptOpenHand:true});
  const initial=await Promise.all([first.read(),second.read()]);
  assert.notEqual(initial[0].token,initial[1].token);
  assert.equal(initial[0].token,lobby.token);
  assert.equal((await fetch('http://'+base+'/.rooms/'+room+'.json')).status,404);
  const saved=readFileSync(join(storage,room+'.json'),'utf8');
  for(const [i,msg] of initial.entries()){
    assert.equal(msg.openHand,false);
    assert.equal(msg.seat,i);
    assert.equal(msg.scores,null);
    assert.equal(saved.includes(msg.token),false);
    assert.equal(JSON.stringify(msg).includes(initial[1-i].token),false);
    assert.ok(msg.state.players[i].hand.every(Boolean));
    assert.ok(msg.state.players[1-i].hand.every(card=>card===null));
    assert.ok(msg.state.players.every(p=>p.deck.length&&p.deck.every(card=>card===null)));
    for(const key of ['seed','bagA','bagB','objectiveDeck','sheepStack'])assert.ok(!(key in msg.state));
    assert.deepEqual(msg.state.pending,[{type:'firstDisc'},{type:'start'}]);
  }
  const revision=initial[0].revision;
  const command={type:'act',id:initial[0].options[0].id,revision};
  second.send(command);
  assert.equal((await second.read()).type,'error');
  first.send(command);
  const next=await Promise.all([first.read(),second.read()]);
  assert.equal(next[0].revision,revision+1);
  assert.equal(next[1].state.pending[0].type,'start');
  first.send(command);
  assert.equal((await first.read()).type,'error');
  assert.deepEqual(await first.read(),next[0]);
  const outsider=await connect();
  outsider.send({type:'join',room,name:'Extra'});
  assert.equal((await outsider.read()).type,'error');

  await stop();
  await start();
  const invalid=await connect();
  invalid.send({type:'resume',room,token:'invalid'});
  assert.equal((await invalid.read()).type,'error');
  const clients=await Promise.all([connect(),connect()]);
  clients.forEach((client,i)=>client.send({type:'resume',room,token:initial[i].token}));
  const readBoth=()=>Promise.all(clients.map(client=>client.read()));
  let messages=await readBoth();
  assert.deepEqual(messages,next);
  let rides=0,tiles=0;
  for(let n=0;n<400&&messages[0].state.phase!=='end';n++){
    const actor=messages[0].state.actor;
    const {options,revision}=messages[actor];
    const legal=options.filter(o=>!o.id.startsWith('token:'));
    const moves=legal.filter(o=>o.id.startsWith('move:'));
    const action=legal.find(o=>o.id==='start:H'||o.id==='endTurn')||
      moves.find(o=>o.target==='Wellington')||moves.at(-1)||legal[0];
    assert.ok(action,'Seat '+actor+' blocked at '+messages[actor].state.prompt);
    clients[actor].send({type:'act',id:action.id,revision});
    messages=await readBoth();
    assert.equal(messages[0].revision,revision+1);
    assert.equal(messages[1].revision,revision+1);
    if(action.id.startsWith('foresightB:')){
      tiles++;
      for(const packet of messages)assert.equal(packet.foresightB,Number(action.id.at(-1)));
    }else{
      for(const packet of messages)assert.ok(!('foresightB' in packet));
    }
    if(action.path){
      rides++;
      assert.deepEqual(messages[1-actor].move,{player:actor,path:action.path,sea:!!action.sea});
    }
  }
  assert.ok(rides>10);
  assert.ok(tiles>0);
  assert.equal(messages[0].state.phase,'end');
  assert.deepEqual(messages[0].scores,messages[1].scores);
  assert.ok(messages[0].scores.every(result=>Number.isFinite(result.total)));
  assert.ok(messages[0].state.winners.length);
  t.diagnostic('Completed '+messages[0].state.turn+' turns, '+rides+' rides, '+messages[0].revision+' room revisions');
});
