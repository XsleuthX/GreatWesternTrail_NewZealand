import {cards,routes,activeFace,spacesLeft} from './engine.js';
import {marketRace} from './table-lessons.js';
import {posts,harbours} from './ports.js';
import {deliveryOptions} from './score-preview.js';
import {distances} from './rival-policy.js';
import {itinerary,auxiliarySize,nextPort,objectivePlan,portFit} from './itinerary.js';

const plural=(n,word)=>n+' '+word+(n===1?'':'s');
const find=(opts,id)=>opts.find(o=>o.id===id);
const cheapest=list=>list.slice().sort((a,b)=>a.cost-b.cost||a.steps-b.steps)[0];
const post=id=>posts.find(q=>q.id===id);
const flock=p=>[...new Set(p.hand.filter(id=>cards[id]?.breed>0))];
const value=ids=>ids.reduce((sum,id)=>sum+cards[id].breed,0);
const fallback=d=>d&&d.q.n<=3&&!d.empty;
const explainLoss=d=>d.empty?'No disc is available, so no post scores.':
  d.q.id==='sheep0'?'Post 0 pays £6 but costs 8 VP every time.':
  d.pair?'Placing on both 1 and 3 costs 3 VP once.':
  d.vp<0?'Transferring a harbour disc gives up its harbour points.':'';

// Use only this player's hand and the public pieces. Until income is taken,
// evaluate each certificate setting against the same legal menu as the sale.
export function forecast(s,p,fee=0){
  const e=s.pending[0],locked=e?.type==='postDisc'?e.back:e?.type==='deliver'?e:null;
  if(locked){
    if(locked.wool||locked.type!=='deliver')return;
    const list=deliveryOptions(s,p,locked.n,{cash:p.money});
    return {locked:true,list,best:list[0],income:locked.n};
  }
  const breeds=flock(p),base=value(breeds)+p.permCert;
  const offers=n=>deliveryOptions(s,p,n,{cash:p.money-fee+n});
  const limit=base+p.cert,top=offers(limit)[0];
  if(!top)return;
  // Preserve a spare certificate if it would only buy another pound.
  let spend=Math.max(0,top.q.n-base),list=offers(base+spend);
  while(spend<p.cert&&(list[0]?.q.id!==top.q.id||list[0]?.vp!==top.vp)){
    spend++;
    list=offers(base+spend);
  }
  const best=list[0],income=base+spend;
  const selected=e?.type==='income'?e.selected:null;
  const missed=selected?breeds.filter(id=>!selected.includes(id)):[];
  const used=e?.type==='income'?Math.min(e.certs||0,p.cert):0;
  const now=base-value(missed)+used;
  const current=now===income?best:offers(now)[0];
  // Only suggest a higher post that is open to this player. Ignore completed
  // low posts and keep a fresh low post in reserve for a later weak flock.
  const goal=best&&!best.empty&&offers(23).filter(d=>!d.empty&&d.vp>=0&&d.q.n>limit&&
    (best.vp<0||d.vp>best.vp||fallback(best)&&d.q.n>3)).sort((a,b)=>a.q.n-b.q.n)
    .find(d=>offers(d.q.n).some(at=>at.q.id===d.q.id&&!at.empty&&at.vp===d.vp));
  return {breeds,base,limit,spend,used,income,now,current,list,best,missed,goal,gap:goal?goal.q.n-limit:0};
}

const tip=(option,title,body,why,sale,urgent=false)=>option&&({option,title,body,why,sale,urgent});
const distinct='Count each breed once, then add permanent certificates. A temporary certificate adds £1 only when spent.';
const rules='Post 0 costs 8 VP. Taking both posts 1 and 3 costs 3 VP. Most other posts take your disc only once.';
const train='A temporary certificate costs £2 with the auxiliary action. Spend it when you reveal sheep in Wellington.';
const cycle='Draw first, then discard. Keep one of each valuable breed. The next draw is unknown.';
const label=d=>d.q.label;
const routeTo=(d,spend)=>'Aim for '+label(d)+(spend?' with '+plural(spend,'certificate'):'')+'.';
const threshold=sale=>sale.goal?'You need £'+sale.gap+' more in sale value for '+label(sale.goal)+'.':'Look for a different breed or open a foreign post.';
function certificatePlan(p,sale,cash,size){
  const two=size>=2&&p.aux[2]>=2&&cash>=4&&sale.gap>=2&&p.cert+2<=p.certLimit;
  const n=two?2:1,gap=sale.gap-n;
  const after=gap>0?' Still £'+gap+' short. Look for a different breed.':'';
  return 'Pay £'+(2*n)+' for '+plural(n,'certificate')+' to reach £'+(sale.limit+n)+'.'+after;
}

