import * as THREE from 'three';

// ----------------------------------------------------------------------------
//  Teahupo'o wave model
//
//  Teahupo'o is a "below sea level" slab: a deep-water swell hits a very shallow
//  reef and jacks up almost vertically, throwing a thick lip that wraps into an
//  unusually round, cavernous barrel. We model the breaking cross-section by
//  integrating a heading angle along arc length (a "rolling carpet"): the face
//  climbs, then curvature ramps up past the crest so the lip pitches forward and
//  curls over into a hollow tube. The same model feeds the surfer physics so the
//  board rides exactly the surface you see.
//
//  Local cross-section coords: cx = horizontal (toward open ocean = +x),
//  cy = vertical (up). World: X across the wave, Z along the line (peels toward
//  -Z), Y up.
// ----------------------------------------------------------------------------

const smoothstep = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const FACE_SEGS = 46;   // samples up the rideable face
const LIP_SEGS = 64;    // samples around the pitching lip curtain

export const WAVE = {
  scale: 7.2,                          // metres of crest height at full pitch
  profileSamples: FACE_SEGS + 1 + LIP_SEGS,
  lineSamples: 150,
  lineSpan: 220,                       // metres of wave modelled along Z
  celerity: 9.5,                       // m/s the break peels down the line (-Z)
};

// Build one breaking cross-section for break amount b (0 = open rolling swell,
// 1 = fully pitched cavern). Two pieces glued at the crest:
//   * a steep concave FACE wall (trough -> crest), the rideable surface, and
//   * a circular LIP curtain that throws shoreward (-x) and curls down over a
//     hollow tube — Teahupo'o's thick, round barrel.
// Local coords: +cx = toward open ocean / back, -cx = shoreward; +cy = up.
// `pts[i]` = { cx, cy, faceT, lip }; faceT in [0,1] maps the rideable face,
// lip in (0,1] flags & parameterises the curtain.
function buildProfile(b) {
  const s = WAVE.scale;
  const H = 1.0;
  const faceW = 0.42;          // base width of the face (smaller = steeper wall)
  const pts = [];

  // ---- face wall: trough (0,0) -> crest (faceW, H), concave ----
  for (let i = 0; i <= FACE_SEGS; i++) {
    const t = i / FACE_SEGS;
    const cx = faceW * Math.pow(t, 1.2);
    const cy = H * (1 - Math.pow(1 - t, 1.7));
    pts.push({ cx: cx * s, cy: cy * s, faceT: t, lip: 0 });
  }
  const crestI = pts.length - 1;
  const crest = pts[crestI];

  // ---- lip curtain: circular arc from the crest, curling shoreward & down ----
  const rl = (0.22 + 0.5 * b) * H * s;          // curl radius grows with break
  const a0 = THREE.MathUtils.degToRad(80);      // start tangent-ish at the crest
  const Cc = { x: crest.cx - rl * Math.cos(a0), y: crest.cy - rl * Math.sin(a0) };
  const sweep = THREE.MathUtils.degToRad(70 + 95 * b);
  for (let i = 1; i <= LIP_SEGS; i++) {
    const u = i / LIP_SEGS;
    const a = a0 + sweep * u;
    const r = rl * (1 - 0.18 * u);              // lip thins toward the tip
    pts.push({ cx: Cc.x + r * Math.cos(a), cy: Cc.y + r * Math.sin(a), faceT: 1, lip: u });
  }
  pts.crestI = crestI;
  return pts;
}

// Cache profiles across the break range so we don't rebuild every vertex.
const PROFILE_CACHE = [];
const PROFILE_STEPS = 48;
for (let i = 0; i <= PROFILE_STEPS; i++) PROFILE_CACHE.push(buildProfile(i / PROFILE_STEPS));

function profileFor(b) {
  const f = THREE.MathUtils.clamp(b, 0, 1) * PROFILE_STEPS;
  return PROFILE_CACHE[Math.round(f)];
}

export class Wave {
  constructor() {
    this.time = 0;
    // The pocket (where the lip is pitching now) lives at z = pocketZ and peels
    // toward -Z at the wave celerity. The surfer chases it down the line.
    this.pocketZ = 0;
    this.phase = 0;
    this.swell = 0; // 0..1 set size of the set wave breathing
  }

