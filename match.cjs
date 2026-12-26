const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const {score}=await import('./engine.js');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 fs.mkdirSync('playtest',{recursive:true});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,220));errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 page.setDefaultTimeout(7000);
 const shot=n=>page.screenshot({path:'playtest/'+n+'.jpg',quality:90});
 const click=k=>page.locator('[data-do="'+k+'"]').first().click();
 try{
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await click('practice');await page.locator('#setup input[name="name"]').fill('Morgan');
  await page.locator('#setup button[type=submit]').click();await page.locator('#scene canvas').waitFor();
  await click('menu');await click('fast');
  const seen=new Set();let n=0,reveals=0,voyages=0;
  while(n++<620){
   const result=await page.evaluate(()=>{
    const find=k=>document.querySelector('[data-do="'+k+'"]');
    const saved=()=>JSON.parse(localStorage.getItem('trail.nz.1.save')).state;
    if(saved().phase==='end')return 'end';
    if(find('skipBot')){find('skipBot').click();return {action:'Rowan'}}
    if(!find('hint'))throw Error('No hint available');
    find('hint').click();const option=document.querySelector('#dialog .choice');
    if(!option)throw Error('No suggested action');
    const id=option.dataset.option;
    option.click();
    if(find('confirm'))find('confirm').click();
    const s=saved();
    return {turn:s.turn,action:id,where:s.players[0].pos,phase:s.pending[0]?.type};
   });
   if(result==='end')break;
   if(result.action.startsWith('reveal:'))reveals++;
   if(result.action.startsWith('sail:'))voyages++;
   if(!seen.has(result.phase)&&['income','post','sail','build','buy','hire','foresightA'].includes(result.phase)){
     await page.waitForTimeout(1000);await shot('table-'+result.phase);seen.add(result.phase);
   }
  }
  const final=await page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.save')).state);
  assert.equal(final.phase,'end');
  const totals=await page.locator('.sheet tbody tr:last-child th').allTextContents();
  assert.deepEqual(totals.slice(1).map(Number),final.players.map((p,i)=>score(final,i).total));
  assert.equal(await page.locator('.sheet tbody tr').count(),13);
  await shot('finished');
  console.log(JSON.stringify({browser:'Chrome',turns:final.turn,decisions:n-1,trips:final.players.map(p=>p.trips),reveals,voyages,totals,errors}));
  await click('home');await click('hotseat');await page.selectOption('#setup [name=count]','4');await page.check('input[name="shuffle"]');await page.locator('#setup button[type=submit]').click();
  await page.locator('.choice').first().click();await page.locator('.choice[data-option="start:D"]').click();await page.locator('.choice[data-option="endTurn"]').click();
  await page.locator('.lock').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('.lock').count(),1);await click('close');
  assert.match(await page.locator('.identity').innerText(),/Player 2/);
  await click('menu');await click('board');await page.locator('.flat').waitFor();await shot('overhead');
  assert.deepEqual(errors,[]);
  console.log('Four-seat shuffled handoff and overhead board passed');
 }catch(e){console.error(String(e).slice(0,420),errors);await shot('match-failure');process.exitCode=1}
 finally{await browser.close()}
})()
