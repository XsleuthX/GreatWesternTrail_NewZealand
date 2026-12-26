import {routes,activeFace,cards,jobPrices} from './engine.js';
import {distances} from './rival-policy.js';
import {posts,records} from './ports.js';

// Favour display cards supported by visible progress, or by stops our route
// already seeks. An unplayed objective can score without risking a penalty.
export function objectivePlan(s,p,options){
 const available=records(s,p,p.hand);
 const demand=id=>{
   const needs={...cards[id].tasks};
   if(needs.craft2||needs.craft4)needs.building=(needs.craft2||0)+(needs.craft4||0);
   if(needs.craft4)needs.craft2=needs.craft4;
   return needs;
 };
 for(const id of p.objectives)for(const [key,n] of Object.entries(demand(id)))available[key]-=n;
 const rank=o=>{
   const missing=Object.entries(demand(o.card)).filter(([k,n])=>available[k]<n);
   return missing.reduce((v,[k,n])=>v-(n-available[k])*({path:0.25,store:1,post:1.5,rock:2,flood:2}[k]||4),0);
 };
 const option=options.filter(o=>o.card&&s.objectiveDisplay.includes(o.card)&&o.id.startsWith('objective:'))
   .sort((a,b)=>rank(b)-rank(a))[0];
 if(option)return {option,title:'Choose a goal for later',body:'Work toward '+cards[option.card].task+'.',
   why:'An unplayed card can still score. Commit it only when you can cover the requirements. Each achievement counts toward one objective.'};
}

// The two cheap sheep posts also let the player pair storehouses 9 and 10.
// Continue to Y when low posts are running out and a 13 sale is valuable.
export function nextPort(p){
 if(p.houses>=10)return;
 return ['a','c','y'].find(port=>!p.harbourIds.includes(port));
}

// Compare the flock in hand with the destination, before any unknown draws.
export function portFit(p,q){
 const base=[...new Set(p.hand)].reduce((n,id)=>n+(cards[id]?.breed||0),p.permCert);
 const need=q.n-base;
 const total=base+p.cert;
 if(need>p.cert)return 'Even with saved certificates, this hand reaches £'+total+', £'+(q.n-total)+' short of '+q.label+'. Look for a new breed before Wellington.';
 if(need>0)return 'This hand reaches '+q.label+' with '+need+' saved certificate'+(need===1?'':'s')+'. Keep them for this delivery.';
 return 'This hand reaches £'+base+' without spending certificates. That covers '+q.label+'. Check again after your next draw.';
}

export function auxiliarySize(s,p,site){
 const b=s.buildings[site];
 if(!b||b.owner>=0&&b.owner!==p.id)return 0;
 const face=activeFace(s,b.tile);
 if(['C','C2','H2','2a','9b'].includes(face))return 2;
 return ['B2','E','G','1a','1b','2b'].includes(face)?1:0;
}

