const {chromium}=require('playwright'),{once}=require('events'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const {createRoomServer}=await import('./server.mjs');
 const storage=fs.mkdtempSync(path.join(require('os').tmpdir(),'nz-online-'));
 const server=createRoomServer({storage});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 const errors=[];
 const session=async name=>{
   const page=await browser.newPage({viewport:{width:1000,height:760}});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(10000);
   await page.goto(url);
   await page.locator('[data-do="online"]').click();
   await page.fill('input[name="name"]',name);
   return page;
 };
 const choose=(p,id)=>p.locator('.options [data-option="'+id+'"]').click();
 try{
   const a=await session('South Island'),b=await session('North Island');
   await a.locator('form button').click();
   const code=await a.locator('.roomcode').innerText();
   await b.fill('[name="room"]',code);
   await b.locator('form button').click();
   await Promise.all([a,b].map(p=>p.locator('#scene canvas').waitFor()));
   assert.equal(await a.locator('.hand button').count(),4);
   assert.equal(await b.locator('.hand button').count(),5);
   await choose(a,'disc:aux2a');
   await Promise.all([a,b].map(p=>p.locator('#demonstration[data-owner="0"] .tt-window[data-spot="path:0"][data-anchored="true"]').waitFor()));
   await b.locator('.tt-source .tt-help').click();
   assert.match(await b.locator('.tg-now').textContent(),/North Island/);
   await b.locator('[data-do="close"]').click();
   await choose(a,'start:D');await choose(a,'local:build');
   await a.locator('#choice-table[data-board="station:collection"]').waitFor();
   await choose(a,'build:1a');await choose(a,'place:p02');
   await b.locator('[data-do="site:p02"]').waitFor({state:'attached'});
   await b.locator('.tt-target .tt-window[data-spot="p02"][data-anchored="true"]').waitFor();
   await choose(a,'endTurn');
   await b.locator('.options [data-option^="discard:"]').first().click();
   await a.locator('#demonstration[data-owner="1"] .tt-f-card .tt-back').waitFor({state:'attached'});
   assert.equal(await a.locator('.tt-f-card img').count(),0);
   await b.locator('.tt-f-card img').first().waitFor({state:'attached'});
   await choose(b,'disc:aux3a');
   await choose(b,'start:B');
   await choose(b,'local:sail');await choose(b,'sail:a');
   await b.locator('[data-do="confirm"]').click();await b.locator('#app.busy').waitFor();
   await b.locator('#app:not(.busy)').waitFor();
   await choose(b,'endTurn');await a.locator('.options [data-option^="move:"]').first().waitFor();
   await b.reload();await b.locator('[data-do="resume"]').click();
   await b.locator('.identity').waitFor();
   assert.match(await b.locator('.identity').innerText(),/South Island/);
   assert.match(await a.locator('.identity').innerText(),/Turn 3/);
   await b.locator('.options [data-option="token:1"]').click();
   await a.locator('#demonstration[data-owner="1"] .tt-f-card .tt-back').waitFor({state:'attached'});
   await b.locator('#demonstration[data-owner="1"] .tt-f-card img').first().waitFor({state:'attached'});
   await b.locator('.options [data-option^="discard:"]').first().click();
   await a.locator('.options [data-option^="move:"]').first().waitFor();
   await b.locator('[data-do="station"]').click();assert.match(await b.locator('.sheet').innerText(),/North Island/);
   assert.deepEqual(errors,[]);
   console.log('Two browser sessions passed creation, join, hands, construction, sailing, seat recovery and off-turn exchange.');
 }catch(e){console.error(String(e).slice(0,700),errors);process.exitCode=1}
 finally{await browser.close();server.close();fs.rmSync(storage,{recursive:true,force:true})}
})()
