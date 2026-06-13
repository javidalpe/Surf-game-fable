import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(700);
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.74; g.surfer.lineTarget=0.74; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; g.surfer.crouch=0.9; g.surfer.tube=0.8; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(600);
await p.evaluate(()=>{ const g=window.__game; const s=g.surfer.group.position;
  for(let i=0;i<40;i++){ g.spray.spit(s, 0.8); g.spray.wake(s, {x:0,y:0,z:-1}, 18, 1.2); }
  g.spray.update(0.05);
});
await p.waitForTimeout(900);
await p.screenshot({path:'/tmp/spit_test.png'});
await b.close(); console.log('ok');
