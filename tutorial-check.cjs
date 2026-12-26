const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const {score}=await import('./engine.js'),{opening}=await import('./lesson.js');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 page.setDefaultTimeout(10500);
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message,err.stack?.slice(0,215))});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,175))});
 fs.mkdirSync('playtest',{recursive:true});
 const shot=async n=>{await page.waitForTimeout(750);await page.screenshot({path:'playtest/'+n+'.jpg',quality:88})};
 const button=k=>page.locator('[data-do="'+k+'"]').first();
 const click=k=>button(k).click();
 const pick=()=>page.locator('#panel .choice.recommended').click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial')));
 const regular=()=>page.evaluate(()=>localStorage.getItem('trail.nz.1.save'));
 try{
  await page.goto(pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href);
  await shot('tutorial-menu');
  await click('practice');await page.locator('#setup button[type=submit]').click();await click('menu');await click('home');
  const before=await regular();assert.ok(before);
  await click('tutorial');await shot('tutorial-welcome');await click('beginLesson');
  await page.waitForSelector('#scene canvas');
  await shot('tutorial-start');
  await page.locator('.why summary').click();await page.locator('.why p').waitFor();await page.locator('.why summary').click();
  await page.locator('.others>summary').click();await page.locator('.options [data-option="disc:aux0"]').click();
  assert.equal((await saved()).lesson.index,-1);
  await pick();assert.ok((await saved()).state.players[0].pos!=='start');
  await click('undo');await click('undo');assert.equal((await saved()).lesson.index,0);
  await pick();await pick();
  await shot('tutorial-pairs');
  await click('toggleTips');assert.equal(await page.locator('.choice.recommended').count(),0);
  await page.reload();await click('tutorial');await click('continueLesson');assert.ok((await saved()).lesson.paused);
  await click('toggleTips');await pick();await shot('tutorial-trade');
  await page.setViewportSize({width:390,height:844});await shot('tutorial-mobile');await pick();await page.setViewportSize({width:1280,height:800});
  await click('notes');await shot('tutorial-notes');await click('close');
  for(let i=4;i<=8;i++){
    if(await button('stepBot').count()){
      assert.equal(await button('skipBot').count(),0);
      await click('stepBot');await shot('rowan-decision');
      await page.waitForTimeout(1200);
      assert.equal((await saved()).lesson.rowan.events.length,1);
      await page.reload();await click('tutorial');await click('continueLesson');
      assert.equal((await saved()).lesson.rowan.events.length,1);
      let turnSteps=1;
      while(await button('stepBot').count()){
        await click('stepBot');
        assert.equal((await saved()).lesson.rowan.events.length,++turnSteps);
        if(turnSteps===5)await shot('rowan-purchase');
        if(turnSteps>10)throw Error('First turn did not end');
      }
      assert.equal(turnSteps,6);
      await click('recap');assert.equal(await page.locator('.rowanLog li').count(),6);
      await shot('rowan-recap');await click('close');await click('returnTurn');
    }
    assert.equal((await saved()).lesson.index,i);
    if(i===8)await shot('tutorial-map');
    await pick();
  }
  await page.locator('[data-do="confirm"]').waitFor();
  assert.equal((await saved()).lesson.index,8);
  await click('confirm');await page.locator('#app:not(.busy)').waitFor();
  await click('menu');await click('fast');
  const checkpoints=[],ids=[];
  for(let n=0;n<650;n++){
    const next=await page.evaluate(()=>{
      const el=k=>document.querySelector('[data-do="'+k+'"]');
      const save=()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial'));
      const board=document.querySelector('#demonstration:not([hidden])');
      if(board){
        const parts=board.querySelectorAll('.tt-chapter button').length;
        for(let i=0;i<Math.max(1,parts);i++){
          if(i)el('filmPart:'+i).click();
          const missing=board.querySelector('.tt-window[data-anchored="false"]');
          if(missing)throw Error('Unmapped piece for '+board.dataset.move+' at '+missing.dataset.board+' '+missing.dataset.spot);
        }
      }
      if(el('returnTurn')){el('returnTurn').click();return {bot:true}}
      if(save().state.phase==='end')return {end:true};
      const review=document.querySelector('[data-do^="answer:"]');
      if(review)return {review:review.dataset.do.split(':')[1]};
      if(el('stepBot')){el('stepBot').click();return {bot:true}}
      const chosen=document.querySelector('#panel .choice.recommended');
      if(!chosen)throw Error('Missing recommendation for '+save().state.prompt);
      const rec=chosen.dataset.option,index=save().lesson.index;
      chosen.click();el('confirm')?.click();
      return {rec,index};
    });
    if(next.end)break;
    if(next.review){
     checkpoints.push(next.review);await shot('tutorial-'+next.review);
     await click('answer:'+next.review+':0');await page.locator('.reason').waitFor();
     await click('close');
     if(next.review==='delivery'){
       await page.locator('.strategy-sheet').waitFor();
       assert.equal(await page.locator('.vp-plan').count(),5);
       await shot('tutorial-paths');await click('choosePath:open');
     }
     continue;
    }
    if(!next.bot){
      if(next.index<opening.length)assert.equal(next.rec,opening[next.index].id);
      if(next.index===10)await shot('tutorial-harbour');
      if(next.index===25)await shot('tutorial-sale');
      if(next.index===33)assert.equal((await saved()).lesson.first.income,5);
      ids.push(next.rec);
    }
  }
  const {state:s,lesson:l}=await saved();
  assert.equal(s.phase,'end');assert.equal(l.index,opening.length);
  assert.deepEqual(checkpoints,['delivery','sides','late']);
  assert.deepEqual(await regular(),before);assert.ok(ids.includes('local:build'));
  assert.deepEqual((await page.locator('.sheet tbody tr:last-child th').allTextContents()).slice(1).map(Number),s.players.map((p,i)=>score(s,i).total));
  assert.equal(await page.locator('.lessonFinish').count(),1);
  await shot('tutorial-score');
  await click('home');await click('tutorial');await click('beginLesson');assert.equal((await saved()).lesson.index,0);
  await click('menu');await click('askRestart');await click('close');await pick();
  await click('menu');await click('askRestart');await click('beginLesson');assert.equal((await saved()).lesson.index,0);
  assert.deepEqual(await regular(),before);assert.deepEqual(errors,[]);
  console.log({turns:s.turn,choices:l.steps,opening:l.index,trips:s.players[0].trips,score:s.players.map((p,i)=>score(s,i).total),checkpoints,learned:l.learned,errors});
 }catch(e){console.error(e.stack?.slice(0,740),errors);await shot('tutorial-failed');process.exitCode=1}
 finally{await browser.close()}
})()
