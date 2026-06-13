import { chromium } from '/home/user/Surf-game-fable/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath:'/tmp/chrome-linux64/chrome', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:1280,height:720} });
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5173/', {waitUntil:'load'});
await p.waitForTimeout(700);
await p.evaluate(()=>{ window.__game.start();
  const g=window.__game; const orig=g.surfer.update.bind(g.surfer);
  g.surfer.update=()=>{ g.surfer.faceParam=0.74; g.surfer.lineTarget=0.74; g.surfer.z=g.wave.pocketZ-2.5; g.surfer.alive=true; g.surfer.crouch=0.9; return orig(0.016,{crouch:1},null); };
});
await p.waitForTimeout(600);
const info = await p.evaluate(()=>{ const g=window.__game; const s=g.surfer.group.position;
  g.spray.points.material.depthTest=false;
  g.spray.points.renderOrder=999;
  for(let i=0;i<300;i++){ g.spray.emit({x:s.x+(Math.random()-.5)*3, y:s.y+1+Math.random()*5, z:s.z+(Math.random()-.5)*3}, {x:0,y:0,z:0}, 4, 5); }
  // force buffer flush now
  g.spray.update(0.001);
  // sample one particle's clip position
  return {life0:g.spray.life[g.spray.cursor-1], size0:g.spray.size[g.spray.cursor-1]};
});
console.log(JSON.stringify(info));
await p.waitForTimeout(900);
await p.screenshot({path:'/tmp/spray_col3.png'});
await b.close(); console.log('ok');
