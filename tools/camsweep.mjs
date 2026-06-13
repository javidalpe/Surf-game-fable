import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1000,height:640} });
p.on('pageerror',e=>console.log('PE:'+e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(800);
await p.evaluate(()=>{ window.__game.start();
  // hard-freeze the surfer into a deep in-pocket pose every frame
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=(dt,inp,au)=>{ g.surfer.faceParam=0.62; g.surfer.lineTarget=0.62; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; return orig(0.0001,{left:0,right:0,up:0,down:0,crouch:1},null); };
});
await p.waitForTimeout(300);
const sp = await p.evaluate(()=>{ const s=window.__game.surfer.group.position; return [s.x,s.y,s.z]; });
console.log('surfer pos', sp.map(v=>v.toFixed(2)).join(','));
const cams = {
  TUBE_axis_neg08: { abs:[-0.8, 3.2, sp[2]-32], look:[-0.8,3.2,sp[2]+6] },
  CHAN_3q:         { abs:[sp[0]-12, 3.0, sp[2]-9], look:[sp[0]+2, 2.0, sp[2]+3] },
  CHAN_low:        { abs:[sp[0]-9, 1.6, sp[2]-5], look:[sp[0]+2, 3.5, sp[2]+2] },
  POV_downline:    { abs:[sp[0]-0.6, sp[1]+0.8, sp[2]+2.5], look:[sp[0]-1.5, sp[1]+0.4, sp[2]-25] },
  BEHIND_chan_low: { abs:[sp[0]-5, sp[1]+1.2, sp[2]+7], look:[sp[0]+1, sp[1]+0.5, sp[2]-16] },
};
for(const [name,c] of Object.entries(cams)){
  await p.evaluate(([abs,look])=>window.__game.setDebugCam(abs,look),[c.abs,c.look]);
  await p.waitForTimeout(300);
  await p.screenshot({path:`/tmp/cam_${name}.png`});
}
await b.close(); console.log('done');
