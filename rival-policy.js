// Computer opponents value the same legal menu differently. Deliberately use
// the acting player's hand and visible pieces only, even in an open game.
import {cards,jobPrices} from './engine.js';
import {posts,harbours,records} from './ports.js';
import {privateTiles} from './actions.js';
import {boardTrace} from './board.js';

const workers={shepherd:'shepherd',builder:'craftsman',sailor:'sailor',shearer:'shearer'};
const byId=Object.fromEntries(posts.map(t=>[t.id,t]));
const docks=Object.fromEntries(Object.values(harbours).flatMap(h=>h.at.map(loc=>[loc,h])));
const seaLinks=Object.fromEntries(Object.keys(boardTrace.water).map(x=>[x,[]]));
for(const path of boardTrace.seaPaths)for(let i=1;i<path.length;i++){
  seaLinks[path[i-1]].push(path[i]);seaLinks[path[i]].push(path[i-1]);
}
// Distances to each possible harbour, including both approaches where allowed.
export const distances=Object.fromEntries(Object.values(harbours).map(h=>{
  const queue=h.at.slice(),steps=Object.fromEntries(queue.map(x=>[x,0]));
  for(const x of queue)for(const y of seaLinks[x])if(steps[y]==null){
    steps[y]=steps[x]+1;queue.push(y);
  }
  return [h.id,steps];
}));

function salePreference(post,p,plan){
  const pair=(post.id==='sheep1'&&p.posts.includes('sheep3'))||(post.id==='sheep3'&&p.posts.includes('sheep1'));
  const bonus=(post.sea&&plan==='sailor'?3:0)+(post.reward==='Romney'?3:0);
  // Use scarce higher thresholds when possible, saving low thresholds for weak hands.
  return post.vp-(pair?3:0)+bonus+post.n*.4-post.cost*.15;
}

