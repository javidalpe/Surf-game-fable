import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
p.on('pageerror',e=>console.log('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.72; g.surfer.lineTarget=0.72; g.surfer.z=g.wave.pocketZ-3; g.surfer.alive=true; g.surfer.crouch=0.8; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(600);
const sp = await p.evaluate(()=>{const s=window.__game.surfer.group.position;return[s.x,s.y,s.z];});
const views={
  wide_channel: { o:[-22, 8, -20], l:[2, 3, 2] },
  behind_foam:  { o:[sp[0]-3, sp[1]+3, sp[2]+16], l:[sp[0]+2, sp[1]+1, sp[2]-6] },
  far_set:      { o:[-30, 14, 30], l:[0, 2, -30] },
};
for(const [name,c] of Object.entries(views)){
  const abs = c.o[0]>-100? [c.o[0],c.o[1],c.o[2]] : c.o;
  await p.evaluate(([o,l])=>window.__game.setDebugCam(o,l),[ (name==='behind_foam')?c.o:c.o, c.l ]);
  await p.waitForTimeout(250);
  await p.screenshot({path:`/tmp/v_${name}.png`});
}
await b.close(); console.log('done '+sp.map(x=>x.toFixed(1)).join(','));
