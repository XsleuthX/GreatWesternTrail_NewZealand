// Sailing, disc placement, sales and objective cards. All paths begin with
// the current space. Harbour upgrades are a separate last movement step.
import {boardTrace} from './board.js';

export const sockets = [
  ['aux0','Double cash'],['aux1','Double draw and discard'],
  ['aux2a','Certificate'],['aux2b','Certificate'],
  ['aux3a','Ship'],['aux3b','Ship'],['aux4a','Pathfinder'],['aux4b','Pathfinder'],
  ['capacity','Certificate limit 5'],['wool1','+1 permanent wool'],
  ['cert1','+1 permanent certificate',4],
  ['step','+1 movement',-3,true],['hand1','+1 hand size',3,true],
  ['hand2','+1 hand size and 3 VP',8,true],
  ['cert2','+1 permanent certificate',0,true],['wool2','+2 permanent wool',4,true],
].map(([id,label,cost=0,dark=false])=>({id,label,cost,dark}));

export const posts = [
  ['sheep0',0,0,-8,'£6',true],
  ['sheep1',1,0,0,'£2 and 1 gold'],
  ['sheep3',3,0,0,'Ferry'],
  ['sheep6',6,0,0,'Objective'],
  ['sheep9',9,3,0,'Objective'],
  ['sheep12',12,4,4],['sheep15',15,5,7],['sheep18',18,6,10],['sheep21',21,7,13,'',true],
  ['wool5',5,2,2],['wool9',9,5,1,'Romney'],['wool13',13,7,3,'Romney',true],
  ['sea-a',5,0,0,'1 gold'],['sea-c',7,3,2],['sea-y',13,4,8],['sea-ab',23,5,17],
  ['sea-d',11,8,6,'Romney'],['sea-f',16,10,10,'Romney']
].map(([id,n,cost,vp,reward='',repeat=false])=>{
  const sea=id.startsWith('sea-')?id.slice(4):null;
  const wool=id.startsWith('wool')||!!boardTrace.harbours.largeWool[sea];
  const label=(sea?'Foreign ':'Local ')+(wool?'wool ':'sheep ')+n;
  return {id,n,cost,vp,reward,repeat,sea,wool,label,dark:cost>0&&id!=='wool5'};
});
const byPost = Object.fromEntries(posts.map(o=>[o.id,o]));
const stackNames=['wheel','barrel','bell','compass'];
const harbourData={
  v:[2,2,'Kotare'],ac:[2,3,'Sheepdog'],t:[3,4,'Kotare'],g:[3,4,2],
  k:[4,4,3],u:[3,4,3],aj:[3,6,3],
  b:[2,1,0],x:[3,2,1],h:[4,3,1],p:[4,4,2],r:[4,5,'Ferry']
};
const sea=boardTrace.harbours;
const aliases=[...sea.small,...sea.medium,...Object.keys(sea.largeSheep).map(id=>[id]),...Object.keys(sea.largeWool).map(id=>[id])];
export const harbours=Object.fromEntries(aliases.map(at=>{
  const id=at[0], [cost,vp,reward]=harbourData[id]||[0,0,null];
  const medium=sea.medium.some(group=>group[0]===id);
  const post=byPost['sea-'+id];
  const type=medium?'Medium':post?'Large':'Small';
  const name=type+' harbour '+id.toUpperCase();
  const description=post?'Unlock '+post.label.toLowerCase():((typeof reward==='number'?stackNames[reward]+' card':reward==='Kotare'?'Kōtare':reward)+' · '+vp+' VP');
  return [id,{id,at,cost,vp,reward,medium,type,name,description,dark:id==='r',reset:boardTrace.resetAfterUpgrade.includes(id)}];
}));
const approach=Object.fromEntries(Object.values(harbours).flatMap(h=>h.at.map(key=>[key,h])));
const links=Object.fromEntries(Object.keys(boardTrace.water).map(key=>[key,[]]));
for(const chain of boardTrace.seaPaths){
  for(let i=1;i<chain.length;i++){
    links[chain[i-1]].push(chain[i]);
    links[chain[i]].push(chain[i-1]);
  }
}

