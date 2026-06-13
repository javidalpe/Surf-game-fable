import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const out = process.argv[2] || '/tmp/ride';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>window.__game.start());
async function setKeys(k){ await p.evaluate((k)=>{ const s=window.__game.surfer; window.__game.input.left=k.l; window.__game.input.right=k.r; window.__game.input.up=k.u; window.__game.input.down=k.d; window.__game.input.crouch=k.c; },k); }
const log=[];
for(let i=0;i<70;i++){
  const st = await p.evaluate(()=>{const s=window.__game.surfer,w=window.__game.wave;return {alive:s.alive,face:+s.faceParam.toFixed(2),v:+s.vLine.toFixed(1),tube:+s.tube.toFixed(2),bal:+s.balance.toFixed(2),dz:+(s.z-w.pocketZ).toFixed(1),barrel:+s.barrelTime.toFixed(1)};});
  log.push(st);
  if(!st.alive){ console.log('DIED at step',i, JSON.stringify(st)); break; }
  // bot: keep dz in [-5,-1], face ~0.72
  const k={l:false,r:false,u:false,d:false,c:false};
  if(st.dz < -6) k.d=true;        // outrunning -> stall
  else if(st.dz > -1) k.u=true;   // falling behind -> pump
  if(st.face < 0.70) k.l=true;
  else if(st.face > 0.80) k.r=true;
  if(st.face>0.65 && st.dz>-6 && st.dz<0) k.c=true; // crouch in pocket
  await setKeys(k);
  await p.waitForTimeout(100);
  if(i===45){ await p.screenshot({path:out+'_ride.png'}); }
}
const last=log[log.length-1];
console.log('FINAL',JSON.stringify(last));
console.log('maxTube', Math.max(...log.map(x=>x.tube)).toFixed(2), 'maxBarrel', Math.max(...log.map(x=>x.barrel)).toFixed(1));
console.log('dz range', Math.min(...log.map(x=>x.dz)), Math.max(...log.map(x=>x.dz)));
await p.screenshot({path:out+'_final.png'});
console.log(errs.length?errs.join('\n'):'NO_ERR');
await b.close();
