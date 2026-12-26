import {createServer} from 'node:http';
import {randomBytes, randomInt, createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
import {act, choices, newGame, score} from './engine.js';

const indexPath=fileURLToPath(new URL('index.html',import.meta.url));
const defaultStorage=fileURLToPath(new URL('.rooms/',import.meta.url));
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
const digest=token=>createHash('sha256').update(token).digest('hex');
const mask=stack=>Array(stack.length).fill(null);
const publicFields=[
  'turn','round','active','actor','phase','log','finalBy','flipped','buildings','hazards',
  'marker','used','closed','jobs','bonusMarket','sheepMarket','supply','privateSet','bonusStacks',
  'foresightA','foresightB','objectiveDisplay','harbourmasters','winners'
];

function visibleState(s,seat,openHand){
  if(!s)return null;
  const state=Object.fromEntries(publicFields.map(k=>[k,s[k]]));
  state.players=s.players.map(p=>({
    ...p,deck:mask(p.deck),hand:openHand||p.id===seat?p.hand:mask(p.hand),
    discard:p.id===seat?p.discard:mask(p.discard)
  }));
  state.pending=s.pending.map(({type})=>({type}));
  state.prompt=s.actor!==seat&&['playCard','playObjective'].includes(s.pending[0]?.type)
    ?'Choosing a card action':s.prompt;
  return state;
}

async function servePage(req,res){
  res.setHeader('Content-Type','text/plain; charset=utf-8');
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end('Method not allowed');
  if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end('Not found');
  try{
    const page=await readFile(indexPath);
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':page.length,
      'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
    res.end(req.method==='HEAD'?undefined:page);
  }catch{
    res.writeHead(503).end('Run npm run build in the game directory to create the game page.');
  }
}

function allowed(req,origin){
  const source=req.headers.origin;
  if(!source||source===origin)return true;
  const host=req.headers.host;
  const local=/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
  if(source==='null')return local.test(host);
  try{
    const url=new URL(source);
    return ['http:','https:'].includes(url.protocol)&&
      (url.host===host||(local.test(host)&&local.test(url.host)));
  }catch{return false}
}

// Each command loads, validates and atomically replaces a single room file
// before sending updates. Use one Node process per storage directory.
export function createRoomServer({storage=process.env.ROOMS_DIR||defaultStorage,origin=process.env.ALLOWED_ORIGIN}={}){
  mkdirSync(storage,{recursive:true,mode:0o700});
  const http=createServer(servePage);
  const sockets=new WebSocketServer({noServer:true,maxPayload:4096});
  const sessions=new Map();
  const filename=code=>join(storage,code+'.json');
  function save(room){
    const file=filename(room.code);
    writeFileSync(file+'.tmp',JSON.stringify(room),{mode:0o600});
    renameSync(file+'.tmp',file);
  }
  function load(code){
    if(typeof code!=='string'||!/^[A-Z2-9]{6}$/.test(code)||!existsSync(filename(code)))return null;
    return JSON.parse(readFileSync(filename(code),'utf8'));
  }
  function send(ws,message){
    if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(message));
  }
  function snapshot(ws,room,move=null,foresightB){
    const {seat,token}=sessions.get(ws);
    const {code,revision,count,names,state}=room;
    // Rooms saved before the open-hand option keep the original private rules.
    const openHand=room.openHand===true;
    send(ws,{type:'state',room:code,token,seat,revision,count,names,openHand,move,foresightB,by:room.by??null,
      state:visibleState(state,seat,openHand),options:state?choices(state,seat):[],
      scores:state?.phase==='end'?state.players.map((_,i)=>score(state,i)):null});
  }
  function broadcast(room,move,foresightB){
    for(const [ws,session] of sessions){
      if(session.code===room.code)snapshot(ws,room,move,foresightB);
    }
  }
  function error(ws,message,fatal=false){
    send(ws,{type:'error',message,fatal});
    if(fatal){
      sessions.delete(ws);
      ws.close(1008,'Session ended');
    }
  }
  function handle(ws,data){
    const session=sessions.get(ws);
    if(data?.type==='act'){
      if(!session)return error(ws,'Join a room first.');
      const room=load(session.code);
      if(!room||room.keys[session.seat]!==digest(session.token))return error(ws,'Seat unavailable.',true);
      if(!room.state)return error(ws,'Waiting for everyone to join.');
      if(data.revision!==room.revision){
        error(ws,'The table changed. Choose again.');
        return snapshot(ws,room);
      }
      const current=room.state;
      const option=choices(current,session.seat).find(o=>o.id===data.id);
      if(!option)return error(ws,'That action is unavailable for your seat.');
      room.state=act(current,option.id,session.seat);
      room.by=session.seat;
      room.revision++;
      save(room);
      // A public bonus tile can be replaced immediately by an identical face.
      // Send just its public slot, never a full choice ID or private card data.
      const foresightB=/^foresightB:[01]$/.test(option.id)?Number(option.id.at(-1)):undefined;
      return broadcast(room,option.path?{player:current.active,path:option.path,sea:!!option.sea}:null,foresightB);
    }
    if(session)return error(ws,'Already seated.');
    if(!['create','join','resume'].includes(data?.type))return error(ws,'Unknown message.');
    let room;
    if(data.type==='create'){
      if(![2,3,4].includes(data.count))return error(ws,'Choose two to four players.',true);
      let code;
      do{code=makeCode()}while(existsSync(filename(code)));
      room={code,revision:0,count:data.count,shuffle:data.shuffle===true,openHand:data.openHand===true,names:[],keys:[],state:null};
    }else{
      room=load(typeof data.room==='string'?data.room.trim().toUpperCase():'');
      if(!room)return error(ws,'Room not found. Check the code.',true);
    }
    const code=room.code;
    if(data.type==='resume'){
      const token=data.token;
      const seat=typeof token==='string'?room.keys.indexOf(digest(token)):-1;
      if(seat<0)return error(ws,'That seat key is invalid.',true);
      for(const [other,prior] of sessions){
        if(prior.code===code&&prior.seat===seat)error(other,'This seat reopened in another window.',true);
      }
      sessions.set(ws,{code,seat,token});
      return snapshot(ws,room);
    }
    const seat=room.names.length;
    if(seat>=room.count)return error(ws,'The room is full.',true);
    // An invitation alone doesn't take a seat or reveal cards. Confirm the
    // host's visibility setting before adding this player and dealing hands.
    if(data.type==='join'&&room.openHand===true&&data.acceptOpenHand!==true){
      return send(ws,{type:'openHandNotice',room:code,openHand:true});
    }
    const name=typeof data.name==='string'?data.name.replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,30):'';
    const token=randomBytes(24).toString('base64url');
    room.names.push(name||'Player '+(seat+1));
    room.keys.push(digest(token));
    room.revision++;
    if(room.names.length===room.count){
      room.state=newGame({names:room.names,seed:randomInt(2**32),shuffle:room.shuffle});
    }
    save(room);
    sessions.set(ws,{code,seat,token});
    broadcast(room);
  }
  http.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/play'||!allowed(req,origin))return socket.destroy();
    sockets.handleUpgrade(req,socket,head,ws=>{
      ws.on('close',()=>sessions.delete(ws));
      ws.on('error',()=>ws.terminate());
      ws.on('message',(message,binary)=>{
        let data;
        try{if(!binary)data=JSON.parse(message.toString())}catch{return error(ws,'Invalid JSON.')}
        try{handle(ws,data)}catch(err){
          console.error('Room command failed',err);
          error(ws,'Room update failed. Please reconnect.',true);
        }
      });
    });
  });
  http.on('close',()=>sockets.close());
  return http;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8787);
  const server=createRoomServer();
  server.listen(port,host,()=>console.log('Game table listening on http://'+host+':'+server.address().port));
}