export function rivalChoice(s,options,plan){
  if(!Object.hasOwn(workers,plan))return;
  const p=s.players[s.actor??s.active],e=s.pending[0],job=workers[plan];
  const breeder=plan==='shepherd',builder=plan==='builder',trader=plan==='sailor',merchant=plan==='shearer';
  const last=s.finalBy!=null,stock=p.workers[job],money=p.money;
  const breeds=[...new Set(p.hand.filter(id=>cards[id]?.breed))];
  const pairs=breeds.filter(id=>p.hand.indexOf(id)!==p.hand.lastIndexOf(id));
  const income=breeds.reduce((n,id)=>n+cards[id].breed,p.permCert+p.cert);
  const wool=breeds.map(id=>cards[id].wool).sort((a,b)=>b-a).slice(0,p.workers.shearer).reduce((sum,n)=>sum+n,p.permWool);
  const owned=id=>p.harbourIds.includes(id);
  const open=posts.filter(q=>!q.wool&&q.n>0&&(!q.sea||owned(q.sea))&&(!p.posts.includes(q.id)||q.repeat));
  const safe=open.some(q=>q.n<=income);
  const cheap=Math.min(...s.jobs[job].map(row=>jobPrices[row]));
  const wantsHire=stock<(merchant?4:3)||(stock<5&&money>=12);
  const usefulCert=p.aux[2]&&p.cert<p.certLimit&&money>=2;
  const suffolk=s.sheepMarket.includes('Suffolk');
  const bonusPoints=s.bonusMarket.slice(0,s.marker).some(row=>row.some(t=>t?.type==='points'));
  const face=x=>s.flipped&&'BCGH'.includes(x)?x+'2':x;
  const tile=face(s.buildings[p.pos]?.tile);

  function stop(o){
    const b=s.buildings[o.target],id=face(b?.tile);
    const cash=money-(o.cost||0);
    if(o.target==='Wellington'){
      const net=Math.max(-8,...open.filter(q=>q.n<=income).map(q=>salePreference(q,p,plan)-q.n*.4));
      const token=s.finalBy==null&&s.marker===6&&s.bonusMarket[6][2];
      return (token?17:net>=2?16:!safe?-12:net<0?-1:10);
    }
    if(!b||b.owner>=0&&b.owner!==p.id)return -15;
    switch(id){
      case 'A':
        if(cash+(pairs.length?2:0)<cheap||!wantsHire)return pairs.length?3:-5;
        return stock===1||merchant&&stock<4?32:stock===2?20:13;
      case 'B':return trader?21:!owned('a')||p.pathfinder<7?14:7;
      case 'B2':return p.pathfinder<14?12:6;
      case 'C':case 'C2':return bonusPoints&&p.gold>=3&&cash>=7?17:merchant&&cash>=11?16:cash>=8?9:!safe&&usefulCert?8:0;
      case 'D':return builder&&p.available.length&&cash+(p.hand.includes('English Leicester')?2:0)>=2?21:5;
      case 'E':return merchant?24:wool>=5||cash<5?13:5;
      case 'F':{
        const budget=cash+(p.hand.includes('Southdown')?3:0);
        if(breeder&&budget>=2)return 22;
        if(merchant&&budget>=9&&s.sheepMarket.includes('Ryeland'))return 22;
        return budget>=9&&s.sheepMarket.length?14:budget<=3&&p.hand.includes('Southdown')?6:1;
      }
      case 'G':case 'G2':return trader?25:!owned('a')||!owned('c')||!safe?19:cash>=6?13:6;
      case 'H':case 'H2':return !safe&&usefulCert?18:cash>=5?15:!safe?10:1;
      case '1a':case '1b':return cash<5||!safe?10:5;
      case '4a':return wantsHire&&cheap<=cash+2?19:8;
      case '4b':case '6b':case '7a':case '7b':case '8a':case '8b':case '9a':case '9b':return 15;
      default:return 6;
    }
  }

  function port(h){
    if(owned(h.id))return -50;
    const master=s.harbourmasters[h.id];
    const adj=h.id==='u'?(owned('aj')+owned('k')):Number(['aj','k'].includes(h.id)&&owned('u'));
    const useMaster=master&&Object.values(p.workers).some(n=>n>1);
    const value=h.vp+4*adj-h.cost*.3+(useMaster?3:0);
    if(h.id==='a')return 15;
    if(h.id==='c')return 13;
    if(h.id==='y')return trader?8:2;
    if(h.id==='d'&&merchant)return 7;
    if(h.type==='Large')return 1;
    return 3+value;
  }
  function objective(id){
    const goal=cards[id];
    if(!goal?.tasks)return -1;
    const count=records(s,p,[...p.hand,...p.discard]);
    for(const prior of p.objectives){
      const tasks=cards[prior].tasks;
      for(const [key,n] of Object.entries(tasks))count[key]-=n;
      count.building-=(tasks.craft2||0)+(tasks.craft4||0);
      count.craft2-=tasks.craft4||0;
    }
    const outstanding=Object.entries(goal.tasks).filter(([key,n])=>count[key]<n);
    const affinity=({shepherd:['tier2','tier34','suffolk'],builder:['building','craft2','craft4'],sailor:['store','post'],shearer:['shearer']})[plan];
    return outstanding.length?6-3*outstanding.length+outstanding.filter(([key])=>affinity.includes(key)).length:10+goal.points;
  }
  function disc(key){
    const first=e?.type==='firstDisc';
    if(first){
      if(merchant)return key==='wool1'?28:0;
      const afterPair=money+(pairs.length?2:0);
      const saveForHire=afterPair>=cheap&&afterPair-4<cheap;
      return key===(saveForHire?'aux2a':'cert1')?28:0;
    }
    const late=last||s.marker===6;
    const rank={step:late?10:12,hand1:late?4:15,hand2:late?17:16,
      cert1:late?3:15,cert2:late?6:18,wool1:merchant?15:7,wool2:merchant?19:6,
      aux0:4,aux1:3,aux2a:11,aux2b:8,aux3a:trader?12:6,aux3b:trader?9:4,aux4a:8,aux4b:6,capacity:5};
    return 10+(rank[key]||1);
  }
  function utility(o){
    const [type,key,col,detail]=o.id.split(':');
    const cost=o.cost||0;
    if(key==='back'||key==='toggle'||type==='back'||key==='forfeit')return -100;
    switch(type){
      case 'skip':case 'port':case 'endTurn':return 0;
      case 'token':return key==='2'&&e?.type==='income'&&(!safe||pairs.length)?90:-20;
      case 'play':return cards[key].type==='objective'?objective(key)>=12?51:-5:52;
      case 'card':return key==='upgrade'||key==='remote'?18:key==='draw'?1:12;
      case 'discard':case 'trade':{
        const card=cards[key];
        const duplicate=pairs.includes(key);
        return 20+(duplicate&&e?.mode!=='pair'?9:0)-card.breed-(merchant ? 0.7 : 0.15)*card.wool-(card.type==='action'?3:0);
      }
      case 'disc':return disc(key);
      case 'start':case 'move':return stop(o)+(o.steps||0)*1.3-cost*1.4;
      case 'certs':return +key===p.cert?65:-50;
      case 'reveal':return 40;
      case 'post':return 25+salePreference(byId[key],p,plan);
      case 'upgrade':return 20+port(docks[key]);
      case 'sail':{
        const forward=Object.values(harbours).filter(h=>!owned(h.id)&&distances[h.id][key]<distances[h.id][p.ship]);
        return Math.max(-2,...forward.map(h=>port(h)-distances[h.id][key]*1.9));
      }
      case 'house':return 20-(merchant?[0,1,8,9,3,4,2,7,6,5]:[8,9,3,4,1,2,0,7,6,5]).indexOf(+key);
      case 'master':return key===job&&stock<=(merchant?3:2)&&!last?-1:12-(key===job?5:0);
      case 'objective':return key==='effect'?30:key==='draw'?1:key==='one'?2:objective(key);
      case 'buy':{
        const sheep=cards[o.card];
        return 10+o.vp*2+(merchant?sheep.wool:sheep.breed)*.7-.55*cost+(o.card==='Suffolk'?6:0);
      }
      case 'market':return breeder&&!suffolk&&e.n>=3?34:2;
      case 'build':{
        const b=privateTiles[key];
        // A printed 15 VP upgrade on a 13 VP tile only adds two points.
        // Compare the largest affordable increase with a fresh construction.
        const sites=Object.values(s.buildings).filter(old=>old.owner===p.id);
        if(!e.special)sites.push({crafts:0,vp:0});
        const viable=sites.filter(old=>{
          const extra=b.crafts-old.crafts;
          return e.special?extra===1:extra>0&&extra<=p.workers.craftsman&&extra*e.rate<=money;
        });
        const advance=b.vp-Math.min(...viable.map(old=>old.vp),b.vp);
        const bonus=key==='4a'&&stock<4?4:key==='6a'&&p.hazards.length<2?-1:0;
        return 12+advance*1.8+b.vp*.7+b.fee+bonus-cost*.35;
      }
      case 'place':{
        // Gold belongs only to new plots. Favour tolls on the clear road
        // opposite hazards, and use the actual VP gain after replacement.
        const toll=privateTiles[e.tile]?.fee||0;
        const busy=['p02','p03','p04','p06','p07','p13','p14','p15','p16'].includes(key);
        const gold=s.buildings[key]?0:['p04','p12'].includes(key)?2:['p03','p14'].includes(key)?1:0;
        return 10+o.vp*2-cost*.45+(busy?1+toll:0)+Math.min(5-p.gold,gold)*1.7+(o.detail.includes('grass') ? 0.7 : 0);
      }
      case 'hire':return 20-cost+(key===job?17:0)+(p.workers[key]===4?4:0);
      case 'aux':{
        if(key==='cert')return 20;
        if(key==='path')return [2,4,7,8,11,13,15].includes(p.pathfinder)?18:7;
        if(key==='sail')return trader?15:6;
        if(key==='cycle')return pairs.length?12:2;
        return money<5?15:9;
      }
      case 'auxiliary':return 3;
      case 'invest':{
        const b=s.bonusMarket[key][col];
        const effect={cert:8,wool:merchant?13:3,remove:5,points:9,romney:4,joker:detail===job&&stock<4?8:-1,bird:4};
        return 10+b.vp+(effect[b.type]||0)-cost*.45;
      }
      case 'gold':{
        if(bonusPoints&&money>=5&&!last)return -1;
        if(cards[key].type==='objective')return objective(key)>=12?11:-3;
        return 4+cards[key].vp;
      }
      case 'clear':return 12+o.vp+(s.hazards[key]?.type==='rock' ? 0.5 : 0);
      case 'local':{
        if(key==='hire'||key==='hire3'||key==='hire-2')return stock<5&&s.jobs[job].length&&money>=cheap+(key==='hire3'?3:key==='hire-2'?-2:0)?17:money>=13?6:-1;
        if(key==='wool'&&tile==='H'&&(income<=8||!pairs.length)&&money>=4)return -1;
        if(key==='invest'||key==='invest3')return money>=8||last?11:-2;
        if(key==='aux'&&tile==='E')return 10;
        if(key==='hazard')return 13;
        if(key==='objective')return 6;
        if(key==='ride')return 4;
        if(key==='risk')return 5;
        if(key==='sail')return 18;
        return 15+(/discard|pair|cash|trade|money|gold/.test(key)?5:0);
      }
      case 'path':return key==='step'?15:9;
      case 'foresightA':return s.foresightA[key]?.type===job?15:s.foresightA[key]?.vp?6:3;
      case 'foresightB':return s.foresightB[key]?.type===(merchant?'wool':'cert')?10:3;
      default:return o.primary?8:5;
    }
  }
  let best,weight=-Infinity;
  for(const option of options){
    const score=utility(option);
    if(score>weight){best=option;weight=score}
  }
  return best;
}
