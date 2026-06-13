import * as THREE from 'three';

// Physically-flavoured water shading tuned to Teahupo'o: very clear,
// deep cobalt in the trough grading to glowing turquoise where the thin
// backlit lip throws over the reef, hard sun glitter and thick foam.
export function makeWaterMaterial(env) {
  const uniforms = {
    uTime:     { value: 0 },
    uSun:      { value: env.sunDir.clone() },
    uSunColor: { value: new THREE.Color(0xfff2d8) },
    uSkyTop:   { value: new THREE.Color(0x2f7fd4) },
    uSkyHaze:  { value: new THREE.Color(0xbfe4f2) },
    uDeep:     { value: new THREE.Color(0x06324f) },
    uShallow:  { value: new THREE.Color(0x0bb6c2) },
    uGlow:     { value: new THREE.Color(0x4ff2cf) },
    uCamPos:   { value: new THREE.Vector3() },
    uCrest:    { value: 7.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: /* glsl */`
      attribute float aFoam;
      attribute float aLip;
      attribute float aFaceT;
      attribute float aBreak;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vFoam;
      varying float vLip;
      varying float vFaceT;
      varying float vBreak;
      varying float vHeight;
      void main(){
        vWorld = position;
        vNormal = normalize(normal);
        vFoam = aFoam; vLip = aLip; vFaceT = aFaceT; vBreak = aBreak;
        vHeight = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime;
      uniform vec3 uSun, uSunColor, uSkyTop, uSkyHaze;
      uniform vec3 uDeep, uShallow, uGlow, uCamPos;
      uniform float uCrest;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vFoam, vLip, vFaceT, vBreak, vHeight;

      // cheap value noise
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
      }
      float fbm(vec2 p){
        float v=0.0, a=0.5;
        for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; }
        return v;
      }

      void main(){
        vec3 N = normalize(vNormal);
        vec3 V = normalize(uCamPos - vWorld);
        if(dot(N,V)<0.0) N = -N;               // face the camera (double sided)
        vec3 L = normalize(uSun);

        // ---- ripple/chop: perturb the normal with moving noise so the face
        //      has texture, glitter and broken reflections instead of glass ----
        vec2 q = vec2(vWorld.x*2.2 + vWorld.z*0.6, vWorld.z*2.4 + vHeight*0.9 - uTime*1.6);
        float e = 0.2;
        float n0 = fbm(q);
        vec2 grad = vec2(n0 - fbm(q+vec2(e,0.0)), n0 - fbm(q+vec2(0.0,e)));
        float chop = 0.10 + 0.16*smoothstep(0.2,0.9,vFaceT);   // a little more up the face
        N = normalize(N + vec3(grad.x, 0.0, grad.y) * chop * 6.0);

        // ---- base body colour: deep cobalt trough -> turquoise up the face ----
        float depth = clamp(vHeight / uCrest, 0.0, 1.0);
        vec3 body = mix(uDeep, uShallow, smoothstep(0.0, 1.0, pow(depth,0.7)));

        // vertical "rush" texture: clear water streaking up the face
        float streak = fbm(vec2(vWorld.x*0.7 + vWorld.z*0.25, vHeight*0.5 - uTime*1.3));
        float streak2 = fbm(vec2(vWorld.z*1.4, vHeight*1.1 - uTime*2.2));
        body *= 0.82 + 0.34*streak;
        body += uShallow * 0.12 * streak2 * depth;

        // ---- backlit subsurface scattering: the sun is BEHIND the wave and
        //      fires through the thin upper face & lip, making them glow ----
        float back = clamp(dot(N, -L), 0.0, 1.0);          // surface faces away from sun
        // concentrate the glow up high where the wall is thin; keep the base blue
        float thin = smoothstep(0.45, 1.0, vFaceT) + vLip * 0.6;
        float trans = pow(back, 1.6) * thin;
        body = mix(body, uGlow, clamp(trans * 0.8, 0.0, 0.85));
        body += uGlow * vLip * back * 0.7;                  // hot rim on the throwing lip

        // ---- fresnel sky reflection (mostly on near-flat, up-facing water) ----
        float fres = pow(1.0 - max(dot(N,V),0.0), 5.0) * clamp(N.y*0.7+0.3,0.0,1.0);
        vec3 sky = mix(uSkyHaze, uSkyTop, clamp(N.y*0.5+0.5,0.0,1.0));
        body = mix(body, sky, fres*0.5);

        // ---- gentle ambient shaping + hard sun glitter ----
        float diff = clamp(dot(N,L)*0.5+0.5, 0.0, 1.0);
        body *= 0.7 + 0.45*diff;
        vec3 H = normalize(L+V);
        float spec = pow(max(dot(N,H),0.0), 200.0);
        float sparkle = pow(max(dot(N,H),0.0), 50.0) * (0.4+0.6*fbm(vWorld.xz*3.0+uTime));
        body += uSunColor*(spec*1.8 + sparkle*0.22);

        // ---- foam: lip tip froth + advancing whitewater ----
        float fpat = fbm(vWorld.xz*0.9 + uTime*0.6);
        float fpat2 = fbm(vWorld.xz*2.6 - uTime*0.4);
        float foam = clamp(vFoam*(0.55+0.8*fpat), 0.0, 1.0);
        vec3 foamCol = mix(vec3(0.80,0.93,0.97), vec3(1.0), fpat2);
        body = mix(body, foamCol, foam);

        // ---- tube interior shadow: under the curling lip it goes dark/teal ----
        float tube = smoothstep(0.55,1.0,vFaceT) * (1.0-back) * vBreak;
        body = mix(body, body*vec3(0.35,0.55,0.62), tube*0.75);   // cool, deep shadow

        // bright glowing edge right at the throwing lip line
        float rim = smoothstep(0.86,1.0,vFaceT)*(1.0-vLip) + smoothstep(0.0,0.18,vLip);
        body += uGlow * rim * (0.25 + 0.5*back) * 0.6;

        gl_FragColor = vec4(body, 1.0);
      }
    `,
  });

  return material;
}
