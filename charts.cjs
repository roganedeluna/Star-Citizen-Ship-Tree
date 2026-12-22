// Export full-resolution overviews with the same layout as the browser.
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const out=path.resolve(process.argv[2]||'.cache');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({deviceScaleFactor:1.5});
    await page.goto(pathToFileURL(path.resolve('index.html')).href+'?local');
    await page.addStyleTag({content:`
      aside,nav,.filters,.search,header button,#map,.guide,.zoom{display:none!important}
      :root{--head:112px}
      header{padding:0 65px;justify-content:space-between}
      .brand{transform:scale(1.55);transform-origin:left;padding:0}
      .heading{margin-left:auto}
      .heading h1{font:600 44px Raj,sans-serif}
      #count{font-size:24px;padding-left:24px;margin-left:12px}
      .toolbar{display:none}
      footer{border-top:1px solid var(--line);background:#0a1621;height:82px;padding:0 70px}
      #legend,footer>span{font-size:22px;letter-spacing:.6px;gap:40px}
      #legend span{gap:16px}.mark{width:12px;height:12px}
      .branch{font-size:17px}
      #viewport{margin:20px 46px}
    `});
    await page.evaluate(()=>{
      document.querySelector('header').append(document.querySelector('.heading'));
      const note=document.createElement('span');
      note.textContent='Alpha '+catalog.version+'   /   '+catalog.date+'     •     FleetYards + UEX     •     Star Citizen © Cloud Imperium Games     •     Unofficial fan chart';
      document.querySelector('footer').append(note);
    });
    for(const [key,title] of [['role','Primary role'],['maker','Manufacturer']]){
      const size=await page.evaluate(([key,title])=>{
        choose('all',key);
        document.querySelector('h1').textContent=title+' by size';
        return {width:Math.ceil(width+144),height:Math.ceil(height+265)};
      },[key,title]);
      await page.setViewportSize(size);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all([...document.images].map(i=>i.decode()));
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        fit();
      });
      await page.screenshot({path:path.join(out,'Ship Tree - '+title+'.png')});
      console.log(title,size);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
