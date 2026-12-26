const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const url=process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const p=await browser.newPage({viewport:{width:1300,height:865},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.stack));
 p.setDefaultTimeout(15000);
 fs.mkdirSync('playtest',{recursive:true});
 const shot=k=>p.screenshot({path:'playtest/learn-'+k+'.jpg',quality:91});
 const click=k=>p.locator('[data-do="'+k+'"]').first().click();
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.save')));
 const start=()=>p.locator('#setup button[type=submit]').click();
 try{
  await p.addInitScript(()=>localStorage.setItem('trail.nz.1.board','true'));
  await p.goto(url);
  await click('practice');
  await p.selectOption('#setup [name=plan1]','shearer');
  await start();
  assert.deepEqual((await save()).plans,[null,'shearer']);
  assert.equal((await save()).state.players[1].name,'Bea');
  await click('turnGuide');await p.locator('.turn-detail').waitFor();await click('close');
  await p.reload();await click('practice');await p.selectOption('#setup [name=count]','4');
  await p.locator('#setup button[data-role=ai][data-seat="0"]').click();
  const lineup=['shepherd','builder','sailor','shearer'];
  for(const [i,id] of lineup.entries())await p.selectOption('#setup [name=plan'+i+']',id);
  await p.selectOption('#setup [name=plan0]','shearer');
  assert.equal(await p.inputValue('#setup [name=plan3]'),'shepherd','Choosing a seated rival should swap strategies');
  await p.selectOption('#setup [name=plan0]','shepherd');
  await p.selectOption('[name=aiPace]','step');await start();
  assert.deepEqual((await save()).plans,lineup);
  const labels=['Flock breeder','Trail builder','Overseas trader','Wool merchant'];
  for(const [i,role] of labels.entries()){
    assert.equal(await p.locator('.rival-badge b').innerText(),role);
    const before=await save();
    await p.locator('.rival-badge').click();
    assert.equal(await p.locator('.rival-plan').count(),4);
    assert.ok((await p.locator('.rival-plan header b').first().innerText()).includes(role));
    if(i===3){
      await shot('plans');
      await p.locator('.rival-more').first().click();
      assert.equal(await p.locator('.vp-plan.following h3').innerText(),role);
      await click('guideBack');
    }
    await click('close');
    assert.deepEqual((await save()).state,before.state);
    await click('nextAI');await click('skipBot');
  }
  await p.reload();await click('continue');
  assert.equal((await save()).state.turn,5);
  await p.evaluate(()=>{
    for(let i=0;i<260;i++){
      const skip=document.querySelector('[data-do=skipBot]');
      if(!skip)break;
      skip.click();
    }
  });
  await p.locator('.score-gap').waitFor();
  const match=await save();
  assert.equal(match.state.phase,'end');
  await shot('result');await click('plans');
  assert.equal(await p.locator('.rival-result').count(),4);
  await shot('comparison');
  await p.reload();await click('tutorial');await click('beginLesson');
  const until=target=>p.evaluate(id=>{
    const action=k=>document.querySelector('[data-do="'+k+'"]');
    for(let i=0;i<500;i++){
      if(action('returnTurn')){action('returnTurn').click();continue}
      if(action('stepBot')){action('stepBot').click();continue}
      if(document.querySelector('.lessonReview')){action('close').click();continue}
      if(action('choosePath:builder')){action('choosePath:builder').click();continue}
      const chosen=document.querySelector('.choice.recommended');
      if(!chosen)throw Error('No guided choice');
      if(chosen.dataset.option.startsWith(id))return chosen.dataset.option;
      chosen.click();action('confirm')?.click();
    }
    throw Error('Missing '+id);
  },target);
  await until('local:pair');
  await click('turnGuide');
  assert.ok(await p.locator('.turn-slots li').count()>=2);
  await shot('turn');await click('close');
  await until('post:');
  await p.locator('details.others summary').first().click();
  assert.match(await p.locator('[data-option="post:sheep0"] .vp-preview').innerText(),/−8/);
  await p.locator('details.others summary').first().click();
  await p.locator('.lesson-compare summary').click();
  await p.locator('.lesson-compare button').scrollIntoViewIfNeeded();
  await shot('post');
  await until('place:');
  assert.ok(await p.locator('.lesson-compare[open]').count());
  const picker=p.locator('.lc-picker select');
  const prior=await p.evaluate(()=>localStorage.getItem('trail.nz.1.tutorial'));
  assert.equal(await picker.locator('option').count(),await p.locator('.choice[data-option^="place:"]').count());
  await picker.selectOption({index:2});
  assert.equal(await p.locator('.tt-top small').innerText().then(t=>t.toLowerCase()),'alternative');
  assert.equal(await p.evaluate(()=>localStorage.getItem('trail.nz.1.tutorial')),prior);
  await picker.selectOption({index:0});
  const alt=p.locator('.lesson-compare button');
  await alt.scrollIntoViewIfNeeded();await shot('plots');
  const index=Number((await alt.getAttribute('data-do')).split(':')[1]);
  const offer=await p.locator('.choice[data-do="pick:'+index+'"]').getAttribute('data-option');
  assert.match(offer,/^place:/);
  await alt.click();
  const built=await p.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial')).state.buildings);
  assert.equal(built[offer.split(':')[1]].owner,0);
  assert.deepEqual(errors,[]);
  console.log('Verified selectable rivals, spectator explanations, saved plans and final comparison in '+match.state.turn+' turns. Tutorial tracker, penalty and alternate building choice passed.');
 }catch(e){await shot('error');console.error(String(e.stack).slice(0,580),errors.slice(0,2));process.exitCode=1}
 finally{await browser.close()}
})();