export const masters = {
  path:['Gain £5','2 VP per 5 Pathfinder spaces'],
  hazard:['Advance 4 on Pathfinder','1 VP per collected hazard'],
  store:['Gain £9','1 VP per 2 storehouses placed'],
  goals:['Gain £6','1 VP per played objective'],
  cert:['Permanent certificate','1 VP per certificate'],
  build:['Gain £8','1 VP per private building'],
  worker:['Permanent certificate','1 VP per 2 workers'],
  ferry:['Gain £3 and a Ferry','1 VP per Ferry in your deck']
};

// Source order follows the 10-column objective scan. Costs are task counts.
const goals=[
  ['£4',{tier2:1,tier34:1,rock:1}],['£4',{building:2,rock:1}],
  ['£4',{path:5,store:2}],['£4',{flood:1,store:3}],
  ['£4',{tier2:1,store:3}],['£4',{tier34:1,post:1}],['£4',{tier2:1,building:2}],
  ['Sail 2',{shearer:2,flood:1}],['Sail 2',{tier34:1,path:6}],
  ['Sail 2',{tier2:1,tier34:1,suffolk:1}],['Sail 2',{path:8,building:1}],
  ['Sail 2',{craft4:1,flood:1}],['Sail 2',{flood:1,post:1}],
  ['Sail 2',{path:4,post:1}],['Sail 2',{building:1,post:1}],
  ['Sail 2',{shearer:2,path:6}],['Pathfinder +2',{shearer:2,store:2}],
  ['2 exchanges',{craft2:1,store:2}],['2 exchanges',{rock:1,store:3}],
  ['2 exchanges',{tier2:2,post:1}],['Certificates +2',{shearer:2,building:1}],
  ['Certificates +2',{tier2:1,craft4:1}],['Pathfinder +2',{rock:1,post:1}],
  ['Pathfinder +2',{tier2:1,suffolk:1,building:1}],
  ['£4',{tier2:1,store:1}],['£4',{path:3,store:1}],['£4',{ferry:1,store:1}]
];
const goalNames={
  path:'Pathfinder steps', tier2:'Lincoln / Corriedale',tier34:'Hampshire / Ryeland',suffolk:'Suffolk',
  rock:'rockfall',flood:'flood',store:'storehouse',building:'private building',craft2:'building (2+ craftsmen)',
  craft4:'building (4+ craftsmen)',post:'disc on post 13+',shearer:'shearer',ferry:'Ferry'
};
export const objectiveCards=Object.fromEntries(goals.map(([immediate,tasks],i)=>{
  const bonus=i>=24,id=bonus?'Bonus'+(i-16):'Objective'+(i+1),points=bonus?4:3;
  const name=bonus?'Bonus objective '+(i-16):'Objective '+(i+1);
  const task=Object.entries(tasks).map(([k,n])=>n+' '+goalNames[k]+(n>1&&['store','rock','flood','building','shearer'].includes(k)?'s':'')).join(' · ');
  return [id,{name,type:'objective',task,tasks,immediate,points,vp:0,detail:immediate+' · '+task+' · ±'+points+' VP'}];
}));

export function initPorts(s,ctx){
  s.objectiveDeck=ctx.shuffle(Object.keys(objectiveCards).filter(id=>id.startsWith('Objective')));
  s.objectiveDisplay=s.objectiveDeck.splice(0,4);
  const masterDeck=ctx.shuffle(Object.keys(masters));
  s.harbourmasters=Object.fromEntries(sea.medium.map(([id],i)=>[id,masterDeck[i]]));
  for(const p of s.players){
    Object.assign(p,{ship:'dock',houses:0,storeSites:[],discs:sockets.map(socket=>socket.id),
      aux:[1,1,0,0,0],permCert:0,permWool:0,certLimit:3,objectives:[],posts:[],harbourIds:[],vacatedHarbours:[],masters:[]});
  }
}

