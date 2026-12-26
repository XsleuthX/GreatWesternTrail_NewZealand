const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const $=selector=>page.locator(selector).first();
 const click=key=>$('[data-do="'+key+'"]').click();
 const shot=async(name,t=120)=>{await page.waitForTimeout(t);await page.screenshot({path:'playtest/'+name+'.jpg',quality:87})};
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial')));
 const errors=[];
 const desk={width:1280,height:800},phone={width:390,height:844};
 const fits=()=>page.evaluate(()=>{const sheet=document.querySelector('.paperbody');return sheet.scrollWidth<=sheet.clientWidth+1});
 page.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 page.setDefaultTimeout(8000);fs.mkdirSync('playtest',{recursive:true});
 try{
  await page.goto(process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href);
  await click('help');await shot('handbook',1700);
  const chapters=await page.locator('.hb-nav button').evaluateAll(els=>els.map(el=>el.dataset.do));
  assert.equal(chapters.length,8);
  let checks=0,examples=0;
  for(const v of [desk,phone]){
    await page.setViewportSize(v);
    for(const k of chapters){
      await $('.hb-nav [data-do="'+k+'"]').click();
      assert.ok(await fits(),'Page overflow at '+k);
      const demos=page.locator('[data-hb-view]');
      for(let i=0;i<await demos.count();i++){
        await demos.nth(i).click();
        assert.equal(await demos.nth(i).getAttribute('aria-pressed'),'true');examples++;
      }
      if(k==='handbook:strategy'||k==='handbook:sea')await shot('book-'+k.split(':')[1]+'-'+v.width,1550);
      if(await $('.hb-quiz').count()){
        const good=await $('.hb-quiz').getAttribute('data-correct');
        await $('[data-hb-answer="'+good+'"]').click();
        assert.ok(await $('.hb-right').count());checks++;
      }
    }
  }
  assert.equal(checks,12);assert.equal(examples,30);
  await click('close');await page.setViewportSize(desk);
  await click('tutorial');await click('beginLesson');
  const original=await save();
  await click('station');
  await shot('station');
  assert.equal(await page.locator('.pb-socket.covered').count(),16);
  assert.equal(await page.locator('.pb-site .pb-house').count(),10);
  assert.equal(await page.locator('.pb-worker.hired').count(),4);
  assert.equal(await page.locator('.pb-live').count(),8);
  await $('[data-piece="hand2"]').click();assert.equal(await $('.pb-read [data-do^="pick:"]').count(),0);
  await click('station:collection');await $('[data-co-tab="all"]').click();
  assert.equal(await page.locator('[data-co-list="all"] .co-card').count(),27);await shot('objectives');
  await $('.pb-tabs [data-do="station:flock"]').click();await click('close');
  for(const v of [desk,phone]){
    await page.setViewportSize(v);
    await click('station');await $('[data-piece="aux2a"]').click();await shot('board-'+v.width);
    assert.ok(await fits(),'Station overflow');await click('close');
    await click('markets');
    for(const tab of ['boards','sheep','foresight','cards']){
      await click('markets:'+tab);await $('[data-mk]').click();assert.ok(await fits(),'Market overflow');
      if(tab==='boards')await shot('market-'+v.width);
    }
    await click('close');await click('shipping');await click('shipping:posts');await $('[data-sh-piece="sea-a"]').click();await shot('ports-'+v.width);
    await click('shipping:harbours');await $('[data-sh-piece="port-a"]').click();await shot('harbour-'+v.width);await click('close');
  }
  assert.deepEqual(await save(),original);
  await page.setViewportSize(desk);
  await click('station');await $('[data-piece="aux2a"]').click();await $('.pb-read .solid').click();
  assert.equal((await save()).lesson.index,1);
  const next=async()=>{
    await $('#app:not(.busy)').waitFor();
    await $('#panel .choice.recommended').click();
    if(await $('[data-do="confirm"]').count())await click('confirm');
  };
  await next();await next();await next();
  assert.ok(await $('.actionSlip .change').count());await shot('sale-paid',370);
  await next();await click('markets');
  const selectJob=await page.evaluate(()=>{
    for(const btn of document.querySelectorAll('.mk-legal')){
      btn.click();
      const c=document.querySelector('.mk-confirm[data-option="hire:sailor:3"]');
      if(c){c.click();return true}
    }
    return false;
  });
  assert.ok(selectJob);assert.equal((await save()).lesson.index,6);
  await shot('hire',400);await next();await next();
  await $('#demonstration[data-mode="settled"]').waitFor();
  await click('autoBot');await click('autoBot');
  await page.setViewportSize(phone);await shot('rowan-phone');
  await page.waitForTimeout(1800);assert.equal((await save()).lesson.rowan.events.length,1);
  await page.setViewportSize(desk);
  while(await $('[data-do="stepBot"]').count())await click('stepBot');
  await click('returnTurn');
  for(let i=0;i<10;i++){
    const id=await $('#panel .choice.recommended').getAttribute('data-option');
    if(id==='house:8'){
      await click('station');await $('[data-piece="house8"]').click();await shot('store-choice');
      await $('.pb-read .solid').click();
      if(await $('[data-do="confirm"]').count())await click('confirm');
      await $('#app:not(.busy)').waitFor();
      assert.deepEqual((await save()).state.players[0].storeSites,[8]);
      break;
    }
    await next();
  }
  assert.deepEqual((await save()).state.players[0].storeSites,[8]);
  await click('station');await shot('station-later');
  assert.equal(await $('.pb-site[data-piece="house8"] .pb-house').count(),0);
  assert.equal(await page.locator('.pb-worker.hired').count(),5);
  assert.equal(await page.locator('.pb-socket.covered').count(),15);
  await click('close');await click('shipping');await click('shipping:harbours');await $('[data-sh-piece="port-a"]').click();
  await shot('harbour-open');await click('close');
  await click('menu');await click('fast');
  for(let i=0;i<55;i++){
    if(await $('[data-do="stepBot"]').count()){await click('stepBot');continue}
    if(await $('[data-do="returnTurn"]').count()){await click('returnTurn');continue}
    const id=await $('#panel .choice.recommended').getAttribute('data-option');
    if(id==='post:sea-a'){
      await click('shipping');await $('[data-sh-piece="sea-a"]').click();
      await $('#sh-inspect [data-do^="pick:"]').click();
      await click('station');await $('[data-piece="aux4a"]').click();
      await $('.pb-read .solid').click();
      assert.ok((await save()).state.players[0].posts.includes('sea-a'));
      await click('shipping');await click('shipping:posts');await $('[data-sh-piece="sea-a"]').click();
      await shot('delivery-disc');break;
    }
    await next();
  }
  assert.ok((await save()).state.players[0].posts.includes('sea-a'));
  assert.deepEqual(errors,[]);
  console.log({chapters:chapters.length,checks,examples,turn:(await save()).state.turn,errors});
 }catch(e){console.error(e.stack?.slice(0,650),errors);await shot('components-failed');process.exitCode=1}
 finally{await browser.close()}
})()
