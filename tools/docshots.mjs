import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1600,height:900} });
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(1500);
await p.screenshot({path:'docs/menu.png'});
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.75; g.surfer.lineTarget=0.75; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; g.surfer.crouch=0.9; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(1500);
await p.screenshot({path:'docs/hero.png'});
// wide peel via debug cam
const sp = await p.evaluate(()=>{const s=window.__game.surfer.group.position;return[s.x,s.y,s.z];});
await p.evaluate(([sp])=>window.__game.setDebugCam([sp[0]-24, 9, sp[2]-22],[sp[0]+2,3,sp[2]+2]),[sp]);
await p.waitForTimeout(400);
await p.screenshot({path:'docs/peel.png'});
await b.close(); console.log('ok');