// Explain choices that set up later trips even when there is no sale yet.
export function preparationNote(s,option){
  if(!option)return;
  const p=s.players[s.actor??s.active],[kind,key]=option.id.split(':');
  if(kind==='disc'){
    if(key==='cert1'||key==='cert2')return tip(option,'Raise every sheep sale',
      'This disc uncovers a permanent certificate. Each trip starts with £1 more in sale value.',distinct);
    if(key==='aux2a'||key==='aux2b')return tip(option,'Prepare for a shortfall',
      key==='aux2a'?'Unlock the certificate action.':'At a double auxiliary action you can buy two certificates for £4.',train);
    if(key==='capacity')return tip(option,'Make room for certificates',
      'This raises the limit from three to five. The new spaces start empty.',train);
    if(key.startsWith('hand'))return tip(option,'Carry another card',
      'A bigger hand gives you another chance to draw a different breed for Wellington.',distinct);
  }
  if(kind==='house'&&['8','9'].includes(key)){
    const other=key==='8'?9:8;
    return tip(option,'Pair storehouses 9 and 10',p.storeSites.includes(other)?
      'This completes the pair and adds a permanent certificate.':'Release storehouse '+(other+1)+' later to gain a permanent certificate.',distinct);
  }
  if(kind==='discard'&&cards[key]?.breed&&p.hand.filter(id=>id===key).length>1)
    return tip(option,'Keep one copy','Discard the spare '+cards[key].name+'. You can still count that breed at Wellington.',distinct);
  if(kind==='aux'&&key==='cert')return tip(option,'Save a certificate for Wellington',
    'Bank the extra sale value. Check the next open post before you spend it.',train);
}

function atSale(s,p,opts,sale){
  const {best,spend,used,missed,now,current,income}=sale;
  if(!best)return;
  const urgent=best.vp<0||current?.vp<0;
  const dog=find(opts,'play:Sheepdog');
  if(dog&&p.cert<p.certLimit&&(fallback(best)||sale.gap===1))
    return tip(dog,'Play the Sheepdog before selling','Take a certificate, then draw a replacement card. Check the new sale value before collecting.',
      'Once you start choosing sheep or certificates, the four Wellington steps count as one action. Your next card must wait until after foresight.',sale,true);
  if(missed.length){
    const id=missed.sort((a,b)=>cards[b].breed-cards[a].breed)[0];
    return tip(find(opts,'reveal:toggle:'+id),'Include another breed',
      'Reveal '+cards[id].name+' for another £'+cards[id].breed+'. '+routeTo(best,spend),distinct,sale,true);
  }
  if(fallback(best)){
    const token=find(opts,'token:2')||find(opts,'token:1');
    if(token)return tip(token,'Try an exchange before selling',threshold(sale)+' An exchange could help, but the draw is uncertain.',cycle,sale,true);
  }
  if(spend!==used){
    const cost=spend?'Spend '+plural(spend,'certificate'):'Save your certificates';
    return tip(find(opts,'certs:'+spend),spend>used?'Reach a higher post':'Keep spare certificates',
      cost+' for a £'+income+' sale at '+label(best)+'. '+(spend<p.cert?'Keep '+(p.cert-spend)+' for later.':''),
      now<income&&current?.vp<0?'At £'+now+' your best choice loses '+(-current.vp)+' VP. '+explainLoss(current):distinct,sale,urgent);
  }
  return tip(find(opts,'reveal:breed'),'Check the sale before collecting',
    'Collect £'+income+' for '+label(best)+'. '+(best.vp<0?explainLoss(best):'Collecting locks the sale value.'),
    best.vp<0?threshold(sale)+' Prepare earlier on your next trip.':distinct,sale,urgent);
}

function destination(s,p,opts,sale){
  const {list,best,income}=sale,e=s.pending[0];
  if(!best)return;
  const chosen=list.find(d=>d.q.id===e.post);
  if(e.type==='postDisc'){
    if(chosen?.vp<0&&best.vp>chosen.vp)return tip(find(opts,'post:back'),'Change the destination',
      explainLoss(chosen)+' Choose '+label(best)+' before releasing your disc.',rules,sale,true);
    const transfer=opts.filter(o=>o.id.startsWith('disc:from-')).sort((a,b)=>harbours[a.id.slice(10)].vp-harbours[b.id.slice(10)].vp)[0];
    if(transfer)return tip(transfer,'Limit the cost of a transfer','Your board has no usable disc. This harbour gives up the fewest points.',rules,sale);
    return;
  }
  const choice=find(opts,'post:'+best.q.id);
  if(best.empty)return tip(choice,'No disc left','Follow the required step. No post will score or pay a reward.',rules,sale);
  const pair=list.find(d=>d.pair);
  const cost=best.q.cost?'Transport costs £'+best.q.cost+'.':'Transport is free.';
  if(best.vp<0)return tip(choice,'Limit the loss',explainLoss(best)+' Your £'+income+' sale is locked. '+(pair&&best===pair?'This loses less than post 0.':''),
    'Next trip, check the posts before riding. Stop for a certificate or exchange duplicates before collecting.',sale,true);
  return tip(choice,'Choose '+label(best),'£'+income+' meets the '+best.q.n+' requirement. '+cost+
    (pair?' Avoid the 1 + 3 pair (−3 VP).':best.q.n>3?' Leave low posts for weaker hands.':' Avoid taking the other low post later.'),rules,sale,!!pair);
}