// Evaluate the trail as it is now. The graph runs one way, so every possible
// landing needs its onward routes evaluated only once. Replan after each choice.
// Never simulate a refill, chance tile, or the actions of another rider.
export function itinerary(s,p,options,sale){
 const opening=s.pending[0]?.type==='start';
 const port=nextPort(p),early=port==='a'||port==='c';
 const short=!sale?.best||sale.best.q.n<=3||sale.gap===1;
 const pair=p.hand.some((id,i)=>cards[id]?.breed&&p.hand.indexOf(id)<i);
 const wages=Math.min(...s.jobs.shepherd.map(row=>jobPrices[row]));
 const canHire=p.workers.shepherd<2&&p.money+(pair?2:0)>=wages;
 const harvest=Object.keys(s.hazards).length>0;
 const target=port?.toUpperCase();
 const market=p.money+(p.hand.includes('Southdown')?3:0);
 const memo=new Map();
 const value=site=>{
   const b=s.buildings[site];
   if(!b||b.owner>=0&&b.owner!==p.id)return 0;
   const aux=auxiliarySize(s,p,site);
   const prep=short&&aux?3:0;
   switch(activeFace(s,b.tile)){
     case 'B':case 'B2':return (p.pathfinder<16?12:1)+(!s.flipped&&port?3:0)+prep;
     case 'G':case 'G2':return (early?19:port?10:4)+prep;
     case 'H':case 'H2':return (harvest&&p.money>=5?13:1)+prep;
     case 'A':return canHire?12:pair?4:1;
     case 'F':return market>=10&&p.workers.shepherd>=2&&s.sheepMarket.includes('Suffolk')?16:
       market>=5&&s.sheepMarket.length?10:1;
     case 'E':return (p.money<5?9:4)+prep;
     case 'C':case 'C2':return (p.money>=7?6:3)+prep;
     default:return aux?4+prep:1;
   }
 };
 // Weigh the value of stopping against spending another turn (11) and
 // the money lost to fees. These are priorities, never projected VP.
 const best=legs=>{
   let plan;
   for(const o of legs){
     const site=o.target;
     if(site==='Wellington'){
       if(!plan||plan.weight < -o.cost)plan={option:o,weight:-o.cost,trail:['Wellington']};
       continue;
     }
     if(!memo.has(site))memo.set(site,best(routes(s,p.steps,p.id,site)));
     const rest=memo.get(site);
     if(!rest)continue;
     const weight=value(site)-11-(o.cost||0)*2+rest.weight;
     if(!plan||weight>plan.weight||weight===plan.weight&&o.steps>plan.option.steps)
       plan={option:o,weight,trail:[site,...rest.trail]};
   }
   return plan;
 };
 const result=best(opening?options.filter(o=>['B','G'].includes(s.buildings[o.target]?.tile)):options);
 if(!result)return;
 const {option,trail}=result,site=option.target,b=s.buildings[site];
 const face=activeFace(s,b?.tile),cash=p.money-(option.cost||0);
 const advise=(title,body,why)=>({option,title,body,why,trail});
 const horizon='This route uses the current tiles and fees. Check again after each refill.';
 const portWhy=port&&portFit(p,posts.find(q=>q.id==='sea-'+port));
 const office=p.pathfinder===16?'At the end of Pathfinder each extra step earns £1.':
   'Pathfinder awards points at milestones and can increase your movement on future trips.';
 switch(face){
 case 'B':case 'B2':
   return advise('Plan around the harbour office',face==='B2'?'B has flipped. Take the two Pathfinder steps and use the auxiliary slot to prepare your flock.':
     port?'At B, advance Pathfinder and sail toward harbour '+target+'. Allow one extra step for the upgrade.':'Take the Pathfinder steps and sail with your crew.',port&&face==='B'?portWhy:office);
 case 'G':case 'G2':
   if(port){
     const steps=distances[port][p.ship]+1;
     const plan=steps===1?'Your ship is there. Spend one sailing step on the upgrade.':
       'The shortest route takes '+steps+' sailing steps including the upgrade.';
     return advise('Use both sails at the shipyard','Aim for harbour '+target+'. '+plan,portWhy);
   }
   return advise('Stop at the shipyard',face==='G2'?'Use your whole crew for each of the two sails.':'G offers two sails. If your flock falls short, check the auxiliary options before committing.',horizon);
 case 'A':
   return advise('Build a market crew',canHire?'A second shepherd earns an exchange token and opens cheaper offers at the sheep market.':'Check worker prices here. Trading a matching pair of sheep gives you £2.', 'A new breed can raise future sales. Keep a spare exchange for a weak hand.');
 case 'F':
   return advise('Invest in the next flock','Look for sheep with high breeding value. A new purchase normally goes to your discard pile.','Every copy earns its printed VP. Each breed counts just once per sheep sale.');
 case 'H':case 'H2':
   if(harvest&&cash>=5)return advise('Collect points along the trail','Clearing a hazard costs £5. Check your sale first so you can still afford a certificate if needed.','A rockfall adds a Sheepdog while supplies last. It can earn a certificate on a future turn.');
   break;
 case 'E':
   return advise('Make room for a stronger hand','Use the auxiliary action, then consider shearing to raise cash for later stops.','Sheep used for wool go to the discard pile. You refill at the end of this turn.');
 case 'C':case 'C2':
   return advise('Prepare at the exchange','C offers a double auxiliary action if you have unlocked both slots on a row.', 'One certificate costs £2. A double action can buy two for £4.');
 }
 return advise('Plan your next stops','This road keeps the next useful stop within reach. Check the route again before leaving.',horizon);
}
