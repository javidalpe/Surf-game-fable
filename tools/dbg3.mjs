import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:800,height:480} });
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(700);
await p.evaluate(()=>window.__game.start());
await p.waitForTimeout(400);
await p.evaluate(()=>{ window.__game.surfer.z = window.__game.wave.pocketZ + 30; });
for(let i=0;i<10;i++){ await p.waitForTimeout(300);
  const s=await p.evaluate(()=>({state:window.__game.state, et:+window.__game.endTimer.toFixed(2), es:window.__game.endShown, endHidden:document.getElementById("end").classList.contains("hidden")}));
  console.log(i, JSON.stringify(s));
}
await b.close();
