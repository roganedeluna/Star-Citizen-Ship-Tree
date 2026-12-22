// Browser regression checks. Node 20+, Playwright and Chrome.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    p.setDefaultTimeout(4000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('requestfailed',r=>errors.push(r.url()));
    await p.goto(pathToFileURL(path.resolve(process.argv[2]||'index.html')).href+'?local');
    await p.evaluate(()=>document.fonts.ready);
    const issues=await p.evaluate(async()=>{
      const issues=[];
      const pics=new Set(ships.flatMap(s=>[s.image,s.art,...s.editions.map(e=>e.art)]).filter(Boolean));
      for(const pic of pics){
        const i=new Image();i.src=asset('ships/'+pic);
        try{await i.decode()}catch{issues.push('Invalid image '+pic)}
      }
      if(!$$('aside img').every(el=>el.naturalWidth))issues.push('Logo missing');
      if(!ships.every(s=>s.roles.length&&s.types.length&&makers[s.maker]&&sizes.includes(s.size)))issues.push('Missing classification');
      if(!ships.every(s=>s.status!=='Flight ready'||s.parts.length))issues.push('Missing stock equipment');
      for(const by of ['maker','role']){
        const seen=new Set();
        for(const g of ['all',...Object.keys(by==='maker'?makers:roles)]){
          choose(g,by);fit();
          const nodes=$$('.node'),boxes=nodes.map(n=>n.getBoundingClientRect());
          const bounds=board.getBoundingClientRect();
          if(nodes.length!==groupShips(g).length||!nodes.length)issues.push(g+' count');
          if(g==='all'&&nodes.length!==ships.length)issues.push('overview');
          nodes.forEach((n,i)=>{
            if(g!=='all')seen.add(n.dataset.id);
            const b=boxes[i],caption=n.querySelector('span');
            if(b.left<bounds.left-1||b.right>bounds.right+1||b.top<bounds.top-1||b.bottom>bounds.bottom+1)issues.push(g+' outside '+n.dataset.id);
            if(caption.scrollHeight>caption.clientHeight+1||n.scrollWidth>n.clientWidth+1)issues.push(g+' caption '+n.dataset.id);
            if(boxes.slice(0,i).some(o=>o.left<b.right&&o.right>b.left&&o.top<b.bottom&&o.bottom>b.top))issues.push('overlap '+n.dataset.id);
          });
        }
        if(seen.size!==ships.length)issues.push(by+' coverage');
      }
      choose('AEGS','maker');
      return issues;
    });
    assert.deepEqual(issues,[]);
    const click=sel=>p.locator(sel).click();
    const content=sel=>p.locator(sel).innerText();
    const escape=()=>p.keyboard.press('Escape');
    await click('[data-id=aegs-gladius]');
    assert.match(await content('.cost'),/aUEC/);assert.match(await content('.cost'),/\$90/);
    await click('#save');await click('[data-tab="1"]');
    assert.match(await content('article'),/AllStop/);assert.match(await content('article'),/Beacon/);
    await click('[data-tab="2"]');assert.match(await content('article'),/New Deal/);
    await escape();await p.reload();await click('#saved');
    assert.equal(await p.locator('.node').count(),1);
    await click('.node');await click('#save');await escape();await p.locator('#empty').waitFor();
    await click('#role');await click('[data-key=Medical]');
    await p.selectOption('#size','Ships only');
    assert.equal(await p.locator('.node[aria-label="Ursa Medivac"]').count(),0);
    await p.selectOption('#size','large');
    assert.equal(await p.locator('.node').count(),2);
    await click('#maker');await p.selectOption('#status','Concept');
    assert.equal(await p.locator('.node:not(.concept)').count(),0);
    await click('[data-id=aegs-vulcan]');await click('.hero button');
    assert.equal(await p.locator('.hero img').getAttribute('class'),'hull');
    await escape();await click('#clear');
    await p.selectOption('#type','Freight');
    assert.equal(await p.locator('.node').count(),2);
    await click('#clear');await click('#more');
    assert.equal(await p.locator('#map').isVisible(),true);
    await click('#map');await click('#fit');
    const before=await p.locator('#tree').getAttribute('style');
    await p.mouse.move(275,270);await p.mouse.down();await p.mouse.move(350,300,{steps:6});await p.mouse.up();
    assert.notEqual(await p.locator('#tree').getAttribute('style'),before);
    await click('#about');await p.locator('#help[open]').waitFor();await escape();
    await p.setViewportSize({width:390,height:844});await click('#menu');await click('[data-key=ANVL]');
    await p.fill('#query','Carrack Expedition');await p.keyboard.press('Enter');
    await p.locator('#detail[open]').waitFor();assert.match(await content('article'),/Carrack Expedition/);
    await escape();await p.fill('#query','vulcan');await p.keyboard.press('Enter');
    assert.match(await content('.identity'),/Vulcan/);
    await escape();
    for(const width of [375,390,600,700,730,920,1100,1280,1440,1920]){
      await p.setViewportSize({width,height:840});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed image decode, tree geometry, catalogue coverage, prices, components, saved ships, filters, pan/zoom, search and responsive checks.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
