import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { asset } from '../utils/asset.js';

// campus_guide.glb: skeleton hips/spine/chest/neck/head, upper_armL/forearmL/handL (and R),
// thighL/shinL/footL (and R); the loader strips the dots from the Blender names.
// Clips Idle, Wave, Blink (eyes, morph), Talk_Demo (mouth, morph). The model is 1.7 units tall,
// faces +Z, chest at y 1.2. The fairy wings are built here, not in the GLB.
// The GLB's colours did not survive the Blender export (most materials are plain
// white emission), so each material is rebuilt here by name.
const TOON = {
  M_hair: 0x3b2a26,
  M_skin: 0xf4d6c1,
  M_dress: 0x1a5fd0,
  M_dress_light: 0xf6f1e8,
  M_gold: 0xe0aa45,
  M_gem: 0xf0843a,
  M_shoe: 0x1d2b4f,
};
const FLAT = { M_eye_white: 0xffffff, M_highlight: 0xffffff };

function gradientMap() {
  const tex = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function recolour(root) {
  const grad = gradientMap();
  const cache = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; // skinned bounds lag behind the animation
    const swap = (m) => {
      if (cache[m.name]) return cache[m.name];
      let next;
      if (TOON[m.name] !== undefined) {
        next = new THREE.MeshToonMaterial({ color: TOON[m.name], gradientMap: grad, side: THREE.DoubleSide });
      } else {
        // keep the exported emission colour (iris, pupil, line, mouth) as a flat colour
        const c = FLAT[m.name] !== undefined ? new THREE.Color(FLAT[m.name]) : m.emissive.clone();
        next = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
      }
      next.name = m.name;
      m.dispose();
      return (cache[m.name] = next);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

let gltfPromise = null;
const loadGltf = () => (gltfPromise ??= new GLTFLoader().loadAsync(asset('/media/character/campus_guide.glb')));

// Each call returns an independent, animated copy of the guide.
export async function loadGuide() {
  const gltf = await loadGltf();
  const model = cloneSkinned(gltf.scene);
  const platform = model.getObjectByName('Platform');
  if (platform) platform.visible = false;
  recolour(model);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  gltf.animations.forEach((clip) => (actions[clip.name] = mixer.clipAction(clip)));
  actions.Blink?.setLoop(THREE.LoopRepeat, Infinity).play();

  let current = null;
  const play = (name, { once = false, fade = 0.35 } = {}) => {
    const next = actions[name];
    if (!next || (next === current && !once)) return;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.enabled = true;
    next.fadeIn(fade).play();
    if (current && current !== next) current.fadeOut(fade);
    current = next;
  };
  mixer.addEventListener('finished', (e) => {
    if (e.action === actions.Wave) play('Idle');
  });
  // Talk_Demo only drives the mouth, so it layers over Idle/Wave
  const talk = (on) => {
    const t = actions.Talk_Demo;
    if (!t) return;
    if (on) t.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play();
    else t.fadeOut(0.3);
  };

  const bone = (n) => model.getObjectByName(n);
  const bones = {
    hips: bone('hips'), spine: bone('spine'), chest: bone('chest'), head: bone('head'),
    thighL: bone('thighL'), thighR: bone('thighR'), shinL: bone('shinL'), shinR: bone('shinR'),
    armL: bone('upper_armL'), armR: bone('upper_armR'), foreL: bone('forearmL'), foreR: bone('forearmR'),
  };
  const wings = addWings(model, bones.chest);

  play('Idle', { fade: 0 });
  return { model, mixer, actions, play, talk, bones, wings };
}

// ---------- fairy wings ----------
// Two lobes a side, a soft shimmer that runs outward from the shoulder blades, and a pale gold rim.
const WING_VERT = `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const WING_FRAG = `
  uniform float uTime;
  varying vec2 vPos;
  void main() {
    float r = clamp(length(vPos) / 0.78, 0.0, 1.0);
    float wave = 0.5 + 0.5 * sin(r * 9.0 - uTime * 1.6 + vPos.y * 5.0);
    vec3 sky = vec3(0.80, 0.90, 1.00);
    vec3 mint = vec3(0.70, 0.96, 0.90);
    vec3 gold = vec3(1.00, 0.84, 0.58);
    vec3 col = mix(mix(sky, mint, wave), gold, smoothstep(0.55, 1.0, r));
    float a = 0.16 + 0.46 * smoothstep(0.05, 1.0, r) + 0.08 * wave;
    gl_FragColor = vec4(col, a);
  }`;

function wingShapes() {
  const upper = new THREE.Shape();
  upper.moveTo(0, 0);
  upper.bezierCurveTo(0.08, 0.34, 0.5, 0.66, 0.66, 0.56);
  upper.bezierCurveTo(0.78, 0.46, 0.5, 0.1, 0, 0);
  const lower = new THREE.Shape();
  lower.moveTo(0, -0.02);
  lower.bezierCurveTo(0.18, -0.04, 0.44, -0.2, 0.4, -0.36);
  lower.bezierCurveTo(0.34, -0.46, 0.1, -0.24, 0, -0.02);
  return [upper, lower];
}

function addWings(model, chest) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: WING_VERT,
    fragmentShader: WING_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rim = new THREE.LineBasicMaterial({ color: 0xffe7b0, transparent: true, opacity: 0.85 });
  const shapes = wingShapes();
  const geos = shapes.map((sh) => new THREE.ShapeGeometry(sh, 16));
  const rims = shapes.map((sh) => new THREE.BufferGeometry().setFromPoints(sh.getPoints(32)));

  // anchor between the shoulder blades, carried by the chest bone so the wings follow Idle and Wave
  const anchor = new THREE.Group();
  anchor.position.set(0, 1.24, -0.11);
  anchor.scale.setScalar(1.35); // big wings read as a fairy even at a small size
  model.add(anchor);
  model.updateMatrixWorld(true);
  if (chest) chest.attach(anchor);

  const side = (s) => {
    const hinge = new THREE.Group();
    const mirror = new THREE.Group();
    mirror.scale.x = s; // the left wing is the right one mirrored
    mirror.rotation.z = s * 0.12; // a little lift at the tips
    geos.forEach((g, i) => {
      const m = new THREE.Mesh(g, material);
      m.renderOrder = 2;
      m.frustumCulled = false;
      mirror.add(m, new THREE.Line(rims[i], rim));
    });
    hinge.add(mirror);
    anchor.add(hinge);
    return hinge;
  };
  const right = side(1);
  const left = side(-1);

  let phase = 0;
  // effort 0 = hovering (slow, small beats), 1 = flying fast (quick, wide beats)
  const flap = (dt, effort = 0) => {
    phase += dt * (5 + 13 * effort);
    material.uniforms.uTime.value += dt;
    const beat = 0.5 + 0.5 * Math.sin(phase);
    const a = 0.42 + beat * (0.32 + 0.45 * effort); // swept back, beating further back
    right.rotation.y = a;
    left.rotation.y = -a;
  };
  flap(0);
  return { flap, material };
}

export function addGuideLights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a4250, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2, 4, 3);
  scene.add(key);
}
