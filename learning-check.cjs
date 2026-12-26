const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');

(async()=>{
 const {newGame,act,choices}=await import('./engine.js');
 const play=(state,...moves)=>moves.reduce((s,id)=>act(s,id),state);
 const start=play(newGame({names:['Taylor'],seed:0,shuffle:true}),'disc:aux2a');
 const income=play(newGame({names:['Taylor'],seed:1}),'disc:aux2a','start:H','endTurn',
   'token:1','discard:Shropshire','move:H-Wellington');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(10000);
 const url=process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href;
 const click=k=>page.locator('[data-do="'+k+'"]').first().click();
 const saved=(key='save')=>page.evaluate(key=>JSON.parse(localStorage.getItem('trail.nz.1.'+key)),key);
 const restore=async state=>{
   await page.evaluate(state=>localStorage.setItem('trail.nz.1.save',JSON.stringify({mode:'hotseat',state})),state);
   await page.reload();await click('continue');
 };
 async function predict(root,key){
   const before=await saved(key);
   const q=page.locator(root+' .dp-practice');
   await q.locator('summary').click();
   const answer=q.locator('[data-predict="1"]');
   await q.locator('[data-predict="0"]').click();
   const text=await q.locator('.dp-feedback').innerText();
   assert.ok(text.includes(await answer.innerText())&&text.includes('Rulebook'));
   await answer.click();
   assert.match(await q.locator('.dp-feedback').innerText(),/^Correct/);
   assert.ok(await q.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.deepEqual(await saved(key),before);
 }
 fs.mkdirSync('playtest',{recursive:true});
 try{
   await page.addInitScript(()=>{
     localStorage.setItem('trail.nz.1.board','true');
     localStorage.setItem('trail.nz.1.liveBoards','false');
   });
   await page.goto(url);await restore(start);await click('hint');
   await predict('#dialog');
   const compare=page.locator('#dialog .lesson-compare');
   await compare.locator('summary').click();
   const alt=compare.locator('button');
   const move=choices(start)[Number((await alt.getAttribute('data-do')).split(':')[1])];
   assert.notEqual(move.id,await page.locator('#dialog .choice').getAttribute('data-option'));
   await alt.click();
   assert.deepEqual((await saved()).state,JSON.parse(JSON.stringify(act(start,move.id))));
   await click('help');await click('handbook:strategy');
   const table=page.locator('.hb-table');
   assert.match(await table.innerText(),/Current markets/i);
   assert.match(await table.innerText(),new RegExp('building '+start.privateSet[4],'i'));
   await table.screenshot({path:'playtest/learning-market.jpg',quality:91});
   await page.setViewportSize({width:360,height:740});
   assert.ok(await table.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await restore(income);await click('hint');await predict('#dialog');
   const hands=page.locator('#dialog .dp-hands');
   assert.deepEqual(await hands.locator('b').allTextContents(),['Discard · 2','Keep · 2']);
   assert.equal(await hands.locator('[role="img"]').count(),4);
   assert.ok(await page.locator('.paperbody').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator('#dialog .paperbody').evaluate(el=>el.scrollTop=el.scrollHeight);
   await page.screenshot({path:'playtest/learning-phone.jpg',quality:93});
   await page.locator('#dialog .choice').click();
   assert.deepEqual((await saved()).state.players[0].hand,['Southdown','Shropshire']);
   await page.setViewportSize({width:1280,height:800});await page.reload();
   await click('tutorial');await click('beginLesson');
   await page.locator('#panel .choice.recommended').click();
   await predict('#panel','tutorial');
   assert.deepEqual(errors,[]);
   console.log('Passed live handbook, alternative action, duplicate sheep preview and practice questions on desktop and phone.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
