import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(700);
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.74; g.surfer.lineTarget=0.74; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; g.surfer.crouch=0.9; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(700);
// inject a dense, fresh plume right before capture (simulate 60fps accumulation)
await p.evaluate(()=>{ const g=window.__game; for(let i=0;i<60;i++){ g.spray.lipMist(g.wave, g.wave.pocketZ, 10); } });
await p.waitForTimeout(700);
await p.screenshot({path:'/tmp/spray_plume.png'});
await b.close(); console.log('ok');
