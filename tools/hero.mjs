import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const face = parseFloat(process.argv[2]||'0.7');
const dz = parseFloat(process.argv[3]||'-5');
const out = process.argv[4]||'/tmp/hero.png';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
p.on('pageerror',e=>console.log('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(([face,dz])=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=face; g.surfer.lineTarget=face; g.surfer.z=g.wave.pocketZ+dz; g.surfer.alive=true; g.surfer.crouch=0.8; return orig(0.016,{left:0,right:0,up:0,down:0,crouch:1},null); };
},[face,dz]);
await p.waitForTimeout(1200);
const st = await p.evaluate(()=>{const s=window.__game.surfer;return{tube:+s.tube.toFixed(2),inB:s.inBarrel,face:+s.faceParam.toFixed(2)};});
console.log('STATE',JSON.stringify(st));
await p.screenshot({path:out});
await b.close();
