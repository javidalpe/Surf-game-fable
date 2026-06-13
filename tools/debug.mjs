import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1000,height:700} });
p.on('pageerror',e=>console.log('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(1000);
await p.evaluate(()=>window.__game.start());
await p.waitForTimeout(300);
// freeze pocket near 0; view straight down the tube axis (+Z) from just ahead (-Z) of pocket
const views = {
  axis: { pos:[1.5, 2.9, -34], look:[1.5, 2.9, 0] },
  axis2:{ pos:[0.5, 2.0, -30], look:[1.5, 3.2, 4] },
  // side-on cross-section: look along -X at the pocket
  side: { pos:[40, 6, -10], look:[0, 4, -10] },
  // down the tube: stand ahead of pocket on the channel side, look back up the line (+Z)
  tube: { pos:[-6, 4, -28], look:[1, 3, 0] },
  // 3/4 from channel
  q34:  { pos:[-14, 7, -34], look:[1, 3, -6] },
};
for(const [name,v] of Object.entries(views)){
  await p.evaluate(([pos,look])=>window.__game.setDebugCam(pos,look), [v.pos,v.look]);
  await p.waitForTimeout(400);
  await p.screenshot({path:`/tmp/dbg_${name}.png`});
}
await b.close();
console.log('done');
