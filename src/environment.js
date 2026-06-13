import * as THREE from 'three';
import { makeWaterMaterial } from './waterMaterial.js';

// Sky, the low backlighting sun, lights for the surfer, the surrounding
// open ocean and the green silhouette of Tahiti on the horizon.
export class Environment {
  constructor(scene) {
    this.scene = scene;
    // Sun low and BEHIND the wave (+X) so it fires through the thin lip and
    // lights the barrel from the inside — Teahupo'o's signature backlit glow.
    this.sunDir = new THREE.Vector3(0.62, 0.30, 0.22).normalize();
    this.sunColor = new THREE.Color(0xfff1d6);

    this._sky(scene);
    this._lights(scene);
    this._mountains(scene);
    this._ocean(scene);
  }

  _sky(scene) {
    const geo = new THREE.SphereGeometry(4000, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSun: { value: this.sunDir.clone() },
        uTop: { value: new THREE.Color(0x1f6fc4) },
        uMid: { value: new THREE.Color(0x7fc1e6) },
        uHaze:{ value: new THREE.Color(0xe9f3ec) },
        uSunCol: { value: new THREE.Color(0xfff4dc) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }
      `,
      fragmentShader: `
        varying vec3 vDir; uniform vec3 uSun,uTop,uMid,uHaze,uSunCol;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y*0.5+0.5,0.0,1.0);
          vec3 col = mix(uHaze, uMid, smoothstep(0.0,0.45,h));
          col = mix(col, uTop, smoothstep(0.45,1.0,h));
          float sd = max(dot(d, normalize(uSun)),0.0);
          col += uSunCol * pow(sd, 8.0) * 0.5;            // glare
          col += uSunCol * pow(sd, 1800.0) * 6.0;         // disc
          col = mix(col, uHaze, pow(1.0-h,6.0)*0.6);      // horizon haze
          gl_FragColor = vec4(col,1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(geo, mat));
    scene.fog = new THREE.FogExp2(0xbfe0 ? 0xbcdcea : 0xbcdcea, 0.0011);
  }

  _lights(scene) {
    const sun = new THREE.DirectionalLight(0xfff0d4, 2.6);
    sun.position.copy(this.sunDir).multiplyScalar(120);
    scene.add(sun);
    const fill = new THREE.HemisphereLight(0xbfe6ff, 0x06324a, 1.1);
    scene.add(fill);
  }

  _mountains(scene) {
    // Layered green ridges sitting on the horizon behind the lineup.
    const group = new THREE.Group();
    const make = (dist, height, color, jag) => {
      const seg = 60, width = 2600;
      const g = new THREE.PlaneGeometry(width, height, seg, 1);
      const pos = g.attributes.position;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        const ridge = (Math.sin(t * 9 + jag) * 0.5 + Math.sin(t * 23 + jag * 2) * 0.25 + Math.sin(t * 4) * 0.3);
        const top = height * (0.5 + 0.45 * ridge);
        pos.setY(i, top);          // top row
        pos.setY(i + (seg + 1), -height * 0.5); // bottom row stays low
      }
      g.computeVertexNormals();
      const m = new THREE.MeshBasicMaterial({ color, fog: true });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(0, height * 0.18, dist);
      mesh.rotation.y = Math.PI; // face -Z viewer side? we look down -Z, mountains behind in +Z
      return mesh;
    };
    group.add(make(900, 230, 0x2f5d4a, 0.0));
    group.add(make(1150, 320, 0x244c3e, 1.3));
    group.add(make(1500, 430, 0x1c3e36, 2.6));
    // also place a copy down the line (-Z) so the horizon is filled both ways
    const far = make(-1600, 380, 0x20443a, 4.0);
    group.add(far);
    scene.add(group);
    this.mountains = group;
  }

  _ocean(scene) {
    // Big gently-swelling sea around the breaking wave.
    const env = { sunDir: this.sunDir, sunColor: this.sunColor };
    const mat = makeWaterMaterial(env);
    mat.uniforms.uCrest.value = 3.0;
    const SZ = 2200, N = 120;
    const g = new THREE.PlaneGeometry(SZ, SZ, N, N);
    g.rotateX(-Math.PI / 2);
    // neutral attributes
    const v = g.attributes.position.count;
    g.setAttribute('aFoam', new THREE.BufferAttribute(new Float32Array(v), 1));
    g.setAttribute('aLip', new THREE.BufferAttribute(new Float32Array(v), 1));
    g.setAttribute('aFaceT', new THREE.BufferAttribute(new Float32Array(v).fill(0.0), 1));
    g.setAttribute('aBreak', new THREE.BufferAttribute(new Float32Array(v), 1));
    this.oceanGeo = g;
    this.oceanMat = mat;
    this.oceanBase = g.attributes.position.array.slice();
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    scene.add(mesh);
    this.oceanMesh = mesh;
  }

  update(t, camPos) {
    // gentle Gerstner swell on the open ocean
    const p = this.oceanGeo.attributes.position;
    const base = this.oceanBase;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      const y =
        Math.sin(x * 0.018 + t * 0.6) * 0.5 +
        Math.cos(z * 0.022 - t * 0.5) * 0.45 +
        Math.sin((x + z) * 0.04 + t * 0.9) * 0.2;
      p.array[i * 3 + 1] = y;
    }
    p.needsUpdate = true;
    this.oceanGeo.computeVertexNormals();
    this.oceanMat.uniforms.uTime.value = t;
    this.oceanMat.uniforms.uCamPos.value.copy(camPos);
    // keep ocean & mountains centred on the camera so they always surround us
    this.oceanMesh.position.x = camPos.x;
    this.oceanMesh.position.z = camPos.z;
    this.mountains.position.z = camPos.z;
  }
}
