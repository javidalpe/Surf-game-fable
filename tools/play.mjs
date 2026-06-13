import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const out = process.argv[2] || '/tmp/play';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push('C:'+m.text());}); p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(1500);
await p.screenshot({path: out+'_menu.png'});
// start the game
await p.evaluate(()=>window.__game && window.__game.start());
await p.waitForTimeout(500);
// simulate riding: hold up (pump) and occasionally left
async function key(code,down){ await p.evaluate(([c,d])=>{const e=new KeyboardEvent(d?'keydown':'keyup',{code:c,bubbles:true});window.dispatchEvent(e);},[code,down]); }
await key('ArrowUp',true);
for(let i=0;i<5;i++){
  await key('ArrowLeft', i%2===0);
  await p.waitForTimeout(900);
  await p.screenshot({path: `${out}_play${i}.png`});
}
const st = await p.evaluate(()=>({alive:window.__game.surfer.alive, face:window.__game.surfer.faceParam.toFixed(2), v:window.__game.surfer.vLine.toFixed(1), tube:window.__game.surfer.tube.toFixed(2), bal:window.__game.surfer.balance.toFixed(2), dz:(window.__game.surfer.z-window.__game.wave.pocketZ).toFixed(1)}));
console.log('STATE', JSON.stringify(st));
console.log(errs.length?errs.join('\n'):'NO_JS_ERRORS');
await b.close();
