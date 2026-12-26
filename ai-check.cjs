const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');

(async()=>{
 const {act,cards,score}=await import('./engine.js'),{suggest}=await import('./practice.js');
 const url=process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.stack||e.message));
 page.setDefaultTimeout(10000);
 const button=k=>page.locator('[data-do="'+k+'"]').first();
 const click=k=>button(k).click();
 const choose=id=>page.locator('#panel .choice[data-option="'+id+'"]').click();
 const field=name=>page.locator('#setup [name="'+name+'"]');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.save')));
 const idle=()=>page.waitForFunction(()=>document.querySelector('#app:not(.busy) .game')&&!document.querySelector('#demonstration[data-mode="playing"]'));
 const submit=async()=>{await page.locator('#setup button[type=submit]').click();await idle();return saved()};
 const lineup=['shepherd','builder','sailor','shearer'];
 const hands=async(p,selector='#tray')=>{
   const names=await page.locator(selector+' .card strong').allTextContents();
   assert.deepEqual(names,p.hand.map(id=>cards[id].name),'Visible cards for '+p.name);
 };
 const step=async state=>{
   const next=suggest(state,undefined,lineup[state.actor]);
   const expected=JSON.parse(JSON.stringify(act(state,next.id)));
   await click('nextAI');await idle();
   assert.deepEqual((await saved()).state,expected,'One AI choice per click · '+next.id);
   return expected;
 };
 try{
   await page.addInitScript(()=>localStorage.setItem('trail.nz.1.board','true'));
   await page.goto(url);
   for(const count of [1,2,3]){
     const pace=['normal','slow','step'][count-1];
     await click('practice');
     await field('count').selectOption(String(count+1));
     await field('aiPace').selectOption(pace);
     await field('name').fill('Morgan');
     assert.equal(await field('openHand').isChecked(),false);
     if(count>1)await field('openHand').check();
     const game=await submit();
     assert.equal(game.mode,'practice');
     assert.equal(game.pace,pace);
     assert.equal(game.spectator,false);
     assert.equal(game.openHand,count>1);
     assert.equal(game.state.players.length,count+1);
     assert.equal(game.state.players[0].name,'Morgan');
     assert.deepEqual(game.plans,[null,...lineup.slice(0,count)]);
     assert.equal(await page.locator('.pv-seat').count(),count>1?count+1:0);
     assert.ok(await page.locator('#panel .choice').count());
     await hands(game.state.players[0]);
     await page.reload();
   }

   await click('hotseat');await field('openHand').check();
   const table=await submit();
   assert.equal(table.openHand,true);
   await choose('disc:aux0');await idle();
   await choose('start:D');await idle();
   await choose('endTurn');await idle();
   const second=(await saved()).state;
   assert.equal(second.active,1);
   assert.equal(await page.locator('#dialog.lock').count(),0);
   await hands(second.players[1]);
   await page.reload();await click('continue');await idle();
   assert.equal(await page.locator('#dialog.lock').count(),0);
   await page.reload();

   await click('practice');
   await field('count').selectOption('4');
   await page.locator('#setup button[data-role=ai][data-seat="0"]').click();
   assert.equal(await page.locator('#setup input[name=name]:enabled:visible').count(),0);
   for(const [i,id] of lineup.entries())await field('plan'+i).selectOption(id);
   assert.ok(await field('openHand').isChecked());
   await field('aiPace').selectOption('step');
   const watch=await submit();
   assert.equal(watch.mode,'practice');
   assert.equal(watch.pace,'step');
   assert.equal(watch.spectator,true);
   assert.equal(watch.openHand,true);
   assert.equal(watch.state.players.length,4);
   assert.deepEqual(watch.plans,lineup);
   assert.equal(await page.locator('.pv-seat').count(),4);
   assert.equal(await page.locator('#panel .choice').count(),0);
   await page.waitForTimeout(1800);
   assert.deepEqual((await saved()).state,watch.state,'Step mode must wait before the first action');
   let state=await step(watch.state);
   await click('viewSeat:2');
   assert.equal(await button('viewSeat:2').getAttribute('aria-pressed'),'true');
   await hands(state.players[2]);
   await click('allSeats');
   assert.equal(await page.locator('.pv-player').count(),4);
   for(const p of state.players){
     const selector='.pv-player:nth-child('+(p.id+1)+')';
     await hands(p,selector);
     assert.equal(await page.locator(selector+' .pv-workers button').count(),4);
     assert.equal(await page.locator(selector+' .pv-tokens button').count(),6);
   }
   await page.locator('.pv-player:nth-child(4) [data-do="learn:money"]').click();
   assert.equal(await page.locator('.tg-now b').textContent(),state.players[3].name);
   await click('guideBack');
   await click('viewBoard:2');
   const board=page.locator('#dialog .station-sheet');
   assert.ok((await board.innerText()).includes(state.players[2].name));
   assert.equal(await board.locator('.pb-socket.covered').count(),state.players[2].discs.length);
   await board.locator('[data-piece="aux2a"]').click();
   assert.equal(await board.locator('[data-offer],[data-do^="pick:"]').count(),0);
   await click('guideBack');
   assert.equal(await page.locator('.pv-player').count(),4);
   await click('close');
   await click('followSeat');
   assert.equal(await button('followSeat').getAttribute('aria-pressed'),'true');
   await hands(state.players[state.actor]);
   assert.deepEqual((await saved()).state,state,'Inspection cannot change the active turn');

   for(let i=0;state.turn===1&&i<30;i++)state=await step(state);
   assert.equal(state.turn,2);
   await click('nextAI');await idle();
   assert.deepEqual((await saved()).state,state,'Closing the review must not play the next seat');
   await hands(state.players[1]);
   state=await step(state);
   await page.reload();await click('continue');await idle();
   const resumed=await saved();
   assert.equal(resumed.spectator,true);
   assert.equal(resumed.openHand,true);
   assert.equal(resumed.pace,'step');
   assert.deepEqual(resumed.state,state);
   await hands(state.players[1]);

   // Pause the timer so a slow test runner cannot interleave its own click with autoplay.
   await page.evaluate(()=>{
     document.querySelector('[data-do="pace:normal"]').click();
     document.querySelector('[data-do="pauseAI"]').click();
   });
   assert.equal((await saved()).pace,'normal');
   assert.equal((await saved()).aiPaused,true);
   await step(state);
   for(let i=0;i<250;i++){
     const done=await page.evaluate(()=>{
       const saved=()=>JSON.parse(localStorage.getItem('trail.nz.1.save')).state;
       const before=saved();
       if(before.phase==='end')return true;
       const skip=document.querySelector('[data-do="skipBot"]');
       if(!skip)throw Error('Missing fast-forward on turn '+before.turn);
       skip.click();
       const after=saved();
       if(after.phase!=='end'&&after.turn!==before.turn+1)throw Error('Fast-forward did not complete one turn at '+before.turn);
       return after.phase==='end';
     });
     if(done)break;
   }
   const final=(await saved()).state;
   assert.equal(final.phase,'end');
   await page.locator('.sheet tbody tr:last-child').waitFor();
   const totals=await page.locator('.sheet tbody tr:last-child th').allTextContents();
   assert.equal(totals.length,5);
   assert.deepEqual(totals.slice(1).map(Number),final.players.map(p=>score(final,p.id).total));
   assert.equal(await page.locator('.sheet tbody tr').count(),13);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({practice:[1,2,3],openHotseat:true,spectator:4,turns:final.turn,totals:totals.slice(1)}));
 }catch(e){
   console.error(e.stack,errors);process.exitCode=1;
 }finally{await browser.close()}
})()