const skip=(label='Pass',detail='',meta={})=>({id:'port:skip',label,detail,...meta,run:()=>{}});
const stepText=n=>n+(n===1?' step':' steps');
const price=n=>n>0?'£'+n:n<0?'+£'+(-n):'Free';
const sign=n=>n>0?'+'+n:String(n);
const harbourTransfers=p=>p.harbourIds.filter(id=>harbours[id].medium).map(id=>({
  id:'from-'+id,label:'Transfer disc from '+harbours[id].name,transfer:id,cost:0
}));
const tokenSource=(p,dark,price,required=false)=>{
  const left=sockets.filter(slot=>p.discs.includes(slot.id));
  const allowDark=dark||!left.some(x=>!x.dark);
  const eligible=left.filter(x=>(allowDark||!x.dark)&&x.cost+price<=p.money);
  // Duplicates on the same auxiliary row have identical effects.
  const used=new Set();
  const distinct=eligible.filter(slot=>{
    const key=[slot.label,slot.cost,slot.dark].join('|');
    if(used.has(key))return false;
    used.add(key);
    return true;
  });
  if(distinct.length||!required)return distinct;
  // The forced fallback on page 20 applies to an exhausted board, not to
  // choosing a destination that makes an otherwise legal disc unaffordable.
  if(left.some(x=>(allowDark||!x.dark)&&x.cost<=p.money)||price>p.money)return [];
  const transfers=harbourTransfers(p);
  return transfers.length?transfers:[{id:'none',label:'No disc available',cost:0}];
};
function mediumDiscs(p,h){
  // Page 15 requires a disc still on the board and payment of the harbour fee
  // first. Page 20 permits a transfer if removal is then unaffordable.
  if(!p.discs.length||p.money<h.cost||p.harbourIds.includes(h.id)||p.vacatedHarbours?.includes(h.id))return [];
  const slots=tokenSource(p,h.dark,h.cost);
  return slots.length?slots:harbourTransfers(p);
}
function unlock(p,slot){
  if(slot.transfer){
    // The old harbour stops scoring, but its one upgrade was already used.
    (p.vacatedHarbours??=[]).push(slot.transfer);
    p.harbourIds.splice(p.harbourIds.indexOf(slot.transfer),1);
    return;
  }
  if(slot.id==='none')return;
  p.discs.splice(p.discs.indexOf(slot.id),1);
  p.money-=slot.cost;
  if(slot.id.startsWith('aux'))p.aux[Number(slot.id[3])]++;
  if(slot.id==='capacity')p.certLimit=5;
  if(slot.id==='wool1')p.permWool++;
  if(slot.id==='wool2')p.permWool+=2;
  if(slot.id.startsWith('cert'))p.permCert++;
  if(slot.id.startsWith('hand'))p.limit++;
  if(slot.id==='step')p.steps++;
}
function discOptions(p,slots,cost,after,meta={}){
  return slots.map(slot=>{
    let label=slot.label;
    if(slot.id.startsWith('aux')&&!['aux0','aux1'].includes(slot.id)){
      label=(p.aux[Number(slot.id[3])]?'Double ':'Unlock ')+slot.label.toLowerCase();
    }
    return {id:'disc:'+slot.id,label,group:'Release a disc',detail:slot.transfer||slot.id==='none'?price(cost):
      (slot.dark?'Dark':'White')+' corners · '+price(slot.cost)+(cost?' · '+price(cost)+' fee':''),
      ...meta,run:()=>{unlock(p,slot);after(slot);}};
  });
}

