import {choices,cards} from './engine.js';
import {posts,harbours} from './ports.js';
import {rivalChoice} from './rival-policy.js';
import {deliveryHint,preparationNote} from './delivery.js';

export function hintFor(s,options=choices(s)){
 const delivery=deliveryHint(s,options);
 if(delivery)return delivery;
 const option=generalChoice(s,options,true);
 return preparationNote(s,option)||{option};
}

export function suggest(s,options=choices(s),plan){
 return rivalChoice(s,options,plan)||hintFor(s,options).option;
}

// Keep Rowan's scripted opposition and old unassigned AI seats reproducible.
export function practiceRival(s,options=choices(s),plan){
 return rivalChoice(s,options,plan)||generalChoice(s,options,false);
}

function generalChoice(s,options,planning){
 const p=s.players[s.actor??s.active], pending=s.pending[0]?.type;
 const breeds=[...new Set(p.hand.filter(k=>cards[k]?.breed>0))];
 const income=breeds.reduce((n,id)=>n+cards[id].breed,p.permCert+p.cert);
 const spare=p.hand.length-breeds.length,high=p.money>=9;
 const desirable=posts.some(q=>!q.wool&&q.n>0&&q.n<=income&&(!q.sea||p.harbourIds.includes(q.sea))&&(!p.posts.includes(q.id)||q.repeat));
 const value=(k)=>{const c=cards[k]||{};return (c.breed||0)+(c.wool||0)*.3+(c.vp||0)*.5};
 const isEnd=o=>/^(endTurn|port:skip|skip|back)$/.test(o.id);
 function utility(o,i){
   const [t,k]=o.id.split(':');
   if(t==='token'){
     if(planning)return -100;
     if((pending==='income'||(!pending&&s.phase==='move'&&p.pos!=='start'))&&
       (spare||!desirable)&&k==='2')return 66;
     return -100;
   }
   if(t==='certs')return +k===p.cert?52:-100;
   if(k==='back'||k==='toggle')return -100;
   if(o.id==='back')return -40;
   if(o.id==='skip'||o.id==='port:skip')return 0;
   if(t==='discard')return 20-value(k)+(p.hand.filter(x=>x===k).length>1?(planning?12:6):0);
   if(planning&&t==='disc')return 20+({cert2:19,cert1:18,hand1:16,hand2:14,aux2a:12,aux2b:11,capacity:10,aux4a:9,aux3a:8,wool1:6,step:5}[k]||0);
   if(t==='disc')return 20+({hand1:16,hand2:14,cert2:13,cert1:12,aux2a:11,aux4a:9,aux3a:8,wool1:6,step:5}[k]||0);
   if(t==='start')return (s.actor%2?{F:22,A:18,B:14}:{A:22,D:12,F:14})[k]||0;
   if(t==='move'){
     let site=s.buildings[o.target];
     const pref={A:high&&p.workers.shepherd<3?11:1,B:p.pathfinder<12?7:3,C:high?6:1,
       D:p.workers.craftsman>1&&p.money>=4?6:2,E:p.money<4?6:1,
       F:p.money>=5&&s.sheepMarket.length?9:3,G:!desirable||p.money>4?7:3,H:high||!desirable?5:1};
     if(planning){
       if(options.some(other=>other.target===o.target&&other.cost<o.cost))return -100;
       if(!p.harbourIds.includes('c'))pref.G=15;
       if(p.pathfinder<12)pref.B=10;
     }
     const weight=o.target==='Wellington'?(desirable||s.marker>=6?11:0):site?.owner===p.id?4:pref[site?.tile]??-9;
     return o.steps*1.65-o.cost+weight;
   }
   if(t==='post'){let z=posts.find(q=>q.id===k);return z?20+z.vp+z.n*.24-z.cost*.2:1}
   if(t==='sail')return 12+Number(!!harbours[k]&&!p.harbourIds.includes(k))*5+(o.path?.length||0);
   if(t==='house')return 15+([8,9,3,4,1,2,0].includes(+k)?8-[8,9,3,4,1,2,0].indexOf(+k):0);
   if(t==='upgrade')return 27+(harbours[k]?.vp||0);
   if(t==='buy')return 12+(o.vp||0)+value(o.card)-.2*(o.cost||0);
   if(t==='build')return 15+(o.vp||0)-.25*(o.cost||0)+((i+s.round)%3)*.12;
   if(t==='hire')return 17-(o.cost||0)+((p.workers[k]||1)<2?2:0)+(k==='shepherd'&&p.workers.shepherd<3?7:k==='sailor'?2:0);
   if(t==='aux'&&planning&&k==='cert'&&p.cert+Number(o.id.split(':')[2])>p.certLimit)return -99;
   if(t==='aux')return k==='cert'&&(!desirable||planning)?21:
     planning&&k==='cycle'&&spare?18:k==='path'&&p.pathfinder<16?14:k==='money'?12:6;
   if(planning&&t==='invest'&&s.bonusMarket[k][o.id.split(':')[2]]?.type==='cert')return 50;
   if(t==='invest')return 12+o.vp-.2*o.cost+(/certificate|Pathfinder/.test(o.label)?4:0);
   if(t==='place')return 10+(o.detail.includes('gold')?5:0)+(o.detail.includes('grass')?2:0)+o.vp;
   if(t==='endTurn')return 0;
   if(t==='auxiliary')return 1;
   if(t==='play')return cards[k]?.type==='objective'?-10:28;
   if(t==='gold')return 2;
   if(t==='local'){
     if(planning&&k==='aux')return 20;
     if(planning&&k==='wool'&&!spare&&income>=5)return -1;
     if(k==='wool'&&s.buildings[p.pos]?.tile==='H'&&income<13&&spare===0)return -3;
     if(k==='wool'&&s.buildings[p.pos]?.tile==='H'&&p.money>=5)return -3;
     if(k==='hire3'&&!high)return -5;
     return 13+(/discard|pair|cash|trade|income|gold/i.test(o.id)?5:0);
   }
   if(t==='reveal')return 40;
   return (o.primary?8:5)+(o.vp||0);
 }
 let out=options.map((o,i)=>[o,utility(o,i)]).sort((a,b)=>b[1]-a[1]);
 if(pending&&out[0]?.[1]<-24)return options.find(isEnd)||out[0]?.[0];
 return out[0]?.[0];
}
