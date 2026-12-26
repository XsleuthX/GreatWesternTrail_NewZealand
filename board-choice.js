import {marketBoard} from './markets.js';
import {stationBoard} from './station.js';
import {shippingBoard} from './shipping.js';
import {collection} from './collection.js';
import {decorate} from './teaching-table.js';
import {cmd,esc,icon} from './ui.js';
import {tokenButton} from './piece-help.js';

// Present the same pieces as the full boards. Selecting one opens the
// inspector, where the existing controls still validate and confirm a move.
function choose(s,seat,options){
 const has=re=>options.some(o=>re.test(o.id));
 const station=(title,key)=>({type:'station',title,key,width:800,pick:'.pb-frame',html:stationBoard(s,seat,options,'board')});
 const market=(title,key,tab,selector)=>({type:'markets',title,key,tab,width:tab==='boards'?411:660,pick:selector,html:marketBoard(s,seat,options,tab)});
 if(has(/^disc:/))return station('Release a disc','disc');
 if(has(/^house:/))return station('Place a storehouse','house');
 if(has(/^hire:/))return market('Hire a worker','job','boards','.mk-jobs');
 if(has(/^invest:/))return market('Invest in a bonus tile','bonus','boards','.mk-tiles');
 if(has(/^(foresightA|foresightB):/))return market('Wellington · Foresight','foresight','foresight','.mk-look');
 if(has(/^buy:/))return market('Choose sheep','sheep','sheep','.mk-pens');
 if(has(/^objective:/)&&s.pending[0]?.type==='objective')return market('Choose an objective','objective','cards','.mk-rack');
 if(has(/^post:/))return {type:'shipping',title:'Choose a trading post',key:'post',tab:'posts',width:965,pick:'.sh-docks',html:shippingBoard(s,seat,options,'posts')};
 if(has(/^build:/))return {type:'station',title:'Choose a building','key':'building',tab:'collection',width:808,pick:'.co-stock',html:collection(s,seat)};
 return null;
}
let observer=null;
export function clearTable(){
 observer?.disconnect();observer=null;
 const host=document.getElementById('choice-table');
 if(host){host.replaceChildren();host.hidden=true}
}
export function showTable(s,seat,options,inspect,fast){
 clearTable();
 const host=document.getElementById('choice-table');
 if(!host)return;
 const model=choose(s,seat,options);
 if(!model)return;
 const {type,tab='',title,key,html,width,pick}=model,frag=document.createElement('template');
 frag.innerHTML=html;
 let area=frag.content.querySelector(pick);
 if(type==='markets')area=area?.closest('.mk-board')||frag.content.querySelector('.mk-legal')?.closest('.mk-board');
 if(!area)return;
 const open=tab?type+':'+tab:type;
 host.dataset.board=open;host.hidden=false;
 host.innerHTML=`<div class="ct-top"><div>${tokenButton(key)}<h2>${esc(title)}</h2></div>
   ${cmd('tableClose','Trail','map','tt-exit','Return to the trail')}</div>
   <div class="ct-area"></div>
   <button class="ct-open" data-do="${open}">${icon('eye')}<span>Inspect a piece or <b>open the full board</b></span>${icon('next')}</button>`;
 const frame=host.querySelector('.ct-area'),root=frame.attachShadow({mode:'closed'});
 decorate(root);
 const stage=document.createElement('div');
 stage.className='ct-stage '+(type==='shipping'?'sh-board':tab==='collection'?'co-tray':'')+(fast?' quiet':'');
 stage.style.width=width+'px';
 area.querySelectorAll('template,.mk-legend,.sh-key,.co-tip').forEach(n=>n.remove());
 if(type==='markets')area.querySelector('h3')?.remove();
 if(tab==='collection'){
   for(const el of area.querySelectorAll('[data-stock]')){
     if(el.dataset.stock!=='Supply'){el.remove();continue}
     if(options.some(o=>o.id==='build:'+el.dataset.spot.split(':')[1]))el.classList.add('ct-legal');
   }
 }
 stage.append(area);root.append(stage);
 const selector='[data-piece],[data-mk],[data-sh-piece],[data-stock]';
 for(const node of area.querySelectorAll('[data-piece]'))node.title=node.dataset.heading+' · '+node.dataset.hint;
 stage.addEventListener('click',e=>{
   const item=e.target.closest(selector);
   e.preventDefault();
   if(!item)return;
   const attribute=['data-mk','data-piece','data-sh-piece','data-spot'].find(k=>item.hasAttribute(k));
   inspect(type,tab,attribute,item.getAttribute(attribute));
 });
 function fit(){
   const scale=Math.min(1.35,(frame.clientWidth-4)/width,(frame.clientHeight-5)/Math.max(1,stage.offsetHeight));
   stage.style.transform='translate(-50%,-50%) scale('+Math.max(.08,scale)+')';
 }
 fit();observer=new ResizeObserver(fit);observer.observe(frame);observer.observe(stage);
 if(!fast)frame.animate([{opacity:0,transform:'perspective(800px) translateY(17px) rotateX(9deg) scale(.94)'},{opacity:1,transform:'none'}],{duration:340,easing:'cubic-bezier(.2,.9,.35,1)'});
}
