import * as THREE from 'three';

// Mist & spray: the offshore wind tears a plume of spray back off the pitching
// lip, and the board throws a sheet off its rail. A single recycled Points pool.
export class Spray {
  constructor(scene, max = 1400) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.size = new Float32Array(max);
    this.seed = new Float32Array(max);
    this.cursor = 0;
    for (let i = 0; i < max; i++) { this.life[i] = 0; this.pos[i * 3 + 1] = -9999; }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    this.geometry = g;

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: { uTex: { value: this._tex() } },
      vertexShader: `
        attribute float aSize; attribute float aLife;
        varying float vLife;
        void main(){
          vLife = aLife;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex; varying float vLife;
        void main(){
          if(vLife<=0.0) discard;
          vec4 t = texture2D(uTex, gl_PointCoord);
          float a = t.a * smoothstep(0.0,0.15,vLife) * 0.85;
          gl_FragColor = vec4(vec3(0.95,0.98,1.0), a);
        }
      `,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  _tex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }

  emit(p, v, size, life) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.size[i] = size; this.life[i] = life; this.seed[i] = Math.random();
  }

  // The offshore wind tears a plume of mist up and back off the throwing lip —
  // a constant feathering haze that hangs over the wave. Emitted along the lip
  // line near the pocket so it frames the barrel.
  lipMist(wave, zCenter, count = 10) {
    for (let k = 0; k < count; k++) {
      const z = zCenter - Math.random() * 46 - 1;
      const lp = wave.lipPoint(z, _v.clone());
      lp.x += (Math.random() - 0.5) * 1.5;
      lp.y += Math.random() * 1.4;
      // mostly up + a little offshore, with spread — reads as feathering spray
      _vv.set(1.0 + Math.random() * 2.5, 3.0 + Math.random() * 4.0, (Math.random() - 0.5) * 3.0);
      this.emit(lp, _vv, 2.0 + Math.random() * 3.5, 1.2 + Math.random() * 1.4);
    }
  }

  // the barrel "spits" — compressed air blasts a plume of mist out the exit,
  // down the line (-Z), when the rider is deep inside
  spit(pos, power) {
    const n = Math.floor(4 + power * 10);
    for (let k = 0; k < n; k++) {
      _v.copy(pos);
      _v.x += (Math.random() - 0.5) * 2.5;
      _v.y += 0.5 + Math.random() * 2.5;
      _v.z += (Math.random() - 0.5) * 2.5;
      _vv.set((Math.random() - 0.5) * 3, 0.5 + Math.random() * 2, -12 - Math.random() * 10 * power); // blast down the line
      this.emit(_v, _vv, 1.2 + Math.random() * 3.0, 0.8 + Math.random() * 1.0);
    }
  }

  // spray off the board rail
  wake(pos, dir, speed, intensity = 1) {
    const n = Math.min(6, 1 + Math.floor(speed * 0.3 * intensity));
    for (let k = 0; k < n; k++) {
      _v.copy(pos); _v.y += 0.1;
      _vv.set(-dir.x * 2 + (Math.random() - 0.5) * 2, 1.0 + Math.random() * 2.5, -dir.z * 2 + (Math.random() - 0.5) * 2);
      this.emit(_v, _vv, 0.8 + Math.random() * 1.4, 0.5 + Math.random() * 0.7);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const o = i * 3;
      this.vel[o + 1] -= 6.5 * dt;        // gravity
      this.vel[o] *= (1 - 0.6 * dt);       // air drag
      this.vel[o + 2] *= (1 - 0.6 * dt);
      this.pos[o] += this.vel[o] * dt;
      this.pos[o + 1] += this.vel[o + 1] * dt;
      this.pos[o + 2] += this.vel[o + 2] * dt;
      if (this.pos[o + 1] < 0) { this.life[i] = 0; this.pos[o + 1] = -9999; }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aLife.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }
}

const _v = new THREE.Vector3();
const _vv = new THREE.Vector3();
