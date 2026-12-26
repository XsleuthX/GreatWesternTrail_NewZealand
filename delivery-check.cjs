const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');

(async()=>{
 const {newGame,act,choices,score}=await import('./engine.js');
 const play=(state,...moves)=>moves.reduce((s,id)=>act(s,id),state);
 // Reach the same fork by legal play, with post 1 occupied, £5 of unique
 // breeds, a duplicate Shropshire and no exchange token. H can supply +1.
 const fork=play(newGame({names:['Taylor'],seed:0}),
   'disc:aux2a','start:H','endTurn','token:1','discard:Shropshire','move:H-Wellington',
   'reveal:breed','post:sheep1','disc:aux0','foresightA:0','foresightB:0','endTurn',
   'move:start-A-p02-p03-B-p04-C','endTurn','move:C-p06-p07-D-p10-E-p13-F','endTurn',
   'move:F-p14-p15-p16-G','endTurn');
 const rushed=act(fork,'move:G-p19-H-Wellington');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(8000);
 const url=process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href;
 const click=k=>page.locator('[data-do="'+k+'"]').first().click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trail.nz.1.save')).state);
 const restore=async state=>{
   await page.evaluate(state=>localStorage.setItem('trail.nz.1.save',JSON.stringify({mode:'hotseat',state})),state);
   await page.reload();await click('continue');
 };
 const hint=async(expected,reasons=[])=>{
   const before=await saved();
   await click('hint');
   const choice=page.locator('#dialog .choice'),id=await choice.getAttribute('data-option');
   assert.match(id,expected);
   assert.ok(choices(before).some(o=>o.id===id),'The recommendation must be legal');
   if(reasons.length){
     const plan=page.locator('#dialog .delivery-plan');
     assert.ok(await plan.isVisible(),'Missing explanation for '+id);
     const text=await plan.innerText();
     for(const pattern of reasons)assert.match(text,pattern);
     assert.ok(await page.evaluate(()=>['.paperbody','.delivery-plan'].every(selector=>{
       const el=document.querySelector('#dialog '+selector);
       return el.scrollWidth<=el.clientWidth+1;
     })),'Hint overflow for '+id);
   }
   assert.deepEqual(await saved(),before,'Viewing a hint must leave the turn untouched');
   await choice.click();
   if(choices(before).find(o=>o.id===id).path?.length>1)await click('confirm');
   const after=await saved();
   assert.deepEqual(after,JSON.parse(JSON.stringify(act(before,id))),'Apply exactly one legal option');
   return after;
 };
 const place=async(points,post)=>{
   await page.locator('#panel [data-option="disc:aux1"]').click();
   const s=await saved();
   assert.equal(s.players[0].posts.at(-1),post);
   assert.equal(score(s,0).rows['Trading posts'],points);
 };
 try{
   await page.addInitScript(()=>{
     localStorage.setItem('trail.nz.1.board','true');
     localStorage.setItem('trail.nz.1.liveBoards','false');
   });
   await page.goto(url);
   // On this layout G is in space D and B is at the last site. Hint should
   // show the actual tiles, and preserve both sails for the upgrade at A.
   const shuffled=act(newGame({names:['Taylor'],seed:0,shuffle:true}),'disc:aux2a');
   await restore(shuffled);
   await click('atlas');
   const guide=await page.locator('#dialog .ref b').allTextContents();
   assert.ok(guide.includes('G · Shipyard')&&guide.includes('B · Harbour office'));
   await click('close');
   await click('hint');
   assert.deepEqual(await page.locator('.dp-route li b').allTextContents(),['G','H','B','Wellington']);
   assert.equal(await page.locator('.dp-route img').count(),3);
   await click('close');
   await hint(/^start:D$/,[/harbour A/i]);
   await hint(/^local:sail$/);
   await hint(/^sail:a$/);
   await hint(/^local:sail1$/);
   await hint(/^upgrade:a$/);
   assert.deepEqual((await hint(/^house:8$/)).players[0].harbourIds,['a']);
   await page.setViewportSize({width:360,height:740});
   await restore(act(newGame({names:['Taylor'],seed:1,shuffle:true}),'disc:aux2a'));
   await hint(/^start:B$/,[/Suggested stops/i]);
   await restore(play(newGame({names:['Taylor'],seed:1}),
     'disc:aux2a','start:G','local:aux','aux:cert:1','endTurn'));
   await hint(/^move:G-p(?:19|20)-H$/,[/1 saved certificate.*£4/i,/£2 more/,/£5/,/£1 short/]);
   await page.setViewportSize({width:1280,height:800});
   await restore(fork);
   await page.locator('#panel [data-option="move:G-p19-H-Wellington"]').click();
   const warning=page.locator('#dialog .dp-warning');
   assert.match(await warning.innerText(),/1 \+ 3.*−3 VP/);
   await warning.locator('[data-do=hint]').click();
   assert.match(await page.locator('#dialog .choice').getAttribute('data-option'),/^move:G-p(?:19|20)-H$/);
   await page.locator('#dialog [data-do=close]').click();
   assert.deepEqual(await saved(),JSON.parse(JSON.stringify(fork)));
   await hint(/^move:G-p(?:19|20)-H$/,[/certificat/i,/6/]);
   await hint(/^auxiliary$/);
   await hint(/^aux:cert:1$/);
   assert.equal((await saved()).players[0].cert,1);
   await page.locator('#panel [data-option="endTurn"]').click();
   await page.setViewportSize({width:360,height:740});
   await hint(/^move:H-Wellington$/);
   await hint(/^certs:1$/,[/certificat/i,/6/]);
   const paid=await hint(/^reveal:breed$/,[/6/]);
   assert.equal(paid.players[0].cert,0);
   assert.equal(paid.pending[0].n,6);
   await hint(/^post:sheep6$/,[/6/]);
   await place(0,'sheep6');

   // A bad destination can still be changed until the disc is released.
   await restore(act(paid,'post:sheep0'));
   await hint(/^post:back$/,[/8 VP/]);
   await hint(/^post:sheep6$/,[/6/]);

   // Once income has been collected, the hint must explain the real loss.
   await restore(act(rushed,'reveal:breed'));
   await hint(/^post:sheep3$/,[/[−-]3\s*VP|lose 3\s*VP/i]);
   await place(-3,'sheep3');
   await restore(play(rushed,'reveal:toggle:Merino','reveal:toggle:Southdown','reveal:breed'));
   await hint(/^post:sheep0$/,[/[−-]8\s*VP|lose 8\s*VP/i]);
   await place(-8,'sheep0');
   assert.deepEqual(errors,[]);
   console.log('Passed shuffled route previews, harbour approach, banked certificates and Wellington delivery checks.');
 }finally{await browser.close()}
})();
