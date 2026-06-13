import * as THREE from 'three';
import { Wave } from './wave.js';
import { WaveMesh } from './waveMesh.js';
import { Environment } from './environment.js';
import { Surfer } from './surfer.js';
import { Spray } from './spray.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 6000);
camera.position.set(6, 5, 12);

const env = new Environment(scene);
const wave = new Wave();
const waveMesh = new WaveMesh(wave, env);
scene.add(waveMesh.mesh);
const surfer = new Surfer(wave);
scene.add(surfer.group);
const spray = new Spray(scene);
const input = new Input();
const hud = new Hud();
const audio = new Audio();

let state = 'start';   // start | play | end
let camInit = false;
const clock = new THREE.Clock();

// "Channel angle" camera: out ahead and to the open side, looking back up the
// line at the surfer racing the throwing lip — the classic Teahupo'o frame.
// Offsets are in world coords (travel is always -Z; +X = open ocean side... we
// sit on the shoulder/channel just off the face).
// Camera rig built from the wave face itself: sit off the face along its
// outward normal (out in the channel), drop down-line a touch and lift, then
// look back at the surfer and the throwing lip.
const CAM = { side: 3.0, ahead: 13.0, y: -0.9, lookUp: 1.3 };
const _cp = new THREE.Vector3();
const _cl = new THREE.Vector3();
const _fwd = new THREE.Vector3(0, 0, -1);
const _nFlat = new THREE.Vector3();
const _up = new THREE.Vector3();

function placeCamera(dt, snap) {
  const s = surfer.group.position;
  const n = surfer.normal || new THREE.Vector3(-1, 0.3, 0);
  const dl = surfer.downLine || _fwd;
  // channel push is horizontal (drop the normal's vertical component) so we
  // stay low and look UP into the face/barrel rather than down onto its back.
  _nFlat.set(n.x, 0, n.z).normalize();
  _cp.copy(s)
    .addScaledVector(_nFlat, CAM.side)     // out into the channel
    .addScaledVector(dl, CAM.ahead)        // ahead down the line, looking back
    .add(_up.set(0, CAM.y, 0));            // sit low
  if (snap) camera.position.copy(_cp);
  else camera.position.lerp(_cp, Math.min(1, dt * 3.5));
  _cl.copy(s).add(_up.set(0, CAM.lookUp, 0));
  camera.lookAt(_cl);
}

function start() {
  audio.init();
  wave.pocketZ = 0;
  surfer.reset();
  surfer.group.rotation.set(0, 0, 0);
  state = 'play';
  endShown = false;
  hud.hideStart();
  hud.hideEnd();
  hud.show();
  camInit = false;
  placeCamera(0, true);
}

document.getElementById('startBtn').addEventListener('click', start);
document.getElementById('againBtn').addEventListener('click', start);
window.addEventListener('keydown', e => {
  if (e.code === 'Enter' && state !== 'play') start();
});

let endTimer = 0;
let endShown = false;

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.04, clock.getDelta());

  if (state === 'play') {
    wave.update(dt);
    const res = surfer.update(dt, input, audio);

    // spray from the lip near the pocket and off the board
    spray.lipMist(wave, wave.pocketZ, 6);
    if (res && surfer.vLine > 8) {
      spray.wake(surfer.group.position, _fwd, surfer.vLine, 0.5 + surfer.tube);
    }
    // the barrel spits when the rider gets deep
    if (surfer.tube > 0.5 && Math.random() < surfer.tube * 0.4) {
      spray.spit(surfer.group.position, surfer.tube);
    }

    if (!surfer.alive) { state = 'end'; endTimer = 0; }
    hud.update(surfer);
    audio.update(surfer.vLine, surfer.inBarrel);
  } else if (state === 'end') {
    wave.update(dt);
    surfer.update(dt, { left: 0, right: 0, up: 0, down: 0, crouch: 0 }, null);
    endTimer += dt;
    if (endTimer > 1.6 && !endShown) {
      surfer.madeIt = false;
      hud.showEnd(surfer);
      endShown = true;
    }
  } else {
    // idle: slowly let the wave run for the menu backdrop
    wave.update(dt * 0.6);
  }

  // build the wave band around the pocket
  waveMesh.update(wave.pocketZ, camera.position);
  env.update(wave.time, camera.position);
  spray.update(dt);

  if (state !== 'start') placeCamera(dt, !camInit), (camInit = true);
  else { camera.position.set(8, 6, 16); camera.lookAt(-4, 1, -20); }

  renderer.render(scene, camera);
}
loop();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// expose for headless debugging / auto-play harness
let debugCam = null;
window.__game = {
  start, surfer, wave, input, camera, spray,
  get state() { return state; },
  setDebugCam(pos, look) { debugCam = pos ? { pos, look } : null; },
  get endTimer() { return endTimer; },
  get endShown() { return endShown; },
};
// apply debug camera override after placement each frame
const _origRender = renderer.render.bind(renderer);
renderer.render = (sc, cam) => {
  if (debugCam) {
    camera.position.set(debugCam.pos[0], debugCam.pos[1], debugCam.pos[2]);
    camera.lookAt(debugCam.look[0], debugCam.look[1], debugCam.look[2]);
  }
  _origRender(sc, cam);
};