// A stop with a printed auxiliary action preserves its other local actions.
// Other stops can still offer one auxiliary action instead of the locals.
function prepStop(s,p,opts,sale){
  const stops=opts.filter(o=>o.id.startsWith('move:')&&o.target!=='Wellington');
  const canBuy=p.aux[2]&&p.cert<p.certLimit;
  const rate=o=>{
    const b=s.buildings[o.target],tile=b?.owner<0?b.tile:'';
    const printed=auxiliarySize(s,p,o.target);
    const certificate=canBuy&&p.money-o.cost>=2;
    // Stop early enough to keep another chance to improve before the sale.
    return (certificate?10:0)+(printed?1:0)+(tile==='G'&&!p.harbourIds.includes('c')?3:0)-o.cost-o.steps*1.3;
  };
  const stop=stops.sort((a,b)=>rate(b)-rate(a))[0];
  if(!stop||s.finalBy!=null)return;
  const face=activeFace(s,s.buildings[stop.target]?.tile),port=nextPort(p);
  if(port&&['G','G2','B'].includes(face)){
    const action='Use the local sailing action to work toward harbour '+port.toUpperCase()+'.';
    const goal=post('sea-'+port);
    return tip(stop,'Open another delivery route',action,
      'A storehouse there opens a sheep post at £'+goal.n+'. '+(face==='G'?'G also has a printed auxiliary action.':'Taking the alternative auxiliary action gives up sailing.'),sale,true);
  }
  const buy=canBuy&&p.money-stop.cost>=2;
  const action=buy?certificatePlan(p,sale,p.money-stop.cost,auxiliarySize(s,p,stop.target)):'Use the draw and discard auxiliary action if available.';
  const reason=buy?'The auxiliary action adds a certificate to your board. Spend it at Wellington for +£1.':cycle;
  return tip(stop,'Stop before Wellington',threshold(sale)+' '+action,reason,sale,true);
}

