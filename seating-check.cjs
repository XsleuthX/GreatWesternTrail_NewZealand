const {chromium}=require('playwright'),{pathToFileURL}=require('url');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');

(async()=>{
 const {score}=await import('./engine.js');
 const url=process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1150,height:795}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(12000);
 try{
   await page.addInitScript(()=>localStorage.setItem('trail.nz.1.board','true'));
   await page.goto(url);
   // Exercise the real form, including previously hidden rows. H = human, A = AI.
   const start=async(roles,open)=>page.evaluate(({roles,open})=>{
     const btn=k=>document.querySelector('[data-do="'+k+'"]');
     if(btn('menu')){btn('menu').click();btn('home').click()}
     btn('practice').click();
     const form=document.getElementById('setup'),f=form.elements;
     const change=(field,value)=>{field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}))};
     change(f.count,roles.length);
     for(let i=0;i<roles.length;i++){
       const role=roles[i]==='A'?'ai':'human';
       form.querySelector('[data-seat="'+i+'"][data-role="'+role+'"]').click();
       if(role==='human'){
         const field=f[i?'name'+(i+1):'name'];
         field.value='Rider '+(i+1);
         field.dispatchEvent(new Event('input',{bubbles:true}));
       }
     }
     if(f.openHand.checked!==!roles.includes('H'))throw Error('Open hand default · '+roles);
     if(f.openHand.checked!==open)f.openHand.click();
     if(!f.aiPace.disabled)change(f.aiPace,'step');
     form.querySelector('[type=submit]').click();
     const game=JSON.parse(localStorage.getItem('trail.nz.1.save'));
     if(game.state.players.length!==roles.length||game.openHand!==open||game.spectator!==!roles.includes('H'))
       throw Error('Wrong table · '+roles);
     const bots=game.plans.filter(Boolean);
     if(new Set(bots).size!==bots.length)throw Error('Repeated strategy');
     for(let i=0;i<roles.length;i++){
       if(!!game.plans[i]!== (roles[i]==='A'))throw Error('Wrong role · '+roles);
       if(!game.plans[i]&&game.state.players[i].name!=='Rider '+(i+1))throw Error('Wrong name');
     }
   },{roles,open});
   const play=async(stop='end')=>page.evaluate(stop=>{
     const $=q=>document.querySelector(q),btn=k=>$('[data-do="'+k+'"]');
     const read=()=>JSON.parse(localStorage.getItem('trail.nz.1.save'));
     const {plans,state,openHand}=read(),human=state.players.filter(p=>!plans[p.id]);
     const shared=!openHand&&human.length>1;
     let prior=0,covered=0,reviews=0;
     for(let i=0;i<1800;i++){
       const {state:s,aiReview:r}=read(),who=r?.seat??s.actor,turn=r?.turn??s.turn;
       if($('.results table'))return {s,covered,reviews};
       if(prior&&turn!==prior&&turn!==prior+1)throw Error('Skipped turn');
       if(who!==(turn-1)%s.players.length)throw Error('Wrong turn order');
       if($('#dialog.lock')){
         if(!shared||plans[who]||r||!$('#dialog h2').textContent.includes(s.players[who].name))throw Error('Incorrect handoff');
         covered++;btn('close').click();
       }else if(shared&&prior&&prior!==turn&&!plans[who])throw Error('Missing handoff');
       prior=turn;
       const viewer=openHand?who:human.length===1?human[0].id:plans[who]?-1:who;
       const hand=[...document.querySelectorAll('#tray .card')].map(el=>el.dataset.do.slice(5));
       if(JSON.stringify(hand)!==JSON.stringify(s.players[viewer]?.hand||[]))throw Error('Wrong tray on turn '+turn);
       if(viewer===-1&&!$('.closed-cards'))throw Error('No card backs');
       if(openHand&&$('.pv-seat[aria-pressed=true]')?.dataset.do!=='viewSeat:'+who)throw Error('Not following turn');
       if(stop==='round'&&turn>s.players.length||stop==='review'&&r)return null;
       if(plans[who]){
         if(!btn('nextAI')||btn('hint'))throw Error('Expected an AI turn');
         if(r)reviews++;
         btn('nextAI').click();
       }else{
         if(btn('nextAI')||!btn('hint'))throw Error('Expected a human turn');
         btn('hint').click();$('#dialog .choice').click();btn('confirm')?.click();
       }
     }
     throw Error('Too many decisions');
   },stop);
   let variants=0;
   for(let n=1;n<=4;n++)for(let mask=0;mask<(1<<n);mask++){
     const roles=Array.from({length:n},(_,i)=>(mask>>i)&1?'A':'H').join('');
     for(const open of roles==='H'?[false]:[false,true]){
       await start(roles,open);await play('round');variants++;
     }
   }
   console.log(variants+' seating and visibility combinations passed their opening round.');
   for(const [roles,open] of [['H',false],['A',true],['AA',true],['AAA',true],['HAA',true],['HAAA',false],['AHA',false],['HAHA',false],['AHHA',true]]){
     await start(roles,open);
     if(roles==='HAHA'){
       await play('review');
       await page.reload();await page.click('[data-do=continue]');
       assert.ok(await page.locator('#tray .closed-cards').count());
       await page.click('[data-do=nextAI]');await page.locator('#dialog.lock').waitFor();
       await page.reload();await page.click('[data-do=continue]');
       await page.locator('#dialog.lock').waitFor();
     }
     const {s,covered,reviews}=await play();
     const totals=await page.locator('.results tbody tr:last-child th').allTextContents();
     assert.equal(s.phase,'end');
     assert.deepEqual(totals.slice(1).map(Number),s.players.map(p=>score(s,p.id).total));
     if(roles.length===1)assert.match(await page.locator('.winning').innerText(),/solo score challenge/i);
     if(!roles.includes('H'))assert.equal(reviews,s.turn);
     console.log(roles,{turns:s.turn,players:s.players.map(p=>p.name),scores:totals.slice(1),covered,reviews});
   }
   assert.deepEqual(errors,[]);
 }catch(e){console.error(e,errors.slice(0,3));process.exitCode=1}
 finally{await browser.close()}
})();
