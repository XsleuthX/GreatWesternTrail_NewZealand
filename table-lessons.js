import {cards,spacesLeft,routes} from './engine.js';
import {posts} from './ports.js';

const many=(n,word)=>n+' '+word+(n===1?'':'s');
const ask=(question,answer,other,reason,page)=>{
  if(answer===other)return;
  return {question,answer,other,reason,page};
};

// The reveal menu owns the selection, including optional omissions and the
// shearer limit. Remove one copy per selected breed, preserving the rest.
export function saleGroups(p,option){
 const sale=option.sale;
 if(!sale)return;
 const keep=p.hand.slice();
 for(const id of sale.selected){
   const i=keep.indexOf(id);
   if(i<0)return;
   keep.splice(i,1);
 }
 return {discard:sale.selected,keep};
}

export function marketRace(s,p){
 if(s.phase!=='move'||s.pending.length||s.finalBy!=null)return;
 const left=spacesLeft(s);
 if(left<1||left>s.players.length)return;
 const ready=s.players.filter(r=>r.id!==p.id&&routes(s,r.steps,r.id).some(o=>o.target==='Wellington'));
 const close=ready.length>=left;
 const text=left===1?'One delivery left for the 5 VP token.':left+' deliveries left for the 5 VP token.';
 const threat=close?' '+ready.map(r=>r.name).join(', ')+(ready.length===1?' can ride there now.':' can each reach Wellington.')+' If the market closes before you ride again, you get just one more turn.':'';
 return {left,close,text:text+threat};
}

// The prompts are constructed from the acting hand, public board and legal
// choices. There is no look-ahead into another hand or a future draw.
export function questionFor(s,options,o){
 const p=s.players[s.actor??s.active],e=s.pending[0];
 const [kind,k]=o.id.split(':');
 const tile=s.buildings[o.target]?.tile;
 if(o.sale){
   const {selected,wool,sum,permanent,used}=o.sale,kept=p.hand.length-selected.length;
   const values=selected.map(id=>cards[id][wool?'wool':'breed']);
   const math=[...values,permanent+used||null].filter(Boolean).join(' + ')||'0';
   return ask('After collecting, how many cards stay in your hand before any refill?',String(kept),String(kept?0:1),
     math+' = £'+sum+'. Discard only the '+many(selected.length,'card')+' you revealed. Extra copies and unselected cards stay in hand.',wool?'16':'9');
 }
 if(kind==='certs'){
   const sale=options.find(o=>o.sale)?.sale;
   if(!sale)return;
   const n=sale.sum-sale.used+Number(k);
   return ask('After this adjustment, what is your sale value?','£'+n,'£'+(n+Math.max(1,p.money)),
     'The sale alone sets the limit. Your £'+p.money+' in cash can help pay transport and disc costs. It cannot raise the flock value.','9–10');
 }
 if(kind==='start')return ask('Another rider already chose this building. Can you start here too?','Yes','No',
   'Each player can start at any neutral building. The first turn skips movement. Later, you ride forward and pay hand fees.','5–7');
 if(kind==='move'){
   if(o.target==='Wellington')return ask('When is the last chance to play a Sheepdog for this sale?','Before step 1','After income',
     'Play it before choosing sheep or adjusting certificates. The four steps form one action. Finish all four before playing another card.','17 · Appendix p. 4');
   if(!s.buildings[o.target]||s.buildings[o.target].owner>=0&&s.buildings[o.target].owner!==p.id)
     return ask('Can a stop here help you prepare for a delivery?','One single auxiliary','No action',
       'A hazard or another player’s building still gives a single auxiliary action. A draw and discard can improve your flock. Pay the hand fee even when passing.','7–8');
   if(o.steps>1)return ask('How many of the '+o.steps+' locations on this ride give you actions?','Only the last one','All '+o.steps,
     'Every occupied stop costs a step. Unused movement expires. An extra stop costs another turn, so check the bonus market.','7–8');
   if(tile==='E')return ask('Which workers set the limit at E?','Shearers','Shepherds','Each shearer can shear a different breed or draw and discard one card. Shepherds help you buy sheep at F.','14, 16');
 }
 if((o.id==='local:pair'||kind==='hire')&&s.buildings[p.pos]?.tile==='A')return ask('Does selling a pair at A use up your hire action?','No','Yes',
   'Selling, hiring at the listed price and hiring for £3 extra occupy separate slots. Trade first if it puts a hire within reach.','8, 13 · Appendix p. 1');
 if(o.id==='local:aux'||o.id==='auxiliary'){
   const local=options.some(v=>v.id.startsWith('local:'));
   if(!local&&kind==='auxiliary')return;
   return ask('Can you combine this auxiliary action with a different local slot?',kind==='local'?'Yes':'No',kind==='local'?'No':'Yes',
     'A printed auxiliary uses its own slot. The separate single auxiliary alternative replaces every local action. A slash shares one slot.','8, 18');
 }
 if(kind==='buy'){
   const top=p.topDeck||e?.type==='specialSheep'&&e.cost;
   return ask('Where will this purchase go?',top?'Top of draw stack':'Discard pile','Into your hand',
    (top?'The active purchase bonus puts this on top of your draw stack.':'Most purchases wait in the discard pile until a reshuffle.')+' The printed '+o.vp+' VP still count if you never draw the sheep.','6, 14, 19');
 }
 if((kind==='upgrade'&&o.steps&&e?.type!=='remote')||(kind==='sail'&&o.path)){
   const cost=o.path?o.path.length-1:o.steps-1;
   return ask('After moving '+many(cost,'space')+', how many total steps would include an upgrade?',String(cost+1),String(cost),
     'Travel uses one step per water space. Upgrading at an eligible harbour takes another step and ends that sailing action.','15');
 }
 if(kind==='objective'||kind==='play'&&cards[k]?.type==='objective')
   return ask('Can an unplayed objective still earn points?','Yes','No','Unplayed objectives are optional at scoring. Playing one commits you even if you skip the reward. One achievement can satisfy only one task.','17, 19');
 if(kind==='post'){
   const q=posts.find(v=>v.id===k);
   if(q)return ask('Can you deliver to '+q.label+' again?',q.repeat?'Yes':'No',q.repeat?'No':'Yes',
     'Only local sheep 0 and 21 and local wool 13 allow repeat deliveries. Using both local sheep 1 and 3 loses 3 VP once.','9–10, 16');
 }
 if(kind==='place'&&s.buildings[o.target]){
   const old=s.buildings[o.target].vp;
   if(old)return ask('How many building points does this replacement add?',o.vp+' VP',(o.vp+old)+' VP',
     'Only the building that remains scores. Subtract the '+old+' VP you are replacing.','14, 19');
 }
 if(kind==='foresightB'&&s.finalBy==null){
   const left=spacesLeft(s)-1;
   return ask('After placing this tile, how many more visits will fill the market?',String(left),String(left+1),
     (left?'Every Wellington visit fills one new space.':'You take the 5 VP token now. The other riders get one final turn each.')+' Purchased tiles never reopen spaces in a finished row.','10–11, 19');
 }
 if(kind==='token'&&k!=='remove')return ask('Can you look at the first card before choosing how many to draw?','No','Yes',
   'Choose one or two before drawing, then discard that many. A new breed is possible but never guaranteed.','18, 20');
}
