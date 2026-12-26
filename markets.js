import {cards, jobPrices, bonusPrices, marketSize} from './engine.js'
import {workerTypes} from './actions.js'
import {esc, photo, icon, cardDetail} from './ui.js'

const sections={boards:['people','Workers & tiles'],sheep:['bag','Sheep'],cards:['card','Cards'],foresight:['eye','Foresight']}
const workers={
  shepherd:['Shepherd','Assign shepherds to buy sheep. A larger team can bring the price down.'],
  craftsman:['Craftsman','Use craftsmen to build on empty plots or upgrade an existing building.'],
  sailor:['Sailor','Each sailor adds one step to a crew voyage. Keep a step to upgrade the harbour.'],
  shearer:['Shearer','Each shearer can sell the wool of a different breed at the shearing shed.']
}
const bonus={
  cert:['certificate','Permanent certificate','+1'],
  wool:['bag','Permanent wool','+1'],
  remove:['rock','Clear a hazard','£3'],
  dog:['Sheepdog','Sheepdog','+2 gold'],
  bird:['Kotare','Kōtare','+2 steps'],
  tokens:['exchange','Three exchanges','+1 gold'],
  token:['exchange','One exchange','+1'],
  points:['star','Victory points','4 gold'],
  ferry:['Ferry','Ferry','+2 gold'],
  romney:['Romney','New Romney','+1 gold'],
  joker:['people','Joker worker','1 gold']
}
const sheepPrices={
 'Dorset Horn':[[1,3],[2,1]], Lincoln:[[1,5],[2,2]], Corriedale:[[1,5],[2,2]],
 Hampshire:[[1,9],[3,3]], Ryeland:[[1,9],[3,3]], Suffolk:[[2,10],[4,4]]
}
const vp=n=>`<span class="mk-vp">${n}</span>`
const money=n=>`<span class="mk-coin">£${n}</span>`
const symbol=key=>photo(key)||`<i class="mk-emblem">${icon(key)}</i>`
const amount=(key,n)=>`<span class="mk-amount">${icon(key)}${n}</span>`
const taskImages={path:'map',tier2:'Lincoln',tier34:'Hampshire',suffolk:'Suffolk',rock:'rock',flood:'flood',
 store:'home',building:'D',craft2:'craftsman',craft4:'craftsman',post:'boat',shearer:'shearer',ferry:'Ferry'}
const taskBenefits={'£4':'collect £4','Sail 2':'sail up to two steps','Pathfinder +2':'advance two Pathfinder steps',
 'Certificates +2':'gain up to two certificates','2 exchanges':'gain two exchange tokens'}
export function bonusFace(t){
 const [image,,short]=bonus[t.type]
 return `<span class="mk-bonus-face" data-token="tile">${symbol(image)}${t.vp?vp(t.vp):''}<small>${short}</small></span>`
}
export function cardFace(id){
 const c=cards[id]
 if(c.type==='objective')return `<span class="mk-contract"><small>${c.immediate}</small>
  ${Object.entries(c.tasks).map(([task,n])=>`<span>${symbol(taskImages[task])}<b>×${n}</b></span>`).join('')}
  ${vp('±'+c.points)}</span>`
 return `<span class="mk-portrait">${photo(id)}${c.vp?vp(c.vp):''}${c.breed?`<small><b>${c.breed}</b> breed <b>${c.wool}</b> wool</small>`:''}</span>`
}

