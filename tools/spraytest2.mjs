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
  const THREE = g.spray.points.geometry.attributes.position.array;
  // emit 300 big particles in a vertical column right at the surfer, zero velocity
  for(let i=0;i<300;i++){ g.spray.emit({x:s.x+(Math.random()-.5)*2, y:s.y+1+Math.random()*4, z:s.z+(Math.random()-.5)*2}, {x:0,y:0,z:0}, 4, 5); }
  return {pts: g.spray.points.geometry.attributes.position.count, visible:g.spray.points.visible, mat:!!g.spray.points.material};
});
console.log(JSON.stringify(info));
await p.waitForTimeout(2500);
await p.screenshot({path:'/tmp/spray_col.png'});
await b.close(); console.log('ok');
