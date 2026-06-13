import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1000,height:560} });
p.on('pageerror',e=>console.log('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.7; g.surfer.lineTarget=0.7; g.surfer.z=g.wave.pocketZ-5; g.surfer.alive=true; g.surfer.crouch=0.8; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(400);
const sp = await p.evaluate(()=>{const s=window.__game.surfer.group.position;return[s.x,s.y,s.z];});
console.log('surfer',sp.map(v=>v.toFixed(2)).join(','));
const cams = {
  L1:{ o:[-4,-1.0,-12], l:[2.5,1.6,2] },
  L2:{ o:[-6,-1.5,-10], l:[2.5,2.2,2] },
  L3:{ o:[-3,-2.0,-9],  l:[2.5,2.5,2] },
  L4:{ o:[-8,-0.5,-13], l:[2.0,2.0,1] },
  L5:{ o:[-2.5,-1.5,-8],l:[2.5,3.0,3] },
  L6:{ o:[-5,0.5,-15],  l:[2.5,1.0,2] },
};
for(const [name,c] of Object.entries(cams)){
  await p.evaluate(([o,l,sp])=>window.__game.setDebugCam([sp[0]+o[0],sp[1]+o[1],sp[2]+o[2]],[sp[0]+l[0],sp[1]+l[1],sp[2]+l[2]]),[c.o,c.l,sp]);
  await p.waitForTimeout(250);
  await p.screenshot({path:`/tmp/cs_${name}.png`});
}
await b.close(); console.log('done');
