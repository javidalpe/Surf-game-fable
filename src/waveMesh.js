import * as THREE from 'three';
import { WAVE, profileFor, smoothstep } from './wave.js';
import { makeWaterMaterial } from './waterMaterial.js';

// Builds and per-frame updates the breaking-wave band mesh from the Wave model.
// A grid of (line samples along Z) x (profile samples around the cross-section).
export class WaveMesh {
  constructor(wave, env) {
    this.wave = wave;
    this.NL = 130;                 // along the line
    this.NP = WAVE.profileSamples; // around the profile
    this.material = makeWaterMaterial(env);

    const verts = this.NL * this.NP;
    this.pos = new Float32Array(verts * 3);
    this.nrm = new Float32Array(verts * 3);
    this.foam = new Float32Array(verts);
    this.lip = new Float32Array(verts);
    this.faceT = new Float32Array(verts);
    this.brk = new Float32Array(verts);

    const idx = [];
    for (let l = 0; l < this.NL - 1; l++) {
      for (let p = 0; p < this.NP - 1; p++) {
        const a = l * this.NP + p;
        const b = a + 1;
        const c = a + this.NP;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3));
    g.setAttribute('aFoam', new THREE.BufferAttribute(this.foam, 1));
    g.setAttribute('aLip', new THREE.BufferAttribute(this.lip, 1));
    g.setAttribute('aFaceT', new THREE.BufferAttribute(this.faceT, 1));
    g.setAttribute('aBreak', new THREE.BufferAttribute(this.brk, 1));
    this.geometry = g;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;

    this._z = new Float32Array(this.NL); // absolute z of each line row
  }

  // window: render the band around the surfer/pocket. zCenter is pocket abs Z.
  update(zCenter, camPos) {
    const w = this.wave;
    const NL = this.NL, NP = this.NP;
    const back = 46;   // metres behind the pocket (broken side, +Z)
    const ahead = 174; // metres ahead down the line (open side, -Z)
    for (let l = 0; l < NL; l++) {
      const f = l / (NL - 1);
      const z = zCenter + back - f * (back + ahead);
      this._z[l] = z;
      const dz = z - w.pocketZ;
      const { b } = w.breakAt(dz);
      const prof = profileFor(b);
      const baseB = b;
      for (let p = 0; p < NP; p++) {
        const sp = prof[p];
        const vi = (l * NP + p);
        const o = vi * 3;
        const warp = w.lineWarp(z);
        this.pos[o]     = sp.cx;
        this.pos[o + 1] = sp.cy * w.swell + warp * (sp.faceT * 0.5 + sp.lip);
        this.pos[o + 2] = z;
        this.faceT[vi] = sp.faceT;
        this.lip[vi] = sp.lip;
        this.brk[vi] = baseB;
        // foam: the thrown lip TIP froths heavily, a thin crown runs along the
        // throwing lip-line, and a churning whitewater wall builds behind the
        // pocket where the lip has already detonated on the reef. The curtain
        // face itself stays glassy/translucent so the barrel reads.
        let fm = smoothstep(0.74, 1.0, sp.lip) * smoothstep(0.4, 0.9, baseB);   // frothing tip
        fm += smoothstep(0.0, 0.14, sp.lip) * baseB * 0.7;                       // crown at the throw line
        fm += smoothstep(0.90, 1.0, sp.faceT) * (1 - sp.lip) * baseB * 0.5;      // crest feather
        fm += smoothstep(4, 16, dz) * (0.7 + 0.3 * sp.faceT);                    // whitewater behind
        this.foam[vi] = THREE.MathUtils.clamp(fm, 0, 1);
      }
    }
    this._computeNormals();
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
    this.geometry.attributes.aFoam.needsUpdate = true;
    this.geometry.attributes.aLip.needsUpdate = true;
    this.geometry.attributes.aFaceT.needsUpdate = true;
    this.geometry.attributes.aBreak.needsUpdate = true;

    this.material.uniforms.uTime.value = w.time;
    this.material.uniforms.uCamPos.value.copy(camPos);
  }

  _computeNormals() {
    const NL = this.NL, NP = this.NP, pos = this.pos, nrm = this.nrm;
    nrm.fill(0);
    const ax = new THREE.Vector3(), bx = new THREE.Vector3(), cr = new THREE.Vector3();
    const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
    for (let l = 0; l < NL - 1; l++) {
      for (let p = 0; p < NP - 1; p++) {
        const ia = (l * NP + p) * 3;
        const ib = (l * NP + p + 1) * 3;
        const ic = ((l + 1) * NP + p) * 3;
        pa.set(pos[ia], pos[ia + 1], pos[ia + 2]);
        pb.set(pos[ib], pos[ib + 1], pos[ib + 2]);
        pc.set(pos[ic], pos[ic + 1], pos[ic + 2]);
        ax.subVectors(pb, pa); bx.subVectors(pc, pa); cr.crossVectors(bx, ax);
        for (const j of [ia, ib, ic]) { nrm[j] += cr.x; nrm[j + 1] += cr.y; nrm[j + 2] += cr.z; }
      }
    }
    for (let i = 0; i < nrm.length; i += 3) {
      const x = nrm[i], y = nrm[i + 1], z = nrm[i + 2];
      const len = Math.hypot(x, y, z) || 1;
      nrm[i] = x / len; nrm[i + 1] = y / len; nrm[i + 2] = z / len;
    }
  }
}
