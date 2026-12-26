const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const desk={width:1280,height:800},phone={width:390,height:844};
 const page=await browser.newPage({viewport:desk,reducedMotion:'no-preference'});
 const $=s=>page.locator(s).first();
 const click=k=>$('[data-do="'+k+'"]').click();
 const shot=name=>page.screenshot({path:'playtest/'+name+'.jpg',quality:90});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial')));
 const next=async()=>{
    await $('#app:not(.busy)').waitFor();
    await $('#panel .choice.recommended').click();
    if(await $('[data-do="confirm"]').count())await click('confirm');
 };
 const anchors=async()=>page.locator('.tt-window').evaluateAll(els=>els.map(e=>e.dataset.anchored==='true'?e.dataset.spot:'missing'));
 const stage=$('#demonstration');
 const midair=async name=>{
   await page.waitForFunction(()=>{
     const host=document.querySelector('#demonstration');
     if(host?.dataset.phase!=='airborne')return false;
     const item=host.querySelector('.tt-floating'),rect=item?.getBoundingClientRect(),box=host.getBoundingClientRect();
     if(!rect||rect.x+rect.width/2<box.x+box.width*.43)return false;
     host.querySelector('[data-do="filmPause"]').click();return true;
   });
   const before=await $('.tt-floating').getAttribute('style');
   await page.waitForTimeout(300);
   assert.equal(await $('.tt-floating').getAttribute('style'),before);
   await shot(name);
 };
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,280))});
 page.setDefaultTimeout(12500);fs.mkdirSync('playtest',{recursive:true});
 try{
  await page.goto(process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href);
  await click('tutorial');await click('beginLesson');
  assert.equal(await stage.getAttribute('data-mode'),'preview');
  assert.deepEqual(await anchors(),['disc:aux2a','path:0']);
  await click('menu');await click('autoBoards');assert.equal(await stage.isVisible(),false);
  await click('menu');await click('autoBoards');assert.ok(await stage.isVisible());
  await next();await midair('disc-in-flight');
  const first=await saved();
  await click('filmPause');await $('#demonstration[data-mode="settled"]').waitFor();
  await click('filmClose');await click('filmReplay');
  assert.deepEqual(await saved(),first);
  await next();await next();
  await page.setViewportSize(phone);await page.waitForTimeout(240);
  await shot('paired-slots');await next();await midair('pair-in-flight');
  assert.equal(await page.locator('.tt-f-card').count(),2);
  await click('filmPart:1');assert.deepEqual(await anchors(),['coins','money']);
  await page.setViewportSize(desk);await next();
  assert.deepEqual(await anchors(),['job:sailor:3','worker:sailor:1']);
  await next();await midair('sailor-in-flight');
  const sailor=await saved();assert.equal(sailor.state.players[0].workers.sailor,2);
  await click('filmPart:1');await midair('pounds-in-flight');assert.deepEqual(await saved(),sailor);
  await next();await next();await midair('refill-in-flight');
  await click('autoBot');await page.waitForTimeout(1650);
  assert.equal((await saved()).lesson.rowan.events.length,0);
  await click('filmPause');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial')).lesson.rowan.events.length===1);
  await click('autoBot');
  for(let i=2;i<=6;i++){
   await $('#app:not(.busy)').waitFor();await click('stepBot');
   assert.equal((await saved()).lesson.rowan.events.length,i);
   if(i===5){
     assert.equal(await stage.getAttribute('data-owner'),'1');
     assert.deepEqual(await anchors(),['sheep:Dorset Horn','discard']);
     await midair('rowan-market');
   }
  }
  const end=await saved();
  await click('recap');await click('reviewMove:0');
  assert.equal(await stage.getAttribute('data-owner'),'1');
  assert.ok(await $('.tt-f-card .tt-back').count());
  assert.equal(await $('.tt-f-card img').count(),0);
  await click('recap');await click('reviewMove:4');await midair('rowan-replay');
  assert.ok((await $('.observed h2').textContent()).includes('Dorset Horn'));
  assert.deepEqual(await saved(),end);await click('filmClose');
  await click('returnTurn');await $('.vp-open').click();
  assert.equal(await page.locator('.vp-plan').count(),5);
  await page.setViewportSize(phone);await $('.vp-plan summary').click();await shot('plans-phone');
  assert.ok(await $('.strategy-sheet .paperbody').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await click('choosePath:builder');assert.equal((await saved()).lesson.path,'builder');
  await page.reload();await click('tutorial');await click('continueLesson');
  assert.equal((await saved()).lesson.path,'builder');
  await $('.vp-open').click();await click('choosePath:explorer');
  assert.equal((await saved()).lesson.path,'explorer');
  await page.setViewportSize(desk);await click('menu');await click('fast');
  for(let i=0;i<80;i++){
   if(await $('.lessonReview').count())break;
   if(await $('[data-do="returnTurn"]').count()){await click('returnTurn');continue}
   if(await $('[data-do="stepBot"]').count()){await click('stepBot');continue}
   await next();
   if(await stage.isVisible()){
     assert.ok(!(await anchors()).includes('missing'),await stage.getAttribute('data-move'));
     assert.equal(await $('.tt-floating').count(),0);
   }
  }
  await $('.lessonReview').waitFor();await click('close');
  assert.equal((await saved()).lesson.index,34);await shot('focused-recommendation');
  const {strategyPick}=await import('./strategy.js'),{coach}=await import('./coach.js'),{choices}=await import('./engine.js');
  for(const id of ['shepherd','shearer','builder','sailor','explorer']){
    await $('.vp-open').click();await click('choosePath:'+id);
    const {state:s,lesson:l}=await saved(),options=choices(s),base=coach(s,l,options);
    const choice=strategyPick(s,l,options,base)||base;
    assert.equal(await $('.choice.recommended').getAttribute('data-option'),choice.option.id);
  }
  assert.deepEqual(errors,[]);
  console.log('Passed desktop, phone, disc, pair, worker, payment, refill, autoplay, Rowan privacy, recap replay, reduced motion and five strategy choices.');
 }catch(e){console.error(e.stack?.slice(0,720),errors);await shot('playback-failed');process.exitCode=1}
 finally{await browser.close()}
})();
