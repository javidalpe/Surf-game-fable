import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1600,height:900}, deviceScaleFactor:1 });
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
// hero barrel shot
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.74; g.surfer.lineTarget=0.74; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; g.surfer.crouch=0.9; const r=orig(0.016,{crouch:1},null);
    // pump spit for the shot
    return r; };
});
await p.waitForTimeout(1500);
await p.screenshot({path:'/tmp/HERO.png'});
// end screen: force a wipeout
await p.evaluate(()=>{ const g=window.__game; g.surfer.update=g.__proto__; g.surfer.balance=0; g.surfer.alive=false; });
await p.waitForTimeout(2200);
await p.screenshot({path:'/tmp/ENDSCREEN.png'});
console.log(errs.length?errs.join('\n'):'NO_ERR');
await b.close();