  update(dt) {
    this.time += dt;
    this.pocketZ -= dt * WAVE.celerity; // peel down the line
    this.phase += dt * WAVE.celerity;
    // The set breathes: the wave heaves taller as the reef draws water off it.
    this.swell = 0.80 + 0.20 * Math.sin(this.time * 0.16);
  }

  // Break amount as a function of along-line position relative to the pocket.
  // dz < 0 => ahead of the pocket (open, unbroken wall building down the line)
  // dz ~ 0 => the throwing pocket (full barrel)
  // dz > 0 => behind (already detonated onto the reef, whitewater)
  breakAt(dz) {
    // open wall well ahead
    const ahead = smoothstep(-90, -8, dz);      // 0 far ahead -> 1 at pocket
    const behind = smoothstep(6, 34, dz);        // 0 at pocket -> 1 well behind
    // peak pitch right at the pocket, slightly sustained behind before it mushes
    let b = ahead * (1 - 0.0 * behind);
    b = THREE.MathUtils.clamp(b, 0, 1);
    return { b, behind, ahead };
  }

  // Local crest height undulations along the line (the wave is not a straight
  // extrusion — it bows and the lip feathers).
  lineWarp(z) {
    return Math.sin(z * 0.05 + this.phase * 0.08) * 0.9
         + Math.sin(z * 0.13 - this.phase * 0.05) * 0.4;
  }

  // World position of a cross-section sample.
  worldPoint(z, prof, i, out = new THREE.Vector3()) {
    const p = prof[i];
    const warp = this.lineWarp(z);
    out.set(p.cx, p.cy * this.swell + warp * (p.faceT * 0.5 + p.lip), z);
    return out;
  }

  // ----- Surfer sampling -------------------------------------------------
  // Given along-line z and a face parameter (0 trough .. 1 lip), return the
  // surface point, the up-the-face tangent, the along-line tangent and the
  // outward normal. Used to glue the board to the wave.
  sampleFace(z, faceParam, out = {}) {
    const dz = z - this.pocketZ;
    const { b, behind } = this.breakAt(dz);
    const prof = profileFor(b);
    faceParam = THREE.MathUtils.clamp(faceParam, 0, 1);
    // map faceParam -> index along the face span (faceT 0..1)
    let i = 0;
    while (i < prof.crestI && prof[i].faceT < faceParam) i++;
    const i0 = Math.max(0, i - 1), i1 = Math.min(prof.crestI, i);
    const f0 = prof[i0].faceT, f1 = prof[i1].faceT;
    const t = f1 > f0 ? (faceParam - f0) / (f1 - f0) : 0;

    const a = this.worldPoint(z, prof, i0, _vA);
    const c = this.worldPoint(z, prof, i1, _vB);
    const pos = out.pos || (out.pos = new THREE.Vector3());
    pos.lerpVectors(a, c, t);

    // up-the-face tangent (toward the lip)
    const faceTan = (out.faceTan || (out.faceTan = new THREE.Vector3())).copy(c).sub(a).normalize();
    // along-line tangent (sample neighbour in z)
    const aZ = this.worldPoint(z + 1.0, prof, i1, _vC);
    const lineTan = (out.lineTan || (out.lineTan = new THREE.Vector3())).copy(aZ).sub(c);
    if (Math.abs(t) > 0) {
      const aZ0 = this.worldPoint(z + 1.0, prof, i0, _vD);
      lineTan.lerp(_tmp.copy(aZ0).sub(a), 1 - t);
    }
    lineTan.normalize();
    // outward normal = faceTan x lineTan (points away from the water toward surfer/sky)
    const normal = (out.normal || (out.normal = new THREE.Vector3()))
      .crossVectors(lineTan, faceTan).normalize();
    if (normal.x > 0) normal.negate(); // keep facing shore/viewer (-x)

    out.b = b; out.behind = behind;
    out.crestY = this.worldPoint(z, prof, prof.crestI, _vE).y;
    out.faceParam = faceParam;
    return out;
  }

  // Height of the lip tip (for tube/cover detection) at a given z.
  lipPoint(z, out = new THREE.Vector3()) {
    const dz = z - this.pocketZ;
    const { b } = this.breakAt(dz);
    const prof = profileFor(b);
    return this.worldPoint(z, prof, prof.length - 1, out);
  }
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _tmp = new THREE.Vector3();

export { smoothstep, buildProfile, profileFor };