export function deliveryHint(s,opts){
  const p=s.players[s.actor??s.active],e=s.pending[0],kind=e?.type;
  if(!opts.length||s.phase==='end')return;
  if(kind==='firstDisc')return tip(find(opts,'disc:aux2a'),'Unlock certificates',
    'Release this disc to buy certificates at later stops. You keep your starting cash.',train);
  if(kind==='start')return itinerary(s,p,opts,forecast(s,p));
  if(kind==='objective')return objectivePlan(s,p,opts);
  if(kind==='income'||kind==='deliver'||kind==='postDisc'){
    if(e.wool||kind==='postDisc'&&post(e.post)?.wool)return;
    const sale=forecast(s,p);
    if(!sale)return;
    return kind==='income'?atSale(s,p,opts,sale):destination(s,p,opts,sale);
  }
  if(kind==='sail'||kind==='remote'){
    const port=nextPort(p);
    if(!port||p.houses>=10||s.finalBy!=null)return;
    if(port==='y'&&p.money>=5&&find(opts,'upgrade:v'))
      return tip(find(opts,'upgrade:v'),'Pick up points on the way to Y',
        'Pay £2 at harbour V for 2 VP and a Kōtare if one is left.','V is on the route to Y. The bird can help advance Pathfinder on a later turn.');
    const steps=distances[port],q=post('sea-'+port);
    const go=find(opts,'upgrade:'+port)||opts.filter(o=>o.id.startsWith('sail:')&&steps[o.target]<steps[p.ship])
      .sort((a,b)=>steps[a.target]-steps[b.target])[0];
    return tip(go,'Open another destination','Harbour '+port.toUpperCase()+' unlocks '+q.label+'. Reserve one sailing step for the upgrade.',
      portFit(p,q)+(q.cost?' Reserve £'+q.cost+' for transport.':' Transport is free.'));
  }
  const move=kind==='ride'||!e&&s.phase==='move';
  const moves=move&&opts.filter(o=>o.id.startsWith('move:'));
  const wellington=move&&cheapest(moves.filter(o=>o.target==='Wellington'));
  if(move&&s.finalBy==null&&!wellington&&!opts.some(o=>o.id.startsWith('play:')&&cards[o.card]?.type==='action')){
    const race=marketRace(s,p);
    // If others can fill the market before our next move, favour stops that
    // still put Wellington within a single normal ride. Never assume they will.
    const near=race?.close?moves.filter(o=>routes(s,p.steps,p.id,o.target).some(r=>r.target==='Wellington')):[];
    const plan=itinerary(s,p,near.length?near:moves,forecast(s,p));
    if(plan&&near.length){
      plan.trail=[plan.option.target,'Wellington'];
      plan.why='This stop keeps Wellington within one more ride on the current board. Check whether the delivery earns enough points before committing.';
    }
    return plan;
  }
  if(!e&&!move&&s.finalBy==null){
    const sail=opts.find(o=>o.id.startsWith('local:sail'));
    const port=nextPort(p);
    if(sail&&port)return tip(sail,'Sail toward harbour '+port.toUpperCase(),
      'Use the printed sail while it is available. Reserve one sailing step to open the harbour.',
      'Taking an alternative auxiliary action first would give up the building’s local actions.');
    if(find(opts,'local:path')&&p.pathfinder<16)return tip(find(opts,'local:path'),'Advance on Pathfinder',
      'Take the printed steps before you leave.','Pathfinder earns points and can extend your movement on future trips.');
    const clear=find(opts,'local:hazard');
    // Keep £2 for a certificate when H II offers both actions and the sale
    // is at risk. Otherwise collect the hazard before spending on a bonus.
    if(clear&&(!find(opts,'local:aux')||p.money<7)&&(!find(opts,'auxiliary')||forecast(s,p)?.best?.q.n>3))
      return tip(clear,'Earn points for clearing the road','Take the hazard tile and its printed points.',
        'Rockfalls can add a Sheepdog for certificates. Floods can add a Ferry for cash.');
  }
  const aux=kind==='aux'||!e&&s.phase==='action'&&(find(opts,'local:aux')||find(opts,'auxiliary'));
  if(!wellington&&!aux)return;
  const sale=forecast(s,p,wellington?.cost||0);
  if(!sale?.best)return;
  const weak=fallback(sale.best),short=weak||sale.gap===1;
  if(wellington){
    if(opts.some(o=>o.id.startsWith('play:')&&cards[o.card]?.type==='action'))return;
    if(spacesLeft(s)===1&&s.finalBy==null&&sale.best.vp>=0)
      return tip(wellington,'Claim the market token',routeTo(sale.best,sale.spend),
        'One bonus space remains. Completing this delivery takes the 5 VP token and triggers the last turns.',sale,true);
    if(weak){
      const prep=prepStop(s,p,opts,sale);
      if(prep)return prep;
      const token=find(opts,'token:2')||find(opts,'token:1');
      if(token)return tip(token,'Improve the flock before riding',threshold(sale)+' Try an exchange. The draw is uncertain.',cycle,sale,true);
    }
    if(!weak||s.finalBy!=null){
      if(s.finalBy!=null&&sale.best.vp<0){
        const stop=cheapest(opts.filter(o=>o.id.startsWith('move:')&&o.target!=='Wellington'));
        if(stop)return tip(stop,'Avoid a final loss','Stop here on your last turn. Riding to Wellington would cost '+(-sale.best.vp)+' VP at the best available post.',rules,sale,true);
      }
      if(s.finalBy==null&&s.marker<6){
        const plan=itinerary(s,p,moves,sale);
        if(plan&&plan.option.target!=='Wellington')return plan;
      }
    }
    return tip(wellington,'Plan your Wellington sale',routeTo(sale.best,sale.spend)+' '+(sale.best.vp<0?explainLoss(sale.best):'Check the post before you collect.'),distinct,sale,weak);
  }
  if(!short||s.finalBy!=null)return;
  const buy=p.aux[2]&&p.money>=2&&p.cert<p.certLimit;
  const cycleCards=p.hand.length>sale.breeds.length||weak;
  if(!buy&&!cycleCards)return;
  const printed=find(opts,'local:aux');
  if(!e&&!printed&&!routes(s).some(o=>o.target==='Wellington'))return;
  const double=sale.gap>=2&&p.cert+2<=p.certLimit;
  const certificate=buy&&((double&&find(opts,'aux:cert:2'))||find(opts,'aux:cert:1'));
  const action=e?certificate||find(opts,'aux:cycle:2')||find(opts,'aux:cycle:1'):printed||find(opts,'auxiliary');
  if(!action)return;
  const add=e?certificate:buy;
  return tip(action,add?'Add to your sale':'Look for another breed',threshold(sale)+' '+
    (add?certificatePlan(p,sale,p.money,e?e.n:auxiliarySize(s,p,p.pos)):'Draw and discard to look for a stronger flock.'),add?train:cycle,sale,weak);
}