function reveal(s,p,e,ctx){
  const wool=e.type==='wool',value=wool?'wool':'breed',max=wool?e.n:p.hand.length;
  // H requires one sheep. On E, even the last unused shearer can cycle a card.
  const single=wool&&max===1&&!e.cycle;
  const valid=[...new Set(p.hand.filter(id=>ctx.cards[id]?.breed>0))];
  valid.sort((a,b)=>ctx.cards[b][value]-ctx.cards[a][value]);
  const selected=(e.selected||valid).filter(id=>valid.includes(id)).slice(0,max);
  if(single&&!valid.length)return [skip('No sheep to shear')];
  if(single&&!selected.length)selected.push(valid[0]);
  const used=wool?0:Math.min(e.certs||0,p.cert);
  const permanent=wool?p.permWool:p.permCert;
  const sum=selected.reduce((a,id)=>a+ctx.cards[id][value],0)+permanent+used;
  const group=wool?'Wool sale':'Wellington income';
  const summary=selected.map(id=>ctx.cards[id].name).join(', ')||'No sheep';
  const options=[{id:'reveal:'+value, label:'Collect £'+sum,group,primary:true,
    sale:{selected:[...selected],sum,used,permanent,wool},
    detail:summary+(permanent?' · +'+permanent+' permanent':'')+(used?' · '+used+' certificate'+(used===1?'':'s'):''),
    run:()=>{
      for(const id of selected){
        p.hand.splice(p.hand.indexOf(id),1);
        p.discard.push(id);
      }
      p.cert-=used;
      p.money+=sum;
      ctx.log(group+' · '+summary+' · +£'+sum);
      const follow=[];
      if(!wool||sum>=5)follow.push({type:'deliver',wool,n:sum,prompt:(wool?'Wool':'Wellington · 2 of 4 · Sheep')+' value '+sum+' · Choose a trading post'});
      if(e.cycle&&e.n>selected.length)follow.push({type:'unusedShearers',n:e.n-selected.length,prompt:'Use your spare shearers'});
      if(follow.length)ctx.push(...follow);
    }}];
  for(const id of valid){
    const enabled=selected.includes(id);
    if(enabled&&single)continue;
    const next=enabled?selected.filter(x=>x!==id):[id,...selected].slice(0,max);
    options.push({id:'reveal:toggle:'+id,preserveSlot:true,label:(enabled?'Keep ':'Reveal ')+ctx.cards[id].name,card:id,
      detail:(enabled?'Selected · ':'In hand · ')+ctx.cards[id][value]+' '+(wool?'wool':'breeding')+
        (!enabled&&selected.length===max?' · replaces '+ctx.cards[selected.at(-1)].name:''),
      group:'Adjust selection',run:()=>ctx.push({...e,selected:next})});
  }
  if(!wool)for(let i=0;i<=p.cert;i++){
    if(i===used)continue;
    options.push({id:'certs:'+i,label:i===0?'Save certificates':'Spend '+i+' certificate'+(i===1?'':'s'),
      detail:'Income £'+(sum-used+i),group:'Temporary certificates',run:()=>ctx.push({...e,certs:i})});
  }
  if(wool&&e.cycle&&e.n)options.push(cycleShearer(e,ctx));
  if(wool)options.push(skip('Finish shearing'));
  return options;
}
function cycleShearer(e,ctx){
  return {id:'wool:draw',label:'Draw and discard 1',group:'Use one shearer',detail:e.n+' shearer'+(e.n===1?'':'s')+' available',
    run:()=>{
      const next={...e,slot:undefined,n:e.n-1,selected:undefined};
      ctx.push({type:'cycle',n:1,prompt:'Draw and discard one card'},...(next.n?[next]:[]));
    }};
}

function deliver(s,p,e,ctx){
  const wool=!!e.wool||e.type==='post13',required=!wool;
  const eligible=posts.filter(q=>q.wool===wool&&(e.type==='post13'?q.id==='wool13':q.n<=e.n)&&
    (!q.sea||p.harbourIds.includes(q.sea))&&(q.repeat||!p.posts.includes(q.id))&&
    tokenSource(p,q.dark,q.cost,required).length).sort((a,b)=>b.n-a.n);
  const options=eligible.map(q=>{
    const adjacent=(q.id==='sheep1'&&p.posts.includes('sheep3'))||(q.id==='sheep3'&&p.posts.includes('sheep1'));
    const detail=[price(q.cost)+' transport',q.reward,q.vp?sign(q.vp)+' VP':'',adjacent?'−3 VP pair':'',q.dark?'Any disc':'White disc'].filter(Boolean).join(' · ');
    return {id:'post:'+q.id, label:q.label,detail,group:'Destinations',
      run:()=>ctx.push({type:'postDisc',post:q.id,back:{...e,slot:undefined},prompt:q.label+' · Choose a disc to release'})};
  });
  if(!required)options.push(skip('Skip wool delivery','Keep your income'));
  if(!options.length)options.push(skip('No delivery available'));
  return options;
}
function postDisc(s,p,e,ctx){
  const q=byPost[e.post];
  const list=discOptions(p,tokenSource(p,q.dark,q.cost,!q.wool),q.cost,slot=>{
    if(slot.id==='none')return;
    p.posts.push(q.id);
    p.money-=q.cost;
    if(q.id==='sheep0')p.money+=6;
    if(q.id==='sheep1')p.money+=2;
    if(q.reward.includes('gold'))ctx.gold(1);
    if(['Ferry','Romney'].includes(q.reward))ctx.supply(q.reward);
    if(q.reward==='Objective')ctx.push({type:'objective',required:true,prompt:'Delivery reward · Choose an objective'});
    ctx.log(q.label+' · '+slot.label+(q.cost?' · paid £'+q.cost+' transport':''));
  });
  list.push({id:'post:back',label:'Change destination',run:()=>ctx.push(e.back)});
  return list;
}

