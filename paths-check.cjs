const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const fs=require('fs');fs.mkdirSync('playtest',{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']});
 const errors=[];
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 await page.addInitScript(()=>{localStorage.setItem('trail.nz.1.board','true');localStorage.setItem('trail.nz.1.autoBoards','false')});
 await page.goto(process.env.TRAIL_TEST_URL||pathToFileURL(path.resolve(fs.existsSync('art/flock.png')?'index.html':'dist/index.html')).href);
 const click=k=>page.locator('[data-do="'+k+'"]').first().click();
 for(const path of ['shepherd','shearer','builder','sailor','explorer']){
   await click('tutorial');await click('beginLesson');
   const result=await page.evaluate(path=>{
    const act=k=>document.querySelector('[data-do="'+k+'"]');
    const current=()=>JSON.parse(localStorage.getItem('trail.nz.1.tutorial'));
    for(let n=0;n<700;n++){
      if(act('returnTurn')){act('returnTurn').click();continue}
      if(act('stepBot')){act('stepBot').click();continue}
      if(document.querySelector('.lessonReview')){act('close').click();continue}
      if(document.querySelector('.strategy-sheet')){act('choosePath:'+path).click();continue}
      if(document.querySelector('.lessonFinish')){
        const {state:s,lesson:l}=current();
        if(l.path!==path)throw Error('Missing '+path);
        return {path,turns:s.turn,goals:document.querySelector('.vp-goals small').textContent,totals:[...document.querySelectorAll('tbody tr:last-child th')].slice(1).map(el=>+el.textContent)};
      }
      const chosen=document.querySelector('#panel .choice.recommended');
      if(!chosen)throw Error('Missing action '+current().state.prompt);
      chosen.click();act('confirm')?.click();
    }
    throw Error('Stalled');
   },path);
   assert.match(result.goals,/Practice goals · 3\/3/);
   assert.equal(result.totals.length,2);
   assert.ok(result.totals.every(Number.isFinite));
   console.log(result);
   if(path==='builder')await page.screenshot({path:'playtest/strategy-final.jpg',quality:88});
   await click('home');
 }
 assert.deepEqual(errors,[]);
 }catch(e){console.error(e.message.slice(0,290));process.exitCode=1}
 finally{await browser.close()}
})();
