import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>window.__game.start());
await p.waitForTimeout(600);
// kill balance -> natural wipeout next frame
await p.evaluate(()=>{ window.__game.surfer.z = window.__game.wave.pocketZ + 30; window.__game.surfer.score=1234; window.__game.surfer.barrelTime=3.7; window.__game.surfer.maxSpeed=16; });
await p.waitForTimeout(2600);
await p.screenshot({path:'/tmp/ENDSCREEN.png'});
const endVisible = await p.evaluate(()=>!document.getElementById('end').classList.contains('hidden'));
console.log('endVisible',endVisible);
// restart
await p.evaluate(()=>document.getElementById('againBtn').click());
await p.waitForTimeout(800);
const playing = await p.evaluate(()=>window.__game.state);
console.log('afterRestart state',playing, 'alive', await p.evaluate(()=>window.__game.surfer.alive));
console.log(errs.length?errs.join('\n'):'NO_ERR');
await b.close();