function waterRoutes(start,limit){
  // No interactions en route on water, so the shortest path to each landing
  // is sufficient. Upgrade once at the destination, never during passage.
  const routes=[[start]],seen=new Set([start]);
  for(const path of routes){
    if(path.length>limit)continue;
    for(const to of links[path.at(-1)]){
      if(!seen.has(to)){
        routes.push([...path,to]);seen.add(to);
      }
    }
  }
  return routes;
}
function sail(s,p,e,ctx){
  const remote=e.type==='remote';
  const upgrades=[],moves=[];
  for(const path of waterRoutes(p.ship,e.n)){
    const target=path.at(-1),h=approach[target],distance=path.length-1;
    const meta={sea:true,target};
    if(distance&&!remote){
      const label=h?h.name:target==='dock'?'Starting dock':'Open sea '+target.toUpperCase();
      moves.push({...meta,path,steps:distance,id:'sail:'+target,label:'Sail to '+label,group:'Sailing only',
        detail:stepText(distance)+' · Stop without upgrading',
        run:()=>{p.ship=target;ctx.log('Sailed '+stepText(distance)+' to '+label);}});
    }
    if(!h||distance>=e.n)continue;
    if(h.medium){
      if(remote||!mediumDiscs(p,h).length)continue;
    }else if(p.harbourIds.includes(h.id)||p.money<h.cost||p.houses>=10)continue;
    // Send a movement path to the camera only on committing the placement.
    const master=h.medium&&s.harbourmasters[h.id];
    upgrades.push({...meta,steps:path.length,id:'upgrade:'+target,label:'Upgrade '+h.name,group:remote?'Remote placement':'Sail and upgrade',
      detail:[stepText(path.length),price(h.cost),h.description,master&&masters[master].join(' · '),h.reset?'Return to dock':''].filter(Boolean).join(' · '),
      run:()=>ctx.push({type:'upgradePort',back:{...e,slot:undefined},target,path,remote,prompt:h.name+' · Place '+(h.medium?'a disc':'a storehouse')})});
  }
  return [...upgrades,...moves,skip(remote?'Skip remote placement':'End sailing','Stay here',{sea:true})];
}
export const storeBonuses=[
  [0,1,'+1 permanent wool'],[1,2,'2 VP'],[3,4,'4 VP'],[5,6,'1 exchange token'],
  [6,7,'£3'],[7,8,'1 gold'],[8,9,'+1 permanent certificate']
];
function storeOptions(p,ctx,after,meta){
  const options=[];
  for(let i=0;i<10;i++){
    if(p.storeSites.includes(i))continue;
    const links=storeBonuses.filter(([a,b])=>a===i||b===i);
    const rewards=links.filter(([a,b])=>p.storeSites.includes(a===i?b:a));
    const bonus=links.map(([a,b,name])=>{
      const pair=a===i?b:a;
      return (p.storeSites.includes(pair)?'Now':'With '+(pair+1))+' · '+name;
    }).join(' · ');
    options.push({...meta,id:'house:'+i,label:'Storehouse '+(i+1),detail:bonus,group:'Release a storehouse',
      run:()=>{
        p.storeSites.push(i);
        p.houses++;
        after();
        const benefits=[];
        for(const [a,,label] of rewards){
          if(a===0)p.permWool++;
          if(a===8)p.permCert++;
          if([5,6,7].includes(a))benefits.push({type:'storeBenefit',a,label,prompt:'Storehouses · '+label});
        }
        if(benefits.length)ctx.push(...benefits);
      }});
  }
  return options;
}
function upgradePort(s,p,e,ctx){
  const h=approach[e.target];
  const finish=()=>{
    p.harbourIds.push(h.id);
    p.money-=h.cost;
    if(!e.remote)p.ship=e.target;
    if(h.reward!==null){
      const id=typeof h.reward==='number'?s.bonusStacks[h.reward]:h.reward;
      if(id)ctx.supply(id);
    }
    if(h.reset)p.ship='dock';
    ctx.log(h.name+' · '+price(h.cost)+' · '+h.description);
    if(h.medium&&s.harbourmasters[h.id]&&Object.values(p.workers).some(n=>n>1)){
      ctx.push({type:'master',port:h.id,prompt:'Appoint a harbourmaster?'});
    }
  };
  const meta={sea:true,target:e.target};
  if(!e.remote&&e.path.length>1)meta.path=e.path;
  const options=h.medium?discOptions(p,mediumDiscs(p,h),h.cost,finish,meta):storeOptions(p,ctx,finish,meta);
  options.push({id:'upgrade:back',label:'Change destination',sea:true,run:()=>ctx.push(e.back)});
  return options;
}
function master(s,p,e,ctx){
  const name=s.harbourmasters[e.port];
  const kinds=Object.keys(p.workers).filter(kind=>p.workers[kind]>1);
  const appoint=(kind,forfeit=false)=>({
    id:(forfeit?'master:forfeit:':'master:')+kind,label:'Appoint a '+kind,
    detail:(forfeit?'Forfeit immediate reward · '+masters[name][1]:masters[name].join(' · ')),group:'Harbourmaster',
    run:()=>{
      p.workers[kind]--;
      s.harbourmasters[e.port]=null;
      p.masters.push(name);
      ctx.log('Appointed a '+kind+' · '+(forfeit?masters[name][1]:masters[name].join(' · ')));
      if(forfeit)return;
      if(name==='cert'||name==='worker')p.permCert++;
      if(name==='path')p.money+=5;
      if(name==='store')p.money+=9;
      if(name==='goals')p.money+=6;
      if(name==='build')p.money+=8;
      if(name==='ferry'){p.money+=3;ctx.supply('Ferry');}
      if(name==='hazard')ctx.path(4);
    }
  });
  const options=kinds.map(kind=>appoint(kind));
  if(!['cert','worker'].includes(name))options.push(...kinds.map(kind=>appoint(kind,true)));
  options.push(skip('Keep your workers','This harbourmaster opportunity expires'));
  return options;
}
function objectives(s,p,e,ctx){
  const options=s.objectiveDisplay.map((id,i)=>({
    id:'objective:'+id,card:id,label:objectiveCards[id].name,detail:objectiveCards[id].detail,group:'Objectives',
    run:()=>{
      s.objectiveDisplay.splice(i,1,...s.objectiveDeck.slice(-1));
      s.objectiveDeck.pop();
      ctx.gain(id);
    }
  }));
  // A delivery reward on post 6 or 9 specifies the display (page 10).
  // An ordinary objective action also permits the face-down stack (page 17).
  if(!e.required&&s.objectiveDeck.length)options.push({
    id:'objective:draw',label:'Draw a mystery objective',detail:'Top card of the objective deck',
    run:()=>ctx.gain(s.objectiveDeck.pop())
  });
  if(!options.length||!e.required)options.push(skip(options.length?'Skip objective':'No objectives left'));
  return options;
}
function playObjective(s,p,e,ctx){
  const id=e.card,goal=objectiveCards[id];
  const play=()=>{
    // A consuming action may already have taken the card from hand.
    if(!e.consumed&&p.hand.includes(id))p.hand.splice(p.hand.indexOf(id),1);
    p.objectives.push(id);
  };
  const options=[
    {id:'objective:effect',label:goal.immediate,detail:goal.task,group:'Commit objective',run:()=>{
      play();
      if(goal.immediate==='£4')p.money+=4;
      if(goal.immediate==='Sail 2')ctx.push({type:'sail',n:2,prompt:'Objective · Sail up to two steps'});
      if(goal.immediate==='Pathfinder +2')ctx.path(2);
      if(goal.immediate==='Certificates +2')ctx.cert(2);
      if(goal.immediate==='2 exchanges')p.exchange+=2;
    }},
  ];
  if(goal.immediate==='Certificates +2'&&p.cert+1<p.certLimit)options.push({
    id:'objective:one',label:'Gain one certificate',detail:goal.task,group:'Commit objective',run:()=>{play();ctx.cert(1);}
  });
  options.push({id:'objective:forfeit',label:'Forfeit immediate reward',detail:'Commit to '+goal.task,run:play});
  return options;
}
export function portChoices(s,p,e,ctx){
  switch(e.type){
    case 'firstDisc':return discOptions(p,tokenSource(p,false,0,true),0,slot=>ctx.log('Pathfinder 0 · '+slot.label));
    case 'sail':case 'remote':return sail(s,p,e,ctx);
    case 'upgradePort':return upgradePort(s,p,e,ctx);
    case 'master':return master(s,p,e,ctx);
    case 'storeBenefit':return [
      {id:'store:gain',label:'Gain '+e.label,sea:true,run:()=>{
        if(e.a===5)p.exchange++;
        if(e.a===6)p.money+=3;
        if(e.a===7)ctx.gold(1);
      }},skip('Forfeit bonus')
    ];
    case 'income':case 'wool':return reveal(s,p,e,ctx);
    case 'unusedShearers':return [cycleShearer(e,ctx),skip('Finish shearing')];
    case 'post13':case 'deliver':return deliver(s,p,e,ctx);
    case 'postDisc':return postDisc(s,p,e,ctx);
    case 'objective':return objectives(s,p,e,ctx);
    case 'playObjective':return playObjective(s,p,e,ctx);
    default:return [];
  }
}

