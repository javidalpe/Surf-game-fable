// Screenshot the running dev server. Usage: node tools/shoot.mjs <url> <out.png> [waitMs] [shots]
import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const url = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || '/tmp/shot.png';
const wait = parseInt(process.argv[4]||'2500',10);
const shots = parseInt(process.argv[5]||'1',10);
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--window-size=1280,720'] });
const p = await b.newPage({ viewport:{width:1280,height:720}, deviceScaleFactor:1 });
const errs=[];
p.on('console', m=>{ if(m.type()==='error') errs.push('CONSOLE:'+m.text()); });
p.on('pageerror', e=>errs.push('PAGEERR:'+e.message));
await p.goto(url, { waitUntil:'load', timeout:30000 });
await p.waitForTimeout(wait);
if (shots>1){
  for(let i=0;i<shots;i++){ await p.waitForTimeout(700); await p.screenshot({path: out.replace(/\.png$/, `_${i}.png`)}); }
} else {
  await p.screenshot({ path: out });
}
console.log(errs.length? errs.join('\n') : 'NO_JS_ERRORS');
await b.close();