// The board is a view of the same legal choices as the turn panel. No click
// submits a choice until the player selects a separate action in the inspector.
export function marketBoard(s,seat,options=[],section=''){
 const p=s.players[seat],total=marketSize(s)
 const phase=s.pending[0]?.type
 const auto=({market:'sheep',specialSheep:'sheep',objective:'cards',foresightA:'foresight',foresightB:'foresight'})[phase]||'boards'
 const tab=Object.hasOwn(sections,section)?section:auto
 const infos=[]
 const piece=(css,face,title,line,hint,preview,match,spot='')=>{
   const picks=options.flatMap((o,i)=>match&&(typeof match==='function'?match(o.id):o.id===match)?[i]:[])
   const index=infos.length
   const html=`<div class="mk-info-head"><span class="mk-big">${preview}</span>
      <div><h3>${esc(title)}</h3><b>${esc(line)}</b></div></div><p>${esc(hint)}</p>
      ${picks.length?`<div class="mk-offers">${picks.map(i=>{
        const o=options[i]
        return `<button type="button" class="mk-confirm" data-do="pick:${i}" data-option="${esc(o.id)}"><span>${esc(o.label)}<small>${esc(o.detail)}</small></span>${icon('next')}</button>`
      }).join('')}</div>`:''}`
   infos.push({picks,html})
   return `<button type="button" class="mk-piece ${css}${picks.length?' mk-legal':''}"${spot?' data-spot="'+esc(spot)+'"':''} data-mk="${index}" aria-pressed="false" title="${esc(title+' · '+line+' — '+hint)}" aria-label="${esc(title+' · '+line+(picks.length?' · Action available':''))}">${face}</button>`
 }
 function jobs(){
   const headers=workerTypes.map((key,j)=>piece('mk-prof mk-col'+j,photo(key)+'<small>'+workers[key][0]+'</small>',
    workers[key][0],p.workers[key]+' of 5 at your station',workers[key][1],photo(key))).join('')
   const grid=jobPrices.map((price,i)=>{
     const row=workerTypes.map((key,j)=>{
       const spot='job:'+key+':'+i
       if(!s.jobs[key].includes(i))return `<span class="mk-empty mk-col${j}" data-spot="${spot}" aria-label="Vacant">${icon('people')}</span>`
       const [name,hint]=workers[key]
       return piece('mk-job mk-col'+j,photo(key).replace('<img','<img data-token="worker"'),name,'Row '+(i+1)+' · £'+price+' base price',
         hint+' The hiring action can change the row price.',photo(key),'hire:'+key+':'+i,spot)
     }).join('')
     return row+money(price)
   }).join('')
   return `<section class="mk-board"><h3>${icon('people')}Job market</h3>
     <div class="mk-grid mk-jobs">${headers}<i></i>${grid}</div>
     <p class="mk-legend">New workers fill the highest empty space in their own column.</p></section>`
 }
 function tiles(){
   const marker=s.marker
   const rowHeads=['4','3','2',''].map((n,j)=>`<span class="mk-seat">${n?icon('people')+n:icon('next')}</span>`).join('')
   const grid=s.bonusMarket.map((row,i)=>{
     const status=i<marker?'open':i===marker?'filling':'future'
     const line=row.map((tile,j)=>{
       const spot='tile:'+i+':'+j
       if(j<4-total)return `<span class="mk-closed" data-spot="${spot}" aria-label="Unused at this player count"></span>`
       if(!tile){
         const next=i===marker&&j===row.indexOf(null,4-total)
         return `<span class="mk-empty mk-${status}${next?' mk-next':''}" data-spot="${spot}" aria-label="${next?'Next bonus tile':i<marker?'Already taken':'Unfilled'}">${next?icon('next'):i<marker?icon('check'):''}</span>`
       }
       const name=bonus[tile.type][1],prefix='invest:'+i+':'+j+':'
       const hint=tile.name+'. '+(i===marker?'Complete the row before investing here.':'Use an investment action to take this tile and its reward.')
       return piece('mk-tile mk-'+status,bonusFace(tile),name,'Row '+(i+1)+' · £'+bonusPrices[i]+' base · '+tile.vp+' VP',
         hint,bonusFace(tile),id=>id.startsWith(prefix),spot)
     }).join('')
     return line+`<span class="mk-price ${status}">${money(bonusPrices[i])}${i===2||i===4?icon('card'):i===3?icon('exchange'):i===6?icon('star'):''}</span>`
   }).join('')
   return `<section class="mk-board"><h3>${icon('star')}Bonus market <small>${marker}/7 filled</small></h3>
     <div class="mk-grid mk-tiles">${rowHeads}<i></i>${grid}</div>
     <div class="mk-effects"><span>${icon('card')} Refill</span><span>${icon('exchange')} Flip</span><span>${icon('star')} 5 VP</span></div></section>`
 }
 function pen(){
   const stalls=Object.entries(sheepPrices).map(([id,prices])=>{
     const n=s.sheepMarket.filter(x=>x===id).length
     const face=`<span class="mk-stack" data-token="card">${cardFace(id)}<i>×${n}</i></span><strong>${id}</strong>
       <span class="mk-deals">${prices.map(([crew,pounds])=>amount('people',crew+' · £'+pounds)).join('')}</span>`
     const text=phase==='specialSheep'?'Use the worker reward price shown on your action. ':prices.map(([crew,pounds])=>'£'+pounds+' with '+crew+(crew===1?' shepherd':' shepherds')).join(' or ')+'. '
     return piece('mk-stall'+(!n?' mk-sold':''),face,id,cardDetail(id),(!n?'Sold out. ':'')+text+
       (id==='Suffolk'?'Gain one exchange token with each Suffolk.':['Lincoln','Corriedale'].includes(id)?'Three shepherds can buy two Lincoln or Corriedale cards in any combination for £3.':'New sheep usually enter your discard pile.'),
       cardFace(id),key=>key.startsWith('buy:')&&key.split(':')[1].split('+').includes(id),'sheep:'+id)
   }).join('')
   return `<section class="mk-board"><h3>${icon('bag')}Sheep market <small>${s.sheepMarket.length} sheep</small></h3>
    <div class="mk-pens">${stalls}</div>
    ${piece('mk-reveal',icon('card')+' Reveal more sheep','Refresh the market','1 shepherd · Up to 2 new cards','Use a shepherd from this action to draw more sheep into the market.',symbol('card'),'market:more','sheep:deck')}</section>`
 }
 function racks(ids,title,kind){
   return `<section class="mk-board"><h3>${icon(kind==='objective'?'book':kind==='gold'?'gold':'card')}${title}</h3>
    <div class="mk-rack">${ids.map((id,i)=>{
      const obj=kind==='objective',gold=kind==='gold'
      const cost=[3,3,4,5][i], c=cards[id]
      const face=`<span class="mk-stack" data-token="card">${cardFace(id)}${obj?'':'<i>×'+s.supply[id]+'</i>'}</span><strong>${esc(c.name)}</strong>${gold?amount('gold',cost+' gold'):''}`
      const detail=c.type==='objective'?c.task:cardDetail(id)
      const hint=c.type==='objective'?`Play it to ${taskBenefits[c.immediate]}. At scoring, earn ${c.points} VP if fulfilled or lose ${c.points} VP if committed and unfinished. An unplayed card can still score without the penalty.`:
        gold?`Costs ${cost} gold. ${c.vp} VP at scoring. Add it to your deck while the stack lasts.`:
        ({Sheepdog:'Clear a rockfall to take a Sheepdog.',Ferry:'Clear a flood to gain a Ferry.',Kotare:'Look for the Kōtare on harbour rewards and bonus tiles.',Romney:'Look for a Romney reward at a trading post or on your worker track.'})[id]
      return piece('mk-stock'+(!obj&&!s.supply[id]?' mk-sold':''),face,c.name,detail,hint,cardFace(id),
        obj?'objective:'+id:gold?'gold:'+id:null,(obj?'objective:':'supply:')+id)
    }).join('')||'<p>No cards left</p>'}</div>
    ${kind==='objective'&&options.some(o=>o.id==='objective:draw')?piece('mk-reveal',icon('card')+' Mystery objective','Mystery objective','Draw from the face-down stack','This card enters your deck before you see its task.',symbol('card'),'objective:draw','objective:draw'):''}</section>`
 }
 function foresight(){
   return `<section class="mk-board mk-look"><h3>Wellington · Foresight</h3>${['A','B'].map((side,k)=>{
     const key='foresight'+side
     return `<div class="mk-pair"><b>${side}</b><div>${s[key].map((tile,i)=>{
      const spot=key+':'+i
      if(!tile)return `<span class="mk-vacant" data-spot="${spot}">Empty</span>`
      const w=workers[tile.type]
      const front=k?bonusFace(tile):photo(tile.type).replace('<img','<img data-token="tile"')
      const name=k?bonus[tile.type][1]:w?w[0]:tile.type==='rock'?'Rockfall':'Flood'
      const line=k?tile.vp+' VP · '+(s.marker===7?'Market closed':'Bonus row '+(s.marker+1)):w?'Job market':'Trail · £'+tile.fee+' fee · '+tile.vp+' VP'
      const hint=k?(s.marker===7?'Return this tile to the box.':tile.name+'. The investor earns the reward when buying the tile.'):
        w?'Place in the highest empty space in this worker’s column. If the column is full, return the tile.':
        'Fill the first open hazard space of this type. If no slot is free, return the tile. Clearing it later awards the printed VP.'
      return piece('mk-future-piece',front+'<strong>'+name+'</strong>',name,line,hint,front,spot,spot)
     }).join('')}</div>${icon('next')}<span>${icon(k?'star':'people')}${k?'Bonus row':'Workers or trail'}</span></div>`
   }).join('')}<p class="mk-legend">Choose one A tile and then one B tile after your sheep delivery. The two empty spaces refill when the visit ends.</p></section>`
 }
 const body=tab==='boards'?(phase==='invest'?tiles()+jobs():jobs()+tiles()):tab==='sheep'?pen()+racks(['Romney','Sheepdog','Ferry','Kotare'],'Reward supply','supply'):
   tab==='cards'?racks(s.objectiveDisplay,'Objectives','objective')+racks(s.bonusStacks,'Bonus stacks','gold'):foresight()
 const first=phase==='hire'&&tab==='boards'?
  infos.findIndex(x=>x.picks.includes(options.findIndex(o=>o.id.startsWith('hire:')))):
  infos.findIndex(x=>x.picks.length)
 const index=first>=0?first:0
 const nav=Object.entries(sections).map(([key,[symbol,title]])=>`<button data-do="markets:${key}" ${key===tab?'aria-current="page"':''}>${icon(symbol)}${title}</button>`).join('')
 return `<div class="mk-page">
   <nav aria-label="Market sections">${nav}</nav>
   <div class="mk-stage mk-${tab}">${body.replace('data-mk="'+index+'" aria-pressed="false"','data-mk="'+index+'" aria-pressed="true"')}</div>
   <aside class="mk-side"><div class="mk-purse">${amount('goldcoin','£'+p.money)}${amount('gold',p.gold+' gold')}${amount('people',p.workers.shepherd+' shepherd'+(p.workers.shepherd===1?'':'s'))}</div>
    <small class="mk-prompt">${first>=0?'Gold outlines show available actions':'Select a piece to inspect it'}</small>
    <div class="mk-info" aria-live="polite">${infos[index]?.html||''}</div></aside>
   ${infos.map((item,n)=>`<template data-info="${n}">${item.html}</template>`).join('')}
 </div>`
}
export function onMarketClick(target){
 const piece=target.closest?.('[data-mk]')
 if(!piece)return false
 const board=piece.closest('.mk-page'),index=piece.dataset.mk
 board.querySelector('[data-mk][aria-pressed=true]')?.setAttribute('aria-pressed','false')
 piece.setAttribute('aria-pressed','true')
 const info=board.querySelector('.mk-info')
 info.replaceChildren(board.querySelector('template[data-info="'+index+'"]').content.cloneNode(true))
 info.scrollTop=0
 return true
}