function deckOf(p){return [...p.hand,...p.deck,...p.discard];}
export function records(s,p,deck){
  const owned=Object.values(s.buildings).filter(b=>b.owner===p.id);
  return {
    building:owned.length,craft2:owned.filter(b=>b.crafts>=2).length,craft4:owned.filter(b=>b.crafts>=4).length,
    tier2:deck.filter(c=>['Lincoln','Corriedale'].includes(c)).length,
    tier34:deck.filter(c=>['Ryeland','Hampshire'].includes(c)).length,
    suffolk:deck.filter(c=>c==='Suffolk').length,
    ferry:deck.filter(c=>c==='Ferry'||c==='Bonus1').length,
    post:p.posts.filter(id=>byPost[id].n>=13).length,store:p.houses,shearer:p.workers.shearer,
    path:p.pathfinder,rock:p.hazards.filter(h=>h.type==='rock').length,flood:p.hazards.filter(h=>h.type==='flood').length,
  };
}
// Allocate each fulfilled task once across objectives. Building requirements
// are nested: a 4+ building uses one of each of the three capacities.
function bestObjectives(p,deck,available){
  const area=!!p.masters.includes('goals');
  const list=[...p.objectives.map(id=>({id,must:true})),...deck.filter(id=>objectiveCards[id]).map(id=>({id,must:false}))];
  const keys=Object.keys(available);
  const memo=new Map();
  function search(i,left){
    if(i===list.length)return {score:0,extra:0};
    const key=i+'|'+keys.map(k=>left[k]).join(',');
    if(memo.has(key))return memo.get(key);
    const {id,must}=list[i],{points,tasks}=objectiveCards[id];
    const fail=search(i+1,left);
    let best={score:fail.score-(must?points:0),extra:fail.extra};
    const rest={...left};
    for(const [k,n] of Object.entries(tasks))rest[k]-=n;
    rest.building-=(tasks.craft2||0)+(tasks.craft4||0);
    rest.craft2-=(tasks.craft4||0);
    if(keys.every(k=>rest[k]>=0)){
      const won=search(i+1,rest);
      const combined={score:won.score+points,extra:won.extra+Number(!must)};
      if(combined.score+area*combined.extra>best.score+area*best.extra)best=combined;
    }
    memo.set(key,best);
    return best;
  }
  return search(0,available);
}
export function tradingPostPoints(ids){
  return ids.reduce((n,id)=>n+byPost[id].vp,0)-(ids.includes('sheep1')&&ids.includes('sheep3')?3:0);
}
export function portScore(s,p){
  const deck=deckOf(p),available=records(s,p,deck),goals=bestObjectives(p,deck,available);
  const masterScores={
    cert:p.cert+p.permCert,goals:p.objectives.length+goals.extra,path:2*Math.floor(p.pathfinder/5),
    build:available.building,hazard:p.hazards.length,store:Math.floor(p.houses/2),ferry:available.ferry,
    worker:Math.floor(Object.values(p.workers).reduce((n,m)=>n+m,0)/2)
  };
  const adj=(a,b)=>p.harbourIds.includes(a)&&p.harbourIds.includes(b)?4:0;
  const pair=(a,b,n)=>p.storeSites.includes(a)&&p.storeSites.includes(b)?n:0;
  return {
    posts:tradingPostPoints(p.posts),
    harbours:p.harbourIds.reduce((n,id)=>n+harbours[id].vp,0)+adj('aj','u')+adj('u','k'),
    masters:p.masters.reduce((n,id)=>n+masterScores[id],0),
    objectives:goals.score,hand:p.discs.includes('hand2')?0:3,stores:pair(1,2,2)+pair(3,4,4)
  };
}
