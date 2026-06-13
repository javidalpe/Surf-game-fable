import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const out = process.argv[2] || '/tmp/ride';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>window.__game.start());
async function setKeys(k){ await p.evaluate((k)=>{const i=window.__game.input;i.left=!!k.l;i.right=!!k.r;i.up=!!k.u;i.down=!!k.d;i.crouch=!!k.c;},k); }
const log=[];
for(let i=0;i<90;i++){
  const st = await p.evaluate(()=>{const s=window.__game.surfer,w=window.__game.wave;return {alive:s.alive,face:+s.faceParam.toFixed(2),v:+s.vLine.toFixed(1),tube:+s.tube.toFixed(2),inB:s.inBarrel,bal:+s.balance.toFixed(2),dz:+(s.z-w.pocketZ).toFixed(1),barrel:+s.barrelTime.toFixed(1),score:Math.round(s.score)};});
  log.push(st);
  if(!st.alive){ console.log('DIED step',i,JSON.stringify(st)); break; }
  const k={};
  // keep a high line for the barrel
  if(st.face<0.76) k.l=true; else if(st.face>0.84) k.r=true;
  // manage pocket: want dz in [-3,0]; stall if too far ahead, pump if behind
  if(st.dz < -3.5) k.d=true;
  else if(st.dz > 5) k.u=true;
  // crouch & tuck when positioned to barrel
  if(st.face>0.7 && st.dz>-7 && st.dz<3) k.c=true;
  await setKeys(k);
  await p.waitForTimeout(100);
  if(i===55) await p.screenshot({path:out+'_ride.png'});
}
console.log('maxTube',Math.max(...log.map(x=>x.tube)).toFixed(2),'maxBarrel',Math.max(...log.map(x=>x.barrel)).toFixed(1),'maxScore',Math.max(...log.map(x=>x.score)));
console.log('dz range',Math.min(...log.map(x=>x.dz)),Math.max(...log.map(x=>x.dz)));
console.log('inBarrel frames',log.filter(x=>x.inB).length,'/',log.length);
await p.screenshot({path:out+'_final.png'});
console.log(errs.length?errs.join('\n'):'NO_ERR');
await b.close();
