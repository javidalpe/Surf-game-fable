import * as THREE from 'three';

// The rider: a stylised low-poly surfer glued to the wave face, plus the
// riding physics. Position on the wave is (z along the line, faceParam up the
// face). The board follows the sampled surface; the player sets the line while
// gravity, drive (pump) and drag govern speed down the line as they chase the
// pitching pocket.
export class Surfer {
  constructor(wave) {
    this.wave = wave;
    this.group = new THREE.Group();
    this._build();

    this.reset();
  }

  reset() {
    this.z = this.wave.pocketZ - 4;    // drop in right in the pocket
    this.faceParam = 0.55;             // mid face
    this.lineTarget = 0.55;            // player-commanded line height
    this.vLine = 9.5;                  // m/s down the line
    this.drive = 0.5;
    this.lean = 0;                     // visual bank
    this.crouch = 0;
    this.balance = 1.0;                // 0 = wipeout
    this.alive = true;
    this.barrelTime = 0;
    this.inBarrel = false;
    this.tube = 0;
    this.score = 0;
    this.maxSpeed = 0;
    this.airborne = 0;
  }

  _build() {
    const g = this.group;
    // surfboard — a thin tapered gun for big waves
    const board = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.25);
    shape.quadraticCurveTo(0.16, 0.4, 0.15, -0.2);
    shape.quadraticCurveTo(0.13, -1.0, 0, -1.35);
    shape.quadraticCurveTo(-0.13, -1.0, -0.15, -0.2);
    shape.quadraticCurveTo(-0.16, 0.4, 0, 1.25);
    const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, steps: 1 });
    bg.rotateX(-Math.PI / 2);
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.35, metalness: 0.0 });
    const deck = new THREE.Mesh(bg, boardMat);
    board.add(deck);
    const stripeG = new THREE.BoxGeometry(0.05, 0.02, 2.5);
    const stripe = new THREE.Mesh(stripeG, new THREE.MeshStandardMaterial({ color: 0xe23b3b, roughness: 0.4 }));
    stripe.position.y = 0.06;
    board.add(stripe);
    board.scale.setScalar(1.0);
    g.add(board);
    this.board = board;

    // rider — simple crouched figure
    const rider = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xb9764e, roughness: 0.7 });
    const suit = new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 4, 8), suit);
    torso.position.set(0, 0.62, -0.05); torso.rotation.x = 0.5; rider.add(torso);
    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.16, 4, 8), suit);
    hips.position.set(0, 0.36, 0.12); rider.add(hips);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), skin);
    head.position.set(0, 0.92, -0.22); rider.add(head);
    const legGeo = new THREE.CapsuleGeometry(0.08, 0.3, 4, 6);
    const legF = new THREE.Mesh(legGeo, suit); legF.position.set(0.12, 0.2, -0.35); legF.rotation.x = -0.9; rider.add(legF);
    const legB = new THREE.Mesh(legGeo, suit); legB.position.set(-0.12, 0.2, 0.4); legB.rotation.x = 0.7; rider.add(legB);
    const armGeo = new THREE.CapsuleGeometry(0.06, 0.3, 4, 6);
    const armF = new THREE.Mesh(armGeo, skin); armF.position.set(0.26, 0.6, -0.4); armF.rotation.z = 0.7; armF.rotation.x = -0.4; rider.add(armF);
    const armB = new THREE.Mesh(armGeo, skin); armB.position.set(-0.26, 0.66, 0.2); armB.rotation.z = -0.8; rider.add(armB);
    rider.position.y = 0.06;
    rider.scale.setScalar(0.92);
    g.add(rider);
    this.rider = rider;
  }

  update(dt, input, audio) {
    if (!this.alive) { this._animate(dt); return; }
    const w = this.wave;

    // ---- line height: direct, stable control with a gravity sag ----------
    // Left climbs toward the lip (into the barrel), right drops toward the
    // trough (down the face for speed/safety).
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const speedSupport = THREE.MathUtils.clamp((this.vLine - 5) / 12, 0, 1);
    this.lineTarget = THREE.MathUtils.clamp(this.lineTarget + steer * 0.85 * dt, 0.06, 0.97);
    // when slow you can't hold a high line — gravity drags you down the face
    const sag = (1 - speedSupport) * 0.22;
    const target = THREE.MathUtils.clamp(this.lineTarget - sag, 0.04, 0.97);
    this.faceParam += (target - this.faceParam) * Math.min(1, dt * 4.5);
    this.faceParam = THREE.MathUtils.clamp(this.faceParam, 0.02, 1.0);

    // ---- speed along the line --------------------------------------------
    const pump = (input.up ? 1 : 0);
    const stall = (input.down ? 1 : 0);
    this.drive = THREE.MathUtils.lerp(this.drive, pump ? 1 : (stall ? 0.0 : 0.25), dt * 3);
    const sample = w.sampleFace(this.z, this.faceParam, this._s || (this._s = {}));
    // Tuned so a relaxed line cruises with the peel (~celerity): pump to race
    // ahead onto the open shoulder, stall to drop back and let the lip throw
    // over you. Dropping down the steep face also adds drive.
    const steepness = THREE.MathUtils.clamp(sample.b * 0.5 + (1 - this.faceParam) * 0.5, 0, 1.1);
    const targetV = 5.5 + steepness * 3.5 + this.drive * 8.0 - stall * 7.0;
    this.vLine += (targetV - this.vLine) * Math.min(1, dt * 1.6);
    this.vLine = THREE.MathUtils.clamp(this.vLine, 2.0, 26);
    this.maxSpeed = Math.max(this.maxSpeed, this.vLine);

    // advance down the line (-Z)
    this.z -= this.vLine * dt;

    // ---- relationship to the pocket --------------------------------------
    const dz = this.z - w.pocketZ;     // <0 ahead (open), >0 behind (foam)
    // crouch
    this.crouch = THREE.MathUtils.lerp(this.crouch, input.crouch ? 1 : 0, dt * 6);

    // ---- barrel detection -------------------------------------------------
    // You are covered when high on the face, in/just behind the pocket, and the
    // lip is pitching. tube ~ how deep inside.
    const heightOk = THREE.MathUtils.smoothstep(this.faceParam, 0.55, 0.92);
    const pocketOk = THREE.MathUtils.smoothstep(dz, -16, -2) * (1 - THREE.MathUtils.smoothstep(dz, 4, 16));
    const pitching = THREE.MathUtils.smoothstep(sample.b, 0.5, 0.9);
    this.tube = heightOk * pocketOk * pitching * (0.6 + 0.4 * this.crouch);
    this.inBarrel = this.tube > 0.35;
    if (this.inBarrel) this.barrelTime += dt;

    // ---- balance & wipeout ------------------------------------------------
    let drain = 0;
    if (dz > 8) drain += (dz - 8) * 0.06;                            // caught behind, in the foam
    if (this.faceParam > 0.95 && pitching > 0.5) drain += (this.faceParam - 0.95) * 6.0; // clipped by the lip
    if (this.faceParam < 0.10 && this.vLine > 18) drain += 1.0;      // pearling the nose at speed
    drain += Math.abs(steer) * 0.05 * THREE.MathUtils.smoothstep(sample.b, 0.6, 1.0);
    const recover = (this.inBarrel ? 0.20 : 0.34) * (1 - Math.min(1, drain));
    this.balance += (recover - drain) * dt;
    this.balance = THREE.MathUtils.clamp(this.balance, 0, 1);
    if (this.balance <= 0 || dz > 20) {
      this.alive = false;
      this.wipeReason = dz > 20 ? 'caught by the foamball' : 'lost your rail';
      if (audio) audio.wipeout();
    }

    // ---- scoring ----------------------------------------------------------
    this.score += (this.vLine * 0.6 + this.tube * 45) * dt;

    // ---- place & orient the model ----------------------------------------
    this._place(sample, steer, dt);
    this._animate(dt);

    return { sample, dz };
  }

  _place(sample, steer, dt) {
    const g = this.group;
    g.position.copy(sample.pos);
    // lift the board slightly off the surface along the normal
    g.position.addScaledVector(sample.normal, 0.12);
    // expose the face normal & down-line dir for the camera rig
    if (!this.normal) { this.normal = new THREE.Vector3(); this.downLine = new THREE.Vector3(); }
    this.normal.copy(sample.normal);
    this.downLine.copy(sample.lineTan); if (this.downLine.z > 0) this.downLine.negate();

    // build an orientation basis: forward = down the line, up = surface normal
    const fwd = sample.lineTan.clone();        // points toward +z neighbour
    if (fwd.z > 0) fwd.negate();               // we travel -z
    const up = sample.normal.clone();
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    up.crossVectors(right, fwd).normalize();
    const m = new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate());
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    g.quaternion.slerp(q, Math.min(1, dt * 8));

    // visual bank from steering & speed
    this.lean = THREE.MathUtils.lerp(this.lean, -steer * 0.5 - 0.12, dt * 6);
    this.board.rotation.z = this.lean;
    this.rider.rotation.z = this.lean * 0.8;
    // crouch tuck for the barrel
    this.rider.position.y = 0.06 - this.crouch * 0.18;
    this.rider.scale.y = 0.92 - this.crouch * 0.18;
  }

  _animate(dt) {
    // subtle idle/compression bob
    this._t = (this._t || 0) + dt;
    if (!this.alive) {
      // tumble on wipeout
      this.group.rotation.x += dt * 3.2;
      this.group.rotation.z += dt * 2.1;
      this.group.position.y -= dt * 2.0 * Math.min(2, this._t);
    }
  }
}
