const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,290));errors.push(e)});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,220))});
 fs.mkdirSync('playtest',{recursive:true});
 const shot=async n=>{await page.waitForTimeout(800);await page.screenshot({path:'playtest/'+n+'.jpg',quality:86})};
 const by=key=>page.locator('[data-do="'+key+'"]').first();
 const click=key=>by(key).click();
 const opt=id=>page.locator('.options [data-option="'+id+'"]').first().click();
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.save')).state);
 const choices=()=>page.locator('.options .choice').evaluateAll(els=>els.map(el=>el.dataset.option));
 page.setDefaultTimeout(8500);
 try{

  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await by('practice').waitFor();
  await shot('title');
  await click('practice');await page.locator('#setup button[type=submit]').click();
  await page.waitForSelector('.choice');await shot('opening');
  console.log('initial',await choices());
  for(let i=0;i<3&&(await choices())[0].startsWith('discard:');i++)await page.locator('.choice').first().click();
  await opt('disc:aux3a');
  await shot('first');await opt('start:A');await shot('stop');
  console.log('A',await choices());
  for(const type of ['station','markets','atlas','log','help']){
    await click(type);await page.locator('.sheet').waitFor();
    await click('close');
  }
  await click('sea');await page.waitForTimeout(650);await shot('sea');await click('follow');
  await opt('endTurn');await click('skipBot');await page.waitForSelector('.choice[data-option^="move:"]');
  console.log('turn three',await choices());
  await page.locator('.choice[data-option^="move:"]').first().hover();await shot('route');
  await page.locator('.choice[data-option^="move:"]').first().click();await shot('confirm');await click('confirm');
  await page.waitForSelector('#app.busy',{timeout:2000});await shot('ride');await page.waitForSelector('#app:not(.busy)');
  console.log('arrived', (await state()).players[0].pos);await shot('arrive');
  await click('undo');await click('menu');await click('home');await click('continue');
  console.log('resumed', (await state()).turn);
  await page.setViewportSize({width:390,height:844});await shot('phone');
  if(errors.length)throw Error('Console error');
  console.log('Interactive smoke test passed');
 }catch(error){console.error(String(error).slice(0,650));console.log(await choices());await shot('failed');process.exitCode=1}
 finally{await browser.close()}
})()
