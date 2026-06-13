import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>window.__game.start());
async function setKeys(k){ await p.evaluate((k)=>{const i=window.__game.input;i.left=!!k.l;i.right=!!k.r;i.up=!!k.u;i.down=!!k.d;i.crouch=!!k.c;},k); }
let shot=0;
for(let i=0;i<120;i++){
  const st = await p.evaluate(()=>{const s=window.__game.surfer,w=window.__game.wave;return {alive:s.alive,face:+s.faceParam.toFixed(2),tube:+s.tube.toFixed(2),inB:s.inBarrel,dz:+(s.z-w.pocketZ).toFixed(1)};});
  if(!st.alive) break;
  const k={};
  if(st.face<0.76) k.l=true; else if(st.face>0.84) k.r=true;
  if(st.dz < -3.5) k.d=true; else if(st.dz>5) k.u=true;
  if(st.face>0.7 && st.dz>-7 && st.dz<3) k.c=true;
  await setKeys(k);
  await p.waitForTimeout(90);
  if(i%18===17 && shot<5){ await p.screenshot({path:`/tmp/seq_${shot}.png`}); shot++; }
}
console.log(errs.length?errs.join('\n'):'NO_ERR');
await b.close();
